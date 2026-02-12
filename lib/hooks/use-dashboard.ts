import useSWR from "swr";
import { dashboardService } from "@/lib/firebase/services/dashboard.service";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Dashboard summary stats (aggregated from multiple services)
 */
/**
 * SWR hook: Dashboard summary stats (aggregated from multiple services)
 */
export function useDashboardStats() {
  const { user } = useAuth();
  return useSWR(user ? `dashboard-stats-${user.uid}` : null, () => dashboardService.getStats(), {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
    refreshInterval: 60000,
  });
}

/**
 * SWR hook: Recent activity feed
 */
export function useRecentActivity(limit = 10) {
  const { user } = useAuth();
  return useSWR(user ? `dashboard-activity-${user.uid}-${limit}` : null, () =>
    dashboardService.getRecentActivity(limit), {
    revalidateOnFocus: false,
    refreshInterval: 30000,
  });
}

/**
 * SWR hook: Upcoming renewals for dashboard widget
 */
export function useUpcomingRenewals() {
  const { user } = useAuth();
  return useSWR(user ? `dashboard-upcoming-renewals-${user.uid}` : null, () =>
    dashboardService.getUpcomingRenewals(), {
    revalidateOnFocus: false,
    refreshInterval: 60000,
  });
}

/**
 * SWR hook: Overdue items for dashboard widget
 */
export function useOverdueItems() {
  const { user } = useAuth();
  return useSWR(user ? `dashboard-overdue-${user.uid}` : null, () =>
    dashboardService.getOverdueItems(), {
    revalidateOnFocus: false,
    refreshInterval: 60000,
  });
}
