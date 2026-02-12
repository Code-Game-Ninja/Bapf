import useSWR, { mutate } from "swr";
import { campaignService } from "@/lib/firebase/services/campaign.service";
import { archiveService } from "@/lib/firebase/services/archive.service";

// ---- Campaign Hooks ----

export function useCampaigns() {
  return useSWR("campaigns-all", () => campaignService.getRecent());
}

export function useCampaignsByStatus(status?: string) {
  return useSWR(
    status ? `campaigns-status-${status}` : null,
    () => campaignService.getByStatus(status as "draft" | "active" | "completed")
  );
}

export function useCampaignStats() {
  return useSWR("campaigns-stats", () => campaignService.getStats());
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
  return useSWR("archives-all", () => archiveService.getAllInactive());
}

export function useArchivedPolicies() {
  return useSWR("archives-archived", () => archiveService.getArchived());
}

export function useCancelledPolicies() {
  return useSWR("archives-cancelled", () => archiveService.getCancelled());
}

export function useExpiredPolicies() {
  return useSWR("archives-expired", () => archiveService.getExpired());
}

export function useArchiveStats() {
  return useSWR("archives-stats", () => archiveService.getStats());
}

export function invalidateArchives() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("archives"),
    undefined,
    { revalidate: true }
  );
}
