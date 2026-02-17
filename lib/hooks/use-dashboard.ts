import useSWR from "swr";
import { dashboardService } from "@/lib/mock/services";
import { useAuth } from "@/lib/context/auth-context";

export function useDashboardStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "dashboard-stats" : null,
    () => dashboardService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRecentActivity(limit?: number) {
  const { user } = useAuth();
  return useSWR(
    user ? "dashboard-recent-activity" : null,
    () => dashboardService.getRecentActivity(limit),
    { revalidateOnFocus: false, refreshInterval: 30000 }
  );
}

export function useUpcomingRenewals() {
  const { user } = useAuth();
  return useSWR(
    user ? "dashboard-upcoming-renewals" : null,
    () => dashboardService.getUpcomingRenewals(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useOverdueItems() {
  const { user } = useAuth();
  return useSWR(
    user ? "dashboard-overdue-items" : null,
    () => dashboardService.getOverdueItems(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}
