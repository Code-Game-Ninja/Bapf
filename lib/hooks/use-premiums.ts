import useSWR, { mutate } from "swr";
import { premiumService } from "@/lib/firebase/services/premium.service";
import { Premium, PremiumStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all premiums (optionally by status)
 */
export function usePremiums(status?: PremiumStatus) {
  const { user } = useAuth();
  const key = status ? `premiums-status-${status}` : "premiums-all";

  return useFirestoreCollection<Premium>(
    user ? key : null,
    "premiums",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single premium by ID
 */
/**
 * Real-time: single premium by ID
 */
export function usePremium(id: string | null) {
  const { user } = useAuth();
  return useFirestoreDoc<Premium>(
    user && id ? `premium-${id}` : null,
    "premiums",
    id
  );
}

/**
 * Real-time: premiums for a specific policy
 */
export function usePremiumsByPolicy(policyId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Premium>(
    user && policyId ? `premiums-policy-${policyId}` : null,
    "premiums",
    policyId ? [{ field: "policyId", operator: "==", value: policyId }] : undefined,
    "createdAt",
    "desc"
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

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
