/**
 * Firestore Commission & CommissionRule Services
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getCountFromServer, getDoc, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Commission, CommissionRule, CommissionStatus } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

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
  bulkCalculate: async (
    actorId: string,
    actorName: string
  ): Promise<{ created: number; skipped: number; noRule: number }> => {
    // 1. Fetch all active policies
    const policiesSnap = await getDocs(
      query(collection(db, "policies"), where("status", "==", "active"))
    );
    const policies = policiesSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<{
      id: string;
      policy_number?: string;
      policy_type?: string;
      premium_amount?: number;
      insurer_name?: string;
      assigned_to?: string;
      assigned_to_name?: string;
    }>;

    // 2. Fetch all active commission rules
    const rulesSnap = await getDocs(
      query(collection(db, RULE_COL), where("isActive", "==", true))
    );
    const rules = rulesSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<{
      id: string;
      policy_type?: string;
      commission_type?: string;
      value?: number;
      min_premium?: number;
      max_premium?: number;
      insurer_name?: string;
    }>;

    // 2b. Read default_commission_rate and calculation_mode from settings
    let defaultRate = 10; // safety fallback
    let calcMode = "premium_based"; // premium_based | flat | tiered
    try {
      const [defSnap, modeSnap] = await Promise.all([
        getDoc(doc(db, "system_config", "default_commission_rate")),
        getDoc(doc(db, "system_config", "commission_calculation_mode")),
      ]);
      if (defSnap.exists()) {
        const v = parseFloat(String(defSnap.data()?.value));
        if (!isNaN(v) && v >= 0) defaultRate = v;
      }
      if (modeSnap.exists()) {
        const m = String(modeSnap.data()?.value || "premium_based");
        if (["premium_based", "flat", "tiered"].includes(m)) calcMode = m;
      }
    } catch { /* ignore – use hardcoded fallback */ }

    // 3. Get existing policy_ids that already have a commission (to skip)
    const existingSnap = await getDocs(query(collection(db, COMM_COL)));
    const existingPolicyIds = new Set(
      existingSnap.docs.map((d) => d.data().policy_id as string).filter(Boolean)
    );

    let created = 0;
    let skipped = 0;
    let noRule = 0;

    for (const policy of policies) {
      // Skip if commission already exists for this policy
      if (existingPolicyIds.has(policy.id)) {
        skipped++;
        continue;
      }

      // Find best matching rule (insurer-specific rules take priority over general ones)
      const matchingRule = [
        // Try insurer-specific first
        ...rules.filter((r) => r.insurer_name && r.insurer_name === policy.insurer_name),
        // Then general rules (no insurer restriction)
        ...rules.filter((r) => !r.insurer_name),
      ].find((r) => {
        if (r.policy_type !== policy.policy_type) return false;
        const premium = policy.premium_amount ?? 0;
        if (r.min_premium !== undefined && r.min_premium !== null && premium < r.min_premium) return false;
        if (r.max_premium !== undefined && r.max_premium !== null && premium > r.max_premium) return false;
        return true;
      });

      if (!matchingRule) {
        // No explicit rule — apply default commission rate from settings using calcMode
        if (defaultRate <= 0) { noRule++; continue; }
        const premium = policy.premium_amount ?? 0;
        // calcMode: premium_based = % of premium, flat = fixed amount per policy
        const amount = calcMode === "flat"
          ? defaultRate
          : Math.round((premium * defaultRate) / 100 * 100) / 100;
        await addDoc(collection(db, COMM_COL), stripUndefined({
          policy_id: policy.id,
          policy_number: policy.policy_number,
          user_id: policy.assigned_to || actorId,
          user_name: policy.assigned_to_name || actorName,
          amount,
          status: "pending" as CommissionStatus,
          rule_id: "__default__",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }));
        created++;
        continue;
      }

      // Calculate amount
      const premium = policy.premium_amount ?? 0;
      const amount =
        matchingRule.commission_type === "percentage"
          ? Math.round((premium * (matchingRule.value ?? 0)) / 100 * 100) / 100
          : (matchingRule.value ?? 0);

      // Create commission record
      await addDoc(collection(db, COMM_COL), stripUndefined({
        policy_id: policy.id,
        policy_number: policy.policy_number,
        user_id: policy.assigned_to || actorId,
        user_name: policy.assigned_to_name || actorName,
        amount,
        status: "pending" as CommissionStatus,
        rule_id: matchingRule.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
      created++;
    }

    return { created, skipped, noRule };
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
  await updateDoc(doc(db, RULE_COL, id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteCommissionRule(id: string): Promise<void> {
  await deleteDoc(doc(db, RULE_COL, id));
}

export async function getActiveCommissionRulesGrouped(): Promise<Record<string, CommissionRule[]>> {
  const snap = await getDocs(
    query(collection(db, RULE_COL), where("isActive", "==", true), orderBy("policy_type", "asc"))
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

  /**
   * Recalculate amounts of all PENDING commissions that were generated by a specific rule.
   * Called after a rule is updated to keep amounts in sync.
   * Only touches "pending" commissions — approved/paid are locked and won't change.
   */
  recalculatePendingByRule: async (ruleId: string): Promise<{ updated: number; skipped: number }> => {
    // Fetch the updated rule
    const ruleSnap = await getDocs(query(collection(db, RULE_COL), where("__name__", "==", ruleId)));
    if (ruleSnap.empty) return { updated: 0, skipped: 0 };
    const rule = { id: ruleSnap.docs[0].id, ...ruleSnap.docs[0].data() } as CommissionRule;

    // Fetch all pending commissions linked to this rule
    const commSnap = await getDocs(
      query(collection(db, COMM_COL), where("rule_id", "==", ruleId), where("status", "==", "pending"))
    );
    if (commSnap.empty) return { updated: 0, skipped: 0 };

    let updated = 0;
    let skipped = 0;

    const { getDoc, doc: _doc } = await import("firebase/firestore");

    for (const commDoc of commSnap.docs) {
      const comm = commDoc.data();
      const policyId = comm.policy_id as string;
      if (!policyId) { skipped++; continue; }

      // Fetch the linked policy to get the current premium
      const policySnap = await getDoc(_doc(db, "policies", policyId));
      if (!policySnap.exists()) { skipped++; continue; }

      const policy = policySnap.data();
      const premium = (policy.premium_amount as number) ?? 0;

      // Recalculate using updated rule
      const newAmount =
        rule.commission_type === "percentage"
          ? Math.round((premium * (rule.value ?? 0)) / 100 * 100) / 100
          : (rule.value ?? 0);

      const oldAmount = (comm.amount as number) ?? 0;
      if (newAmount !== oldAmount) {
        await updateDoc(doc(db, COMM_COL, commDoc.id), {
          amount: newAmount,
          updatedAt: serverTimestamp(),
        });
        updated++;
      } else {
        skipped++;
      }
    }

    return { updated, skipped };
  },
};
