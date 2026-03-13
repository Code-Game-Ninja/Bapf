"use client";

import Link from "next/link";
import {
  Plus,
  TrendingUp,
  XCircle,
  CheckCircle2,
  Clock,
  Activity,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface ActivityItem {
  id: string;
  icon: string;
  title: string;
  description: string | null;
  timestamp: Date;
}

interface RecentActivityFeedProps {
  activity: ActivityItem[] | undefined;
  loading: boolean;
}

export function RecentActivityFeed({ activity, loading }: RecentActivityFeedProps) {
  return (
    <Card className="lg:col-span-2 bg-card-elevated border-border-strong">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider">
            Recent Activity
          </CardTitle>
          <Link href="/dashboard/audit-logs">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              View All <ArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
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
