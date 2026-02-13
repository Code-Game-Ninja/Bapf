"use client";

import { Card, CardContent } from "@/components/ui/card";

interface MiniStatProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}

export function MiniStat({ icon: Icon, label, value, color }: MiniStatProps) {
  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardContent className="pt-3 pb-2.5 px-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className={`h-3.5 w-3.5 ${color}`} />
          <span className="text-xs">{label}</span>
        </div>
        <p className="text-lg font-bold text-foreground mt-0.5">{value}</p>
      </CardContent>
    </Card>
  );
}
