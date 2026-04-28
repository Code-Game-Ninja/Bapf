"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  FileText,
  Users,
  CalendarClock,
  DollarSign,
  Target,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";

interface StatItem {
  label: string;
  value: string | number;
  total: string;
  icon: React.ElementType;
  iconClass: string;
  chipClass: string;
  accentClass?: string;
  href: string;
  alert?: boolean;
}

interface StatCardGridProps {
  stats: {
    activePolicies: number;
    totalPolicies: number;
    totalCustomers: number;
    activeLeads: number;
    pendingRenewals: number;
    overdueRenewals: number;
    amountCollected: number;
    amountPending: number;
  } | undefined;
  loading: boolean;
}

export function StatCardGrid({ stats, loading }: StatCardGridProps) {
  const statCards: StatItem[] = [
    {
      label: "Active Policies",
      value: stats?.activePolicies ?? "—",
      total: stats ? `${stats.totalPolicies} total` : "",
      icon: FileText,
      iconClass: "text-sky-700 dark:text-sky-300",
      chipClass: "border-sky-500/35 bg-sky-500/10",
      href: "/dashboard/policies",
    },
    {
      label: "Customers",
      value: stats?.totalCustomers ?? "—",
      total: "",
      icon: Users,
      iconClass: "text-emerald-700 dark:text-emerald-300",
      chipClass: "border-emerald-500/35 bg-emerald-500/10",
      href: "/dashboard/customers",
    },
    {
      label: "Active Leads",
      value: stats?.activeLeads ?? "—",
      total: "",
      icon: Target,
      iconClass: "text-amber-700 dark:text-amber-300",
      chipClass: "border-amber-500/40 bg-amber-500/10",
      href: "/dashboard/sales-leads",
    },
    {
      label: "Pending Renewals",
      value: stats?.pendingRenewals ?? "—",
      total: stats?.overdueRenewals ? `${stats.overdueRenewals} overdue` : "",
      icon: CalendarClock,
      iconClass: "text-orange-700 dark:text-orange-300",
      chipClass: "border-orange-500/40 bg-orange-500/10",
      accentClass: (stats?.overdueRenewals ?? 0) > 0 ? "text-orange-700 dark:text-orange-300" : undefined,
      href: "/dashboard/renewals",
      alert: (stats?.overdueRenewals ?? 0) > 0,
    },
    {
      label: "Premium Collected",
      value: stats ? `₹${stats.amountCollected.toLocaleString()}` : "—",
      total: stats ? `₹${stats.amountPending.toLocaleString()} pending` : "",
      icon: DollarSign,
      iconClass: "text-primary",
      chipClass: "border-primary/30 bg-primary/10",
      href: "/dashboard/premiums",
    },
  ];

  return (
    <motion.div
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
    >
      {statCards.map((item) => {
        const Icon = item.icon;
        return (
          <motion.div key={item.label} variants={staggerItem}>
            <Link href={item.href}>
              <Card
                className={`group relative h-full overflow-hidden border border-border/70 bg-card shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md ${
                  item.alert ? "ring-1 ring-amber-500/30" : ""
                }`}
              >
                <div className="absolute inset-x-0 top-0 h-0.75 bg-linear-to-r from-primary/45 via-accent/70 to-primary/35" />
                <CardContent className="flex h-full flex-col px-4 pb-4 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                      {item.label}
                    </p>
                    <div
                      className={`h-9 w-9 rounded-xl border ${item.chipClass} flex items-center justify-center shadow-inner`}
                    >
                      <Icon className={`h-4 w-4 ${item.iconClass}`} />
                    </div>
                  </div>
                  {loading ? (
                    <>
                      <Skeleton className="h-9 w-20 bg-skeleton" />
                      <Skeleton className="mt-1 h-4 w-24 bg-skeleton" />
                    </>
                  ) : (
                    <>
                      <p className="text-3xl font-semibold tracking-tight text-foreground">
                        {item.value}
                      </p>
                      <p className={`mt-1 min-h-4 text-xs ${item.accentClass ?? "text-muted-foreground"}`}>
                        {item.total || "\u00a0"}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
