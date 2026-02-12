import useSWR, { mutate } from "swr";
import { policyService } from "@/lib/firebase/services/policy.service";
import { Policy, PolicyStatus, PolicyType } from "@/lib/types";
import { QueryFilter } from "@/lib/firebase/services/base.service";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Fetch all policies (with optional filters)
 */
export function usePolicies(filters?: QueryFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `policies-${JSON.stringify(filters)}`
    : "policies-all";

  return useSWR<Policy[]>(user ? key : null, () =>
    policyService.getAll(filters, "createdAt", "desc")
  , {
    revalidateOnFocus: false,
    refreshInterval: 30000,
  });
}

/**
 * SWR hook: Fetch a single policy by ID
 */
export function usePolicy(id: string | null) {
  return useSWR<Policy | null>(
    id ? `policy-${id}` : null,
    () => (id ? policyService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get policies by customer
 */
export function usePoliciesByCustomer(customerId: string | null) {
  return useSWR<Policy[]>(
    customerId ? `policies-customer-${customerId}` : null,
    () => (customerId ? policyService.getByCustomer(customerId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get policies assigned to an employee
 */
export function usePoliciesByAssignee(userId: string | null) {
  return useSWR<Policy[]>(
    userId ? `policies-assignee-${userId}` : null,
    () => (userId ? policyService.getByAssignedTo(userId) : []),
    { revalidateOnFocus: false }
  );
}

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
