"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, DollarSign } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface OverdueData {
  overdueRenewals: { id: string }[];
  overduePremiums: { id: string }[];
}

interface OverdueAlertsProps {
  overdue: OverdueData | undefined;
}

export function OverdueAlerts({ overdue }: OverdueAlertsProps) {
  if (
    !overdue ||
    (overdue.overdueRenewals.length === 0 && overdue.overduePremiums.length === 0)
  ) {
    return null;
  }

  return (
    <Card className="border border-orange-500/30 bg-orange-500/8 shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold tracking-tight text-orange-700 dark:text-orange-300">
          <AlertTriangle className="h-4 w-4" />
          Overdue Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {overdue.overdueRenewals.length > 0 && (
          <Link href="/dashboard/renewals">
            <div className="flex items-center justify-between rounded-xl border border-orange-500/25 bg-background/70 px-2.5 py-2 transition-colors hover:bg-background">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5 text-orange-700 dark:text-orange-300" />
                <span className="text-sm text-foreground">
                  Overdue Renewals
                </span>
              </div>
              <Badge variant="outline" className="border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300">
                {overdue.overdueRenewals.length}
              </Badge>
            </div>
          </Link>
        )}
        {overdue.overduePremiums.length > 0 && (
          <Link href="/dashboard/premiums">
            <div className="flex items-center justify-between rounded-xl border border-orange-500/25 bg-background/70 px-2.5 py-2 transition-colors hover:bg-background">
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-orange-700 dark:text-orange-300" />
                <span className="text-sm text-foreground">
                  Overdue Premiums
                </span>
              </div>
              <Badge variant="outline" className="border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300">
                {overdue.overduePremiums.length}
              </Badge>
            </div>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
