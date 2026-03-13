import useSWR, { mutate } from "swr";
import { campaignService, archiveService } from "@/lib/services/campaign.service";
import { Campaign, Policy } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── Campaign hooks ────────────────────────────────────────────────

export function useCampaigns() {
  const { user } = useAuth();
  return useFirestoreCollection<Campaign>(
    user ? "campaigns" : null,
    "campaigns",
    undefined,
    "createdAt",
    "desc"
  );
}

export function useCampaignsByStatus(status: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<Campaign>(
    user && status ? `campaigns-status-${status}` : null,
    "campaigns",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useCampaign(id: string | null) {
  const { user } = useAuth();
  return useSWR<Campaign | null>(
    user && id ? `campaign-${id}` : null,
    () => (id ? campaignService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

export function useCampaignStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "campaign-stats" : null,
    () => campaignService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function invalidateCampaigns() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("campaign"),
    undefined,
    { revalidate: true }
  );
}

// ─── Archive hooks ─────────────────────────────────────────────────

export function useArchives() {
  const { user } = useAuth();
  return useSWR<Policy[]>(
    user ? "archives" : null,
    () => archiveService.getAll(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useArchivedPolicies() {
  const { user } = useAuth();
  return useSWR<Policy[]>(
    user ? "archives-archived" : null,
    () => archiveService.getByStatus("archived"),
    { revalidateOnFocus: true, refreshInterval: 60000 }
  );
}

export function useCancelledPolicies() {
  const { user } = useAuth();
  return useSWR<Policy[]>(
    user ? "archives-cancelled" : null,
    () => archiveService.getByStatus("cancelled"),
    { revalidateOnFocus: true, refreshInterval: 60000 }
  );
}

export function useExpiredPolicies() {
  const { user } = useAuth();
  return useSWR<Policy[]>(
    user ? "archives-expired" : null,
    () => archiveService.getByStatus("expired"),
    { revalidateOnFocus: true, refreshInterval: 60000 }
  );
}

export function useArchiveStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "archive-stats" : null,
    () => archiveService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function invalidateArchives() {
  mutate(
    (key: string) =>
      typeof key === "string" && (key.startsWith("archive") || key.startsWith("archives")),
    undefined,
    { revalidate: true }
  );
}
