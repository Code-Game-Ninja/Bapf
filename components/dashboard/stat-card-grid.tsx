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
  color: string;
  bg: string;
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
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      href: "/dashboard/policies",
    },
    {
      label: "Customers",
      value: stats?.totalCustomers ?? "—",
      total: "",
      icon: Users,
      color: "text-green-400",
      bg: "bg-green-500/10",
      href: "/dashboard/customers",
    },
    {
      label: "Active Leads",
      value: stats?.activeLeads ?? "—",
      total: "",
      icon: Target,
      color: "text-orange-400",
      bg: "bg-orange-500/10",
      href: "/dashboard/sales-leads",
    },
    {
      label: "Pending Renewals",
      value: stats?.pendingRenewals ?? "—",
      total: stats?.overdueRenewals ? `${stats.overdueRenewals} overdue` : "",
      icon: CalendarClock,
      color: "text-yellow-400",
      bg: "bg-yellow-500/10",
      href: "/dashboard/renewals",
      alert: (stats?.overdueRenewals ?? 0) > 0,
    },
    {
      label: "Premium Collected",
      value: stats ? `₹${stats.amountCollected.toLocaleString()}` : "—",
      total: stats ? `₹${stats.amountPending.toLocaleString()} pending` : "",
      icon: DollarSign,
      color: "text-primary",
      bg: "bg-primary/10",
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
                  {loading ? (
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
  );
}
