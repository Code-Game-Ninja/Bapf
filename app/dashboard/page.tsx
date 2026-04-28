"use client";

import { motion } from "framer-motion";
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
import { pageTransition, staggerContainer, staggerItem } from "@/lib/helpers/animations";

export default function DashboardPage() {
  const { user: dbUser, role } = useAuth();
  const { settings } = useAppSettings();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: activity, isLoading: activityLoading } = useRecentActivity(8);
  const { data: upcoming } = useUpcomingRenewals();
  const { data: overdue } = useOverdueItems();

  const isAdminOrManager = role === "admin" || role === "manager";

  return (
    <motion.div
      className="max-w-7xl mx-auto"
      initial={pageTransition.initial}
      animate={pageTransition.animate}
      transition={pageTransition.transition}
    >
      <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-6 pb-2">
      {/* Header */}
      <motion.section
        variants={staggerItem}
        className="rounded-[2rem] border border-border bg-card/85 p-6 shadow-[0_14px_30px_rgba(47,62,64,0.05)] backdrop-blur"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Operations Hub</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground font-heading">
              Dashboard
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Welcome back, <span className="font-semibold text-foreground">{dbUser?.name || "User"}</span>{role ? ` - ${role.toUpperCase()}` : ""}
            </p>
            {settings.welcome_message && (
              <p className="mt-1 text-xs text-muted-foreground">{settings.welcome_message}</p>
            )}
          </div>
          {stats && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground">
              <Activity className="h-3.5 w-3.5" />
              <span>{stats.presentToday} present today</span>
            </div>
          )}
        </div>
      </motion.section>

      {/* Stat Cards */}
      <motion.div variants={staggerItem}>
        <StatCardGrid stats={stats} loading={statsLoading} />
      </motion.div>

      {/* Secondary Stats Row (Admin only) */}
      {isAdminOrManager && stats && (
        <motion.div variants={staggerItem} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <MiniStat icon={UserCheck} label="Present Today" value={stats.presentToday} color="text-green-400" />
          <MiniStat icon={UserX} label="On Leave" value={stats.onLeaveToday} color="text-amber-400" />
          <MiniStat icon={Briefcase} label="Commission Earned" value={formatCurrency(stats.totalCommissionEarned)} color="text-blue-400" />
          <MiniStat icon={AlertTriangle} label="Overdue Premiums" value={stats.premiumOverdue} color="text-red-400" />
        </motion.div>
      )}

      {/* Main Grid: Activity + Sidebar */}
      <motion.div variants={staggerItem} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <RecentActivityFeed activity={activity} loading={activityLoading} />

        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-4">
          <motion.div variants={staggerItem}><AttendanceWidget /></motion.div>
          <motion.div variants={staggerItem}><LeadFollowUpWidget /></motion.div>
          <motion.div variants={staggerItem}><LeadsPipelineWidget /></motion.div>
          <motion.div variants={staggerItem}><QuickActionsBar isAdmin={isAdminOrManager} /></motion.div>
          <motion.div variants={staggerItem}><UpcomingRenewalsWidget upcoming={upcoming} /></motion.div>
          <motion.div variants={staggerItem}><OverdueAlerts overdue={overdue} /></motion.div>
        </motion.div>
      </motion.div>
      </motion.div>
    </motion.div>
  );
}