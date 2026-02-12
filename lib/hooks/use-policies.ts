import useSWR, { mutate } from "swr";
import { policyService } from "@/lib/firebase/services/policy.service";
import { Policy } from "@/lib/types";
import { QueryFilter } from "@/lib/firebase/services/base.service";
import { useAuth } from "@/lib/context/auth-context";
import {
  useFirestoreCollection,
  useFirestoreDoc,
  QueryFilter as RTFilter,
} from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all policies (with optional filters)
 */
export function usePolicies(filters?: QueryFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `policies-${JSON.stringify(filters)}`
    : "policies-all";

  return useFirestoreCollection<Policy>(
    user ? key : null,
    "policies",
    filters as RTFilter[] | undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single policy by ID
 */
/**
 * Real-time: single policy by ID
 */
export function usePolicy(id: string | null) {
  const { user } = useAuth();
  return useFirestoreDoc<Policy>(
    user && id ? `policy-${id}` : null,
    "policies",
    id
  );
}

/**
 * Real-time: policies by customer
 */
export function usePoliciesByCustomer(customerId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user && customerId ? `policies-customer-${customerId}` : null,
    "policies",
    customerId ? [{ field: "customerId", operator: "==", value: customerId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: policies assigned to an employee
 */
export function usePoliciesByAssignee(userId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user && userId ? `policies-assignee-${userId}` : null,
    "policies",
    userId ? [{ field: "assignedTo", operator: "==", value: userId }] : undefined,
    "createdAt",
    "desc"
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Get policy expiry buckets
 */
export function useExpiryBuckets() {
  const { user } = useAuth();
  return useSWR(
    user ? "policy-expiry-buckets" : null,
    () => policyService.getExpiryBuckets(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Get weekly expiring policies
 */
export function useWeeklyExpiring(weeksAhead: number = 4) {
  const { user } = useAuth();
  return useSWR<Policy[]>(
    user ? `policies-weekly-${weeksAhead}` : null,
    () => policyService.getWeeklyExpiring(weeksAhead),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Policy count
 */
export function usePolicyCount(filters?: QueryFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `policy-count-${JSON.stringify(filters)}`
    : "policy-count";

  return useSWR<number>(user ? key : null, () => policyService.count(filters), {
    refreshInterval: 60000,
  });
}

/**
 * Invalidate all policy-related SWR caches
 */
export function invalidatePolicies() {
  mutate(
    (key) => typeof key === "string" && key.startsWith("polic"),
    undefined,
    { revalidate: true }
  );
}
