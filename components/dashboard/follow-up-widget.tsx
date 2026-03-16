"use client";

import { useRouter } from "next/navigation";
import { CalendarClock, AlertTriangle, ChevronRight } from "lucide-react";
import { format } from "date-fns";

import { useAuth } from "@/lib/context/auth-context";
import { useTodayFollowUps, useOverdueFollowUps } from "@/lib/hooks/use-leads";
import { Skeleton } from "@/components/ui/skeleton";

export function LeadFollowUpWidget() {
  const router = useRouter();
  const { user, role } = useAuth();
  const userId = role === "employee" ? user?.id : undefined;
  const { data: todayFollowUps, isLoading: todayLoading } = useTodayFollowUps(userId);
  const { data: overdueFollowUps, isLoading: overdueLoading } = useOverdueFollowUps(userId);

  const isLoading = todayLoading || overdueLoading;
  const todayCount = todayFollowUps?.length ?? 0;
  const overdueCount = overdueFollowUps?.length ?? 0;

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-xl p-4">
        <Skeleton className="h-5 w-40 mb-3" />
        <Skeleton className="h-10 w-full mb-2" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (todayCount === 0 && overdueCount === 0) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <h3 className="font-cabin font-bold uppercase tracking-wider text-sm text-foreground mb-3 flex items-center gap-2">
        <CalendarClock className="w-4 h-4 text-primary" />
        Lead Follow-Ups
      </h3>

      <div className="space-y-2">
        {/* Overdue */}
        {overdueCount > 0 && (
          <button
            onClick={() => router.push("/dashboard/sales-leads")}
            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-red-500">
                  {overdueCount} Overdue
                </p>
                <p className="text-xs text-muted-foreground">
                  {overdueFollowUps?.slice(0, 2).map((l) => l.customer_name).join(", ")}
                  {overdueCount > 2 ? ` +${overdueCount - 2} more` : ""}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-red-500 flex-shrink-0" />
          </button>
        )}

        {/* Today */}
        {todayCount > 0 && (
          <button
            onClick={() => router.push("/dashboard/sales-leads")}
            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-500">
                  {todayCount} Due Today
                </p>
                <p className="text-xs text-muted-foreground">
                  {todayFollowUps?.slice(0, 2).map((l) => l.customer_name).join(", ")}
                  {todayCount > 2 ? ` +${todayCount - 2} more` : ""}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-500 flex-shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}
