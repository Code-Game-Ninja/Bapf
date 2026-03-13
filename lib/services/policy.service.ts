/**
 * Supabase Policy Service
 * Replaces lib/mock/services.ts policyService
 */

import { supabase } from "@/lib/supabase/client";
import { Policy, ExpiryBucket } from "@/lib/types";

const TABLE = "policies";

// ── Count ─────────────────────────────────────────────────────────

export async function getPolicyCount(assignedTo?: string): Promise<number> {
  let q = supabase.from(TABLE).select("*", { count: "exact", head: true });
  if (assignedTo) q = q.eq("assigned_to", assignedTo);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// ── Next policy number (PREVIEW ONLY — not atomic) ───────────────

export async function getNextPolicyNumber(type: string, prefix?: string): Promise<string> {
  const resolvedPrefix = prefix ? prefix.trim().toUpperCase() : type.toUpperCase().slice(0, 3);
  const year = new Date().getFullYear();
  const { count, error } = await supabase
    .from(TABLE)
    .select("*", { count: "exact", head: true })
    .eq("policy_type", type);
  if (error) throw new Error(error.message);
  return `${resolvedPrefix}-${year}-${String((count ?? 0) + 1).padStart(4, "0")}`;
}

// ── Expiry buckets (dashboard widget) ────────────────────────────

export async function getExpiryBuckets(
  assignedTo?: string
): Promise<ExpiryBucket[]> {
  const now = new Date().toISOString();
  const threeMonthsLater = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

  let q = supabase
    .from(TABLE)
    .select("*")
    .eq("status", "active")
    .gte("end_date", now)
    .lte("end_date", threeMonthsLater)
    .order("end_date", { ascending: true })
    .limit(500);
  if (assignedTo) q = q.eq("assigned_to", assignedTo);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const policies = (data ?? []) as Policy[];

  const nowMs = Date.now();
  const buckets: ExpiryBucket[] = [
    { label: "This Week", count: 0, policies: [] },
    { label: "This Month", count: 0, policies: [] },
    { label: "Next 3 Months", count: 0, policies: [] },
  ];

  for (const p of policies) {
    const endDate = new Date(p.end_date as unknown as string);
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
  const now = new Date().toISOString();
  const endTs = new Date(Date.now() + weeksAhead * 7 * 24 * 60 * 60 * 1000).toISOString();

  let q = supabase
    .from(TABLE)
    .select("*")
    .eq("status", "active")
    .gte("end_date", now)
    .lte("end_date", endTs)
    .order("end_date", { ascending: true })
    .limit(200);
  if (assignedTo) q = q.eq("assigned_to", assignedTo);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Policy[];
}

// ── Create ────────────────────────────────────────────────────────

export async function createPolicy(
  data: Omit<Policy, "id" | "createdAt" | "updatedAt">
): Promise<Policy> {
  const now = new Date().toISOString();
  const raw = { ...data } as Record<string, unknown>;

  // Map camelCase → snake_case
  if (raw.policyType !== undefined) { raw.policy_type = raw.policyType; delete raw.policyType; }
  if (raw.policyNumber !== undefined) { raw.policy_number = raw.policyNumber; delete raw.policyNumber; }
  if (raw.startDate !== undefined) { raw.start_date = raw.startDate; delete raw.startDate; }
  if (raw.endDate !== undefined) { raw.end_date = raw.endDate; delete raw.endDate; }
  if (raw.assignedTo !== undefined) { raw.assigned_to = raw.assignedTo; delete raw.assignedTo; }
  if (raw.premiumAmount !== undefined) { raw.premium_amount = raw.premiumAmount; delete raw.premiumAmount; }
  if (raw.sumInsured !== undefined) { raw.sum_insured = raw.sumInsured; delete raw.sumInsured; }
  if (raw.insurerName !== undefined) { raw.insurer_name = raw.insurerName; delete raw.insurerName; }
  if (raw.paymentFrequency !== undefined) { raw.payment_frequency = raw.paymentFrequency; delete raw.paymentFrequency; }
  if (raw.customerId !== undefined) { raw.customer_id = raw.customerId; delete raw.customerId; }
  if (raw.customerName !== undefined) { raw.customer_name = raw.customerName; delete raw.customerName; }
  if (raw.assignedToName !== undefined) { raw.assigned_to_name = raw.assignedToName; delete raw.assignedToName; }
  if (raw.pdfUrl !== undefined) { raw.pdf_url = raw.pdfUrl; delete raw.pdfUrl; }
  if (raw.createdBy !== undefined) { raw.created_by = raw.createdBy; delete raw.createdBy; }
  if (raw.branchId !== undefined) { raw.branch_id = raw.branchId; delete raw.branchId; }
  if (raw.campaignId !== undefined) { raw.campaign_id = raw.campaignId; delete raw.campaignId; }
  raw.locked_for_employee = (data as Partial<Policy>).lockedForEmployee ?? false;
  delete raw.lockedForEmployee;
  // Strip non-DB keys
  delete raw.createdAt;
  delete raw.updatedAt;
  delete raw.deletedAt;
  delete raw.id;

  const payload = {
    ...raw,
    created_at: now,
    updated_at: now,
  };

  const { data: created, error } = await supabase
    .from(TABLE)
    .insert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return created as Policy;
}

// ── Update ────────────────────────────────────────────────────────

export async function updatePolicy(
  id: string,
  data: Partial<Policy>
): Promise<void> {
  const raw = { ...data } as Record<string, unknown>;

  // Map camelCase → snake_case (only defined values)
  if (raw.policyType !== undefined) { raw.policy_type = raw.policyType; delete raw.policyType; }
  if (raw.policyNumber !== undefined) { raw.policy_number = raw.policyNumber; delete raw.policyNumber; }
  if (raw.startDate !== undefined) { raw.start_date = raw.startDate; delete raw.startDate; }
  if (raw.endDate !== undefined) { raw.end_date = raw.endDate; delete raw.endDate; }
  if (raw.assignedTo !== undefined) { raw.assigned_to = raw.assignedTo; delete raw.assignedTo; }
  if (raw.premiumAmount !== undefined) { raw.premium_amount = raw.premiumAmount; delete raw.premiumAmount; }
  if (raw.sumInsured !== undefined) { raw.sum_insured = raw.sumInsured; delete raw.sumInsured; }
  if (raw.insurerName !== undefined) { raw.insurer_name = raw.insurerName; delete raw.insurerName; }
  if (raw.paymentFrequency !== undefined) { raw.payment_frequency = raw.paymentFrequency; delete raw.paymentFrequency; }
  if (raw.customerId !== undefined) { raw.customer_id = raw.customerId; delete raw.customerId; }
  if (raw.customerName !== undefined) { raw.customer_name = raw.customerName; delete raw.customerName; }
  if (raw.assignedToName !== undefined) { raw.assigned_to_name = raw.assignedToName; delete raw.assignedToName; }
  if (raw.pdfUrl !== undefined) { raw.pdf_url = raw.pdfUrl; delete raw.pdfUrl; }
  if (raw.createdBy !== undefined) { raw.created_by = raw.createdBy; delete raw.createdBy; }
  if (raw.branchId !== undefined) { raw.branch_id = raw.branchId; delete raw.branchId; }
  if (raw.campaignId !== undefined) { raw.campaign_id = raw.campaignId; delete raw.campaignId; }
  if (data.lockedForEmployee !== undefined) raw.locked_for_employee = data.lockedForEmployee;
  delete raw.lockedForEmployee;
  // Strip non-DB keys
  delete raw.createdAt;
  delete raw.updatedAt;
  delete raw.deletedAt;
  delete raw.id;

  const payload = {
    ...raw,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from(TABLE)
    .update(payload)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Delete ────────────────────────────────────────────────────────

export async function deletePolicy(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/**
 * Delete a policy AND all its related data (premiums, commissions, renewals, documents).
 */
export async function deletePolicyWithCascade(id: string): Promise<{
  deletedPremiums: number;
  deletedCommissions: number;
  deletedRenewals: number;
  deletedDocuments: number;
}> {
  const counts = { deletedPremiums: 0, deletedCommissions: 0, deletedRenewals: 0, deletedDocuments: 0 };

  async function deleteRelated(table: string, field: string, value: string): Promise<number> {
    // For documents, clean up storage first
    if (table === "documents") {
      const { data: docs } = await supabase
        .from(table)
        .select("id, file_url")
        .eq(field, value);
      if (docs) {
        for (const d of docs) {
          if (d.file_url) {
            try {
              const url = new URL(d.file_url);
              const pathMatch = url.pathname.match(/\/storage\/v1\/object\/public\/(.+)/);
              if (pathMatch) {
                const [bucket, ...rest] = pathMatch[1].split("/");
                await supabase.storage.from(bucket).remove([rest.join("/")]);
              }
            } catch {
              // best-effort
            }
          }
        }
      }
    }

    const { data } = await supabase
      .from(table)
      .delete()
      .eq(field, value)
      .select("id");
    return data?.length ?? 0;
  }

  const [premiums, commissions, renewals, documents] = await Promise.all([
    deleteRelated("premiums", "policy_id", id),
    deleteRelated("commissions", "policy_id", id),
    deleteRelated("renewals", "policy_id", id),
    deleteRelated("documents", "policy_id", id),
  ]);

  counts.deletedPremiums = premiums;
  counts.deletedCommissions = commissions;
  counts.deletedRenewals = renewals;
  counts.deletedDocuments = documents;

  const { error: delErr } = await supabase.from(TABLE).delete().eq("id", id);
  if (delErr) throw new Error(delErr.message);

  return counts;
}

// ── Lock / Unlock ─────────────────────────────────────────────────

export async function lockPolicyForEmployee(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).update({
    locked_for_employee: true,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function unlockPolicyForEmployee(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).update({
    locked_for_employee: false,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Verification ──────────────────────────────────────────────────

export async function confirmPolicyVerification(
  id: string,
  userId: string
): Promise<void> {
  const { error } = await supabase.from(TABLE).update({
    verification_confirmed: true,
    verification_confirmed_by: userId,
    verification_confirmed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Remark ────────────────────────────────────────────────────────

export async function updatePolicyRemark(
  id: string,
  remark: string,
  userId: string
): Promise<void> {
  const { error } = await supabase.from(TABLE).update({
    remark,
    remark_updated_by: userId,
    remark_updated_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Backward-compatible wrapper ───────────────────────────────────

export const policyService = {
  getAll: async (
    filters?: Array<{ field: string; operator: string; value: unknown }>,
    _sortField?: string,
    _sortDir?: string
  ): Promise<Policy[]> => {
    const { data, error } = await supabase.from(TABLE).select("*");
    if (error) throw new Error(error.message);
    let results = (data ?? []) as Policy[];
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
    const { data, error } = await supabase.from(TABLE).select("*").eq("id", id).single();
    if (error && error.code !== "PGRST116") throw new Error(error.message);
    return (data as Policy) ?? null;
  },
  create: (data: Omit<Policy, "id" | "createdAt" | "updatedAt">) => createPolicy(data),
  update: (id: string, data: Partial<Policy>) => updatePolicy(id, data),
  delete: (id: string) => deletePolicy(id),
  deleteWithCascade: (id: string) => deletePolicyWithCascade(id),
  createPolicy: (data: Omit<Policy, "id" | "createdAt" | "updatedAt">) => createPolicy(data),
  count: (filters?: Array<{ field: string; operator: string; value: unknown }>) =>
    getPolicyCount(filters?.find((f) => f.field === "assigned_to")?.value as string | undefined),
  getExpiryBuckets: (assignedTo?: string) => getExpiryBuckets(assignedTo),
  getWeeklyExpiring: (weeksAhead?: number, assignedTo?: string) => getWeeklyExpiring(weeksAhead, assignedTo),
  getNextPolicyNumber: (type: string, prefix?: string) => getNextPolicyNumber(type, prefix),
  getByAssignedTo: async (userId: string): Promise<Policy[]> => {
    const { data, error } = await supabase
      .from(TABLE)
      .select("*")
      .eq("assigned_to", userId)
      .eq("status", "active");
    if (error) throw new Error(error.message);
    return (data ?? []) as Policy[];
  },
  updateRemark: (id: string, remark: string, userId: string) => updatePolicyRemark(id, remark, userId),
  unlockForEmployee: (id: string) => unlockPolicyForEmployee(id),
  lockForEmployee: (id: string) => lockPolicyForEmployee(id),
  confirmVerification: (id: string, userId: string) => confirmPolicyVerification(id, userId),
};
