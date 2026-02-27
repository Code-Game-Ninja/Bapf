import useSWR from "swr";
import { dashboardService } from "@/lib/services/dashboard.service";
import { useAuth } from "@/lib/context/auth-context";

export function useDashboardStats() {
  const { user, role } = useAuth();
  return useSWR(
    user ? `dashboard-stats-${role}` : null,
    () => dashboardService.getStats(role),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRecentActivity(limit?: number) {
  const { user, role } = useAuth();
  return useSWR(
    user && (role === "admin" || role === "manager") ? "dashboard-recent-activity" : null,
    () => dashboardService.getRecentActivity(limit, role),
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
  const { user, role } = useAuth();
  return useSWR(
    user ? `dashboard-overdue-items-${role}` : null,
    () => dashboardService.getOverdueItems(role),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}
