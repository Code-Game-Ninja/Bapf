"use client";

import { useState } from "react";
import { TrendingUp, Users, Award, Target, DollarSign, BarChart3, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/context/auth-context";
import { useEmployeePerformance, usePersistencyRatio, useMonthlyBusinessAnalytics } from "@/lib/hooks/use-performance";
import { MiniStat } from "@/components/dashboard/mini-stat";
import { formatCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

export default function PerformancePage() {
  const { role } = useAuth();
  const { data: employees, isLoading: empLoading } = useEmployeePerformance();
  const { data: persistency, isLoading: perLoading } = usePersistencyRatio();
  const { data: monthly, isLoading: monthLoading } = useMonthlyBusinessAnalytics();

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Performance Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Employee performance, persistency, and business analytics</p>
      </div>

      {/* Top stats */}
      {persistency && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat icon={RefreshCw} label="Persistency Ratio" value={`${persistency.ratio}%`} color="text-blue-400" />
          <MiniStat icon={TrendingUp} label="Renewed" value={persistency.renewed} color="text-green-400" />
          <MiniStat icon={Target} label="Lost" value={persistency.lost} color="text-red-400" />
          <MiniStat icon={Users} label="Total Employees" value={employees?.length ?? 0} color="text-indigo-400" />
        </div>
      )}

      <Tabs defaultValue="employees" className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-lg">
          <TabsTrigger value="employees">Employee Performance</TabsTrigger>
          <TabsTrigger value="persistency">Persistency Ratio</TabsTrigger>
          <TabsTrigger value="business">Monthly Business</TabsTrigger>
        </TabsList>

        {/* Employee Performance */}
        <TabsContent value="employees" className="mt-4">
          {empLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
          ) : !employees?.length ? (
            <div className="flex items-center justify-center py-16"><p className="text-muted-foreground text-sm">No employee data.</p></div>
          ) : (
            <div className="bg-card border border-border rounded-xl overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs">Employee</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs">Designation</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Policies</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Premium</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Leads</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Conversion</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Renewals</TableHead>
                  <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Commission</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {employees.map((emp, idx) => (
                    <TableRow key={emp.user_id} className={idx === 0 ? "bg-primary/5" : ""}>
                      <TableCell className="font-medium flex items-center gap-2">
                        {idx < 3 && <Award className={`w-4 h-4 ${idx === 0 ? "text-amber-400" : idx === 1 ? "text-gray-300" : "text-amber-700"}`} />}
                        {emp.user_name}
                      </TableCell>
                      <TableCell><Badge variant="outline" className="capitalize text-xs">{emp.designation}</Badge></TableCell>
                      <TableCell className="text-right">{emp.policiesSold}</TableCell>
                      <TableCell className="text-right text-primary">{formatCurrency(emp.totalPremium)}</TableCell>
                      <TableCell className="text-right">{emp.leadsAssigned}</TableCell>
                      <TableCell className="text-right">
                        <span className={emp.conversionRate >= 50 ? "text-green-400" : emp.conversionRate >= 25 ? "text-amber-400" : "text-red-400"}>
                          {emp.conversionRate}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{emp.renewalRate}%</TableCell>
                      <TableCell className="text-right text-green-400">{formatCurrency(emp.commissionEarned)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Persistency Ratio */}
        <TabsContent value="persistency" className="mt-4">
          {perLoading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</div>
          ) : persistency ? (
            <div className="space-y-4">
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="font-cabin font-bold text-foreground text-lg mb-4">Overall Persistency</h3>
                <div className="flex items-center gap-4">
                  <div className="text-4xl font-bold text-primary">{persistency.ratio}%</div>
                  <div className="flex-1">
                    <Progress value={persistency.ratio} className="h-3" />
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>{persistency.renewed} renewed</span>
                      <span>{persistency.total} total</span>
                    </div>
                  </div>
                </div>
              </div>

              <h3 className="font-cabin font-bold text-foreground">By Insurer</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {persistency.byInsurer.map(ins => (
                  <div key={ins.name} className="bg-card border border-border rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-foreground text-sm">{ins.name}</h4>
                      <span className={`text-sm font-bold ${ins.ratio >= 70 ? "text-green-400" : ins.ratio >= 50 ? "text-amber-400" : "text-red-400"}`}>{ins.ratio}%</span>
                    </div>
                    <Progress value={ins.ratio} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{ins.renewed}/{ins.total} renewed</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </TabsContent>

        {/* Monthly Business */}
        <TabsContent value="business" className="mt-4">
          {monthLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
          ) : !monthly?.length ? (
            <div className="flex items-center justify-center py-16"><p className="text-muted-foreground text-sm">No business data.</p></div>
          ) : (
            <div className="space-y-4">
              {/* Visual bar chart */}
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="font-cabin font-bold text-foreground mb-4">Revenue by Month</h3>
                <div className="flex items-end gap-2 h-48">
                  {monthly.slice(-12).map((m) => {
                    const maxRev = Math.max(...monthly.map(x => x.revenue));
                    const height = maxRev > 0 ? (m.revenue / maxRev) * 100 : 0;
                    return (
                      <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-xs text-muted-foreground">{formatCurrency(m.revenue)}</span>
                        <div className="w-full bg-primary/20 rounded-t" style={{ height: `${Math.max(height, 2)}%` }}>
                          <div className="w-full h-full bg-primary rounded-t opacity-80"></div>
                        </div>
                        <span className="text-xs text-muted-foreground">{m.month.substring(5)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Table view */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead className="font-cabin uppercase tracking-wider text-xs">Month</TableHead>
                    <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Fresh</TableHead>
                    <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Renewals</TableHead>
                    <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Total Policies</TableHead>
                    <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Revenue</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {monthly.slice(-12).reverse().map(m => (
                      <TableRow key={m.month}>
                        <TableCell className="font-medium">{m.month}</TableCell>
                        <TableCell className="text-right text-blue-400">{m.fresh}</TableCell>
                        <TableCell className="text-right text-green-400">{m.renewal}</TableCell>
                        <TableCell className="text-right">{m.count}</TableCell>
                        <TableCell className="text-right text-primary font-medium">{formatCurrency(m.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
