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
              <Badge variant="outline" className="border-red-500/40 text-red-400">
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
              <Badge variant="outline" className="border-red-500/40 text-red-400">
                {overdue.overduePremiums.length}
              </Badge>
            </div>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
