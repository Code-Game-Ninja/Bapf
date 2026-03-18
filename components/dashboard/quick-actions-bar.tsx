"use client";

import Link from "next/link";
import {
  Users,
  FileText,
  DollarSign,
  BarChart3,
  Shield,
  Target,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface QuickActionsBarProps {
  isAdmin: boolean;
}

export function QuickActionsBar({ isAdmin }: QuickActionsBarProps) {
  const quickActions = [
    { label: "Add Customer", icon: Users, href: "/dashboard/customers", color: "text-green-400" },
    { label: "New Policy", icon: FileText, href: "/dashboard/policies", color: "text-blue-400" },
    { label: "New Lead", icon: Target, href: "/dashboard/sales-leads", color: "text-orange-400" },
  ];

  // Only admin/manager can access premiums and reports
  if (isAdmin) {
    quickActions.push(
      { label: "Record Premium", icon: DollarSign, href: "/dashboard/premiums", color: "text-primary" },
      { label: "View Reports", icon: BarChart3, href: "/dashboard/reports", color: "text-purple-400" },
      { label: "Audit Logs", icon: Shield, href: "/dashboard/audit-logs", color: "text-amber-400" },
    );
  }

  return (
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
            <Link
              key={action.label}
              href={action.href}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-colors text-left"
            >
              <Icon className={`w-4 h-4 ${action.color}`} />
              {action.label}
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
