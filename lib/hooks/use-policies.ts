import useSWR, { mutate } from "swr";
import { useMemo } from "react";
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
 * 🔒 Employees: auto-scoped to assigned_to == uid (Firestore rule enforced)
 */
export function usePolicies(filters?: QueryFilter[]) {
  const { user, role } = useAuth();

  // Employees MUST query with assigned_to filter to match Firestore rules
  const effectiveFilters = useMemo(() => {
    const base: RTFilter[] = (filters as RTFilter[]) || [];
    if (role === "employee" && user) {
      return [...base, { field: "assigned_to", operator: "==" as RTFilter["operator"], value: user.uid }];
    }
    return base.length > 0 ? base : undefined;
  }, [filters, role, user]);

  const key = useMemo(() => {
    if (!user) return null;
    const parts = ["policies"];
    if (role === "employee") parts.push(`emp-${user.uid}`);
    if (filters) parts.push(JSON.stringify(filters));
    else parts.push("all");
    return parts.join("-");
  }, [user, role, filters]);

  return useFirestoreCollection<Policy>(
    key,
    "policies",
    effectiveFilters,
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
 * 🔒 Employees: auto-scoped to their assigned policies
 */
export function useExpiryBuckets() {
  const { user, role } = useAuth();
  const assignedTo = role === "employee" ? user?.id : undefined;
  return useSWR(
    user ? `policy-expiry-buckets${assignedTo ? `-${assignedTo}` : ""}` : null,
    () => policyService.getExpiryBuckets(assignedTo),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Get weekly expiring policies
 * 🔒 Employees: auto-scoped to their assigned policies
 */
export function useWeeklyExpiring(weeksAhead: number = 4) {
  const { user, role } = useAuth();
  const assignedTo = role === "employee" ? user?.id : undefined;
  return useSWR<Policy[]>(
    user ? `policies-weekly-${weeksAhead}${assignedTo ? `-${assignedTo}` : ""}` : null,
    () => policyService.getWeeklyExpiring(weeksAhead, assignedTo),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Policy count
 * 🔒 Employees: auto-scoped to their assigned policies
 */
export function usePolicyCount(filters?: QueryFilter[]) {
  const { user, role } = useAuth();
  const effectiveFilters = useMemo(() => {
    const base: QueryFilter[] = filters || [];
    if (role === "employee" && user) {
      return [...base, { field: "assigned_to", operator: "==" as QueryFilter["operator"], value: user.uid }];
    }
    return base.length > 0 ? base : undefined;
  }, [filters, role, user]);

  const key = useMemo(() => {
    if (!user) return null;
    const parts = ["policy-count"];
    if (role === "employee") parts.push(`emp-${user.uid}`);
    if (filters) parts.push(JSON.stringify(filters));
    return parts.join("-");
  }, [user, role, filters]);

  return useSWR<number>(key, () => policyService.count(effectiveFilters), {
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
