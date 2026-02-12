import useSWR, { mutate } from "swr";
import { premiumService } from "@/lib/firebase/services/premium.service";
import { Premium, PremiumStatus } from "@/lib/types";

/**
 * SWR hook: Fetch all premiums (optionally by status)
 */
export function usePremiums(status?: PremiumStatus) {
  const key = status ? `premiums-status-${status}` : "premiums-all";

  return useSWR<Premium[]>(
    key,
    () =>
      status
        ? premiumService.getByStatus(status)
        : premiumService.getAll([], "createdAt", "desc"),
    {
      revalidateOnFocus: false,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Fetch a single premium by ID
 */
export function usePremium(id: string | null) {
  return useSWR<Premium | null>(
    id ? `premium-${id}` : null,
    () => (id ? premiumService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get premiums for a specific policy
 */
export function usePremiumsByPolicy(policyId: string | null) {
  return useSWR<Premium[]>(
    policyId ? `premiums-policy-${policyId}` : null,
    () => (policyId ? premiumService.getByPolicy(policyId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get overdue premiums
 */
export function useOverduePremiums() {
  return useSWR<Premium[]>(
    "premiums-overdue",
    () => premiumService.getOverdue(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Premium stats
 */
export function usePremiumStats() {
  return useSWR(
    "premium-stats",
    () => premiumService.getStats(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Monthly summary
 */
export function usePremiumMonthlySummary(year: number) {
  return useSWR(
    `premium-monthly-${year}`,
    () => premiumService.getMonthlySummary(year),
    {
      revalidateOnFocus: false,
      refreshInterval: 120000,
    }
  );
}

/**
 * SWR hook: Premium count
 */
export function usePremiumCount() {
  return useSWR<number>(
    "premium-count",
    () => premiumService.count(),
    { refreshInterval: 60000 }
  );
}

/**
 * Invalidate all premium-related SWR caches
 */
export function invalidatePremiums() {
  mutate((key: string) => typeof key === "string" && key.startsWith("premium"), undefined, { revalidate: true });
}
