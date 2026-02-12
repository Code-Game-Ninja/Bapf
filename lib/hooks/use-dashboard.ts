import useSWR from "swr";
import { dashboardService } from "@/lib/firebase/services/dashboard.service";
import { useAuth } from "@/lib/context/auth-context";

export function useDashboardStats() {
  const { user } = useAuth();
  return useSWR(user ? "dashboard-stats" : null, () => dashboardService.getStats(), {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
  });
}

export function useRecentActivity(limit = 10) {
  const { user } = useAuth();
  return useSWR(user ? `dashboard-activity-${limit}` : null, () =>
    dashboardService.getRecentActivity(limit)
  );
}

export function useUpcomingRenewals() {
  const { user } = useAuth();
  return useSWR(user ? "dashboard-upcoming-renewals" : null, () =>
    dashboardService.getUpcomingRenewals()
  );
}

export function useOverdueItems() {
  const { user } = useAuth();
  return useSWR(user ? "dashboard-overdue" : null, () =>
    dashboardService.getOverdueItems()
  );
}
