import useSWR, { mutate } from "swr";
import { renewalService } from "@/lib/services/renewal.service";
import { Renewal, RenewalStatus } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Real-time hooks ───────────────────────────────────────────────

export function useRenewals(status?: RenewalStatus) {
  const { user } = useAuth();
  const key = status ? `renewals-status-${status}` : "renewals-all";
  return useFirestoreCollection<Renewal>(
    user ? key : null,
    "renewals",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "due_date",
    "asc"
  );
}

export function useRenewal(id: string | null) {
  const { user } = useAuth();
  return useFirestoreDoc<Renewal>(
    user && id ? `renewal-${id}` : null,
    "renewals",
    id
  );
}

export function useRenewalsByPolicy(policyId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Renewal>(
    user && policyId ? `renewals-policy-${policyId}` : null,
    "renewals",
    policyId ? [{ field: "policy_id", operator: "==", value: policyId }] : undefined,
    "due_date",
    "asc"
  );
}

// ─── SWR hooks ─────────────────────────────────────────────────────

export function useRenewalsDueWithin(days: number) {
  const { user } = useAuth();
  return useSWR<Renewal[]>(
    user ? `renewals-due-${days}` : null,
    () => renewalService.getDueWithinDays(days),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useOverdueRenewals() {
  const { user } = useAuth();
  return useSWR<Renewal[]>(
    user ? "renewals-overdue" : null,
    () => renewalService.getOverdue(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRenewalCalendar(year: number, month: number) {
  const { user } = useAuth();
  return useSWR<Record<string, Renewal[]>>(
    user ? `renewals-calendar-${year}-${month}` : null,
    () => renewalService.getGroupedByMonth(year, month),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRenewalStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "renewal-stats" : null,
    () => renewalService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRenewalCount() {
  const { user } = useAuth();
  return useSWR<number>(
    user ? "renewal-count" : null,
    () => renewalService.count(),
    { refreshInterval: 60000 }
  );
}

export function invalidateRenewals() {
  mutate(
    (key) => typeof key === "string" && key.startsWith("renewal"),
    undefined,
    { revalidate: true }
  );
}
