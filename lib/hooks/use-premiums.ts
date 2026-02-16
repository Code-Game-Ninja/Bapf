import useSWR, { mutate } from "swr";
import { premiumService } from "@/lib/firebase/services/premium.service";
import { Premium, PremiumStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Helpers ───────────────────────────────────────────────────────

/** Premiums are restricted to admin/manager in Firestore rules */
function useIsAllowed() {
  const { user, role } = useAuth();
  const allowed = !!user && (role === "admin" || role === "manager");
  return { user, role, allowed };
}

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all premiums (optionally by status)
 * 🔒 Employees: disabled (Firestore rule: admin/manager only)
 */
export function usePremiums(status?: PremiumStatus) {
  const { allowed } = useIsAllowed();
  const key = status ? `premiums-status-${status}` : "premiums-all";

  return useFirestoreCollection<Premium>(
    allowed ? key : null,
    "premiums",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single premium by ID
 * 🔒 Employees: disabled
 */
/**
 * Real-time: single premium by ID
 */
export function usePremium(id: string | null) {
  const { allowed } = useIsAllowed();
  return useFirestoreDoc<Premium>(
    allowed && id ? `premium-${id}` : null,
    "premiums",
    id
  );
}

/**
 * Real-time: premiums for a specific policy
 */
export function usePremiumsByPolicy(policyId: string | null) {
  const { allowed } = useIsAllowed();
  return useFirestoreCollection<Premium>(
    allowed && policyId ? `premiums-policy-${policyId}` : null,
    "premiums",
    policyId ? [{ field: "policyId", operator: "==", value: policyId }] : undefined,
    "createdAt",
    "desc"
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Get overdue premiums
 * 🔒 Employees: disabled
 */
export function useOverduePremiums() {
  const { allowed } = useIsAllowed();
  return useSWR<Premium[]>(
    allowed ? "premiums-overdue" : null,
    () => premiumService.getOverdue(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Premium stats
 * 🔒 Employees: disabled
 */
export function usePremiumStats() {
  const { allowed } = useIsAllowed();
  return useSWR(
    allowed ? "premium-stats" : null,
    () => premiumService.getStats(),
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Monthly summary
 * 🔒 Employees: disabled
 */
export function usePremiumMonthlySummary(year: number) {
  const { allowed } = useIsAllowed();
  return useSWR(
    allowed ? `premium-monthly-${year}` : null,
    () => premiumService.getMonthlySummary(year),
    {
      revalidateOnFocus: false,
      refreshInterval: 120000,
    }
  );
}

/**
 * SWR hook: Premium count
 * 🔒 Employees: disabled
 */
export function usePremiumCount() {
  const { allowed } = useIsAllowed();
  return useSWR<number>(
    allowed ? "premium-count" : null,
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
