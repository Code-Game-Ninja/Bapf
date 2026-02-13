import { Timestamp } from "firebase/firestore";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Premium, PremiumStatus, Policy } from "@/lib/types";
import { policyService } from "./policy.service";

class PremiumService extends BaseFirestoreService<Premium> {
  constructor() {
    super("premiums");
  }

  // ---- Create ----

  /**
   * Record a premium payment for a policy
   */
  async recordPremium(data: {
    policy_id: string;
    user_id: string;
    amount: number;
    period: string;
    status: PremiumStatus;
    collected_date?: Date;
    notes?: string;
  }): Promise<string> {
    // Check for duplicate period
    const existing = await this.getByPolicyAndPeriod(data.policy_id, data.period);
    if (existing) {
      throw new Error(`Premium already recorded for period ${data.period}`);
    }

    return this.create({
      policy_id: data.policy_id,
      user_id: data.user_id,
      amount: data.amount,
      period: data.period,
      status: data.status,
      collected_date: data.collected_date
        ? Timestamp.fromDate(data.collected_date)
        : undefined,
      notes: data.notes,
    } as Omit<Premium, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Bulk-generate pending premiums for a policy
   * based on its payment frequency and premium amount.
   */
  async generateForPolicy(
    policyId: string,
    userId: string
  ): Promise<{ created: number; skipped: number }> {
    const policy = await policyService.getById(policyId);
    if (!policy) throw new Error("Policy not found");

    const periods = this.calculatePeriods(policy);
    let created = 0;
    let skipped = 0;

    for (const period of periods) {
      const existing = await this.getByPolicyAndPeriod(policyId, period);
      if (existing) {
        skipped++;
        continue;
      }

      await this.create({
        policy_id: policyId,
        user_id: userId,
        amount: this.calculateInstallment(policy),
        period,
        status: "pending" as PremiumStatus,
      } as Omit<Premium, "id" | "createdAt" | "updatedAt">);
      created++;
    }

    return { created, skipped };
  }

  // ---- Read ----

  /**
   * Get premiums by policy
   */
  async getByPolicy(policyId: string): Promise<Premium[]> {
    return this.getAll(
      [{ field: "policy_id", operator: "==", value: policyId }],
      "period",
      "asc"
    );
  }

  /**
   * Get premiums by status
   */
  async getByStatus(status: PremiumStatus): Promise<Premium[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: status }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get a premium by policy + period (unique combo)
   */
  async getByPolicyAndPeriod(
    policyId: string,
    period: string
  ): Promise<Premium | null> {
    const results = await this.getAll([
      { field: "policy_id", operator: "==", value: policyId },
      { field: "period", operator: "==", value: period },
    ]);
    return results[0] || null;
  }

  /**
   * Get premiums collected by a specific user
   */
  async getByCollector(userId: string): Promise<Premium[]> {
    return this.getAll(
      [{ field: "user_id", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get overdue premiums (status pending and period is past)
   */
  async getOverdue(): Promise<Premium[]> {
    const pending = await this.getByStatus("pending");
    const now = new Date();
    const currentPeriod = this.formatPeriod(now, "monthly");

    return pending.filter((p) => p.period < currentPeriod);
  }

  /**
   * Get premiums collected within a date range
   */
  async getCollectedBetween(
    startDate: Date,
    endDate: Date
  ): Promise<Premium[]> {
    const start = Timestamp.fromDate(startDate);
    const end = Timestamp.fromDate(endDate);

    return this.getAll([
      { field: "status", operator: "==", value: "collected" },
      { field: "collected_date", operator: ">=", value: start },
      { field: "collected_date", operator: "<=", value: end },
    ]);
  }

  /**
   * Search premiums by policy number (denormalized search via policies)
   */
  async searchByPolicyNumber(
    policyNumber: string
  ): Promise<Premium[]> {
    // Find matching policies first
    const policies = await policyService.getAll([
      { field: "policy_number", operator: ">=", value: policyNumber.toUpperCase() },
      { field: "policy_number", operator: "<=", value: policyNumber.toUpperCase() + "\uf8ff" },
    ]);

    if (policies.length === 0) return [];

    const policyIds = policies.map((p) => p.id);
    const allPremiums: Premium[] = [];

    for (const pid of policyIds.slice(0, 10)) {
      const premiums = await this.getByPolicy(pid);
      allPremiums.push(...premiums);
    }

    return allPremiums;
  }

  // ---- Update ----

  /**
   * Mark a premium as collected
   */
  async markCollected(
    premiumId: string,
    collectedDate?: Date,
    notes?: string
  ): Promise<void> {
    const data: Record<string, unknown> = {
      status: "collected" as PremiumStatus,
      collected_date: collectedDate
        ? Timestamp.fromDate(collectedDate)
        : Timestamp.now(),
    };
    if (notes !== undefined) data.notes = notes;
    await this.update(premiumId, data as Partial<Premium>);
  }

  /**
   * Mark a premium as overdue
   */
  async markOverdue(premiumId: string): Promise<void> {
    await this.update(premiumId, {
      status: "overdue" as PremiumStatus,
    } as Partial<Premium>);
  }

  /**
   * Update premium status
   */
  async updateStatus(
    premiumId: string,
    status: PremiumStatus,
    notes?: string
  ): Promise<void> {
    const updateData: Partial<Premium> = { status } as Partial<Premium>;
    if (notes !== undefined) (updateData as Record<string, unknown>).notes = notes;
    if (status === "collected") {
      (updateData as Record<string, unknown>).collected_date = Timestamp.now();
    }
    await this.update(premiumId, updateData);
  }

  // ---- Stats ----

  /**
   * Get premium stats (total collected, pending, overdue, amounts)
   */
  async getStats(): Promise<{
    totalCollected: number;
    totalPending: number;
    totalOverdue: number;
    amountCollected: number;
    amountPending: number;
    amountOverdue: number;
  }> {
    const all = await this.getAll();

    const collected = all.filter((p) => p.status === "collected");
    const pending = all.filter((p) => p.status === "pending");
    const overdue = all.filter((p) => p.status === "overdue");

    return {
      totalCollected: collected.length,
      totalPending: pending.length,
      totalOverdue: overdue.length,
      amountCollected: collected.reduce((sum, p) => sum + (p.amount || 0), 0),
      amountPending: pending.reduce((sum, p) => sum + (p.amount || 0), 0),
      amountOverdue: overdue.reduce((sum, p) => sum + (p.amount || 0), 0),
    };
  }

  /**
   * Get monthly collection summary for a year
   */
  async getMonthlySummary(
    year: number
  ): Promise<{ month: string; collected: number; pending: number; amount: number }[]> {
    const all = await this.getAll();
    const months: { month: string; collected: number; pending: number; amount: number }[] = [];

    for (let m = 1; m <= 12; m++) {
      const prefix = `${year}-${m.toString().padStart(2, "0")}`;
      const monthPremiums = all.filter((p) => p.period.startsWith(prefix));

      months.push({
        month: prefix,
        collected: monthPremiums.filter((p) => p.status === "collected").length,
        pending: monthPremiums.filter((p) => p.status !== "collected").length,
        amount: monthPremiums
          .filter((p) => p.status === "collected")
          .reduce((sum, p) => sum + (p.amount || 0), 0),
      });
    }

    return months;
  }

  // ---- Helpers ----

  /**
   * Calculate payment periods for a policy based on frequency
   */
  private calculatePeriods(policy: Policy): string[] {
    const start = policy.start_date.toDate();
    const end = policy.end_date.toDate();
    const frequency = policy.payment_frequency || "annual";
    const periods: string[] = [];

    const current = new Date(start);

    while (current <= end) {
      periods.push(this.formatPeriod(current, frequency));

      switch (frequency) {
        case "monthly":
          current.setMonth(current.getMonth() + 1);
          break;
        case "quarterly":
          current.setMonth(current.getMonth() + 3);
          break;
        case "semi-annual":
          current.setMonth(current.getMonth() + 6);
          break;
        case "annual":
          current.setFullYear(current.getFullYear() + 1);
          break;
        case "single":
          return periods; // Only one period
        default:
          current.setFullYear(current.getFullYear() + 1);
      }
    }

    return periods;
  }

  /**
   * Format a date as period string
   */
  private formatPeriod(
    date: Date,
    frequency: string
  ): string {
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, "0");

    switch (frequency) {
      case "monthly":
        return `${y}-${m}`;
      case "quarterly": {
        const q = Math.ceil((date.getMonth() + 1) / 3);
        return `${y}-Q${q}`;
      }
      case "semi-annual": {
        const h = date.getMonth() < 6 ? "H1" : "H2";
        return `${y}-${h}`;
      }
      case "annual":
      case "single":
        return `${y}`;
      default:
        return `${y}-${m}`;
    }
  }

  /**
   * Calculate per-installment amount
   */
  private calculateInstallment(policy: Policy): number {
    const total = policy.premium_amount || 0;
    const frequency = policy.payment_frequency || "annual";

    switch (frequency) {
      case "monthly":
        return Math.round((total / 12) * 100) / 100;
      case "quarterly":
        return Math.round((total / 4) * 100) / 100;
      case "semi-annual":
        return Math.round((total / 2) * 100) / 100;
      case "annual":
      case "single":
        return total;
      default:
        return total;
    }
  }
}

export const premiumService = new PremiumService();
