import useSWR from "swr";
import { dashboardService } from "@/lib/firebase/services/dashboard.service";

export function useDashboardStats() {
  return useSWR("dashboard-stats", () => dashboardService.getStats(), {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
  });
}

export function useRecentActivity(limit = 10) {
  return useSWR(`dashboard-activity-${limit}`, () =>
    dashboardService.getRecentActivity(limit)
  );
}

export function useUpcomingRenewals() {
  return useSWR("dashboard-upcoming-renewals", () =>
    dashboardService.getUpcomingRenewals()
  );
}

export function useOverdueItems() {
  return useSWR("dashboard-overdue", () =>
    dashboardService.getOverdueItems()
  );
}
