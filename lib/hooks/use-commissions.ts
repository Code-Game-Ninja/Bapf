import useSWR, { mutate } from "swr";
import {
  commissionService,
  commissionRuleService,
} from "@/lib/firebase/services/commission.service";
import { Commission, CommissionRule, CommissionStatus } from "@/lib/types";

/**
 * SWR hook: Fetch all commissions (optionally by status)
 */
export function useCommissions(status?: CommissionStatus) {
  const key = status ? `commissions-status-${status}` : "commissions-all";

  return useSWR<Commission[]>(
    key,
    () =>
      status
        ? commissionService.getByStatus(status)
        : commissionService.getAll([], "createdAt", "desc"),
    {
      revalidateOnFocus: false,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Fetch a single commission by ID
 */
export function useCommission(id: string | null) {
  return useSWR<Commission | null>(
    id ? `commission-${id}` : null,
    () => (id ? commissionService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get commissions for a specific policy
 */
export function useCommissionsByPolicy(policyId: string | null) {
  return useSWR<Commission[]>(
    policyId ? `commissions-policy-${policyId}` : null,
    () => (policyId ? commissionService.getByPolicy(policyId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get commissions by user
 */
export function useCommissionsByUser(userId: string | null) {
  return useSWR<Commission[]>(
    userId ? `commissions-user-${userId}` : null,
    () => (userId ? commissionService.getByUser(userId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Commission stats
 */
export function useCommissionStats() {
  return useSWR(
    "commission-stats",
    () => commissionService.getStats(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: User commission summary
 */
export function useUserCommissionSummary(userId: string | null) {
  return useSWR(
    userId ? `commission-user-summary-${userId}` : null,
    () => (userId ? commissionService.getUserSummary(userId) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Commission count
 */
export function useCommissionCount() {
  return useSWR<number>(
    "commission-count",
    () => commissionService.count(),
    { refreshInterval: 60000 }
  );
}

// ---- Commission Rules ----

/**
 * SWR hook: Get all commission rules
 */
export function useCommissionRules() {
  return useSWR<CommissionRule[]>(
    "commission-rules",
    () => commissionRuleService.getAll([], "policy_type", "asc"),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Active rules grouped by policy type
 */
export function useCommissionRulesGrouped() {
  return useSWR<Record<string, CommissionRule[]>>(
    "commission-rules-grouped",
    () => commissionRuleService.getActiveGrouped(),
    { revalidateOnFocus: false }
  );
}

/**
 * Invalidate all commission-related SWR caches
 */
export function invalidateCommissions() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("commission"),
    undefined,
    { revalidate: true }
  );
}
