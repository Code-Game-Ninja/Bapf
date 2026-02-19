import useSWR, { mutate } from "swr";
import { useMemo } from "react";
import { getExpiryBuckets, getWeeklyExpiring, getPolicyCount } from "@/lib/services/policy.service";
import { Policy } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import {
  useFirestoreCollection,
  useFirestoreDoc,
  QueryFilter as RTFilter,
} from "./use-firestore";

// Re-export for consumers
type QueryFilter = RTFilter;

// ─── Real-time hooks ───────────────────────────────────────────────

export function usePolicies(filters?: QueryFilter[]) {
  const { user, role } = useAuth();

  const effectiveFilters = useMemo(() => {
    const base: RTFilter[] = (filters as RTFilter[]) || [];
    if (role === "employee" && user) {
      return [...base, { field: "assigned_to", operator: "==" as const, value: user.uid }];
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

export function usePolicy(id: string | null) {
  const { user } = useAuth();
  return useFirestoreDoc<Policy>(
    user && id ? `policy-${id}` : null,
    "policies",
    id
  );
}

export function usePoliciesByCustomer(customerId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user && customerId ? `policies-customer-${customerId}` : null,
    "policies",
    customerId ? [{ field: "customer_id", operator: "==", value: customerId }] : undefined,
    "createdAt",
    "desc"
  );
}

export function usePoliciesByAssignee(userId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user && userId ? `policies-assignee-${userId}` : null,
    "policies",
    userId ? [{ field: "assigned_to", operator: "==", value: userId }] : undefined,
    "createdAt",
    "desc"
  );
}

// ─── SWR hooks ─────────────────────────────────────────────────────

export function useExpiryBuckets() {
  const { user, role } = useAuth();
  const assignedTo = role === "employee" ? user?.uid : undefined;
  return useSWR(
    user ? `policy-expiry-buckets${assignedTo ? `-${assignedTo}` : ""}` : null,
    () => getExpiryBuckets(assignedTo),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useWeeklyExpiring(weeksAhead: number = 4) {
  const { user, role } = useAuth();
  const assignedTo = role === "employee" ? user?.uid : undefined;
  return useSWR<Policy[]>(
    user ? `policies-weekly-${weeksAhead}${assignedTo ? `-${assignedTo}` : ""}` : null,
    () => getWeeklyExpiring(weeksAhead, assignedTo),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function usePolicyCount(filters?: QueryFilter[]) {
  const { user, role } = useAuth();
  const effectiveFilters = useMemo(() => {
    const base: QueryFilter[] = filters || [];
    if (role === "employee" && user) {
      return [...base, { field: "assigned_to", operator: "==" as const, value: user.uid }];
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

  const assignedTo =
    effectiveFilters?.find((f) => f.field === "assigned_to")?.value as
      | string
      | undefined;

  return useSWR<number>(key, () => getPolicyCount(assignedTo), {
    refreshInterval: 60000,
  });
}

export function invalidatePolicies() {
  mutate(
    (key) => typeof key === "string" && key.startsWith("polic"),
    undefined,
    { revalidate: true }
  );
}
