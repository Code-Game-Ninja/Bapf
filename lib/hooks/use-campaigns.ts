import useSWR, { mutate } from "swr";
import { campaignService, archiveService } from "@/lib/mock/services";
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
  return useFirestoreCollection<Campaign>(
    status ? `campaigns-status-${status}` : null,
    "campaigns",
    status ? [{ field: "status", operator: "==", value: status }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useCampaign(id: string | null) {
  return useSWR<Campaign | null>(
    id ? `campaign-${id}` : null,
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
  return useSWR<Policy[]>(
    "archives-archived",
    () => archiveService.getByStatus("archived"),
    { revalidateOnFocus: false }
  );
}

export function useCancelledPolicies() {
  return useSWR<Policy[]>(
    "archives-cancelled",
    () => archiveService.getByStatus("cancelled"),
    { revalidateOnFocus: false }
  );
}

export function useExpiredPolicies() {
  return useSWR<Policy[]>(
    "archives-expired",
    () => archiveService.getByStatus("expired"),
    { revalidateOnFocus: false }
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
