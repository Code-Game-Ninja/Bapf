"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePremiumMonthlySummary } from "@/lib/hooks/use-premiums";

interface PremiumChartProps {
  year?: number;
}

export function PremiumChart({ year }: PremiumChartProps) {
  const currentYear = year || new Date().getFullYear();
  const { data, isLoading } = usePremiumMonthlySummary(currentYear);

  const chartData = useMemo(() => {
    if (!data) return [];

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];

    return data.map((item, index) => ({
      month: monthNames[index] || item.month,
      collected: item.amount,
      pending: item.pending,
      count: item.collected,
    }));
  }, [data]);

  if (isLoading) {
    return (
      <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
        <CardHeader>
          <Skeleton className="h-5 w-48 bg-[#2a2a2a]" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full bg-[#2a2a2a]" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
      <CardHeader>
        <CardTitle className="text-[#F5F4F4] text-base">
          Premium Collection — {currentYear}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
            <XAxis dataKey="month" stroke="#5D5D5D" fontSize={12} />
            <YAxis stroke="#5D5D5D" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1a1a1a",
                border: "1px solid #2a2a2a",
                borderRadius: "8px",
                color: "#F5F4F4",
              }}
              formatter={(value) =>
                `₹${Number(value).toLocaleString("en-IN")}`
              }
            />
            <Legend />
            <Bar
              dataKey="collected"
              fill="#4ade80"
              name="Collected (₹)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
