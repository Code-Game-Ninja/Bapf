/**
 * Firestore Premium Service
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getCountFromServer, serverTimestamp, Timestamp, limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Premium, PremiumStatus } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

const COL = "premiums";

export async function createPremium(data: Omit<Premium, "id" | "createdAt" | "updatedAt">): Promise<Premium> {
  const ref = await addDoc(collection(db, COL), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Premium;
}

export async function updatePremium(id: string, data: Partial<Premium>): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deletePremium(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

export async function updatePremiumStatus(
  id: string,
  status: PremiumStatus,
  notes?: string,
  collectedBy?: string,
): Promise<void> {
  const update: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
  if (notes !== undefined) update.notes = notes;
  if (status === "collected") {
    update.collected_at = serverTimestamp();
    if (collectedBy) update.collected_by = collectedBy;
  }
  await updateDoc(doc(db, COL, id), update);
}

export async function getPremiumCount(): Promise<number> {
  return (await getCountFromServer(collection(db, COL))).data().count;
}

export async function getPremiumStats() {
  const snap = await getDocs(query(collection(db, COL)));
  const premiums = snap.docs.map((d) => d.data());
  const totalAmount = premiums.reduce((s, p) => s + ((p.amount as number) || 0), 0);
  const collected = premiums.filter((p) => p.status === "collected");
  const pending = premiums.filter((p) => p.status === "pending");
  const overdue = premiums.filter((p) => p.status === "overdue");
  const collectedAmount = collected.reduce((s, p) => s + ((p.amount as number) || 0), 0);
  const pendingAmount = pending.reduce((s, p) => s + ((p.amount as number) || 0), 0);
  const overdueAmount = overdue.reduce((s, p) => s + ((p.amount as number) || 0), 0);
  return {
    total: premiums.length,
    totalAmount,
    collectedAmount,
    pendingAmount,
    collectionRate: totalAmount > 0 ? Math.round((collectedAmount / totalAmount) * 100) : 0,
    overdue: overdue.length,
    // Alias fields used in pages:
    totalCollected: collected.length, amountCollected: collectedAmount,
    totalPending: pending.length, amountPending: pendingAmount,
    totalOverdue: overdue.length, amountOverdue: overdueAmount,
  };
}

export async function getPremiumsByMonth(year: number, month: number): Promise<Premium[]> {
  const start = Timestamp.fromDate(new Date(year, month - 1, 1));
  const end = Timestamp.fromDate(new Date(year, month, 1));
  const snap = await getDocs(
    query(collection(db, COL), where("due_date", ">=", start), where("due_date", "<", end), orderBy("due_date", "asc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Premium));
}

// Backward-compatible service wrapper
export const premiumService = {
  create: createPremium,
  update: updatePremium,
  delete: deletePremium,
  updateStatus: updatePremiumStatus,
  count: getPremiumCount,
  getStats: getPremiumStats,
  getByMonth: getPremiumsByMonth,
  markCollected: (id: string, collectedBy?: string) => updatePremiumStatus(id, "collected" as PremiumStatus, undefined, collectedBy),
  markOverdue: (id: string) => updatePremiumStatus(id, "overdue" as PremiumStatus),
  getOverdue: async (): Promise<Premium[]> => {
    const snap = await getDocs(query(collection(db, COL), where("status", "==", "overdue"), orderBy("due_date", "asc")));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Premium));
  },
  getMonthlySummary: async (year: number) => {
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const premiums = await getPremiumsByMonth(year, m);
      const collected = premiums.filter((p) => p.status === "collected").reduce((s, p) => s + (p.amount || 0), 0);
      const pending = premiums.filter((p) => p.status === "pending").reduce((s, p) => s + (p.amount || 0), 0);
      months.push({ month: m, year, collected, pending, count: premiums.length });
    }
    return months;
  },
  generateForPolicy: async (policyId: string, createdBy: string): Promise<{ created: number; skipped: number }> => {
    const existing = await getDocs(query(collection(db, COL), where("policy_id", "==", policyId), limit(1)));
    if (!existing.empty) return { created: 0, skipped: 1 };
    const polSnap = await getDocs(query(collection(db, "policies"), where("__name__", "==", policyId), limit(1)));
    if (polSnap.empty) return { created: 0, skipped: 1 };
    const pol = polSnap.docs[0].data();
    // Derive period from due_date  (e.g. "2026-02")
    let period = "";
    if (pol.end_date) {
      const d = pol.end_date.toDate ? pol.end_date.toDate() : new Date(pol.end_date);
      period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
    await createPremium({
      policy_id: policyId,
      policy_number: pol.policy_number || "",
      customer_id: pol.customer_id || "",
      customer_name: pol.customer_name || "",
      amount: pol.premium_amount || 0,
      due_date: pol.end_date,
      period,
      status: "pending" as PremiumStatus,
      created_by: createdBy,
    } as Omit<Premium, "id" | "createdAt" | "updatedAt">);
    return { created: 1, skipped: 0 };
  },
};
