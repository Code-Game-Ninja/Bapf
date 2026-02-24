/**
 * Firestore Policy Service
 * Replaces lib/mock/services.ts policyService
 */

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Policy, ExpiryBucket } from "@/lib/types";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

const COL = "policies";

// ── Count ─────────────────────────────────────────────────────────

export async function getPolicyCount(assignedTo?: string): Promise<number> {
  let q = query(collection(db, COL));
  if (assignedTo) {
    q = query(collection(db, COL), where("assigned_to", "==", assignedTo));
  }
  const snap = await getCountFromServer(q);
  return snap.data().count;
}

// ── Next policy number (PREVIEW ONLY — not atomic) ───────────────
// The authoritative policy number is assigned server-side in POST /api/policies
// using a Firestore transaction with an atomic counter. This client-side version
// is used only for UI preview/suggestion and may not reflect the final number.

export async function getNextPolicyNumber(type: string): Promise<string> {
  const prefix = type.toUpperCase().slice(0, 3);
  const year = new Date().getFullYear();
  const snap = await getCountFromServer(
    query(collection(db, COL), where("policy_type", "==", type))
  );
  return `${prefix}-${year}-${String(snap.data().count + 1).padStart(4, "0")}`;
}

// ── Expiry buckets (dashboard widget) ────────────────────────────

export async function getExpiryBuckets(
  assignedTo?: string
): Promise<ExpiryBucket[]> {
  const now = Timestamp.now();
  const threeMonthsLater = Timestamp.fromDate(
    new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
  );

  const constraints = [
    where("status", "==", "active"),
    where("end_date", ">=", now),
    where("end_date", "<=", threeMonthsLater),
    orderBy("end_date", "asc"),
    limit(500),
  ];
  if (assignedTo) {
    constraints.unshift(where("assigned_to", "==", assignedTo));
  }

  const snap = await getDocs(query(collection(db, COL), ...constraints));
  const policies = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));

  const nowMs = Date.now();
  const buckets: ExpiryBucket[] = [
    { label: "This Week", count: 0, policies: [] },
    { label: "This Month", count: 0, policies: [] },
    { label: "Next 3 Months", count: 0, policies: [] },
    { label: "Later", count: 0, policies: [] },
  ];

  for (const p of policies) {
    const endDate = (p.end_date as unknown as Timestamp).toDate?.() ?? new Date(p.end_date as unknown as string);
    const days = (endDate.getTime() - nowMs) / 86400000;
    if (days <= 7) { buckets[0].count++; buckets[0].policies.push(p); }
    else if (days <= 30) { buckets[1].count++; buckets[1].policies.push(p); }
    else { buckets[2].count++; buckets[2].policies.push(p); }
  }

  return buckets;
}

// ── Weekly expiring ───────────────────────────────────────────────

export async function getWeeklyExpiring(
  weeksAhead = 4,
  assignedTo?: string
): Promise<Policy[]> {
  const now = Timestamp.now();
  const endTs = Timestamp.fromDate(
    new Date(Date.now() + weeksAhead * 7 * 24 * 60 * 60 * 1000)
  );

  const constraints = [
    where("status", "==", "active"),
    where("end_date", ">=", now),
    where("end_date", "<=", endTs),
    orderBy("end_date", "asc"),
    limit(200),
  ];
  if (assignedTo) {
    constraints.unshift(where("assigned_to", "==", assignedTo));
  }

  const snap = await getDocs(query(collection(db, COL), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));
}

// ── Create ────────────────────────────────────────────────────────

export async function createPolicy(
  data: Omit<Policy, "id" | "createdAt" | "updatedAt">
): Promise<Policy> {
  const payload = stripUndefined({
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const ref = await addDoc(collection(db, COL), payload);
  return { id: ref.id, ...payload } as unknown as Policy;
}

// ── Update ────────────────────────────────────────────────────────

export async function updatePolicy(
  id: string,
  data: Partial<Policy>
): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({
    ...data,
    updatedAt: serverTimestamp(),
  }));
}

// ── Delete ────────────────────────────────────────────────────────

export async function deletePolicy(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

// ── Lock / Unlock ─────────────────────────────────────────────────

export async function lockPolicyForEmployee(id: string): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    lockedForEmployee: true,
    updatedAt: serverTimestamp(),
  });
}

export async function unlockPolicyForEmployee(id: string): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    lockedForEmployee: false,
    updatedAt: serverTimestamp(),
  });
}

// ── Verification ──────────────────────────────────────────────────

export async function confirmPolicyVerification(
  id: string,
  userId: string
): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    verification_confirmed: true,
    verification_confirmed_by: userId,
    verification_confirmed_at: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ── Remark ────────────────────────────────────────────────────────

export async function updatePolicyRemark(
  id: string,
  remark: string,
  userId: string
): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    remark,
    remark_updated_by: userId,
    remark_updated_at: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ── Backward-compatible wrapper ───────────────────────────────────

export const policyService = {
  getAll: async (
    filters?: Array<{ field: string; operator: string; value: unknown }>,
    _sortField?: string,
    _sortDir?: string
  ): Promise<Policy[]> => {
    // Basic getAll — returns live snapshot via getDocs (one-shot)
    const { getDocs: _getDocs, collection: _col } = await import("firebase/firestore");
    const snap = await _getDocs(_col(db, COL));
    let results = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));
    if (filters) {
      results = results.filter((item) =>
        filters.every((f) => {
          const val = (item as unknown as Record<string, unknown>)[f.field];
          switch (f.operator) {
            case "==": return val === f.value;
            case "!=": return val !== f.value;
            case "in": return Array.isArray(f.value) && (f.value as unknown[]).includes(val);
            default: return true;
          }
        })
      );
    }
    return results;
  },
  getById: async (id: string): Promise<Policy | null> => {
    const { getDoc, doc: _doc } = await import("firebase/firestore");
    const snap = await getDoc(_doc(db, COL, id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Policy) : null;
  },
  create: (data: Omit<Policy, "id" | "createdAt" | "updatedAt">) => createPolicy(data),
  update: (id: string, data: Partial<Policy>) => updatePolicy(id, data),
  delete: (id: string) => deletePolicy(id),
  createPolicy: (data: Omit<Policy, "id" | "createdAt" | "updatedAt">) => createPolicy(data),
  count: (filters?: Array<{ field: string; operator: string; value: unknown }>) =>
    getPolicyCount(filters?.find((f) => f.field === "assigned_to")?.value as string | undefined),
  getExpiryBuckets: (assignedTo?: string) => getExpiryBuckets(assignedTo),
  getWeeklyExpiring: (weeksAhead?: number, assignedTo?: string) => getWeeklyExpiring(weeksAhead, assignedTo),
  getNextPolicyNumber: (type: string) => getNextPolicyNumber(type),
  getByAssignedTo: async (userId: string): Promise<Policy[]> => {
    const { getDocs: _getDocs, collection: _col, query: _q, where: _w } = await import("firebase/firestore");
    const snap = await _getDocs(_q(_col(db, COL), _w("assigned_to", "==", userId), _w("status", "==", "active")));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));
  },
  updateRemark: (id: string, remark: string, userId: string) => updatePolicyRemark(id, remark, userId),
  unlockForEmployee: (id: string) => unlockPolicyForEmployee(id),
  lockForEmployee: (id: string) => lockPolicyForEmployee(id),
  confirmVerification: (id: string, userId: string) => confirmPolicyVerification(id, userId),
};
