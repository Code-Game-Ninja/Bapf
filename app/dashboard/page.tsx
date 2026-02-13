"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useAuth } from "@/lib/context/auth-context";
import {
  useDashboardStats,
  useRecentActivity,
  useUpcomingRenewals,
  useOverdueItems,
} from "@/lib/hooks/use-dashboard";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FileText,
  Users,
  CalendarClock,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Plus,
  ArrowRight,
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
  UserCheck,
  UserX,
  Briefcase,
  BarChart3,
  Shield,
  RefreshCw,
} from "lucide-react";
import { staggerContainer, staggerItem } from "@/lib/utils/animations";

export default function DashboardPage() {
  const { user: dbUser, role } = useAuth();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: activity, isLoading: activityLoading } = useRecentActivity(8);
  const { data: upcoming } = useUpcomingRenewals();
  const { data: overdue } = useOverdueItems();

  const isAdmin = role === "admin" || role === "manager";

  // ---- Stat Cards Config ----
  const statCards = [
    {
      label: "Active Policies",
      value: stats?.activePolicies ?? "â€”",
      total: stats ? `${stats.totalPolicies} total` : "",
      icon: FileText,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      href: "/dashboard/policies",
    },
    {
      label: "Customers",
      value: stats?.totalCustomers ?? "â€”",
      total: "",
      icon: Users,
      color: "text-green-400",
      bg: "bg-green-500/10",
      href: "/dashboard/customers",
    },
    {
      label: "Pending Renewals",
      value: stats?.pendingRenewals ?? "â€”",
      total: stats?.overdueRenewals ? `${stats.overdueRenewals} overdue` : "",
      icon: CalendarClock,
      color: "text-yellow-400",
      bg: "bg-yellow-500/10",
      href: "/dashboard/renewals",
      alert: (stats?.overdueRenewals ?? 0) > 0,
    },
    {
      label: "Premium Collected",
      value: stats ? `â‚¹${stats.amountCollected.toLocaleString()}` : "â€”",
      total: stats ? `â‚¹${stats.amountPending.toLocaleString()} pending` : "",
      icon: DollarSign,
      color: "text-primary",
      bg: "bg-primary/10",
      href: "/dashboard/premiums",
    },
  ];

  // ---- Quick Actions ----
  const quickActions = [
    { label: "Add Customer", icon: Users, href: "/dashboard/customers", color: "text-green-400" },
    { label: "New Policy", icon: FileText, href: "/dashboard/policies", color: "text-blue-400" },
    { label: "Record Premium", icon: DollarSign, href: "/dashboard/premiums", color: "text-primary" },
    { label: "View Reports", icon: BarChart3, href: "/dashboard/reports", color: "text-purple-400" },
  ];

  if (isAdmin) {
    quickActions.push(
      { label: "Audit Logs", icon: Shield, href: "/dashboard/audit-logs", color: "text-amber-400" }
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Dashboard
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Welcome back,{" "}
            <span className="text-primary font-semibold">
              {dbUser?.name}
            </span>{" "}
            â€” {role?.toUpperCase()}
          </p>
        </div>
        {stats && (
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            <span>
              {stats.presentToday} present today
            </span>
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <motion.div key={item.label} variants={staggerItem}>
              <Link href={item.href}>
                <Card
                  className={`bg-card-elevated border-border-strong hover:border-primary/30 transition-colors cursor-pointer ${
                    item.alert ? "ring-1 ring-amber-500/30" : ""
                  }`}
                >
                  <CardContent className="pt-5 pb-4 px-5">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-[family-name:var(--font-cabin)]">
                        {item.label}
                      </p>
                      <div
                        className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center`}
                      >
                        <Icon className={`w-4 h-4 ${item.color}`} />
                      </div>
                    </div>
                    {statsLoading ? (
                      <Skeleton className="h-9 w-20 bg-skeleton" />
                    ) : (
                      <>
                        <p className="text-3xl font-bold text-foreground">
                          {item.value}
                        </p>
                        {item.total && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {item.total}
                          </p>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Secondary Stats Row (Admin only) */}
      {isAdmin && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat
            icon={UserCheck}
            label="Present Today"
            value={stats.presentToday}
            color="text-green-400"
          />
          <MiniStat
            icon={UserX}
            label="On Leave"
            value={stats.onLeaveToday}
            color="text-amber-400"
          />
          <MiniStat
            icon={Briefcase}
            label="Commission Earned"
            value={`â‚¹${stats.totalCommissionEarned.toLocaleString()}`}
            color="text-blue-400"
          />
          <MiniStat
            icon={AlertTriangle}
            label="Overdue Premiums"
            value={stats.premiumOverdue}
            color="text-red-400"
          />
        </div>
      )}

      {/* Main Grid: Activity + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Activity */}
        <Card className="lg:col-span-2 bg-card-elevated border-border-strong">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider">
                Recent Activity
              </CardTitle>
              <Link href="/dashboard/audit-logs">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground text-xs">
                  View All <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {activityLoading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-8 w-8 rounded-lg bg-skeleton" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4 bg-skeleton" />
                      <Skeleton className="h-3 w-1/2 bg-skeleton" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !activity || activity.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="h-8 w-8 mx-auto text-skeleton mb-2" />
                <p className="text-muted-foreground text-sm">
                  Activity feed will populate as you use the system
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {activity.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 py-2.5 px-2 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="h-8 w-8 rounded-lg bg-background flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ActivityIcon type={item.icon} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {item.description}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {formatTimeAgo(item.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-2">
              <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider">
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link key={action.label} href={action.href}>
                    <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors text-left">
                      <Icon className={`w-4 h-4 ${action.color}`} />
                      {action.label}
                    </button>
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          {/* Upcoming Renewals */}
          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider">
                  Upcoming Renewals
                </CardTitle>
                <Badge variant="outline" className="border-amber-500/40 text-amber-400 text-xs">
                  {upcoming?.length ?? 0} this week
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {!upcoming || upcoming.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">
                  No renewals due this week
                </p>
              ) : (
                <div className="space-y-2">
                  {upcoming.slice(0, 5).map((r) => (
                    <Link
                      key={r.id}
                      href={`/dashboard/renewals/${r.id}`}
                      className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-foreground truncate">
                          {r.customer_name}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono">
                          {r.policy_number}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <p className="text-xs text-amber-400">
                          {r.due_date?.toDate().toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                    </Link>
                  ))}
                  {upcoming.length > 5 && (
                    <Link href="/dashboard/renewals">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-muted-foreground hover:text-foreground text-xs"
                      >
                        +{upcoming.length - 5} more
                        <ArrowRight className="h-3 w-3 ml-1" />
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Overdue Alerts */}
          {overdue &&
            (overdue.overdueRenewals.length > 0 ||
              overdue.overduePremiums.length > 0) && (
              <Card className="bg-card-elevated border-red-500/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-red-400 text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Overdue Alerts
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {overdue.overdueRenewals.length > 0 && (
                    <Link href="/dashboard/renewals">
                      <div className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted transition-colors">
                        <div className="flex items-center gap-2">
                          <RefreshCw className="h-3.5 w-3.5 text-red-400" />
                          <span className="text-sm text-foreground">
                            Overdue Renewals
                          </span>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-red-500/40 text-red-400"
                        >
                          {overdue.overdueRenewals.length}
                        </Badge>
                      </div>
                    </Link>
                  )}
                  {overdue.overduePremiums.length > 0 && (
                    <Link href="/dashboard/premiums">
                      <div className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted transition-colors">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-3.5 w-3.5 text-red-400" />
                          <span className="text-sm text-foreground">
                            Overdue Premiums
                          </span>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-red-500/40 text-red-400"
                        >
                          {overdue.overduePremiums.length}
                        </Badge>
                      </div>
                    </Link>
                  )}
                </CardContent>
              </Card>
            )}
        </div>
      </div>
    </div>
  );
}

// ---- Mini Stat Component ----

function MiniStat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardContent className="pt-3 pb-2.5 px-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className={`h-3.5 w-3.5 ${color}`} />
          <span className="text-xs">{label}</span>
        </div>
        <p className="text-lg font-bold text-foreground mt-0.5">{value}</p>
      </CardContent>
    </Card>
  );
}

// ---- Activity Icon ----

function ActivityIcon({ type }: { type: string }) {
  switch (type) {
    case "plus":
      return <Plus className="h-3.5 w-3.5 text-green-400" />;
    case "pencil":
      return <TrendingUp className="h-3.5 w-3.5 text-blue-400" />;
    case "trash":
      return <XCircle className="h-3.5 w-3.5 text-red-400" />;
    case "log-in":
      return <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />;
    case "log-out":
      return <Clock className="h-3.5 w-3.5 text-amber-400" />;
    default:
      return <Activity className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

// ---- Time Ago Helper ----

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
