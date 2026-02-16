import {
  Timestamp,
  DocumentSnapshot,
} from "firebase/firestore";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Policy, PolicyStatus, PolicyType } from "@/lib/types";

class PolicyService extends BaseFirestoreService<Policy> {
  constructor() {
    super("policies");
  }

  /**
   * Generate auto policy number: TYPE-YEAR-NNNN
   * e.g., MOTOR-2026-0001, HEALTH-2026-0002
   */
  async generatePolicyNumber(policyType: PolicyType): Promise<string> {
    const year = new Date().getFullYear();
    const counterKey = `policy_${policyType}_${year}`;
    const counter = await this.getNextCounter(counterKey);
    const prefix = policyType.toUpperCase();
    return `${prefix}-${year}-${counter.toString().padStart(4, "0")}`;
  }

  /**
   * Create a new policy with auto-generated policy number
   */
  async createPolicy(
    data: Omit<Policy, "id" | "createdAt" | "updatedAt" | "policy_number">,
    customPolicyNumber?: string
  ): Promise<{ id: string; policy_number: string }> {
    const policy_number = customPolicyNumber || await this.generatePolicyNumber(data.policy_type);

    // Check for duplicates
    const existing = await this.getByPolicyNumber(policy_number);
    if (existing) {
      throw new Error(`Policy number ${policy_number} already exists`);
    }

    const id = await this.create({
      ...data,
      policy_number,
    } as Omit<Policy, "id" | "createdAt" | "updatedAt">);

    return { id, policy_number };
  }

  /**
   * Get policy by policy number
   */
  async getByPolicyNumber(policyNumber: string): Promise<Policy | null> {
    const results = await this.getAll([
      { field: "policy_number", operator: "==", value: policyNumber },
    ]);
    return results[0] || null;
  }

