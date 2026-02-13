import { Timestamp } from "firebase/firestore";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Policy, Premium, Commission, Renewal, Attendance, Customer } from "@/lib/types";
import { policyService } from "./policy.service";

// Shape of the pre-computed daily aggregation document
interface DailyAggregation {
  date: string;
  totalPolicies: number;
  activePolicies: number;
  policyTypeBreakdown: Record<string, number>;
  policyStatusBreakdown: Record<string, number>;
  totalPremiumAmount: number;
  totalSumInsured: number;
  avgPremium: number;
  premiumCollected: number;
  premiumPending: number;
  premiumOverdue: number;
  premiumCollectionRate: number;
  commissionPending: number;
  commissionApproved: number;
  commissionPaid: number;
  commissionTotal: number;
  renewalStatusBreakdown: Record<string, number>;
  renewalRate: number;
  totalCustomers: number;
}

/**
 * Reports & Analytics Service
 *
 * Reads from pre-computed `daily_aggregations` collection when available
 * (written by the `computeDailyAggregations` Cloud Function).
 * Falls back to live computation if no aggregation exists yet.
 */
class ReportsService {
  /**
   * Fetch the latest daily aggregation document.
   * Returns null if none exists (Cloud Function hasn't run yet).
   */
  private async getLatestAggregation(): Promise<DailyAggregation | null> {
    const today = new Date().toLocaleDateString("en-CA");
    const snap = await getDoc(doc(db, "daily_aggregations", today));
    if (snap.exists()) return snap.data() as DailyAggregation;

    // Try yesterday's aggregation as fallback
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const ySnap = await getDoc(doc(db, "daily_aggregations", yesterday.toLocaleDateString("en-CA")));
    if (ySnap.exists()) return ySnap.data() as DailyAggregation;

    return null;
  }
  // ---- Policy Analytics ----

  /** Count policies by type */
  async getPolicyTypeBreakdown(): Promise<Record<string, number>> {
    const agg = await this.getLatestAggregation();
    if (agg) return agg.policyTypeBreakdown;

    const policies = await policyService.getAll();
    const map: Record<string, number> = {};
    for (const p of policies) {
      map[p.policy_type] = (map[p.policy_type] || 0) + 1;
    }
    return map;
  }

  /** Count policies by status */
  async getPolicyStatusBreakdown(): Promise<Record<string, number>> {
    const agg = await this.getLatestAggregation();
    if (agg) return agg.policyStatusBreakdown;

    const policies = await policyService.getAll();
    const map: Record<string, number> = {};
    for (const p of policies) {
      map[p.status] = (map[p.status] || 0) + 1;
    }
    return map;
  }

  /** Monthly policies created (last 12 months) */
  async getMonthlyPoliciesCreated(): Promise<{ month: string; count: number }[]> {
    const policies = await policyService.getAll();
    const monthMap: Record<string, number> = {};

    for (const p of policies) {
      if (p.createdAt) {
        const d = p.createdAt.toDate();
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        monthMap[key] = (monthMap[key] || 0) + 1;
      }
    }

    return this.last12Months().map((m) => ({
      month: m,
      count: monthMap[m] || 0,
    }));
  }

