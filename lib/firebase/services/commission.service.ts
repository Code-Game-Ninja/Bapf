import { Timestamp } from "firebase/firestore";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import {
  Commission,
  CommissionStatus,
  CommissionRule,
  Policy,
  PolicyType,
} from "@/lib/types";
import { policyService } from "./policy.service";

// ---- Commission Rule Service ----

class CommissionRuleService extends BaseFirestoreService<CommissionRule> {
  constructor() {
    super("commission_rules");
  }

  /**
   * Get active rules for a policy type
   */
  async getByPolicyType(policyType: PolicyType): Promise<CommissionRule[]> {
    return this.getAll([
      { field: "policy_type", operator: "==", value: policyType },
      { field: "isActive", operator: "==", value: true },
    ]);
  }

  /**
   * Get the best matching rule for a policy
   * Considers policy type, insurer, and premium tier
   */
  async findMatchingRule(policy: Policy): Promise<CommissionRule | null> {
    const rules = await this.getByPolicyType(policy.policy_type);

    if (rules.length === 0) return null;

    // Prefer insurer-specific rules first
    const insurerRules = rules.filter(
      (r) =>
        r.insurer_name &&
        r.insurer_name.toLowerCase() ===
          (policy.insurer_name || "").toLowerCase()
    );

    const candidates = insurerRules.length > 0 ? insurerRules : rules;

    // Find the best tier match
    const premiumAmount = policy.premium_amount || 0;

    const tieredMatch = candidates.find((r) => {
      const min = r.min_premium ?? 0;
      const max = r.max_premium ?? Infinity;
      return premiumAmount >= min && premiumAmount <= max;
    });

    return tieredMatch || candidates[0] || null;
  }

  /**
   * Get all active rules grouped by policy type
   */
  async getActiveGrouped(): Promise<Record<string, CommissionRule[]>> {
    const active = await this.getAll([
      { field: "isActive", operator: "==", value: true },
    ]);

    const grouped: Record<string, CommissionRule[]> = {};
    for (const rule of active) {
      if (!grouped[rule.policy_type]) {
        grouped[rule.policy_type] = [];
      }
      grouped[rule.policy_type].push(rule);
    }

    return grouped;
  }

