import { Timestamp } from "firebase/firestore";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Renewal, RenewalStatus, Policy } from "@/lib/types";
import { policyService } from "./policy.service";

class RenewalService extends BaseFirestoreService<Renewal> {
  constructor() {
    super("renewals");
  }

  /**
   * Create a renewal record from a policy.
   * Skips archived or cancelled policies.
   */
  async createFromPolicy(
    policy: Policy,
    updatedBy: string
  ): Promise<string> {
    // Skip archived / cancelled policies
    if (policy.status === "archived" || policy.status === "cancelled") {
      throw new Error("Cannot create renewal for archived/cancelled policy");
    }

    // Check if renewal already exists for this policy
    const existing = await this.getByPolicy(policy.id);
    const activeRenewal = existing.find(
      (r) => r.status === "due" || r.status === "contacted"
    );
    if (activeRenewal) {
      throw new Error("An active renewal already exists for this policy");
    }

    return this.create({
      policy_id: policy.id,
      policy_number: policy.policy_number,
      customer_id: policy.customer_id,
      customer_name: policy.customer_name,
      status: "due" as RenewalStatus,
      due_date: policy.end_date,
      updated_by: updatedBy,
    } as Omit<Renewal, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Bulk-create renewals for all expiring policies within a date range.
   * Skips policies that already have an active renewal.
   */
  async bulkCreateFromExpiring(
    startDate: Date,
    endDate: Date,
    updatedBy: string
  ): Promise<{ created: number; skipped: number }> {
    const expiring = await policyService.getExpiringBetween(startDate, endDate);
    let created = 0;
    let skipped = 0;

    for (const policy of expiring) {
      // Skip archived/cancelled policies
      if (policy.status === "archived" || policy.status === "cancelled") {
        skipped++;
        continue;
      }
      try {
        await this.createFromPolicy(policy, updatedBy);
        created++;
      } catch {
        skipped++; // Already has active renewal
      }
    }

    return { created, skipped };
  }

  /**
   * Get renewals for a specific policy
   */
  async getByPolicy(policyId: string): Promise<Renewal[]> {
    return this.getAll(
      [{ field: "policy_id", operator: "==", value: policyId }],
      "due_date",
      "desc"
    );
  }

  /**
   * Get renewals by status
   */
  async getByStatus(status: RenewalStatus): Promise<Renewal[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: status }],
      "due_date",
      "asc"
    );
  }

  /**
   * Get renewals due between two dates
   */
  async getDueBetween(start: Date, end: Date): Promise<Renewal[]> {
    return this.getAll(
      [
        { field: "due_date", operator: ">=", value: Timestamp.fromDate(start) },
        { field: "due_date", operator: "<=", value: Timestamp.fromDate(end) },
      ],
      "due_date",
      "asc"
    );
  }

  /**
   * Get renewals due in the next N days
   */
  async getDueWithinDays(days: number): Promise<Renewal[]> {
    const now = new Date();
    const future = new Date(now);
    future.setDate(future.getDate() + days);
    return this.getDueBetween(now, future);
  }

  /**
   * Get overdue renewals (due_date < now, status = due | contacted)
   */
  async getOverdue(): Promise<Renewal[]> {
    const now = new Date();
    const all = await this.getAll(
      [
        { field: "due_date", operator: "<", value: Timestamp.fromDate(now) },
      ],
      "due_date",
      "asc"
    );
    return all.filter((r) => r.status === "due" || r.status === "contacted");
  }

  /**
   * Get renewals grouped by month for calendar view.
   * Returns a map: "YYYY-MM" → Renewal[]
   */
  async getGroupedByMonth(
    year: number,
    month?: number
  ): Promise<Record<string, Renewal[]>> {
    const start = new Date(year, month !== undefined ? month : 0, 1);
    const end = new Date(
      year,
      month !== undefined ? month + 1 : 12,
      0,
      23,
      59,
      59
    );

    const renewals = await this.getDueBetween(start, end);
    const grouped: Record<string, Renewal[]> = {};

    for (const r of renewals) {
      const d = r.due_date.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(r);
    }

    return grouped;
  }

  /**
   * Update renewal status
   */
  async updateStatus(
    renewalId: string,
    status: RenewalStatus,
    updatedBy: string,
    notes?: string
  ): Promise<void> {
    const updateData: Partial<Renewal> = {
      status,
      updated_by: updatedBy,
    } as Partial<Renewal>;

    if (notes) {
      (updateData as any).notes = notes;
    }

    if (status === "renewed") {
      (updateData as any).renewed_date = Timestamp.now();
    }

    await this.update(renewalId, updateData);
  }

  /**
   * Mark renewal as contacted
   */
  async markContacted(
    renewalId: string,
    updatedBy: string,
    notes?: string
  ): Promise<void> {
    return this.updateStatus(renewalId, "contacted", updatedBy, notes);
  }

  /**
   * Mark renewal as renewed (completed)
   */
  async markRenewed(
    renewalId: string,
    updatedBy: string,
    notes?: string
  ): Promise<void> {
    return this.updateStatus(renewalId, "renewed", updatedBy, notes);
  }

  /**
   * Mark renewal as lost
   */
  async markLost(
    renewalId: string,
    updatedBy: string,
    notes?: string
  ): Promise<void> {
    return this.updateStatus(renewalId, "lost", updatedBy, notes);
  }

  /**
   * Search renewals by policy number or customer name
   */
  async searchRenewals(queryStr: string): Promise<Renewal[]> {
    const q = queryStr.trim().toLowerCase();
    if (!q) return [];

    const all = await this.getAll([], "due_date", "asc");
    return all.filter(
      (r) =>
        r.policy_number?.toLowerCase().includes(q) ||
        r.customer_name?.toLowerCase().includes(q)
    );
  }

  /**
   * Get renewal stats for dashboard
   */
  async getStats(): Promise<{
    totalDue: number;
    contacted: number;
    renewed: number;
    lost: number;
    overdue: number;
  }> {
    const all = await this.getAll([], "due_date", "asc");
    const now = new Date();

    let totalDue = 0;
    let contacted = 0;
    let renewed = 0;
    let lost = 0;
    let overdue = 0;

    for (const r of all) {
      switch (r.status) {
        case "due":
          totalDue++;
          if (r.due_date.toDate() < now) overdue++;
          break;
        case "contacted":
          contacted++;
          if (r.due_date.toDate() < now) overdue++;
          break;
        case "renewed":
          renewed++;
          break;
        case "lost":
          lost++;
          break;
      }
    }

    return { totalDue, contacted, renewed, lost, overdue };
  }
}

export const renewalService = new RenewalService();
