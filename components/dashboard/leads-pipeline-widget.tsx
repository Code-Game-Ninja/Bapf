"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, TrendingUp, Users, ChevronRight } from "lucide-react";

import { useAuth } from "@/lib/context/auth-context";
import { useLeads } from "@/lib/hooks/use-leads";
import { formatCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { LEAD_STATUS_OPTIONS } from "@/lib/validations/lead";

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500",
  contacted: "bg-sky-500",
  follow_up: "bg-amber-500",
  interested: "bg-purple-500",
  meeting_done: "bg-indigo-500",
  proposal_sent: "bg-cyan-500",
  negotiation: "bg-orange-500",
  not_interested: "bg-gray-400",
  converted: "bg-emerald-500",
  lost: "bg-red-500",
};

export function LeadsPipelineWidget() {
  const router = useRouter();
  const { user, role } = useAuth();
  const isAdmin = role === "admin" || role === "manager";
  const { data: leads, isLoading } = useLeads();

  const stats = useMemo(() => {
    if (!leads) return null;

    const activeLeads = leads.filter(
      (l) => l.status !== "converted" && l.status !== "lost" && l.status !== "not_interested"
    );

    const pipelineValue = activeLeads.reduce((sum, l) => sum + (l.estimated_value ?? 0), 0);

    const byStatus: Record<string, number> = {};
    for (const l of leads) {
      byStatus[l.status] = (byStatus[l.status] ?? 0) + 1;
    }

    const bySalesperson: Record<string, { name: string; count: number }> = {};
    for (const l of activeLeads) {
      const key = l.assigned_to;
      if (!bySalesperson[key]) {
        bySalesperson[key] = { name: l.assigned_to_name || "Unknown", count: 0 };
      }
      bySalesperson[key].count++;
    }
    const topSalespersons = Object.values(bySalesperson)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const convertedCount = byStatus["converted"] ?? 0;
    const lostCount = byStatus["lost"] ?? 0;
    const totalClosed = convertedCount + lostCount;
    const conversionRate = totalClosed > 0 ? Math.round((convertedCount / totalClosed) * 100) : 0;

    return {
      total: leads.length,
      active: activeLeads.length,
      pipelineValue,
      byStatus,
      topSalespersons,
      convertedCount,
      lostCount,
      conversionRate,
    };
  }, [leads]);

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-xl p-4">
        <Skeleton className="h-5 w-40 mb-3" />
        <Skeleton className="h-16 w-full mb-2" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!stats || stats.total === 0) return null;

  const maxStatus = Math.max(...Object.values(stats.byStatus), 1);

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <button
        onClick={() => router.push("/dashboard/sales-leads")}
        className="w-full flex items-center justify-between mb-4"
      >
        <h3 className="font-cabin font-bold uppercase tracking-wider text-sm text-foreground flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary" />
          Lead Pipeline
        </h3>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </button>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="text-center">
          <p className="text-lg font-bold text-foreground">{stats.active}</p>
          <p className="text-xs text-muted-foreground">Active</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-emerald-500">{stats.conversionRate}%</p>
          <p className="text-xs text-muted-foreground">Won Rate</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-primary">{formatCurrency(stats.pipelineValue)}</p>
          <p className="text-xs text-muted-foreground">Pipeline</p>
        </div>
      </div>

      {/* Status distribution */}
      <div className="space-y-1.5 mb-4">
        {LEAD_STATUS_OPTIONS.filter((s) => (stats.byStatus[s.value] ?? 0) > 0).map((s) => {
          const count = stats.byStatus[s.value] ?? 0;
          const pct = (count / maxStatus) * 100;
          return (
            <div key={s.value} className="flex items-center gap-2 text-xs">
              <span className="w-[80px] text-muted-foreground truncate">{s.label}</span>
              <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${STATUS_COLORS[s.value] || "bg-gray-400"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-6 text-right font-mono text-foreground">{count}</span>
            </div>
          );
        })}
      </div>

      {/* Top salespersons (admin/manager only) */}
      {isAdmin && stats.topSalespersons.length > 0 && (
        <>
          <h4 className="font-cabin font-bold uppercase tracking-wider text-xs text-muted-foreground flex items-center gap-1.5 mb-2">
            <Users className="w-3.5 h-3.5" /> Top Salespersons
          </h4>
          <div className="space-y-1">
            {stats.topSalespersons.map((sp, i) => (
              <div key={i} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-md bg-muted/40">
                <span className="text-foreground truncate">{sp.name}</span>
                <span className="text-primary font-mono font-bold">{sp.count}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
