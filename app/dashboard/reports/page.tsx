"use client";

import { useState } from "react";
import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { formatCurrency } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useExecutiveSummary,
  usePolicyTypeBreakdown,
  usePolicyStatusBreakdown,
  useMonthlyPoliciesCreated,
  useTopInsurers,
  usePolicyFinancials,
  useMonthlyPremiumCollection,
  usePremiumCollectionRate,
  useCommissionSummary,
  useMonthlyCommissions,
  useRenewalBreakdown,
  useMonthlyRenewals,
  useRenewalConversionRate,
  useMonthlyCustomerGrowth,
  useAttendanceOverview,
} from "@/lib/hooks/use-reports";
import {
  PolicyTypePieChart,
  PolicyStatusPieChart,
  MonthlyPoliciesChart,
  PremiumCollectionChart,
  MonthlyCommissionsChart,
  RenewalTrendChart,
  CustomerGrowthChart,
  TopInsurersChart,
  RenewalStatusPieChart,
} from "@/components/reports/report-charts-lazy";
import {
  exportToExcel,
  REPORT_EXPORTS,
} from "@/lib/helpers/export-report";
import {
  BarChart3,
  FileText,
  DollarSign,
  Wallet,
  CalendarClock,
  Users,
  Clock,
  TrendingUp,
  Download,
  Loader2,
  Target,
  Percent,
  Shield,
} from "lucide-react";

