import useSWR, { mutate } from "swr";
import { premiumService } from "@/lib/firebase/services/premium.service";
import { Premium, PremiumStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Fetch all premiums (optionally by status)
 */
export function usePremiums(status?: PremiumStatus) {
  const { user } = useAuth();
  const key = status ? `premiums-status-${status}` : "premiums-all";

  return useSWR<Premium[]>(
    user ? key : null,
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
  const { user } = useAuth();
  return useSWR<Premium[]>(
    user ? "premiums-overdue" : null,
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
  const { user } = useAuth();
  return useSWR(
    user ? "premium-stats" : null,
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
  const { user } = useAuth();
  return useSWR(
    user ? `premium-monthly-${year}` : null,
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
  const { user } = useAuth();
  return useSWR<number>(
    user ? "premium-count" : null,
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
