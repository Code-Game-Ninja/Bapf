import useSWR, { mutate } from "swr";
import { renewalService } from "@/lib/firebase/services/renewal.service";
import { Renewal, RenewalStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Fetch all renewals (optionally by status)
 */
export function useRenewals(status?: RenewalStatus) {
  const { user } = useAuth();
  const key = status ? `renewals-status-${status}` : "renewals-all";

  return useSWR<Renewal[]>(
    user ? key : null,
    () =>
      status
        ? renewalService.getByStatus(status)
        : renewalService.getAll([], "due_date", "asc"),
    {
      revalidateOnFocus: false,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Fetch a single renewal by ID
 */
export function useRenewal(id: string | null) {
  return useSWR<Renewal | null>(
    id ? `renewal-${id}` : null,
    () => (id ? renewalService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get renewals for a specific policy
 */
export function useRenewalsByPolicy(policyId: string | null) {
  return useSWR<Renewal[]>(
    policyId ? `renewals-policy-${policyId}` : null,
    () => (policyId ? renewalService.getByPolicy(policyId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get renewals due within N days
 */
export function useRenewalsDueWithin(days: number) {
  const { user } = useAuth();
  return useSWR<Renewal[]>(
    user ? `renewals-due-${days}` : null,
    () => renewalService.getDueWithinDays(days),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Get overdue renewals
 */
export function useOverdueRenewals() {
  const { user } = useAuth();
  return useSWR<Renewal[]>(
    user ? "renewals-overdue" : null,
    () => renewalService.getOverdue(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Calendar view data (grouped by day for a month)
 */
export function useRenewalCalendar(year: number, month: number) {
  const { user } = useAuth();
  return useSWR<Record<string, Renewal[]>>(
    user ? `renewals-calendar-${year}-${month}` : null,
    () => renewalService.getGroupedByMonth(year, month),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Renewal stats
 */
export function useRenewalStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "renewal-stats" : null,
    () => renewalService.getStats(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Renewal count
 */
export function useRenewalCount() {
  const { user } = useAuth();
  return useSWR<number>(
    user ? "renewal-count" : null,
    () => renewalService.count(),
    { refreshInterval: 60000 }
  );
}

/**
 * Invalidate all renewal-related SWR caches
 */
export function invalidateRenewals() {
  mutate(
    (key) => typeof key === "string" && key.startsWith("renewal"),
    undefined,
    { revalidate: true }
  );
}
