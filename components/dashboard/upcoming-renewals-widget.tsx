"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { hoverLift, staggerContainer, staggerItem } from "@/lib/helpers/animations";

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
    <Card className="border border-border/70 bg-card shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground">
            <CalendarDays className="h-4 w-4 text-primary" />
            Upcoming Renewals
          </CardTitle>
          <Badge
            variant="outline"
            className="border-orange-500/40 bg-orange-500/10 text-xs text-orange-700 dark:text-orange-300"
          >
            {upcoming?.length ?? 0} this week
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {!upcoming || upcoming.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No renewals due this week
          </p>
        ) : (
          <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-2">
            {upcoming.slice(0, 5).map((r) => (
              <motion.div key={r.id} variants={staggerItem} {...hoverLift}>
                <Link
                  href={`/dashboard/renewals/${r.id}`}
                  className="flex items-center justify-between rounded-xl border border-border/70 bg-background/55 px-2.5 py-2 transition-colors hover:border-primary/30 hover:bg-card"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {r.customer_name || "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {r.policy_number || "\u2014"}
                    </p>
                  </div>
                  <div className="ml-2 shrink-0 text-right">
                    <p className="text-xs text-orange-700 dark:text-orange-300">
                      {r.due_date ? new Date(r.due_date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      }) : "—"}
                    </p>
                  </div>
                </Link>
              </motion.div>
            ))}
            {upcoming.length > 5 && (
              <motion.div variants={staggerItem} {...hoverLift}>
                <Link href="/dashboard/renewals">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-full rounded-lg border border-border/70 bg-background/70 text-xs text-muted-foreground hover:bg-background hover:text-foreground"
                  >
                    +{upcoming.length - 5} more
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Button>
                </Link>
              </motion.div>
            )}
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
