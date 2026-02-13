import useSWR, { mutate } from "swr";
import {
  commissionService,
  commissionRuleService,
} from "@/lib/firebase/services/commission.service";
import { Commission, CommissionRule, CommissionStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all commissions (optionally by status)
 */
export function useCommissions(status?: CommissionStatus) {
  const { user } = useAuth();
  const key = status ? `commissions-status-${status}` : "commissions-all";

  return useFirestoreCollection<Commission>(
    user ? key : null,
    "commissions",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single commission by ID
 */
export function useCommission(id: string | null) {
  return useFirestoreDoc<Commission>(
    id ? `commission-${id}` : null,
    "commissions",
    id
  );
}

/**
 * Real-time: commissions for a specific policy
 */
export function useCommissionsByPolicy(policyId: string | null) {
  return useFirestoreCollection<Commission>(
    policyId ? `commissions-policy-${policyId}` : null,
    "commissions",
    policyId ? [{ field: "policyId", operator: "==", value: policyId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: commissions by user
 */
export function useCommissionsByUser(userId: string | null) {
  return useFirestoreCollection<Commission>(
    userId ? `commissions-user-${userId}` : null,
    "commissions",
    userId ? [{ field: "user_id", operator: "==", value: userId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: all commission rules
 */
export function useCommissionRules() {
  const { user } = useAuth();
  return useFirestoreCollection<CommissionRule>(
    user ? "commission-rules" : null,
    "commission_rules",
    undefined,
    "policy_type",
    "asc"
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Commission stats
 */
export function useCommissionStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "commission-stats" : null,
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
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

/**
 * SWR hook: Commission count
 */
export function useCommissionCount() {
  const { user } = useAuth();
  return useSWR<number>(
    user ? "commission-count" : null,
    () => commissionService.count(),
    { refreshInterval: 60000 }
  );
}

/**
 * SWR hook: Active rules grouped by policy type
 */
export function useCommissionRulesGrouped() {
  const { user } = useAuth();
  return useSWR<Record<string, CommissionRule[]>>(
    user ? "commission-rules-grouped" : null,
    () => commissionRuleService.getActiveGrouped(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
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
