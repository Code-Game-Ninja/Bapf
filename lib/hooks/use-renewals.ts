import useSWR, { mutate } from "swr";
import { renewalService } from "@/lib/firebase/services/renewal.service";
import { Renewal, RenewalStatus } from "@/lib/types";

/**
 * SWR hook: Fetch all renewals (optionally by status)
 */
export function useRenewals(status?: RenewalStatus) {
  const key = status ? `renewals-status-${status}` : "renewals-all";

  return useSWR<Renewal[]>(
    key,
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
  return useSWR<Renewal[]>(
    `renewals-due-${days}`,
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
  return useSWR<Renewal[]>(
    "renewals-overdue",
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
  return useSWR<Record<string, Renewal[]>>(
    `renewals-calendar-${year}-${month}`,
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
  return useSWR(
    "renewal-stats",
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
  return useSWR<number>(
    "renewal-count",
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
