import useSWR, { mutate } from "swr";
import { campaignService } from "@/lib/firebase/services/campaign.service";
import { archiveService } from "@/lib/firebase/services/archive.service";
import { useAuth } from "@/lib/context/auth-context";

// ---- Campaign Hooks ----

export function useCampaigns() {
  const { user } = useAuth();
  return useSWR(user ? "campaigns-all" : null, () => campaignService.getRecent());
}

export function useCampaignsByStatus(status?: string) {
  return useSWR(
    status ? `campaigns-status-${status}` : null,
    () => campaignService.getByStatus(status as "draft" | "active" | "completed")
  );
}

export function useCampaignStats() {
  const { user } = useAuth();
  return useSWR(user ? "campaigns-stats" : null, () => campaignService.getStats());
}

export function useCampaign(id?: string) {
  return useSWR(
    id ? `campaign-${id}` : null,
    () => campaignService.getById(id!)
  );
}

export function invalidateCampaigns() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("campaign"),
    undefined,
    { revalidate: true }
  );
}

// ---- Archive Hooks ----

export function useArchives() {
  const { user } = useAuth();
  return useSWR(user ? "archives-all" : null, () => archiveService.getAllInactive());
}

export function useArchivedPolicies() {
  const { user } = useAuth();
  return useSWR(user ? "archives-archived" : null, () => archiveService.getArchived());
}

export function useCancelledPolicies() {
  const { user } = useAuth();
  return useSWR(user ? "archives-cancelled" : null, () => archiveService.getCancelled());
}

export function useExpiredPolicies() {
  const { user } = useAuth();
  return useSWR(user ? "archives-expired" : null, () => archiveService.getExpired());
}

export function useArchiveStats() {
  const { user } = useAuth();
  return useSWR(user ? "archives-stats" : null, () => archiveService.getStats());
}

export function invalidateArchives() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("archives"),
    undefined,
    { revalidate: true }
  );
}