  /**
   * Get policies by customer
   */
  async getByCustomer(customerId: string): Promise<Policy[]> {
    return this.getAll(
      [{ field: "customer_id", operator: "==", value: customerId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get policies assigned to an employee
   */
  async getByAssignedTo(userId: string): Promise<Policy[]> {
    return this.getAll(
      [{ field: "assigned_to", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get policies by status
   */
  async getByStatus(status: PolicyStatus): Promise<Policy[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: status }],
      "end_date",
      "asc"
    );
  }

  /**
   * Get policies by type
   */
  async getByType(policyType: PolicyType): Promise<Policy[]> {
    return this.getAll(
      [{ field: "policy_type", operator: "==", value: policyType }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get policies expiring within a date range
   */
  async getExpiringBetween(startDate: Date, endDate: Date): Promise<Policy[]> {
    return this.getAll(
      [
        { field: "end_date", operator: ">=", value: Timestamp.fromDate(startDate) },
        { field: "end_date", operator: "<=", value: Timestamp.fromDate(endDate) },
        { field: "status", operator: "==", value: "active" },
      ],
      "end_date",
      "asc"
    );
  }

  /**
   * Get expired policies (end_date < now, status still active)
   */
  async getExpired(): Promise<Policy[]> {
    return this.getAll(
      [
        { field: "end_date", operator: "<", value: Timestamp.now() },
        { field: "status", operator: "==", value: "active" },
      ],
      "end_date",
      "desc"
    );
  }

  /**
   * Get expiry buckets for the dashboard
   * @param assignedTo  Optional user ID — when set, only returns policies assigned to this user
   */
  async getExpiryBuckets(assignedTo?: string): Promise<{
    expired: Policy[];
    next7: Policy[];
    next30: Policy[];
    next90: Policy[];
    beyond90: Policy[];
  }> {
    const now = new Date();
    const d7 = new Date(now);
    d7.setDate(d7.getDate() + 7);
    const d30 = new Date(now);
    d30.setDate(d30.getDate() + 30);
    const d90 = new Date(now);
    d90.setDate(d90.getDate() + 90);
    const d365 = new Date(now);
    d365.setDate(d365.getDate() + 365);

    // Build filters — employee scoping adds assigned_to
    const filters: QueryFilter[] = [{ field: "status", operator: "==", value: "active" }];
    if (assignedTo) {
      filters.push({ field: "assigned_to", operator: "==", value: assignedTo });
    }

    // Fetch active policies (scoped if employee)
    const allActive = await this.getAll(
      filters,
      "end_date",
      "asc"
    );

    const nowTs = now.getTime();
    const d7Ts = d7.getTime();
    const d30Ts = d30.getTime();
    const d90Ts = d90.getTime();

    const expired: Policy[] = [];
    const next7: Policy[] = [];
    const next30: Policy[] = [];
    const next90: Policy[] = [];
    const beyond90: Policy[] = [];

    for (const policy of allActive) {
      const endMs = policy.end_date.toDate().getTime();
      if (endMs < nowTs) {
        expired.push(policy);
      } else if (endMs <= d7Ts) {
        next7.push(policy);
      } else if (endMs <= d30Ts) {
        next30.push(policy);
      } else if (endMs <= d90Ts) {
        next90.push(policy);
      } else {
        beyond90.push(policy);
      }
    }

    return { expired, next7, next30, next90, beyond90 };
  }

  /**
   * Update policy remark (any role)
   */
  async updateRemark(
    policyId: string,
    remark: string,
    updatedBy: string
  ): Promise<void> {
    await this.update(policyId, {
      remark,
      remark_updated_by: updatedBy,
      remark_updated_at: Timestamp.now(),
    });
  }

  /**
   * Lock policy for employee (after save)
   */
  async lockForEmployee(policyId: string): Promise<void> {
    await this.update(policyId, { lockedForEmployee: true });
  }

  /**
   * Unlock policy for employee (admin/manager action)
   */
  async unlockForEmployee(policyId: string): Promise<void> {
    await this.update(policyId, { lockedForEmployee: false });
  }

  /**
   * Check if an employee can edit a policy
   */
  async canEmployeeEdit(policyId: string): Promise<boolean> {
    const policy = await this.getById(policyId);
    if (!policy) return false;
    return !policy.lockedForEmployee;
  }

  /**
   * Update policy status
   */
  async updateStatus(policyId: string, status: PolicyStatus): Promise<void> {
    await this.update(policyId, { status });
  }

  /**
   * Search policies by policy number, customer name, or insurer.
   *
   * Uses Firestore prefix range queries for `policy_number` (indexed, uppercase).
   * Falls back to a bounded client-side filter for `customer_name` / `insurer_name`
   * when the query doesn't look like a policy number.
   */
  async searchPolicies(queryStr: string): Promise<Policy[]> {
    const q = queryStr.trim();
    if (!q) return [];

    const upper = q.toUpperCase();
    const lower = q.toLowerCase();

    // 1. Always try a policy_number prefix query (cheap indexed range scan)
    const byNumberPromise = this.getAll([
      { field: "policy_number", operator: ">=", value: upper },
      { field: "policy_number", operator: "<=", value: upper + "\uf8ff" },
    ]);

    // 2. If query matches a known policy type, fetch by type
    const policyTypes: string[] = ["health", "motor", "life", "fire", "marine", "travel", "liability", "property", "other"];
    const byTypePromise = policyTypes.includes(lower)
      ? this.getAll(
          [{ field: "policy_type", operator: "==", value: lower as PolicyType }],
          "createdAt",
          "desc"
        )
      : Promise.resolve([]);

    const [byNumber, byType] = await Promise.all([byNumberPromise, byTypePromise]);

    // 3. If policy_number or type queries already returned results, use them
    //    Otherwise fall back to client-side filter on customer_name / insurer_name
    //    with a limited fetch (most recent 500 policies)
    let byName: Policy[] = [];
    if (byNumber.length === 0 && byType.length === 0) {
      const recent = await this.getAll([], "createdAt", "desc");
      byName = recent.filter(
        (p) =>
          p.customer_name?.toLowerCase().includes(lower) ||
          p.insurer_name?.toLowerCase().includes(lower)
      );
    }

    // Deduplicate across all result sets
    const seen = new Set<string>();
    const results: Policy[] = [];
    for (const p of [...byNumber, ...byType, ...byName]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        results.push(p);
      }
    }
    return results;
  }

  /**
   * Check if policy number already exists (for bulk import dedup)
   */
  async policyNumberExists(policyNumber: string): Promise<boolean> {
    const results = await this.getAll([
      { field: "policy_number", operator: "==", value: policyNumber },
    ]);
    return results.length > 0;
  }

  /**
   * Get policies for weekly view (grouped by week)
   * @param weeksAhead  Number of weeks to look ahead
   * @param assignedTo  Optional user ID — when set, only returns policies assigned to this user
   */
  async getWeeklyExpiring(weeksAhead: number = 4, assignedTo?: string): Promise<Policy[]> {
    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + weeksAhead * 7);

    const filters: QueryFilter[] = [
      { field: "end_date", operator: ">=", value: Timestamp.fromDate(now) },
      { field: "end_date", operator: "<=", value: Timestamp.fromDate(end) },
      { field: "status", operator: "==", value: "active" },
    ];
    if (assignedTo) {
      filters.push({ field: "assigned_to", operator: "==", value: assignedTo });
    }

    return this.getAll(
      filters,
      "end_date",
      "asc"
    );
  }
}

export const policyService = new PolicyService();
