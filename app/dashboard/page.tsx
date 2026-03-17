"use client";

import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import {
  useDashboardStats,
  useRecentActivity,
  useUpcomingRenewals,
  useOverdueItems,
} from "@/lib/hooks/use-dashboard";
import { Activity, UserCheck, UserX, Briefcase, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

import { StatCardGrid } from "@/components/dashboard/stat-card-grid";
import { RecentActivityFeed } from "@/components/dashboard/recent-activity-feed";
import { QuickActionsBar } from "@/components/dashboard/quick-actions-bar";
import { UpcomingRenewalsWidget } from "@/components/dashboard/upcoming-renewals-widget";
import { OverdueAlerts } from "@/components/dashboard/overdue-alerts";
import { MiniStat } from "@/components/dashboard/mini-stat";
import { AttendanceWidget } from "@/components/dashboard/attendance-widget";
import { LeadFollowUpWidget } from "@/components/dashboard/follow-up-widget";
import { LeadsPipelineWidget } from "@/components/dashboard/leads-pipeline-widget";

export default function DashboardPage() {
  const { user: dbUser, role } = useAuth();
  const { settings } = useAppSettings();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: activity, isLoading: activityLoading } = useRecentActivity(8);
  const { data: upcoming } = useUpcomingRenewals();
  const { data: overdue } = useOverdueItems();

  const isAdminOrManager = role === "admin" || role === "manager";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Dashboard
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {settings.welcome_message || (
              <>
                Welcome back,{" "}
                <span className="text-primary font-semibold">
                  {dbUser?.name}
                </span>{" "}
                &#x2014; {role?.toUpperCase()}
              </>
            )}
          </p>
        </div>
        {stats && (
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            <span>{stats.presentToday} present today</span>
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <StatCardGrid stats={stats} loading={statsLoading} />

      {/* Secondary Stats Row (Admin only) */}
      {isAdminOrManager && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat icon={UserCheck} label="Present Today" value={stats.presentToday} color="text-green-400" />
          <MiniStat icon={UserX} label="On Leave" value={stats.onLeaveToday} color="text-amber-400" />
          <MiniStat icon={Briefcase} label="Commission Earned" value={formatCurrency(stats.totalCommissionEarned)} color="text-blue-400" />
          <MiniStat icon={AlertTriangle} label="Overdue Premiums" value={stats.premiumOverdue} color="text-red-400" />
        </div>
      )}

      {/* Main Grid: Activity + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <RecentActivityFeed activity={activity} loading={activityLoading} />

        <div className="space-y-4">
          <AttendanceWidget />
          <LeadFollowUpWidget />
          <LeadsPipelineWidget />
          <QuickActionsBar isAdmin={isAdminOrManager} />
          <UpcomingRenewalsWidget upcoming={upcoming} />
          <OverdueAlerts overdue={overdue} />
        </div>
      </div>
    </div>
  );
}