export default function ReportsPage() {
  const { user: dbUser } = useAuth();
  const { settings } = useAppSettings();
  const isAdminOrManager =
    dbUser?.role === "admin" || dbUser?.role === "manager";

  // ---- State (must be before any early return to satisfy Rules of Hooks) ----
  const now = new Date();
  const [attYear, setAttYear] = useState(now.getFullYear());
  const [attMonth, setAttMonth] = useState(now.getMonth() + 1);

  // Executive summary
  const { data: exec, isLoading: execLoading } = useExecutiveSummary();

  // Policy
  const { data: policyTypes, isLoading: ptLoading } = usePolicyTypeBreakdown();
  const { data: policyStatus, isLoading: psLoading } = usePolicyStatusBreakdown();
  const { data: monthlyPolicies, isLoading: mpLoading } = useMonthlyPoliciesCreated();
  const { data: topInsurers, isLoading: tiLoading } = useTopInsurers();
  const { data: policyFinancials } = usePolicyFinancials();

  // Premium
  const { data: premiumCollection, isLoading: pcLoading } = useMonthlyPremiumCollection();
  const { data: premiumRate } = usePremiumCollectionRate();

  // Commission
  const { data: commSummary } = useCommissionSummary();
  const { data: monthlyComm, isLoading: mcLoading } = useMonthlyCommissions();

  // Renewal
  const { data: renewalBreakdown, isLoading: rbLoading } = useRenewalBreakdown();
  const { data: monthlyRenewals, isLoading: mrLoading } = useMonthlyRenewals();
  const { data: renewalRate } = useRenewalConversionRate();

  // Customer
  const { data: customerGrowth, isLoading: cgLoading } = useMonthlyCustomerGrowth();

  // Attendance
  const { data: attOverview } = useAttendanceOverview(attYear, attMonth);

  // ---- Role guard (after all hooks) ----
  if (!isAdminOrManager) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin or Manager access required</p>
      </div>
    );
  }

  if (!dbUser) return null;

  const inr = (n: number) => formatCurrency(n);

  // Compute current financial year label from settings
  const fyLabel = (() => {
    const raw = settings.financial_year_start || "01-01"; // MM-DD
    const [mm, dd] = raw.split("-").map(Number);
    const fyMonth = (mm >= 1 && mm <= 12) ? mm : 1;
    const today = new Date();
    const startYear = today.getMonth() + 1 >= fyMonth ? today.getFullYear() : today.getFullYear() - 1;
    const endYear = startYear + 1;
    const monthName = new Date(startYear, fyMonth - 1).toLocaleString("en-US", { month: "short" });
    return `FY ${startYear}–${String(endYear).slice(2)} (from ${monthName} ${dd || 1})`;
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Reports & Analytics
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Business intelligence across all modules · {fyLabel}
          </p>
        </div>
      </div>

      {/* Executive KPI Cards */}
      {execLoading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : exec ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <KPICard
            label="Total Policies"
            value={exec.totalPolicies}
            icon={<FileText className="h-4 w-4" />}
          />
          <KPICard
            label="Active Policies"
            value={exec.activePolicies}
            icon={<Target className="h-4 w-4" />}
            accent
          />
          <KPICard
            label="Customers"
            value={exec.totalCustomers}
            icon={<Users className="h-4 w-4" />}
          />
          <KPICard
            label="Premium Collected"
            value={inr(exec.totalPremiumCollected)}
            icon={<DollarSign className="h-4 w-4" />}
          />
          <KPICard
            label="Commission Earned"
            value={inr(exec.totalCommissionEarned)}
            icon={<Wallet className="h-4 w-4" />}
          />
          <KPICard
            label="Renewal Rate"
            value={`${exec.renewalRate}%`}
            icon={<Percent className="h-4 w-4" />}
            accent
          />
          <KPICard
            label="Collection Rate"
            value={`${exec.premiumCollectionRate}%`}
            icon={<TrendingUp className="h-4 w-4" />}
          />
        </div>
      ) : null}

      {/* Tabs */}
      <Tabs defaultValue="policies" className="space-y-4">
        <TabsList className="bg-card-elevated border border-border-strong flex-wrap h-auto gap-1 p-1">
          <TabsTrigger
            value="policies"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <FileText className="h-4 w-4 mr-1.5" />
            Policies
          </TabsTrigger>
          <TabsTrigger
            value="premiums"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <DollarSign className="h-4 w-4 mr-1.5" />
            Premiums
          </TabsTrigger>
          <TabsTrigger
            value="commissions"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Wallet className="h-4 w-4 mr-1.5" />
            Commissions
          </TabsTrigger>
          <TabsTrigger
            value="renewals"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <CalendarClock className="h-4 w-4 mr-1.5" />
            Renewals
          </TabsTrigger>
          <TabsTrigger
            value="customers"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Users className="h-4 w-4 mr-1.5" />
            Customers
          </TabsTrigger>
          <TabsTrigger
            value="attendance"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Clock className="h-4 w-4 mr-1.5" />
            Attendance
          </TabsTrigger>
        </TabsList>

        {/* ---- Policies Tab ---- */}
        <TabsContent value="policies" className="space-y-4">
          {/* Financials summary */}
          {policyFinancials && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MiniStat label="Total Premium" value={inr(policyFinancials.totalPremium)} />
              <MiniStat label="Total Sum Insured" value={inr(policyFinancials.totalSumInsured)} />
              <MiniStat label="Avg Premium" value={inr(policyFinancials.avgPremium)} />
              <MiniStat label="Policy Count" value={policyFinancials.policyCount} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <PolicyTypePieChart data={policyTypes} loading={ptLoading} />
            <PolicyStatusPieChart data={policyStatus} loading={psLoading} />
            <MonthlyPoliciesChart data={monthlyPolicies} loading={mpLoading} />
            <TopInsurersChart data={topInsurers} loading={tiLoading} />
          </div>
        </TabsContent>

        {/* ---- Premiums Tab ---- */}
        <TabsContent value="premiums" className="space-y-4">
          {premiumRate && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MiniStat label="Total Amount" value={inr(premiumRate.totalAmount)} />
              <MiniStat label="Collected" value={inr(premiumRate.collectedAmount)} />
              <MiniStat label="Collection Rate" value={`${premiumRate.rate}%`} accent />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-border-strong text-foreground hover:bg-skeleton"
              onClick={async () => {
                if (premiumCollection) {
                  await exportToExcel(
                    premiumCollection as unknown as Record<string, unknown>[],
                    REPORT_EXPORTS.premiumCollection.columns,
                    REPORT_EXPORTS.premiumCollection.filename
                  );
                }
              }}
              disabled={!premiumCollection}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Export
            </Button>
          </div>

          <PremiumCollectionChart data={premiumCollection} loading={pcLoading} />
        </TabsContent>

        {/* ---- Commissions Tab ---- */}
        <TabsContent value="commissions" className="space-y-4">
          {commSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MiniStat label="Pending" value={inr(commSummary.pending)} />
              <MiniStat label="Approved" value={inr(commSummary.approved)} />
              <MiniStat label="Paid" value={inr(commSummary.paid)} accent />
              <MiniStat label="Total" value={inr(commSummary.total)} />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-border-strong text-foreground hover:bg-skeleton"
              onClick={async () => {
                if (monthlyComm) {
                  await exportToExcel(
                    monthlyComm as unknown as Record<string, unknown>[],
                    REPORT_EXPORTS.commissions.columns,
                    REPORT_EXPORTS.commissions.filename
                  );
                }
              }}
              disabled={!monthlyComm}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Export
            </Button>
          </div>

          <MonthlyCommissionsChart data={monthlyComm} loading={mcLoading} />
        </TabsContent>

        {/* ---- Renewals Tab ---- */}
        <TabsContent value="renewals" className="space-y-4">
          {renewalRate && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MiniStat label="Total Renewals" value={renewalRate.total} />
              <MiniStat label="Renewed" value={renewalRate.renewed} />
              <MiniStat label="Conversion Rate" value={`${renewalRate.rate}%`} accent />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-border-strong text-foreground hover:bg-skeleton"
              onClick={async () => {
                if (monthlyRenewals) {
                  await exportToExcel(
                    monthlyRenewals as unknown as Record<string, unknown>[],
                    REPORT_EXPORTS.renewals.columns,
                    REPORT_EXPORTS.renewals.filename
                  );
                }
              }}
              disabled={!monthlyRenewals}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Export
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RenewalTrendChart data={monthlyRenewals} loading={mrLoading} />
            <RenewalStatusPieChart data={renewalBreakdown} loading={rbLoading} />
          </div>
        </TabsContent>

        {/* ---- Customers Tab ---- */}
        <TabsContent value="customers" className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-border-strong text-foreground hover:bg-skeleton"
              onClick={async () => {
                if (customerGrowth) {
                  await exportToExcel(
                    customerGrowth as unknown as Record<string, unknown>[],
                    REPORT_EXPORTS.customerGrowth.columns,
                    REPORT_EXPORTS.customerGrowth.filename
                  );
                }
              }}
              disabled={!customerGrowth}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Export
            </Button>
          </div>

          <CustomerGrowthChart data={customerGrowth} loading={cgLoading} />
        </TabsContent>

        {/* ---- Attendance Tab ---- */}
        <TabsContent value="attendance" className="space-y-4">
          <div className="flex items-center gap-3">
            <Select
              value={String(attYear)}
              onValueChange={(v) => setAttYear(Number(v))}
            >
              <SelectTrigger className="w-[100px] bg-background border-border-strong text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card-elevated border-border-strong">
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
                  (y) => (
                    <SelectItem key={y} value={String(y)} className="text-foreground">
                      {y}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
            <Select
              value={String(attMonth)}
              onValueChange={(v) => setAttMonth(Number(v))}
            >
              <SelectTrigger className="w-[130px] bg-background border-border-strong text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card-elevated border-border-strong">
                {Array.from({ length: 12 }, (_, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)} className="text-foreground">
                    {new Date(new Date().getFullYear(), i).toLocaleString("en-IN", { month: "long" })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {attOverview && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <MiniStat label="Present" value={attOverview.present} color="#4ade80" />
              <MiniStat label="Absent" value={attOverview.absent} color="#f87171" />
              <MiniStat label="Late" value={attOverview.late} color="#fb923c" />
              <MiniStat label="Half Day" value={attOverview.halfDay} color="#fbbf24" />
              <MiniStat label="Leave" value={attOverview.leave} color="#60a5fa" />
              <MiniStat label="Avg Hours" value={`${attOverview.avgHours}h`} accent />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ---- Helper Components ----

function KPICard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon}
          <span className="text-xs truncate">{label}</span>
        </div>
        <p
          className={`text-xl font-bold mt-1 ${
            accent ? "text-primary" : "text-foreground"
          }`}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  accent,
  color,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
  color?: string;
}) {
  return (
    <Card className="bg-background border-border-strong">
      <CardContent className="pt-3 pb-2 px-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className="text-lg font-bold mt-0.5"
          style={{
            color: color || (accent ? "#EEAE9D" : "#F5F4F4"),
          }}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