  /**
   * Create a commission rule
   */
  async createRule(data: {
    policy_type: PolicyType;
    commission_type: "percentage" | "flat";
    value: number;
    min_premium?: number;
    max_premium?: number;
    insurer_name?: string;
  }): Promise<string> {
    return this.create({
      ...data,
      isActive: true,
    } as Omit<CommissionRule, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Toggle rule active status
   */
  async toggleActive(ruleId: string, isActive: boolean): Promise<void> {
    await this.update(ruleId, { isActive } as Partial<CommissionRule>);
  }
}

// ---- Commission Service ----

class CommissionService extends BaseFirestoreService<Commission> {
  constructor() {
    super("commissions");
  }

  /**
   * Calculate and create commission for a policy
   */
  async calculateForPolicy(
    policy: Policy,
    userId: string,
    userName: string
  ): Promise<string | null> {
    // Check if commission already exists
    const existing = await this.getByPolicy(policy.id);
    if (existing.length > 0) {
      throw new Error("Commission already exists for this policy");
    }

    // Find matching rule
    const rule = await commissionRuleService.findMatchingRule(policy);
    if (!rule) return null; // No rule found — no commission

    // Calculate amount
    const amount =
      rule.commission_type === "percentage"
        ? Math.round(((policy.premium_amount || 0) * rule.value) / 100 * 100) / 100
        : rule.value;

    return this.create({
      policy_id: policy.id,
      policy_number: policy.policy_number,
      user_id: userId,
      user_name: userName,
      amount,
      status: "pending" as CommissionStatus,
      rule_id: rule.id,
    } as Omit<Commission, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Bulk calculate commissions for all policies without one
   */
  async bulkCalculate(
    userId: string,
    userName: string
  ): Promise<{ created: number; skipped: number; noRule: number }> {
    const policies = await policyService.getAll(
      [{ field: "status", operator: "==", value: "active" }],
      "createdAt",
      "desc"
    );

    let created = 0;
    let skipped = 0;
    let noRule = 0;

    for (const policy of policies) {
      const existing = await this.getByPolicy(policy.id);
      if (existing.length > 0) {
        skipped++;
        continue;
      }

      try {
        const id = await this.calculateForPolicy(policy, userId, userName);
        if (id) {
          created++;
        } else {
          noRule++;
        }
      } catch {
        skipped++;
      }
    }

    return { created, skipped, noRule };
  }

  // ---- Read ----

  /**
   * Get commissions by policy
   */
  async getByPolicy(policyId: string): Promise<Commission[]> {
    return this.getAll([
      { field: "policy_id", operator: "==", value: policyId },
    ]);
  }

  /**
   * Get commissions by user (agent)
   */
  async getByUser(userId: string): Promise<Commission[]> {
    return this.getAll(
      [{ field: "user_id", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get commissions by status
   */
  async getByStatus(status: CommissionStatus): Promise<Commission[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: status }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Search commissions by policy number
   */
  async searchByPolicyNumber(query: string): Promise<Commission[]> {
    return this.getAll([
      { field: "policy_number", operator: ">=", value: query.toUpperCase() },
      {
        field: "policy_number",
        operator: "<=",
        value: query.toUpperCase() + "\uf8ff",
      },
    ]);
  }

  /**
   * Get commissions paid within a date range
   */
  async getPaidBetween(
    startDate: Date,
    endDate: Date
  ): Promise<Commission[]> {
    const start = Timestamp.fromDate(startDate);
    const end = Timestamp.fromDate(endDate);

    return this.getAll([
      { field: "status", operator: "==", value: "paid" },
      { field: "paid_date", operator: ">=", value: start },
      { field: "paid_date", operator: "<=", value: end },
    ]);
  }

  // ---- Update ----

  /**
   * Approve a pending commission
   */
  async approve(commissionId: string): Promise<void> {
    await this.update(commissionId, {
      status: "approved" as CommissionStatus,
    } as Partial<Commission>);
  }

  /**
   * Mark commission as paid
   */
  async markPaid(
    commissionId: string,
    paidDate?: Date
  ): Promise<void> {
    await this.update(commissionId, {
      status: "paid" as CommissionStatus,
      paid_date: paidDate
        ? Timestamp.fromDate(paidDate)
        : Timestamp.now(),
    } as Partial<Commission>);
  }

  /**
   * Bulk approve commissions
   */
  async bulkApprove(commissionIds: string[]): Promise<number> {
    let approved = 0;
    for (const id of commissionIds) {
      await this.approve(id);
      approved++;
    }
    return approved;
  }

  /**
   * Bulk mark as paid
   */
  async bulkMarkPaid(commissionIds: string[]): Promise<number> {
    let paid = 0;
    for (const id of commissionIds) {
      await this.markPaid(id);
      paid++;
    }
    return paid;
  }

  // ---- Stats ----

  /**
   * Get commission statistics
   */
  async getStats(): Promise<{
    totalPending: number;
    totalApproved: number;
    totalPaid: number;
    amountPending: number;
    amountApproved: number;
    amountPaid: number;
    totalAmount: number;
  }> {
    const all = await this.getAll();

    const pending = all.filter((c) => c.status === "pending");
    const approved = all.filter((c) => c.status === "approved");
    const paid = all.filter((c) => c.status === "paid");

    return {
      totalPending: pending.length,
      totalApproved: approved.length,
      totalPaid: paid.length,
      amountPending: pending.reduce((sum, c) => sum + (c.amount || 0), 0),
      amountApproved: approved.reduce((sum, c) => sum + (c.amount || 0), 0),
      amountPaid: paid.reduce((sum, c) => sum + (c.amount || 0), 0),
      totalAmount: all.reduce((sum, c) => sum + (c.amount || 0), 0),
    };
  }

  /**
   * Get user commission summary
   */
  async getUserSummary(
    userId: string
  ): Promise<{
    pending: number;
    approved: number;
    paid: number;
    totalEarned: number;
  }> {
    const userCommissions = await this.getByUser(userId);

    return {
      pending: userCommissions
        .filter((c) => c.status === "pending")
        .reduce((sum, c) => sum + (c.amount || 0), 0),
      approved: userCommissions
        .filter((c) => c.status === "approved")
        .reduce((sum, c) => sum + (c.amount || 0), 0),
      paid: userCommissions
        .filter((c) => c.status === "paid")
        .reduce((sum, c) => sum + (c.amount || 0), 0),
      totalEarned: userCommissions.reduce(
        (sum, c) => sum + (c.amount || 0),
        0
      ),
    };
  }
}

export const commissionRuleService = new CommissionRuleService();
export const commissionService = new CommissionService();
