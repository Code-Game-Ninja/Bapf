/**
 * Firestore Renewal Service
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getCountFromServer, serverTimestamp, Timestamp, limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Renewal, RenewalStatus } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

const COL = "renewals";

export async function createRenewal(data: Omit<Renewal, "id" | "createdAt" | "updatedAt">): Promise<Renewal> {
  const ref = await addDoc(collection(db, COL), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Renewal;
}

export async function updateRenewal(id: string, data: Partial<Renewal>): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteRenewal(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

export async function updateRenewalStatus(id: string, status: RenewalStatus, updatedBy: string, notes?: string): Promise<void> {
  await updateDoc(doc(db, COL, id), { status, updated_by: updatedBy, notes: notes ?? null, updatedAt: serverTimestamp() });
}

export async function getRenewalCount(): Promise<number> {
  return (await getCountFromServer(collection(db, COL))).data().count;
}

export async function getRenewalStats() {
  const snap = await getDocs(query(collection(db, COL), orderBy("createdAt", "desc")));
  const renewals = snap.docs.map((d) => d.data());
  const now = new Date();
  const due = renewals.filter((r) => r.status === "due").length;
  const overdue = renewals.filter((r) => {
    if (r.status !== "due") return false;
    const d = r.due_date?.toDate ? r.due_date.toDate() : null;
    return d && d < now;
  }).length;
  return {
    total: renewals.length,
    due,
    contacted: renewals.filter((r) => r.status === "contacted").length,
    renewed: renewals.filter((r) => r.status === "renewed").length,
    lost: renewals.filter((r) => r.status === "lost").length,
    // Alias fields used in pages:
    totalDue: due,
    overdue,
  };
}

export async function getRenewalsByMonth(year: number, month: number): Promise<Renewal[]> {
  const start = Timestamp.fromDate(new Date(year, month - 1, 1));
  const end = Timestamp.fromDate(new Date(year, month, 1));
  const snap = await getDocs(
    query(collection(db, COL), where("due_date", ">=", start), where("due_date", "<", end), orderBy("due_date", "asc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Renewal));
}

export const renewalService = {
  create: createRenewal,
  update: updateRenewal,
  delete: deleteRenewal,
  updateStatus: updateRenewalStatus,
  count: getRenewalCount,
  getStats: getRenewalStats,
  getGroupedByMonth: async (year: number, month: number): Promise<Record<string, Renewal[]>> => {
    const renewals = await getRenewalsByMonth(year, month);
    const grouped: Record<string, Renewal[]> = {};
    renewals.forEach((r) => {
      const d = r.due_date?.toDate ? r.due_date.toDate() : new Date();
      const key = d.toISOString().split("T")[0];
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(r);
    });
    return grouped;
  },
  getDueWithinDays: async (days: number): Promise<Renewal[]> => {
    const now = Timestamp.now();
    const future = Timestamp.fromDate(new Date(Date.now() + days * 86400000));
    const snap = await getDocs(
      query(
        collection(db, COL),
        where("status", "in", ["due", "contacted"]),
        where("due_date", ">=", now),
        where("due_date", "<=", future),
        orderBy("due_date", "asc")
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Renewal));
  },
  getOverdue: async (): Promise<Renewal[]> => {
    const now = Timestamp.now();
    const snap = await getDocs(
      query(
        collection(db, COL),
        where("status", "in", ["due", "contacted"]),
        where("due_date", "<", now),
        orderBy("due_date", "asc")
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Renewal));
  },
  createFromPolicy: async (policy: import("@/lib/types").Policy, createdBy: string): Promise<import("@/lib/types").Renewal> => {
    const existing = await getDocs(
      query(collection(db, COL), where("policy_id", "==", policy.id), limit(1))
    );
    if (!existing.empty) throw new Error("Renewal already exists for this policy");
    return createRenewal({
      policy_id: policy.id,
      policy_number: policy.policy_number,
      customer_id: policy.customer_id,
      customer_name: policy.customer_name,
      due_date: policy.end_date,
      status: "due" as RenewalStatus,
      created_by: createdBy,
      updated_by: createdBy,
    } as unknown as Omit<import("@/lib/types").Renewal, "id" | "createdAt" | "updatedAt">);
  },
  markContacted: async (id: string, updatedBy: string, notes?: string): Promise<void> => {
    await updateDoc(doc(db, COL, id), { status: "contacted" as RenewalStatus, updated_by: updatedBy, notes: notes ?? null, updatedAt: serverTimestamp() });
  },
  bulkCreateFromExpiring: async (start: Date, end: Date, createdBy: string): Promise<{ created: number; skipped: number }> => {
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);
    const policies = await getDocs(
      query(
        collection(db, "policies"),
        where("status", "==", "active"),
        where("end_date", ">=", startTs),
        where("end_date", "<=", endTs)
      )
    );
    let created = 0;
    let skipped = 0;
    for (const p of policies.docs) {
      const pol = { id: p.id, ...p.data() } as import("@/lib/types").Policy;
      const existing = await getDocs(query(collection(db, COL), where("policy_id", "==", pol.id), limit(1)));
      if (!existing.empty) { skipped++; continue; }
      await createRenewal({
        policy_id: pol.id,
        policy_number: pol.policy_number,
        customer_id: pol.customer_id,
        customer_name: pol.customer_name,
        due_date: pol.end_date,
        status: "due" as RenewalStatus,
        created_by: createdBy,
        updated_by: createdBy,
      } as unknown as Omit<import("@/lib/types").Renewal, "id" | "createdAt" | "updatedAt">);
      created++;
    }
    return { created, skipped };
  },
};
