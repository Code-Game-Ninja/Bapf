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
    <div className="max-w-7xl mx-auto space-y-6 pb-2">
      {/* Header */}
      <section className="rounded-[2rem] border border-[#e5d7c6] bg-white/85 p-6 shadow-[0_14px_30px_rgba(47,62,64,0.05)] backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#798478]">Operations Hub</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#2f3e40] font-(family-name:--font-cabin)">
              Dashboard
            </h1>
            <p className="mt-2 text-sm text-[#627579]">
              {settings.welcome_message || (
                <>
                  Welcome back, <span className="font-semibold text-[#2f3e40]">{dbUser?.name}</span> - {role?.toUpperCase()}
                </>
              )}
            </p>
          </div>
          {stats && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#e3d5c4] bg-[#f7f2ea] px-3 py-2 text-xs font-semibold text-[#627579]">
              <Activity className="h-3.5 w-3.5" />
              <span>{stats.presentToday} present today</span>
            </div>
          )}
        </div>
      </section>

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