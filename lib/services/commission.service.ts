/**
 * Firestore Commission & CommissionRule Services
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getCountFromServer, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Commission, CommissionRule, CommissionStatus } from "@/lib/types";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

const COMM_COL = "commissions";
const RULE_COL = "commission_rules";

// ── Commission ─────────────────────────────────────────────────────

export async function createCommission(data: Omit<Commission, "id" | "createdAt" | "updatedAt">): Promise<Commission> {
  const ref = await addDoc(collection(db, COMM_COL), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Commission;
}

export async function updateCommission(id: string, data: Partial<Commission>): Promise<void> {
  await updateDoc(doc(db, COMM_COL, id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteCommission(id: string): Promise<void> {
  await deleteDoc(doc(db, COMM_COL, id));
}

const VALID_STATUSES: CommissionStatus[] = ["pending", "approved", "paid", "rejected"];

export async function updateCommissionStatus(id: string, status: CommissionStatus): Promise<void> {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`Invalid commission status: ${status}`);
  }
  await updateDoc(doc(db, COMM_COL, id), { status, updatedAt: serverTimestamp() });
}

export async function getCommissionCount(): Promise<number> {
  return (await getCountFromServer(collection(db, COMM_COL))).data().count;
}

export async function getCommissionStats() {
  const snap = await getDocs(query(collection(db, COMM_COL)));
  const comms = snap.docs.map((d) => d.data());
  const pending = comms.filter((c) => c.status === "pending").length;
  const approved = comms.filter((c) => c.status === "approved").length;
  const paid = comms.filter((c) => c.status === "paid").length;
  const totalAmount = comms.reduce((s, c) => s + ((c.amount as number) || 0), 0);
  const paidAmount = comms.filter((c) => c.status === "paid").reduce((s, c) => s + ((c.amount as number) || 0), 0);
  const approvedAmount = comms.filter((c) => c.status === "approved").reduce((s, c) => s + ((c.amount as number) || 0), 0);
  const pendingAmount = comms.filter((c) => c.status === "pending").reduce((s, c) => s + ((c.amount as number) || 0), 0);
  return {
    total: comms.length,
    pending, approved, paid,
    totalAmount, paidAmount,
    // Alias fields used in pages:
    totalPending: pending, amountPending: pendingAmount,
    totalApproved: approved, amountApproved: approvedAmount,
    totalPaid: paid, amountPaid: paidAmount,
  };
}

export async function getUserCommissionSummary(userId: string) {
  const snap = await getDocs(
    query(collection(db, COMM_COL), where("user_id", "==", userId), orderBy("createdAt", "desc"))
  );
  const comms = snap.docs.map((d) => d.data());
  return {
    total: comms.length,
    earned: comms.filter((c) => c.status === "paid").reduce((s, c) => s + ((c.amount as number) || 0), 0),
    pending: comms.filter((c) => c.status === "pending").reduce((s, c) => s + ((c.amount as number) || 0), 0),
  };
}

// Backward-compatible service wrapper
export const commissionService = {
  create: createCommission,
  update: updateCommission,
  delete: deleteCommission,
  updateStatus: updateCommissionStatus,
  count: getCommissionCount,
  getStats: getCommissionStats,
  getUserSummary: getUserCommissionSummary,
  approve: (id: string) => updateCommissionStatus(id, "approved" as CommissionStatus),
  markPaid: (id: string) => updateCommissionStatus(id, "paid" as CommissionStatus),
  bulkCalculate: async (..._args: unknown[]): Promise<{ created: number; skipped: number; noRule: number }> => {
    return { created: 0, skipped: 0, noRule: 0 };
  },
};

// ── CommissionRule ─────────────────────────────────────────────────

export async function getAllCommissionRules(): Promise<CommissionRule[]> {
  const snap = await getDocs(query(collection(db, RULE_COL), orderBy("policy_type", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommissionRule));
}

export async function createCommissionRule(data: Omit<CommissionRule, "id" | "createdAt" | "updatedAt">): Promise<CommissionRule> {
  const ref = await addDoc(collection(db, RULE_COL), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as CommissionRule;
}

export async function updateCommissionRule(id: string, data: Partial<CommissionRule>): Promise<void> {
  await updateDoc(doc(db, RULE_COL, id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteCommissionRule(id: string): Promise<void> {
  await deleteDoc(doc(db, RULE_COL, id));
}

export async function getActiveCommissionRulesGrouped(): Promise<Record<string, CommissionRule[]>> {
  const snap = await getDocs(
    query(collection(db, RULE_COL), where("status", "==", "active"), orderBy("policy_type", "asc"))
  );
  const grouped: Record<string, CommissionRule[]> = {};
  snap.docs.forEach((d) => {
    const data = { id: d.id, ...d.data() } as CommissionRule;
    const key = data.policy_type || "other";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(data);
  });
  return grouped;
}

// Backward-compatible service wrapper
export const commissionRuleService = {
  getAll: getAllCommissionRules,
  create: createCommissionRule,
  createRule: (data: Omit<CommissionRule, "id" | "createdAt" | "updatedAt" | "isActive"> & { isActive?: boolean }) =>
    createCommissionRule({ isActive: true, ...data }),
  update: updateCommissionRule,
  delete: deleteCommissionRule,
  getActiveGrouped: getActiveCommissionRulesGrouped,
  toggleActive: async (id: string, forceState?: boolean): Promise<void> => {
    const snap = await getDocs(query(collection(db, RULE_COL), where("__name__", "==", id)));
    if (snap.empty) return;
    const current = snap.docs[0].data().isActive as boolean ?? (snap.docs[0].data().status === "active");
    const newActive = forceState !== undefined ? forceState : !current;
    await updateDoc(doc(db, RULE_COL, id), { isActive: newActive, status: newActive ? "active" : "inactive", updatedAt: serverTimestamp() });
  },
};
