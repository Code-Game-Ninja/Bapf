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

/**
 * Fetch policies with role-based visibility:
 * - Admin / Manager → see ALL policies
 * - Employee → see policies assigned to them OR created by them
 */
export function usePolicies(filters?: QueryFilter[]) {
  const { user, role } = useAuth();
  const isEmployee = role === "employee";

  // ── Filters for "assigned to me" (employee) ──
  const assignedFilters = useMemo(() => {
    if (!isEmployee || !user) return undefined;
    const base: RTFilter[] = (filters as RTFilter[]) || [];
    return [...base, { field: "assigned_to", operator: "==" as const, value: user.uid }];
  }, [filters, isEmployee, user]);

  // ── Filters for "created by me" (employee) ──
  const createdFilters = useMemo(() => {
    if (!isEmployee || !user) return undefined;
    const base: RTFilter[] = (filters as RTFilter[]) || [];
    return [...base, { field: "created_by", operator: "==" as const, value: user.uid }];
  }, [filters, isEmployee, user]);

  // ── Filters for admin/manager (all or with passed filters) ──
  const adminFilters = useMemo(() => {
    if (isEmployee) return undefined;
    const base: RTFilter[] = (filters as RTFilter[]) || [];
    return base.length > 0 ? base : undefined;
  }, [filters, isEmployee]);

  // ── Keys ──
  const assignedKey = useMemo(() => {
    if (!user || !isEmployee) return null;
    const parts = ["policies", `assigned-${user.uid}`];
    if (filters) parts.push(JSON.stringify(filters));
    return parts.join("-");
  }, [user, isEmployee, filters]);

  const createdKey = useMemo(() => {
    if (!user || !isEmployee) return null;
    const parts = ["policies", `created-${user.uid}`];
    if (filters) parts.push(JSON.stringify(filters));
    return parts.join("-");
  }, [user, isEmployee, filters]);

  const adminKey = useMemo(() => {
    if (!user || isEmployee) return null;
    const parts = ["policies"];
    if (filters) parts.push(JSON.stringify(filters));
    else parts.push("all");
    return parts.join("-");
  }, [user, isEmployee, filters]);

  // ── Queries ──
  const assigned = useFirestoreCollection<Policy>(
    assignedKey,
    "policies",
    assignedFilters,
    "createdAt",
    "desc"
  );

  const created = useFirestoreCollection<Policy>(
    createdKey,
    "policies",
    createdFilters,
    "createdAt",
    "desc"
  );

  const admin = useFirestoreCollection<Policy>(
    adminKey,
    "policies",
    adminFilters,
    "createdAt",
    "desc"
  );

  // ── Merge & deduplicate for employees ──
  const merged = useMemo(() => {
    if (!isEmployee) return admin;

    const assignedData = assigned.data ?? [];
    const createdData = created.data ?? [];

    // Deduplicate by id
    const seen = new Set<string>();
    const combined: Policy[] = [];
    for (const p of [...assignedData, ...createdData]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        combined.push(p);
      }
    }

    // Sort by createdAt descending — handle Firestore Timestamp, string, number
    combined.sort((a, b) => {
      const toMs = (v: unknown): number => {
        if (!v) return 0;
        if (typeof v === "object" && v !== null && "toDate" in v && typeof (v as any).toDate === "function") return (v as any).toDate().getTime();
        const t = new Date(v as string | number).getTime();
        return Number.isNaN(t) ? 0 : t;
      };
      return toMs(b.createdAt) - toMs(a.createdAt);
    });

    return {
      data: assigned.isLoading && created.isLoading ? undefined : combined,
      error: assigned.error || created.error,
      isLoading: assigned.isLoading || created.isLoading,
      mutate: () => { assigned.mutate(); created.mutate(); },
    };
  }, [isEmployee, admin, assigned, created]);

  return merged;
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
    refreshInterval: 30000,
  });
}

export function invalidatePolicies() {
  mutate(
    (key) => typeof key === "string" && key.startsWith("polic"),
    undefined,
    { revalidate: true }
  );
}