  /** Top insurers by policy count */
  async getTopInsurers(limit = 10): Promise<{ name: string; count: number }[]> {
    const policies = await policyService.getAll();
    const map: Record<string, number> = {};
    for (const p of policies) {
      const name = p.insurer_name || "Unknown";
      map[name] = (map[name] || 0) + 1;
    }
    return Object.entries(map)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  /** Total sum insured & premium amounts */
  async getPolicyFinancials(): Promise<{
    totalPremium: number;
    totalSumInsured: number;
    avgPremium: number;
    policyCount: number;
  }> {
    const agg = await this.getLatestAggregation();
    if (agg) {
      return {
        totalPremium: agg.totalPremiumAmount,
        totalSumInsured: agg.totalSumInsured,
        avgPremium: agg.avgPremium,
        policyCount: agg.totalPolicies,
      };
    }

    const policies = await policyService.getAll();
    const totalPremium = policies.reduce((s, p) => s + (p.premium_amount || 0), 0);
    const totalSumInsured = policies.reduce((s, p) => s + (p.sum_insured || 0), 0);
    return {
      totalPremium,
      totalSumInsured,
      avgPremium: policies.length > 0 ? Math.round(totalPremium / policies.length) : 0,
      policyCount: policies.length,
    };
  }

  // ---- Premium Analytics ----

  /** Monthly premium collection */
  async getMonthlyPremiumCollection(): Promise<
    { month: string; collected: number; pending: number; overdue: number }[]
  > {
    const { premiumService } = await import("./premium.service");
    const premiums = await premiumService.getAll();
    const monthMap: Record<string, { collected: number; pending: number; overdue: number }> = {};

    for (const p of premiums) {
      const key = p.period || "unknown";
      if (!monthMap[key]) monthMap[key] = { collected: 0, pending: 0, overdue: 0 };
      if (p.status === "collected") monthMap[key].collected += p.amount;
      else if (p.status === "overdue") monthMap[key].overdue += p.amount;
      else monthMap[key].pending += p.amount;
    }

    return this.last12Months().map((m) => ({
      month: m,
      collected: monthMap[m]?.collected || 0,
      pending: monthMap[m]?.pending || 0,
      overdue: monthMap[m]?.overdue || 0,
    }));
  }

  /** Premium collection rate */
  async getPremiumCollectionRate(): Promise<{
    totalAmount: number;
    collectedAmount: number;
    rate: number;
  }> {
    const agg = await this.getLatestAggregation();
    if (agg) {
      return {
        totalAmount: agg.premiumCollected + agg.premiumPending + agg.premiumOverdue,
        collectedAmount: agg.premiumCollected,
        rate: agg.premiumCollectionRate,
      };
    }

    const { premiumService } = await import("./premium.service");
    const premiums = await premiumService.getAll();
    const totalAmount = premiums.reduce((s, p) => s + p.amount, 0);
    const collectedAmount = premiums
      .filter((p) => p.status === "collected")
      .reduce((s, p) => s + p.amount, 0);
    return {
      totalAmount,
      collectedAmount,
      rate: totalAmount > 0 ? Math.round((collectedAmount / totalAmount) * 10000) / 100 : 0,
    };
  }

  // ---- Commission Analytics ----

  /** Commission summary by status */
  async getCommissionSummary(): Promise<{
    pending: number;
    approved: number;
    paid: number;
    total: number;
  }> {
    const agg = await this.getLatestAggregation();
    if (agg) {
      return {
        pending: agg.commissionPending,
        approved: agg.commissionApproved,
        paid: agg.commissionPaid,
        total: agg.commissionTotal,
      };
    }

    const { commissionService } = await import("./commission.service");
    const commissions = await commissionService.getAll();
    return {
      pending: commissions.filter((c) => c.status === "pending").reduce((s, c) => s + c.amount, 0),
      approved: commissions.filter((c) => c.status === "approved").reduce((s, c) => s + c.amount, 0),
      paid: commissions.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
      total: commissions.reduce((s, c) => s + c.amount, 0),
    };
  }

  /** Monthly commission earned */
  async getMonthlyCommissions(): Promise<{ month: string; amount: number }[]> {
    const { commissionService } = await import("./commission.service");
    const commissions = await commissionService.getAll();
    const monthMap: Record<string, number> = {};

    for (const c of commissions) {
      if (c.createdAt) {
        const d = c.createdAt.toDate();
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        monthMap[key] = (monthMap[key] || 0) + c.amount;
      }
    }

    return this.last12Months().map((m) => ({
      month: m,
      amount: monthMap[m] || 0,
    }));
  }

  // ---- Renewal Analytics ----

  /** Renewal status breakdown */
  async getRenewalBreakdown(): Promise<Record<string, number>> {
    const agg = await this.getLatestAggregation();
    if (agg) return agg.renewalStatusBreakdown;

    const { renewalService } = await import("./renewal.service");
    const renewals = await renewalService.getAll();
    const map: Record<string, number> = {};
    for (const r of renewals) {
      map[r.status] = (map[r.status] || 0) + 1;
    }
    return map;
  }

  /** Monthly renewal trend */
  async getMonthlyRenewals(): Promise<{ month: string; due: number; renewed: number; lost: number }[]> {
    const { renewalService } = await import("./renewal.service");
    const renewals = await renewalService.getAll();
    const monthMap: Record<string, { due: number; renewed: number; lost: number }> = {};

    for (const r of renewals) {
      if (r.due_date) {
        const d = r.due_date.toDate();
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (!monthMap[key]) monthMap[key] = { due: 0, renewed: 0, lost: 0 };
        monthMap[key].due++;
        if (r.status === "renewed") monthMap[key].renewed++;
        if (r.status === "lost") monthMap[key].lost++;
      }
    }

    return this.last12Months().map((m) => ({
      month: m,
      due: monthMap[m]?.due || 0,
      renewed: monthMap[m]?.renewed || 0,
      lost: monthMap[m]?.lost || 0,
    }));
  }

  /** Renewal conversion rate */
  async getRenewalConversionRate(): Promise<{
    total: number;
    renewed: number;
    rate: number;
  }> {
    const agg = await this.getLatestAggregation();
    if (agg) {
      const total = Object.values(agg.renewalStatusBreakdown).reduce((s, n) => s + n, 0);
      const renewed = agg.renewalStatusBreakdown["renewed"] || 0;
      return { total, renewed, rate: agg.renewalRate };
    }

    const { renewalService } = await import("./renewal.service");
    const renewals = await renewalService.getAll();
    const total = renewals.length;
    const renewed = renewals.filter((r) => r.status === "renewed").length;
    return {
      total,
      renewed,
      rate: total > 0 ? Math.round((renewed / total) * 10000) / 100 : 0,
    };
  }

  // ---- Customer Analytics ----

  /** Customer growth (monthly) */
  async getMonthlyCustomerGrowth(): Promise<{ month: string; count: number; cumulative: number }[]> {
    const { customerService } = await import("./customer.service");
    const customers = await customerService.getAll();
    const monthMap: Record<string, number> = {};

    for (const c of customers) {
      if (c.createdAt) {
        const d = c.createdAt.toDate();
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        monthMap[key] = (monthMap[key] || 0) + 1;
      }
    }

    let cumulative = 0;
    return this.last12Months().map((m) => {
      cumulative += monthMap[m] || 0;
      return { month: m, count: monthMap[m] || 0, cumulative };
    });
  }

  // ---- Attendance Analytics ----

  /** Monthly attendance summary for all users */
  async getAttendanceOverview(
    year: number,
    month: number
  ): Promise<{
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    leave: number;
    avgHours: number;
  }> {
    const { attendanceService } = await import("./attendance.service");
    const start = `${year}-${String(month).padStart(2, "0")}-01`;
    const end = `${year}-${String(month).padStart(2, "0")}-31`;
    const records = await attendanceService.getAll([
      { field: "date", operator: ">=", value: start },
      { field: "date", operator: "<=", value: end },
    ]);

    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const late = records.filter((r) => r.status === "late").length;
    const halfDay = records.filter((r) => r.status === "half-day").length;
    const leave = records.filter((r) => r.status === "leave").length;
    const totalHours = records.reduce((s, r) => s + (r.worked_hours || 0), 0);
    const workDays = records.filter((r) => r.worked_hours && r.worked_hours > 0).length;

    return {
      present,
      absent,
      late,
      halfDay,
      leave,
      avgHours: workDays > 0 ? Math.round((totalHours / workDays) * 100) / 100 : 0,
    };
  }

  // ---- KPIs / Executive Summary ----

  /** Get all high-level KPIs */
  async getExecutiveSummary(): Promise<{
    totalPolicies: number;
    activePolicies: number;
    totalCustomers: number;
    totalPremiumCollected: number;
    totalCommissionEarned: number;
    renewalRate: number;
    premiumCollectionRate: number;
  }> {
    // Prefer pre-computed aggregation (single doc read vs 5+ collection scans)
    const agg = await this.getLatestAggregation();
    if (agg) {
      return {
        totalPolicies: agg.totalPolicies,
        activePolicies: agg.activePolicies,
        totalCustomers: agg.totalCustomers,
        totalPremiumCollected: agg.premiumCollected,
        totalCommissionEarned: agg.commissionPaid,
        renewalRate: agg.renewalRate,
        premiumCollectionRate: agg.premiumCollectionRate,
      };
    }

    // Fallback to live computation
    const [policyFinancials, premiumRate, renewalRate, commSummary, customerGrowth] =
      await Promise.all([
        this.getPolicyFinancials(),
        this.getPremiumCollectionRate(),
        this.getRenewalConversionRate(),
        this.getCommissionSummary(),
        this.getMonthlyCustomerGrowth(),
      ]);

    const policies = await policyService.getAll();
    const activePolicies = policies.filter((p) => p.status === "active").length;

    return {
      totalPolicies: policyFinancials.policyCount,
      activePolicies,
      totalCustomers: customerGrowth.length > 0
        ? customerGrowth[customerGrowth.length - 1].cumulative
        : 0,
      totalPremiumCollected: premiumRate.collectedAmount,
      totalCommissionEarned: commSummary.paid,
      renewalRate: renewalRate.rate,
      premiumCollectionRate: premiumRate.rate,
    };
  }

  // ---- Helpers ----

  /** Returns the last 12 month keys (YYYY-MM) ending with current month */
  private last12Months(): string[] {
    const months: string[] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      );
    }
    return months;
  }
}

export const reportsService = new ReportsService();
