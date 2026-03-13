"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface RenewalItem {
  id: string;
  customer_name?: string;
  policy_number?: string;
  due_date?: string | null;
}

interface UpcomingRenewalsWidgetProps {
  upcoming: RenewalItem[] | undefined;
}

export function UpcomingRenewalsWidget({ upcoming }: UpcomingRenewalsWidgetProps) {
  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider">
            Upcoming Renewals
          </CardTitle>
          <Badge
            variant="outline"
            className="border-amber-500/40 text-amber-400 text-xs"
          >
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
                    {r.customer_name || "Unknown"}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono">
                    {r.policy_number || "\u2014"}
                  </p>
                </div>
                <div className="text-right flex-shrink-0 ml-2">
                  <p className="text-xs text-amber-400">
                    {r.due_date ? new Date(r.due_date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    }) : "—"}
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
  );
}
