"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  IndianRupee,
  FileText,
  Download,
  Eye,
  CalendarDays,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

import { usePolicies } from "@/lib/hooks/use-policies";
import {
  getISOWeekNumber,
  getISOWeekRange,
  getPoliciesExpiringInWeek,
  groupPoliciesByWeekday,
  formatPolicyForExport,
  getDaysUntilExpiry,
} from "@/lib/utils/policy";
import { exportToCSV, exportToExcel } from "@/lib/utils/export-report";
import { staggerContainer, staggerItem } from "@/lib/utils/animations";
import { EmptyState } from "@/components/global/empty-state";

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

export default function PolicyWeeklyPage() {
  const router = useRouter();
  const { data: allPolicies, isLoading } = usePolicies();

  // Current ISO week state
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [weekNumber, setWeekNumber] = useState(getISOWeekNumber(now));

  // Navigate weeks
  const goToPrevWeek = () => {
    if (weekNumber === 1) {
      setYear(year - 1);
      setWeekNumber(52);
    } else {
      setWeekNumber(weekNumber - 1);
    }
  };
  const goToNextWeek = () => {
    if (weekNumber >= 52) {
      setYear(year + 1);
      setWeekNumber(1);
    } else {
      setWeekNumber(weekNumber + 1);
    }
  };
  const goToToday = () => {
    setYear(now.getFullYear());
    setWeekNumber(getISOWeekNumber(now));
  };

  // Calculate data
  const weekRange = useMemo(() => getISOWeekRange(year, weekNumber), [year, weekNumber]);

  const weekPolicies = useMemo(() => {
    if (!allPolicies) return [];
    return getPoliciesExpiringInWeek(allPolicies, year, weekNumber);
  }, [allPolicies, year, weekNumber]);

  const weekdayBreakdown = useMemo(() => {
    if (!allPolicies) return [];
    return groupPoliciesByWeekday(allPolicies, year, weekNumber);
  }, [allPolicies, year, weekNumber]);

  // Chart data
  const chartData = useMemo(() => {
    return weekdayBreakdown.map((d) => ({
      day: d.day.slice(0, 3),
      policies: d.policies.length,
      premium: d.totalPremium,
    }));
  }, [weekdayBreakdown]);

  // Summary stats
  const totalPremium = weekPolicies.reduce((sum, p) => sum + (p.premium_amount || 0), 0);
  const daysWithExpiry = weekdayBreakdown.filter((d) => d.policies.length > 0).length;

  // Format dates
  const formatDate = (date: Date) =>
    date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  const formatTimestamp = (ts: { toDate?: () => Date } | Date | string) => {
    const d = ts && typeof ts === "object" && "toDate" in ts && ts.toDate ? ts.toDate() : new Date(ts as string);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  // Export
  const handleExport = async (format: "csv" | "xlsx") => {
    if (weekPolicies.length === 0) {
      toast.info("No data to export");
      return;
    }
    const data = weekPolicies.map(formatPolicyForExport);
    const filename = `policy-weekly-W${weekNumber}-${year}`;
    const columns = Object.keys(data[0]).map((key) => ({ header: key, key }));

    if (format === "csv") {
      exportToCSV(data as Record<string, unknown>[], columns, filename);
    } else {
      await exportToExcel(data as Record<string, unknown>[], columns, filename);
    }
    toast.success(`Exported ${weekPolicies.length} policies for Week ${weekNumber}`);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <motion.div {...staggerContainer} className="space-y-6">
      {/* Header with Week Navigator */}
      <motion.div {...staggerItem} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-[#F5F4F4] uppercase tracking-wider">
            Weekly Expiry View
          </h1>
          <p className="text-sm text-[#5D5D5D] mt-1">
            Policy expirations by ISO week
          </p>
        </div>

        {/* Week Navigator */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPrevWeek}
            className="border-[#5D5D5D]/30 text-[#F5F4F4]/70"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#5D5D5D]/20 bg-[#161616]">
            <Calendar className="w-4 h-4 text-[#EEAE9D]" />
            <span className="text-sm font-cabin text-[#F5F4F4] font-medium">
              W{weekNumber}, {year}
            </span>
            <span className="text-xs text-[#5D5D5D]">
              ({formatDate(weekRange.start)} – {formatDate(weekRange.end)})
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={goToNextWeek}
            className="border-[#5D5D5D]/30 text-[#F5F4F4]/70"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={goToToday}
            className="border-[#EEAE9D]/30 text-[#EEAE9D] hover:bg-[#EEAE9D]/10"
          >
            Today
          </Button>
        </div>
      </motion.div>

      {/* Summary Cards */}
      <motion.div {...staggerItem} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-[#5D5D5D]/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/20">
                <FileText className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-xs text-[#5D5D5D] uppercase tracking-wider font-cabin">
                  Policies Expiring
                </p>
                <p className="text-2xl font-bold text-[#F5F4F4] font-cabin">
                  {weekPolicies.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#5D5D5D]/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#EEAE9D]/20">
                <IndianRupee className="w-5 h-5 text-[#EEAE9D]" />
              </div>
              <div>
                <p className="text-xs text-[#5D5D5D] uppercase tracking-wider font-cabin">
                  Total Premium
                </p>
                <p className="text-2xl font-bold text-[#F5F4F4] font-cabin">
                  ₹{totalPremium.toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#5D5D5D]/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/20">
                <CalendarDays className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-xs text-[#5D5D5D] uppercase tracking-wider font-cabin">
                  Days with Expirations
                </p>
                <p className="text-2xl font-bold text-[#F5F4F4] font-cabin">
                  {daysWithExpiry} / 7
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Bar Chart */}
      {weekPolicies.length > 0 && (
        <motion.div {...staggerItem}>
          <Card className="border-[#5D5D5D]/20">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-cabin text-[#F5F4F4] uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#EEAE9D]" />
                  Daily Breakdown
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExport("csv")}
                    className="border-[#5D5D5D]/30 text-[#F5F4F4]/70 hover:bg-[#EEAE9D]/10"
                  >
                    <Download className="w-3 h-3 mr-1" /> CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExport("xlsx")}
                    className="border-[#5D5D5D]/30 text-[#F5F4F4]/70 hover:bg-[#EEAE9D]/10"
                  >
                    <Download className="w-3 h-3 mr-1" /> Excel
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#5D5D5D20" />
                    <XAxis dataKey="day" stroke="#5D5D5D" fontSize={12} />
                    <YAxis yAxisId="left" stroke="#5D5D5D" fontSize={12} />
                    <YAxis yAxisId="right" orientation="right" stroke="#5D5D5D" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#161616",
                        border: "1px solid #5D5D5D30",
                        borderRadius: "8px",
                        color: "#F5F4F4",
                        fontSize: "12px",
                      }}
                      formatter={(value, name) => [
                        name === "premium" ? `₹${Number(value || 0).toLocaleString("en-IN")}` : value,
                        name === "premium" ? "Premium" : "Policies",
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "12px", color: "#5D5D5D" }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="policies"
                      fill="#EEAE9D"
                      radius={[4, 4, 0, 0]}
                      name="Policies"
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="premium"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                      name="Premium (₹)"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Daily Breakdown Tables */}
      <motion.div {...staggerItem}>
        {weekPolicies.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No Expirations This Week"
            description={`No policies are expiring during Week ${weekNumber}, ${year}.`}
          />
        ) : (
          <div className="space-y-4">
            {weekdayBreakdown.map((dayData) => {
              if (dayData.policies.length === 0) return null;
              return (
                <Card key={dayData.day} className="border-[#5D5D5D]/20">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-cabin text-[#F5F4F4] uppercase tracking-wider">
                        {dayData.day} — {formatDate(dayData.date)}
                      </CardTitle>
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="text-xs border-[#5D5D5D]/30 text-[#F5F4F4]/70">
                          {dayData.policies.length} {dayData.policies.length === 1 ? "policy" : "policies"}
                        </Badge>
                        <span className="text-xs text-[#EEAE9D] font-cabin">
                          ₹{dayData.totalPremium.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-[#5D5D5D]/20 hover:bg-transparent">
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin">Policy #</TableHead>
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin">Customer</TableHead>
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin hidden sm:table-cell">Type</TableHead>
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin hidden md:table-cell">Insurer</TableHead>
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin">Premium</TableHead>
                          <TableHead className="text-[#5D5D5D] uppercase text-xs font-cabin text-right">View</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dayData.policies.map((policy) => (
                          <TableRow
                            key={policy.id}
                            className="border-[#5D5D5D]/10 hover:bg-[#5D5D5D]/5 cursor-pointer"
                            onClick={() => router.push(`/dashboard/policies/${policy.id}`)}
                          >
                            <TableCell className="font-cabin text-[#F5F4F4] font-medium">
                              {policy.policy_number}
                            </TableCell>
                            <TableCell className="text-[#F5F4F4]/80">
                              {policy.customer_name}
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant="outline" className="text-xs border-[#5D5D5D]/30 text-[#F5F4F4]/70">
                                {policy.policy_type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-[#F5F4F4]/70 hidden md:table-cell">
                              {policy.insurer_name || "-"}
                            </TableCell>
                            <TableCell>
                              <span className="text-[#EEAE9D] font-cabin text-sm">
                                ₹{(policy.premium_amount || 0).toLocaleString("en-IN")}
                              </span>
                            </TableCell>
                            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => router.push(`/dashboard/policies/${policy.id}`)}
                                className="text-[#F5F4F4]/60 hover:text-[#EEAE9D]"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
