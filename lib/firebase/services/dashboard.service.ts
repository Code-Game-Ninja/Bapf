import { policyService } from "./policy.service";
import { customerService } from "./customer.service";
import { renewalService } from "./renewal.service";
import { premiumService } from "./premium.service";
import { commissionService } from "./commission.service";
import { attendanceService } from "./attendance.service";
import { auditLogService } from "./audit-log.service";

export interface DashboardStats {
  // Counts
  totalPolicies: number;
  activePolicies: number;
  totalCustomers: number;
  activeCustomers: number;

  // Renewals
  pendingRenewals: number;
  overdueRenewals: number;
  renewedThisMonth: number;

  // Premiums
  premiumCollected: number;
  premiumPending: number;
  premiumOverdue: number;
  amountCollected: number;
  amountPending: number;

  // Attendance
  presentToday: number;
  absentToday: number;
  onLeaveToday: number;

  // Commissions
  totalCommissionEarned: number;
  pendingCommission: number;
}

export interface RecentActivity {
  id: string;
  type: "policy" | "customer" | "renewal" | "premium" | "audit";
  title: string;
  description: string;
  timestamp: Date;
  icon: string;
}

class DashboardService {
  /**
   * Get headline stats for the dashboard
   */
  async getStats(): Promise<DashboardStats> {
    const [
      allPolicies,
      allCustomers,
      renewalStats,
      premiumStats,
      attendanceStats,
      commissionStats,
    ] = await Promise.all([
      policyService.getAll([], "createdAt", "desc"),
      customerService.getAll([], "name", "asc"),
      renewalService.getStats(),
      premiumService.getStats(),
      attendanceService.getTodayStats(),
      commissionService.getStats(),
    ]);

    const activePolicies = allPolicies.filter((p) => p.status === "active").length;

    return {
      totalPolicies: allPolicies.length,
      activePolicies,
      totalCustomers: allCustomers.length,
      activeCustomers: allCustomers.length,

      pendingRenewals: renewalStats.totalDue,
      overdueRenewals: renewalStats.overdue,
      renewedThisMonth: renewalStats.renewed,

      premiumCollected: premiumStats.totalCollected,
      premiumPending: premiumStats.totalPending,
      premiumOverdue: premiumStats.totalOverdue,
      amountCollected: premiumStats.amountCollected,
      amountPending: premiumStats.amountPending,

      presentToday: attendanceStats.present,
      absentToday: attendanceStats.absent,
      onLeaveToday: attendanceStats.leave,

      totalCommissionEarned: commissionStats.amountPaid,
      pendingCommission: commissionStats.amountPending,
    };
  }

  /**
   * Get recent activity from audit logs
   */
  async getRecentActivity(limit = 10): Promise<RecentActivity[]> {
    const logs = await auditLogService.getRecent(limit);

    return logs.map((log) => ({
      id: log.id,
      type: this.mapModuleToType(log.module),
      title: `${log.action.replace("_", " ")} — ${log.module}`,
      description: log.details || `${log.user_name || "System"} performed ${log.action}`,
      timestamp: log.createdAt?.toDate() || new Date(),
      icon: this.mapActionToIcon(log.action),
    }));
  }

  /**
   * Get upcoming renewals (next 7 days)
   */
  async getUpcomingRenewals() {
    const all = await renewalService.getAll([], "due_date", "asc");
    const now = new Date();
    const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    return all.filter((r) => {
      if (r.status === "renewed" || r.status === "lost") return false;
      const due = r.due_date?.toDate();
      return due && due >= now && due <= weekFromNow;
    });
  }

  /**
   * Get overdue items summary
   */
  async getOverdueItems() {
    const [renewals, premiums] = await Promise.all([
      renewalService.getAll([], "due_date", "asc"),
      premiumService.getAll([], "createdAt", "desc"),
    ]);

    const now = new Date();

    const overdueRenewals = renewals.filter((r) => {
      if (r.status === "renewed" || r.status === "lost") return false;
      const due = r.due_date?.toDate();
      return due && due < now;
    });

    const overduePremiums = premiums.filter((p) => p.status === "overdue");

    return { overdueRenewals, overduePremiums };
  }

  // ---- Helpers ----

  private mapModuleToType(module: string): RecentActivity["type"] {
    switch (module) {
      case "policies":
        return "policy";
      case "customers":
        return "customer";
      case "renewals":
        return "renewal";
      case "premiums":
        return "premium";
      default:
        return "audit";
    }
  }

  private mapActionToIcon(action: string): string {
    switch (action) {
      case "create":
        return "plus";
      case "update":
        return "pencil";
      case "delete":
        return "trash";
      case "login":
        return "log-in";
      case "logout":
        return "log-out";
      default:
        return "activity";
    }
  }
}

export const dashboardService = new DashboardService();
