import useSWR, { mutate } from "swr";
import { campaignService } from "@/lib/firebase/services/campaign.service";
import { archiveService } from "@/lib/firebase/services/archive.service";
import { Policy, Campaign } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Campaign: Real-time hooks (onSnapshot) ────────────────────────

/**
 * Real-time: all campaigns
 */
export function useCampaigns() {
  const { user } = useAuth();
  return useFirestoreCollection<Campaign>(
    user ? "campaigns-all" : null,
    "campaigns",
    undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: campaigns by status
 */
/**
 * Real-time: campaigns by status
 */
export function useCampaignsByStatus(status?: string) {
  const { user } = useAuth();
  return useFirestoreCollection<Campaign>(
    user && status ? `campaigns-status-${status}` : null,
    "campaigns",
    status ? [{ field: "status", operator: "==" as const, value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single campaign by ID
 */
export function useCampaign(id?: string) {
  const { user } = useAuth();
  return useFirestoreDoc<Campaign>(
    user && id ? `campaign-${id}` : null,
    "campaigns",
    id || null
  );
}

// ─── Campaign: SWR polling hooks ───────────────────────────────────

/**
 * SWR hook: Campaign stats
 */
export function useCampaignStats() {
  const { user } = useAuth();
  return useSWR(user ? "campaigns-stats" : null, () => campaignService.getStats(), {
    revalidateOnFocus: false,
    refreshInterval: 60000,
  });
}

export function invalidateCampaigns() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("campaign"),
    undefined,
    { revalidate: true }
  );
}

// ─── Archive: Real-time hooks (onSnapshot) ─────────────────────────

/**
 * Real-time: all inactive policies (archived + cancelled + expired)
 */
export function useArchives() {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user ? "archives-all" : null,
    "policies",
    [{ field: "status", operator: "in", value: ["archived", "cancelled", "expired"] }],
    "updatedAt",
    "desc"
  );
}

/**
 * Real-time: archived policies
 */
export function useArchivedPolicies() {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user ? "archives-archived" : null,
    "policies",
    [{ field: "status", operator: "==", value: "archived" }],
    "updatedAt",
    "desc"
  );
}

/**
 * Real-time: cancelled policies
 */
export function useCancelledPolicies() {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user ? "archives-cancelled" : null,
    "policies",
    [{ field: "status", operator: "==", value: "cancelled" }],
    "updatedAt",
    "desc"
  );
}

/**
 * Real-time: expired policies
 */
export function useExpiredPolicies() {
  const { user } = useAuth();
  return useFirestoreCollection<Policy>(
    user ? "archives-expired" : null,
    "policies",
    [{ field: "status", operator: "==", value: "expired" }],
    "updatedAt",
    "desc"
  );
}

// ─── Archive: SWR polling hooks ────────────────────────────────────

/**
 * SWR hook: Archive stats
 */
export function useArchiveStats() {
  const { user } = useAuth();
  return useSWR(user ? "archives-stats" : null, () => archiveService.getStats(), {
    revalidateOnFocus: false,
    refreshInterval: 60000,
  });
}

export function invalidateArchives() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("archives"),
    undefined,
    { revalidate: true }
  );
}
