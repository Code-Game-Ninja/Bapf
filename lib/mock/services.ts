/**
 * Mock Service Layer — In-memory CRUD operations on mock data.
 * Replaces all Firebase service files. Mutations modify arrays in memory.
 */

import { Timestamp } from "@/lib/mock/timestamp";
import * as store from "@/lib/mock/data";
import type {
  User, Branch, Customer, Policy, Renewal, Premium, Commission,
  CommissionRule, Attendance, EarlyCheckoutRequest, Notification,
  Document, Campaign, AuditLog, CompanyTemplate, SystemConfig,
  Holiday, DailyReminder, ExpiryBucket,
  PolicyType, PolicyStatus, RenewalStatus, PremiumStatus, CommissionStatus,
  AuditAction, AttendanceStatus,
} from "@/lib/types";

// ── Helpers ──────────────────────────────────────────────────────

let idCounter = 1000;
function nextId(prefix: string): string {
  return `${prefix}-${++idCounter}`;
}

function applyFilters<T extends Record<string, unknown>>(
  items: T[],
  filters?: Array<{ field: string; operator: string; value: unknown }>
): T[] {
  if (!filters || filters.length === 0) return items;
  return items.filter((item) =>
    filters.every((f) => {
      const val = item[f.field];
      switch (f.operator) {
        case "==": return val === f.value;
        case "!=": return val !== f.value;
        case ">": return (val as number) > (f.value as number);
        case ">=": return (val as number) >= (f.value as number);
        case "<": return (val as number) < (f.value as number);
        case "<=": return (val as number) <= (f.value as number);
        case "in": return Array.isArray(f.value) && (f.value as unknown[]).includes(val);
        case "array-contains": return Array.isArray(val) && (val as unknown[]).includes(f.value);
        default: return true;
      }
    })
  );
}

function sortBy<T>(items: T[], field?: string, dir: "asc" | "desc" = "desc"): T[] {
  if (!field) return items;
  return [...items].sort((a, b) => {
    const aVal = (a as Record<string, unknown>)[field];
    const bVal = (b as Record<string, unknown>)[field];

    // Handle Timestamp
    const aTime = aVal instanceof Timestamp ? aVal.toMillis() : aVal;
    const bTime = bVal instanceof Timestamp ? bVal.toMillis() : bVal;

    if (typeof aTime === "string" && typeof bTime === "string") {
      return dir === "asc" ? aTime.localeCompare(bTime) : bTime.localeCompare(aTime);
    }
    if (typeof aTime === "number" && typeof bTime === "number") {
      return dir === "asc" ? aTime - bTime : bTime - aTime;
    }
    return 0;
  });
}

// ── Auth Service ─────────────────────────────────────────────────

export const authService = {
  async loginWithEmail(email: string, password: string): Promise<User> {
    const cred = store.DEMO_CREDENTIALS[email];
    if (!cred || cred.password !== password) {
      throw new Error("Invalid email or password");
    }
    if (cred.user.status !== "active") {
      throw new Error("Account is inactive. Contact admin.");
    }
    return cred.user;
  },

  async logout(): Promise<void> {
    // No-op for mock
  },

  async sendPasswordResetEmail(_email: string): Promise<void> {
    // Mock: just simulate success
    await new Promise((r) => setTimeout(r, 500));
  },

  onAuthStateChanged(_callback: (user: User | null) => void): () => void {
    // No-op — mock auth doesn't have persistent state changes
    return () => {};
  },
};

// ── User Service ─────────────────────────────────────────────────

export const userService = {
  async getAll(): Promise<User[]> {
    return [...store.users];
  },

  async getById(id: string): Promise<User | null> {
    return store.users.find((u) => u.id === id) || null;
  },

  async getByUid(uid: string): Promise<User | null> {
    return store.users.find((u) => u.uid === uid) || null;
  },

  async create(data: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
    const u: User = { ...data, id: nextId("user"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as User;
    store.users.push(u);
    return u;
  },

  async update(id: string, data: Partial<User>): Promise<void> {
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx >= 0) store.users[idx] = { ...store.users[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx >= 0) store.users.splice(idx, 1);
  },

  async count(): Promise<number> {
    return store.users.filter((u) => u.status === "active").length;
  },

  async getByRole(role: string): Promise<User[]> {
    return store.users.filter((u) => u.role === role && u.status === "active");
  },

  async setStatus(userId: string, status: "active" | "inactive"): Promise<void> {
    const idx = store.users.findIndex((u) => u.id === userId);
    if (idx >= 0) {
      store.users[idx].status = status;
      store.users[idx].updatedAt = Timestamp.now();
    }
  },
};

// ── Branch Service ───────────────────────────────────────────────

export const branchService = {
  async getAll(): Promise<Branch[]> {
    return [...store.branches];
  },

  async getById(id: string): Promise<Branch | null> {
    return store.branches.find((b) => b.id === id) || null;
  },
};

// ── Customer Service ─────────────────────────────────────────────

export const customerService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>, sortField?: string, sortDir?: "asc" | "desc"): Promise<Customer[]> {
    return sortBy(
      applyFilters(store.customers as unknown as Record<string, unknown>[], filters) as unknown as Customer[],
      sortField || "name",
      sortDir || "asc"
    );
  },

  async getById(id: string): Promise<Customer | null> {
    return store.customers.find((c) => c.id === id) || null;
  },

  async create(data: Omit<Customer, "id" | "createdAt" | "updatedAt">): Promise<Customer> {
    const c: Customer = {
      ...data,
      id: nextId("cust"),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    } as Customer;
    store.customers.push(c);
    return c;
  },

  async update(id: string, data: Partial<Customer>): Promise<void> {
    const idx = store.customers.findIndex((c) => c.id === id);
    if (idx >= 0) store.customers[idx] = { ...store.customers[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.customers.findIndex((c) => c.id === id);
    if (idx >= 0) store.customers.splice(idx, 1);
  },

  async searchByNameOrPhone(query: string): Promise<Customer[]> {
    const q = query.toLowerCase();
    return store.customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  },

  async count(): Promise<number> {
    return store.customers.length;
  },

  async getNextUid(): Promise<string> {
    const maxUid = Math.max(...store.customers.map((c) => parseInt(c.uid.replace("C-", ""))));
    return `C-${maxUid + 1}`;
  },

  async findMatchingCustomers(name: string, phone: string, email: string): Promise<Customer[]> {
    const q = name.toLowerCase();
    return store.customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone === phone || (email && c.email === email)
    );
  },

  async phoneExists(phone: string, excludeId?: string): Promise<boolean> {
    return store.customers.some((c) => c.phone === phone && c.id !== excludeId);
  },

  async emailExists(email: string, excludeId?: string): Promise<boolean> {
    return store.customers.some((c) => c.email === email && c.id !== excludeId);
  },

  async createCustomer(data: Partial<Customer> & { name: string; phone: string }): Promise<Customer> {
    const uid = await customerService.getNextUid();
    return customerService.create({ ...data, uid, email: data.email || "" } as any);
  },
};

// ── Policy Service ───────────────────────────────────────────────

export const policyService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>, sortField?: string, sortDir?: "asc" | "desc"): Promise<Policy[]> {
    return sortBy(
      applyFilters(store.policies as unknown as Record<string, unknown>[], filters) as unknown as Policy[],
      sortField || "createdAt",
      sortDir || "desc"
    );
  },

  async getById(id: string): Promise<Policy | null> {
    return store.policies.find((p) => p.id === id) || null;
  },

  async create(data: Omit<Policy, "id" | "createdAt" | "updatedAt">): Promise<Policy> {
    const p: Policy = {
      ...data,
      id: nextId("pol"),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    } as Policy;
    store.policies.push(p);
    return p;
  },

  async update(id: string, data: Partial<Policy>): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) store.policies[idx] = { ...store.policies[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) store.policies.splice(idx, 1);
  },

  async count(filters?: Array<{ field: string; operator: string; value: unknown }>): Promise<number> {
    return applyFilters(store.policies as unknown as Record<string, unknown>[], filters).length;
  },

  async getExpiryBuckets(assignedTo?: string): Promise<ExpiryBucket[]> {
    const now = Date.now();
    let activePolicies = store.policies.filter((p) => p.status === "active");
    if (assignedTo) activePolicies = activePolicies.filter((p) => p.assigned_to === assignedTo);

    const buckets: ExpiryBucket[] = [
      { label: "This Week", count: 0, policies: [] },
      { label: "This Month", count: 0, policies: [] },
      { label: "Next 3 Months", count: 0, policies: [] },
      { label: "Later", count: 0, policies: [] },
    ];

    for (const p of activePolicies) {
      const end = p.end_date.toDate().getTime();
      const diff = end - now;
      const days = diff / 86400000;
      if (days <= 7) { buckets[0].count++; buckets[0].policies.push(p); }
      else if (days <= 30) { buckets[1].count++; buckets[1].policies.push(p); }
      else if (days <= 90) { buckets[2].count++; buckets[2].policies.push(p); }
      else { buckets[3].count++; buckets[3].policies.push(p); }
    }
    return buckets;
  },

  async getWeeklyExpiring(weeksAhead: number = 4, assignedTo?: string): Promise<Policy[]> {
    const now = Date.now();
    const end = now + weeksAhead * 7 * 86400000;
    let activePolicies = store.policies.filter((p) => p.status === "active");
    if (assignedTo) activePolicies = activePolicies.filter((p) => p.assigned_to === assignedTo);
    return activePolicies.filter((p) => {
      const t = p.end_date.toDate().getTime();
      return t >= now && t <= end;
    });
  },

  async getNextPolicyNumber(type: string): Promise<string> {
    const prefix = type.toUpperCase().slice(0, 3);
    const year = new Date().getFullYear();
    const existing = store.policies.filter((p) => p.policy_number.startsWith(`${prefix}-${year}`));
    return `${prefix}-${year}-${String(existing.length + 1).padStart(4, "0")}`;
  },

  async createPolicy(data: Omit<Policy, "id" | "createdAt" | "updatedAt">): Promise<Policy> {
    return policyService.create(data);
  },

  async getByAssignedTo(userId: string): Promise<Policy[]> {
    return store.policies.filter((p) => p.assigned_to === userId && p.status === "active");
  },

  async updateRemark(id: string, remark: string, _userId: string): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) {
      store.policies[idx].remark = remark;
      store.policies[idx].updatedAt = Timestamp.now();
    }
  },

  async unlockForEmployee(id: string): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) {
      (store.policies[idx] as any).locked = false;
      store.policies[idx].updatedAt = Timestamp.now();
    }
  },

  async lockForEmployee(id: string): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) {
      (store.policies[idx] as any).locked = true;
      store.policies[idx].updatedAt = Timestamp.now();
    }
  },
};

// ── Renewal Service ──────────────────────────────────────────────

export const renewalService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>): Promise<Renewal[]> {
    return sortBy(
      applyFilters(store.renewals as unknown as Record<string, unknown>[], filters) as unknown as Renewal[],
      "due_date",
      "asc"
    );
  },

  async getById(id: string): Promise<Renewal | null> {
    return store.renewals.find((r) => r.id === id) || null;
  },

  async create(data: Omit<Renewal, "id" | "createdAt" | "updatedAt">): Promise<Renewal> {
    const r: Renewal = { ...data, id: nextId("ren"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Renewal;
    store.renewals.push(r);
    return r;
  },

  async update(id: string, data: Partial<Renewal>): Promise<void> {
    const idx = store.renewals.findIndex((r) => r.id === id);
    if (idx >= 0) store.renewals[idx] = { ...store.renewals[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.renewals.findIndex((r) => r.id === id);
    if (idx >= 0) store.renewals.splice(idx, 1);
  },

  async count(): Promise<number> {
    return store.renewals.length;
  },

  async getDueWithinDays(days: number): Promise<Renewal[]> {
    const now = Date.now();
    const end = now + days * 86400000;
    return store.renewals.filter((r) => {
      const d = r.due_date.toDate().getTime();
      return d >= now && d <= end && r.status !== "renewed";
    });
  },

  async getOverdue(): Promise<Renewal[]> {
    const now = Date.now();
    return store.renewals.filter(
      (r) => r.due_date.toDate().getTime() < now && r.status !== "renewed"
    );
  },

  async getGroupedByMonth(year: number, month: number): Promise<Record<string, Renewal[]>> {
    const result: Record<string, Renewal[]> = {};
    for (const r of store.renewals) {
      const d = r.due_date.toDate();
      if (d.getFullYear() === year && d.getMonth() + 1 === month) {
        const key = d.toISOString().split("T")[0];
        if (!result[key]) result[key] = [];
        result[key].push(r);
      }
    }
    return result;
  },

  async getStats() {
    const total = store.renewals.length;
    const due = store.renewals.filter((r) => r.status === "due").length;
    const contacted = store.renewals.filter((r) => r.status === "contacted").length;
    const renewed = store.renewals.filter((r) => r.status === "renewed").length;
    const lost = store.renewals.filter((r) => r.status === "lost").length;
    const overdue = store.renewals.filter((r) => r.due_date.toDate().getTime() < Date.now() && r.status !== "renewed").length;
    return { total, due, contacted, renewed, lost, totalDue: due, overdue };
  },

  async updateStatus(id: string, status: RenewalStatus, updatedBy: string, notes?: string): Promise<void> {
    const idx = store.renewals.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.renewals[idx].status = status;
      if (notes) (store.renewals[idx] as any).notes = notes;
      store.renewals[idx].updatedAt = Timestamp.now();
      (store.renewals[idx] as any).updated_by = updatedBy;
    }
  },

  async bulkCreateFromExpiring(startDate: Date, endDate: Date, userId: string): Promise<{ created: number; skipped: number }> {
    let created = 0;
    let skipped = 0;
    const expiring = store.policies.filter((p) => {
      if (p.status !== "active") return false;
      const d = p.end_date.toDate().getTime();
      return d >= startDate.getTime() && d <= endDate.getTime();
    });
    for (const p of expiring) {
      const existing = store.renewals.find((r) => r.policy_id === p.id && r.status !== "lost");
      if (existing) { skipped++; continue; }
      await renewalService.create({
        policy_id: p.id,
        policy_number: p.policy_number,
        customer_name: p.customer_name,
        customer_id: p.customer_id,
        policy_type: p.policy_type,
        insurer_name: p.insurer_name,
        premium_amount: p.premium_amount,
        due_date: p.end_date,
        status: "due" as RenewalStatus,
        assigned_to: p.assigned_to || userId,
        contact_history: [],
      } as any);
      created++;
    }
    return { created, skipped };
  },

  async markContacted(id: string, userId: string, note: string): Promise<void> {
    const idx = store.renewals.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.renewals[idx].status = "contacted" as RenewalStatus;
      const r = store.renewals[idx] as any;
      if (!r.contact_history) r.contact_history = [];
      r.contact_history.push({
        date: Timestamp.now(),
        user_id: userId,
        note,
      });
      store.renewals[idx].updatedAt = Timestamp.now();
    }
  },

  async createFromPolicy(policy: Policy, userId: string): Promise<Renewal> {
    return renewalService.create({
      policy_id: policy.id,
      policy_number: policy.policy_number,
      customer_name: policy.customer_name,
      customer_id: policy.customer_id,
      policy_type: policy.policy_type,
      insurer_name: policy.insurer_name,
      premium_amount: policy.premium_amount,
      due_date: policy.end_date,
      status: "due" as RenewalStatus,
      assigned_to: policy.assigned_to || userId,
      contact_history: [],
    } as any);
  },
};

// ── Premium Service ──────────────────────────────────────────────

export const premiumService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>): Promise<Premium[]> {
    return sortBy(
      applyFilters(store.premiums as unknown as Record<string, unknown>[], filters) as unknown as Premium[],
      "createdAt",
      "desc"
    );
  },

  async getById(id: string): Promise<Premium | null> {
    return store.premiums.find((p) => p.id === id) || null;
  },

  async create(data: Omit<Premium, "id" | "createdAt" | "updatedAt">): Promise<Premium> {
    const p: Premium = { ...data, id: nextId("prem"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Premium;
    store.premiums.push(p);
    return p;
  },

  async update(id: string, data: Partial<Premium>): Promise<void> {
    const idx = store.premiums.findIndex((p) => p.id === id);
    if (idx >= 0) store.premiums[idx] = { ...store.premiums[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.premiums.findIndex((p) => p.id === id);
    if (idx >= 0) store.premiums.splice(idx, 1);
  },

  async count(): Promise<number> {
    return store.premiums.length;
  },

  async getOverdue(): Promise<Premium[]> {
    return store.premiums.filter((p) => p.status === "overdue");
  },

  async getStats() {
    const total = store.premiums.length;
    const pendingList = store.premiums.filter((p) => p.status === "pending");
    const collectedList = store.premiums.filter((p) => p.status === "collected");
    const overdueList = store.premiums.filter((p) => p.status === "overdue");
    const totalAmount = store.premiums.reduce((s, p) => s + p.amount, 0);
    return {
      total,
      pending: pendingList.length,
      collected: collectedList.length,
      overdue: overdueList.length,
      totalAmount,
      collectedAmount: collectedList.reduce((s, p) => s + p.amount, 0),
      totalCollected: collectedList.length,
      amountCollected: collectedList.reduce((s, p) => s + p.amount, 0),
      totalPending: pendingList.length,
      amountPending: pendingList.reduce((s, p) => s + p.amount, 0),
      totalOverdue: overdueList.length,
      amountOverdue: overdueList.reduce((s, p) => s + p.amount, 0),
    };
  },

  async getMonthlySummary(year: number) {
    const months = Array.from({ length: 12 }, (_, i) => {
      const monthStr = `${year}-${String(i + 1).padStart(2, "0")}`;
      const monthPremiums = store.premiums.filter((p) => p.period === monthStr);
      const total = monthPremiums.reduce((s, p) => s + p.amount, 0);
      const collected = monthPremiums.filter((p) => p.status === "collected").reduce((s, p) => s + p.amount, 0);
      const pending = monthPremiums.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
      return {
        month: monthStr,
        total,
        amount: total,
        collected,
        pending,
        count: monthPremiums.length,
      };
    });
    return months;
  },

  async updateStatus(id: string, status: PremiumStatus, notes?: string): Promise<void> {
    const idx = store.premiums.findIndex((p) => p.id === id);
    if (idx >= 0) {
      store.premiums[idx].status = status;
      if (notes) (store.premiums[idx] as any).notes = notes;
      store.premiums[idx].updatedAt = Timestamp.now();
    }
  },

  async markCollected(id: string): Promise<void> {
    return premiumService.updateStatus(id, "collected" as PremiumStatus);
  },

  async markOverdue(id: string): Promise<void> {
    return premiumService.updateStatus(id, "overdue" as PremiumStatus);
  },

  async generateForPolicy(policyId: string, userId: string): Promise<{ created: number; skipped: number }> {
    const policy = store.policies.find((p) => p.id === policyId);
    if (!policy) return { created: 0, skipped: 0 };
    const existing = store.premiums.filter((p) => p.policy_id === policyId);
    if (existing.length > 0) return { created: 0, skipped: 1 };
    const now = new Date();
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    await premiumService.create({
      policy_id: policyId,
      policy_number: policy.policy_number,
      customer_name: policy.customer_name,
      customer_id: policy.customer_id,
      amount: policy.premium_amount,
      period,
      due_date: Timestamp.fromDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      status: "pending" as PremiumStatus,
      created_by: userId,
    } as any);
    return { created: 1, skipped: 0 };
  },
};

// ── Commission Service ───────────────────────────────────────────

export const commissionService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>): Promise<Commission[]> {
    return sortBy(
      applyFilters(store.commissions as unknown as Record<string, unknown>[], filters) as unknown as Commission[],
      "createdAt",
      "desc"
    );
  },

  async getById(id: string): Promise<Commission | null> {
    return store.commissions.find((c) => c.id === id) || null;
  },

  async create(data: Omit<Commission, "id" | "createdAt" | "updatedAt">): Promise<Commission> {
    const c: Commission = { ...data, id: nextId("comm"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Commission;
    store.commissions.push(c);
    return c;
  },

  async update(id: string, data: Partial<Commission>): Promise<void> {
    const idx = store.commissions.findIndex((c) => c.id === id);
    if (idx >= 0) store.commissions[idx] = { ...store.commissions[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.commissions.findIndex((c) => c.id === id);
    if (idx >= 0) store.commissions.splice(idx, 1);
  },

  async approve(id: string): Promise<void> {
    const idx = store.commissions.findIndex((c) => c.id === id);
    if (idx >= 0) {
      store.commissions[idx].status = "approved";
      store.commissions[idx].updatedAt = Timestamp.now();
    }
  },

  async markPaid(id: string): Promise<void> {
    const idx = store.commissions.findIndex((c) => c.id === id);
    if (idx >= 0) {
      store.commissions[idx].status = "paid";
      store.commissions[idx].updatedAt = Timestamp.now();
    }
  },

  async bulkCalculate(userId: string, userName: string): Promise<{ created: number; skipped: number; noRule: number }> {
    let created = 0;
    let skipped = 0;
    let noRule = 0;
    const userPolicies = store.policies.filter((p) => p.assigned_to === userId || p.created_by === userId);
    for (const policy of userPolicies) {
      const existing = store.commissions.find((c) => c.policy_id === policy.id && c.user_id === userId);
      if (existing) { skipped++; continue; }
      const rule = store.commissionRules.find((r) => r.policy_type === policy.policy_type && r.isActive);
      if (!rule) { noRule++; continue; }
      const amount = policy.premium_amount * (rule.value / 100);
      await commissionService.create({
        policy_id: policy.id,
        user_id: userId,
        user_name: userName,
        policy_number: policy.policy_number,
        customer_name: policy.customer_name,
        policy_type: policy.policy_type,
        premium_amount: policy.premium_amount,
        rate: rule.value,
        amount,
        status: "pending",
      } as any);
      created++;
    }
    return { created, skipped, noRule };
  },

  async count(): Promise<number> {
    return store.commissions.length;
  },

  async getStats() {
    const total = store.commissions.length;
    const pendingList = store.commissions.filter((c) => c.status === "pending");
    const approvedList = store.commissions.filter((c) => c.status === "approved");
    const paidList = store.commissions.filter((c) => c.status === "paid");
    const totalAmount = store.commissions.reduce((s, c) => s + c.amount, 0);
    return {
      total,
      pending: pendingList.length,
      approved: approvedList.length,
      paid: paidList.length,
      totalPending: pendingList.length,
      totalApproved: approvedList.length,
      totalPaid: paidList.length,
      amountPending: pendingList.reduce((s, c) => s + c.amount, 0),
      amountApproved: approvedList.reduce((s, c) => s + c.amount, 0),
      amountPaid: paidList.reduce((s, c) => s + c.amount, 0),
      totalAmount,
      paidAmount: paidList.reduce((s, c) => s + c.amount, 0),
    };
  },

  async getUserSummary(userId: string) {
    const userComms = store.commissions.filter((c) => c.user_id === userId);
    return {
      total: userComms.length,
      totalAmount: userComms.reduce((s, c) => s + c.amount, 0),
      paidAmount: userComms.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
      pendingAmount: userComms.filter((c) => c.status !== "paid").reduce((s, c) => s + c.amount, 0),
    };
  },
};

export const commissionRuleService = {
  async getAll(): Promise<CommissionRule[]> {
    return [...store.commissionRules];
  },

  async create(data: Omit<CommissionRule, "id" | "createdAt" | "updatedAt">): Promise<CommissionRule> {
    const r: CommissionRule = { ...data, id: nextId("rule"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as CommissionRule;
    store.commissionRules.push(r);
    return r;
  },

  async update(id: string, data: Partial<CommissionRule>): Promise<void> {
    const idx = store.commissionRules.findIndex((r) => r.id === id);
    if (idx >= 0) store.commissionRules[idx] = { ...store.commissionRules[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.commissionRules.findIndex((r) => r.id === id);
    if (idx >= 0) store.commissionRules.splice(idx, 1);
  },

  async getActiveGrouped(): Promise<Record<string, CommissionRule[]>> {
    const active = store.commissionRules.filter((r) => r.isActive);
    const grouped: Record<string, CommissionRule[]> = {};
    for (const r of active) {
      if (!grouped[r.policy_type]) grouped[r.policy_type] = [];
      grouped[r.policy_type].push(r);
    }
    return grouped;
  },

  async toggleActive(id: string, isActive: boolean): Promise<void> {
    const idx = store.commissionRules.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.commissionRules[idx].isActive = isActive;
      store.commissionRules[idx].updatedAt = Timestamp.now();
    }
  },

  async createRule(data: Partial<CommissionRule> & { policy_type: string; commission_type: string; value: number }): Promise<CommissionRule> {
    return commissionRuleService.create({ ...data, isActive: data.isActive ?? true } as any);
  },
};

// ── Attendance Service ───────────────────────────────────────────

export const attendanceService = {
  async getAll(filters?: Array<{ field: string; operator: string; value: unknown }>): Promise<Attendance[]> {
    return applyFilters(store.attendance as unknown as Record<string, unknown>[], filters) as unknown as Attendance[];
  },

  async getById(id: string): Promise<Attendance | null> {
    return store.attendance.find((a) => a.id === id) || null;
  },

  async checkIn(userId: string, userName: string, branchId?: string): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0];
    const existing = store.attendance.find((a) => a.user_id === userId && a.date === today);
    if (existing) {
      existing.check_in = Timestamp.now();
      existing.status = "present";
      existing.updatedAt = Timestamp.now();
      return existing;
    }
    const a: Attendance = {
      id: nextId("att"),
      user_id: userId,
      user_name: userName,
      date: today,
      check_in: Timestamp.now(),
      status: "present",
      branch_id: branchId,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
    store.attendance.push(a);
    return a;
  },

  async checkOut(id: string): Promise<void> {
    const a = store.attendance.find((a) => a.id === id);
    if (a) {
      a.check_out = Timestamp.now();
      if (a.check_in) {
        a.worked_hours = Math.round((Timestamp.now().toMillis() - a.check_in.toMillis()) / 3600000 * 10) / 10;
      }
      a.updatedAt = Timestamp.now();
    }
  },

  async update(id: string, data: Partial<Attendance>): Promise<void> {
    const idx = store.attendance.findIndex((a) => a.id === id);
    if (idx >= 0) store.attendance[idx] = { ...store.attendance[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.attendance.findIndex((a) => a.id === id);
    if (idx >= 0) store.attendance.splice(idx, 1);
  },

  async getByUserMonth(userId: string, year: number, month: number): Promise<Attendance[]> {
    return store.attendance.filter((a) => {
      const d = new Date(a.date);
      return a.user_id === userId && d.getFullYear() === year && d.getMonth() + 1 === month;
    });
  },

  async getUserMonthlyStats(userId: string, year: number, month: number) {
    const records = await attendanceService.getByUserMonth(userId, year, month);
    const totalWorkedHours = records.reduce((s, a) => s + (a.worked_hours || 0), 0);
    const totalDays = records.length;
    return {
      present: records.filter((a) => a.status === "present").length,
      absent: records.filter((a) => a.status === "absent").length,
      late: records.filter((a) => a.status === "late").length,
      halfDay: records.filter((a) => a.status === "half-day").length,
      leave: records.filter((a) => a.status === "leave").length,
      totalWorkedHours,
      totalDays,
      avgWorkedHours: totalDays > 0 ? +(totalWorkedHours / totalDays).toFixed(1) : 0,
    };
  },

  async getUserCalendar(userId: string, year: number, month: number): Promise<Record<string, Attendance>> {
    const records = await attendanceService.getByUserMonth(userId, year, month);
    const map: Record<string, Attendance> = {};
    for (const r of records) map[r.date] = r;
    return map;
  },

  async getTodayStats() {
    const today = new Date().toISOString().split("T")[0];
    const todayRecords = store.attendance.filter((a) => a.date === today);
    return {
      present: todayRecords.filter((a) => a.status === "present").length,
      absent: 0,
      late: todayRecords.filter((a) => a.status === "late").length,
      halfDay: todayRecords.filter((a) => a.status === "half-day").length,
      leave: todayRecords.filter((a) => a.status === "leave").length,
      total: store.users.filter((u) => u.status === "active").length,
      checkedIn: todayRecords.filter((a) => a.check_in).length,
      checkedOut: todayRecords.filter((a) => a.check_out).length,
    };
  },

  async overrideStatus(id: string, status: string, adminName: string, reason?: string): Promise<void> {
    const idx = store.attendance.findIndex((a) => a.id === id);
    if (idx >= 0) {
      store.attendance[idx].status = status as AttendanceStatus;
      (store.attendance[idx] as any).override_by = adminName;
      (store.attendance[idx] as any).override_reason = reason;
      store.attendance[idx].updatedAt = Timestamp.now();
    }
  },

  setLateThreshold(_time: string): void {
    // no-op in mock
  },
};

export const holidayService = {
  async getByYear(year: number): Promise<Holiday[]> {
    return store.holidays.filter((h) => h.date.startsWith(String(year)));
  },

  async create(data: Omit<Holiday, "id" | "createdAt" | "updatedAt">): Promise<Holiday> {
    const h: Holiday = { ...data, id: nextId("hol"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Holiday;
    store.holidays.push(h);
    return h;
  },

  async createHoliday(data: Omit<Holiday, "id" | "createdAt" | "updatedAt">): Promise<Holiday> {
    return holidayService.create(data);
  },

  async update(id: string, data: Partial<Holiday>): Promise<void> {
    const idx = store.holidays.findIndex((h) => h.id === id);
    if (idx >= 0) store.holidays[idx] = { ...store.holidays[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.holidays.findIndex((h) => h.id === id);
    if (idx >= 0) store.holidays.splice(idx, 1);
  },
};

export const earlyCheckoutService = {
  async create(data: Omit<EarlyCheckoutRequest, "id" | "createdAt" | "updatedAt">): Promise<EarlyCheckoutRequest> {
    const r: EarlyCheckoutRequest = { ...data, id: nextId("eco"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as EarlyCheckoutRequest;
    store.earlyCheckoutRequests.push(r);
    return r;
  },

  async update(id: string, data: Partial<EarlyCheckoutRequest>): Promise<void> {
    const idx = store.earlyCheckoutRequests.findIndex((r) => r.id === id);
    if (idx >= 0) store.earlyCheckoutRequests[idx] = { ...store.earlyCheckoutRequests[idx], ...data, updatedAt: Timestamp.now() };
  },

  async getByDate(dateStr: string): Promise<EarlyCheckoutRequest[]> {
    return store.earlyCheckoutRequests.filter((r) => r.date === dateStr);
  },

  async submitRequest(data: Partial<EarlyCheckoutRequest> & { user_id: string; user_name: string; attendance_id: string; date: string; reason: string }): Promise<EarlyCheckoutRequest> {
    return earlyCheckoutService.create({ ...data, status: "pending" } as any);
  },

  async approve(id: string, approverName: string): Promise<void> {
    const idx = store.earlyCheckoutRequests.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.earlyCheckoutRequests[idx].status = "approved";
      (store.earlyCheckoutRequests[idx] as any).approved_by = approverName;
      store.earlyCheckoutRequests[idx].updatedAt = Timestamp.now();
    }
  },

  async reject(id: string, rejectorName: string, reason?: string): Promise<void> {
    const idx = store.earlyCheckoutRequests.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.earlyCheckoutRequests[idx].status = "rejected";
      (store.earlyCheckoutRequests[idx] as any).rejected_by = rejectorName;
      if (reason) (store.earlyCheckoutRequests[idx] as any).rejection_reason = reason;
      store.earlyCheckoutRequests[idx].updatedAt = Timestamp.now();
    }
  },
};

// ── Document Service ─────────────────────────────────────────────

export const documentService = {
  async getAll(): Promise<Document[]> {
    return sortBy([...store.documents], "createdAt", "desc");
  },

  async getById(id: string): Promise<Document | null> {
    return store.documents.find((d) => d.id === id) || null;
  },

  async create(data: Omit<Document, "id" | "createdAt" | "updatedAt">): Promise<Document> {
    const d: Document = { ...data, id: nextId("doc"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Document;
    store.documents.push(d);
    return d;
  },

  async delete(id: string): Promise<void> {
    const idx = store.documents.findIndex((d) => d.id === id);
    if (idx >= 0) store.documents.splice(idx, 1);
  },

  async getStats() {
    return {
      total: store.documents.length,
      byType: store.documents.reduce((acc, d) => {
        acc[d.document_type] = (acc[d.document_type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      totalSize: store.documents.reduce((s, d) => s + (d.file_size || 0), 0),
    };
  },

  async uploadAndCreate(
    file: File,
    metadata: { policy_id?: string; customer_id?: string; uploaded_by: string; document_type: string },
    onProgress?: (p: number) => void
  ): Promise<Document> {
    // Simulate upload progress
    if (onProgress) {
      for (let i = 0; i <= 100; i += 20) {
        await new Promise((r) => setTimeout(r, 100));
        onProgress(i);
      }
    }
    return documentService.create({
      ...metadata,
      file_name: file.name,
      file_size: file.size,
      file_type: file.type,
      file_url: URL.createObjectURL(file),
      status: "active",
    } as any);
  },

  async deleteWithFile(id: string): Promise<void> {
    return documentService.delete(id);
  },
};

// ── Notification Service ─────────────────────────────────────────

export const notificationService = {
  async getByUser(userId: string): Promise<Notification[]> {
    return sortBy(
      store.notifications.filter((n) => n.user_id === userId),
      "createdAt",
      "desc"
    );
  },

  async markAsRead(id: string): Promise<void> {
    const n = store.notifications.find((n) => n.id === id);
    if (n) n.read = true;
  },

  async markAllRead(userId: string): Promise<void> {
    for (const n of store.notifications) {
      if (n.user_id === userId) n.read = true;
    }
  },

  async markAllAsRead(userId: string): Promise<void> {
    return notificationService.markAllRead(userId);
  },

  async clearAll(userId: string): Promise<void> {
    const toRemove = store.notifications.filter((n) => n.user_id === userId).map((n) => n.id);
    for (const id of toRemove) {
      const idx = store.notifications.findIndex((n) => n.id === id);
      if (idx >= 0) store.notifications.splice(idx, 1);
    }
  },

  async broadcast(userIds: string[], data: { title: string; message: string; type: string; link?: string }): Promise<void> {
    for (const uid of userIds) {
      await notificationService.create({
        user_id: uid,
        title: data.title,
        message: data.message,
        type: data.type,
        link: data.link,
        read: false,
      } as any);
    }
  },

  async getUnreadCount(userId: string): Promise<number> {
    return store.notifications.filter((n) => n.user_id === userId && !n.read).length;
  },

  async delete(id: string): Promise<void> {
    const idx = store.notifications.findIndex((n) => n.id === id);
    if (idx >= 0) store.notifications.splice(idx, 1);
  },

  async create(data: Omit<Notification, "id" | "createdAt" | "updatedAt">): Promise<Notification> {
    const n: Notification = { ...data, id: nextId("notif"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Notification;
    store.notifications.push(n);
    return n;
  },
};

// ── Campaign Service ─────────────────────────────────────────────

export const campaignService = {
  async getAll(): Promise<Campaign[]> {
    return sortBy([...store.campaigns], "createdAt", "desc");
  },

  async getById(id: string): Promise<Campaign | null> {
    return store.campaigns.find((c) => c.id === id) || null;
  },

  async create(data: Omit<Campaign, "id" | "createdAt" | "updatedAt">): Promise<Campaign> {
    const c: Campaign = { ...data, id: nextId("camp"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as Campaign;
    store.campaigns.push(c);
    return c;
  },

  async update(id: string, data: Partial<Campaign>): Promise<void> {
    const idx = store.campaigns.findIndex((c) => c.id === id);
    if (idx >= 0) store.campaigns[idx] = { ...store.campaigns[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.campaigns.findIndex((c) => c.id === id);
    if (idx >= 0) store.campaigns.splice(idx, 1);
  },

  async getStats() {
    const totalBudget = store.campaigns.reduce((s, c) => s + c.budget, 0);
    const totalPremiumGenerated = store.campaigns.reduce((s, c) => s + (c.total_premium_generated || 0), 0);
    return {
      total: store.campaigns.length,
      active: store.campaigns.filter((c) => c.status === "active").length,
      completed: store.campaigns.filter((c) => c.status === "completed").length,
      draft: store.campaigns.filter((c) => c.status === "draft").length,
      totalBudget,
      totalPremiumGenerated,
      overallROI: totalBudget > 0 ? +((totalPremiumGenerated / totalBudget) * 100).toFixed(1) : 0,
    };
  },
};

// ── Audit Log Service ────────────────────────────────────────────

export const auditLogService = {
  async getAll(): Promise<AuditLog[]> {
    return sortBy([...store.auditLogs], "createdAt", "desc");
  },

  async create(data: Omit<AuditLog, "id" | "createdAt" | "updatedAt">): Promise<AuditLog> {
    const l: AuditLog = { ...data, id: nextId("log"), createdAt: Timestamp.now(), updatedAt: Timestamp.now() } as AuditLog;
    store.auditLogs.push(l);
    return l;
  },

  async log(
    userId: string,
    userName: string,
    action: AuditAction,
    module: string,
    details: string
  ): Promise<void> {
    await auditLogService.create({
      user_id: userId,
      user_name: userName,
      action,
      module,
      details,
      ip_address: "127.0.0.1",
    });
  },

  async logAction(
    userId: string,
    userName: string,
    action: AuditAction,
    module: string,
    details: string
  ): Promise<void> {
    return auditLogService.log(userId, userName, action, module, details);
  },

  async getStats() {
    const total = store.auditLogs.length;
    const today = new Date().toISOString().split("T")[0];
    const todayCount = store.auditLogs.filter((l) => {
      const d = l.createdAt?.toDate?.();
      return d && d.toISOString().split("T")[0] === today;
    }).length;
    const byAction = store.auditLogs.reduce((acc, l) => {
      acc[l.action] = (acc[l.action] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const byModule = store.auditLogs.reduce((acc, l) => {
      acc[l.module] = (acc[l.module] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    return { total, todayCount, byAction, byModule };
  },

  async getByUser(userId: string): Promise<AuditLog[]> {
    return sortBy(
      store.auditLogs.filter((l) => l.user_id === userId),
      "createdAt",
      "desc"
    );
  },
};

// ── Settings Service ─────────────────────────────────────────────

export const settingsService = {
  async getAllSettings(): Promise<SystemConfig[]> {
    return [...store.systemConfig];
  },

  async getByCategory(category: string): Promise<SystemConfig[]> {
    return store.systemConfig.filter((c) => c.category === category);
  },

  async getValue<V = unknown>(key: string): Promise<V | null> {
    const cfg = store.systemConfig.find((c) => c.key === key);
    return cfg ? (cfg.value as V) : null;
  },

  async setValue(key: string, value: unknown): Promise<void> {
    const idx = store.systemConfig.findIndex((c) => c.key === key);
    if (idx >= 0) {
      store.systemConfig[idx].value = value;
      store.systemConfig[idx].updatedAt = Timestamp.now();
    }
  },

  async getAll(): Promise<SystemConfig[]> {
    return settingsService.getAllSettings();
  },

  async upsert(key: string, value: unknown, category: string, description?: string): Promise<void> {
    const idx = store.systemConfig.findIndex((c) => c.key === key);
    if (idx >= 0) {
      store.systemConfig[idx].value = value;
      store.systemConfig[idx].category = category;
      store.systemConfig[idx].description = description;
      store.systemConfig[idx].updatedAt = Timestamp.now();
    } else {
      store.systemConfig.push({
        id: nextId("cfg"),
        key,
        value,
        category,
        description,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      } as SystemConfig);
    }
  },

  async update(id: string, data: Partial<SystemConfig>): Promise<void> {
    const idx = store.systemConfig.findIndex((c) => c.id === id);
    if (idx >= 0) store.systemConfig[idx] = { ...store.systemConfig[idx], ...data, updatedAt: Timestamp.now() };
  },

  async delete(id: string): Promise<void> {
    const idx = store.systemConfig.findIndex((c) => c.id === id);
    if (idx >= 0) store.systemConfig.splice(idx, 1);
  },
};

// ── Archive Service ──────────────────────────────────────────────

export const archiveService = {
  async getAll(): Promise<Policy[]> {
    return store.policies.filter(
      (p) => p.status === "archived" || p.status === "cancelled" || p.status === "expired"
    );
  },

  async getByStatus(status: string): Promise<Policy[]> {
    return store.policies.filter((p) => p.status === status);
  },

  async getStats() {
    const archived = store.policies.filter((p) => p.status === "archived").length;
    const cancelled = store.policies.filter((p) => p.status === "cancelled").length;
    const expired = store.policies.filter((p) => p.status === "expired").length;
    return { total: archived + cancelled + expired, archived, cancelled, expired };
  },

  async restore(id: string): Promise<void> {
    const idx = store.policies.findIndex((p) => p.id === id);
    if (idx >= 0) {
      store.policies[idx].status = "active";
      store.policies[idx].updatedAt = Timestamp.now();
    }
  },

  async restorePolicy(id: string): Promise<void> {
    return this.restore(id);
  },
};

// ── Dashboard Service ────────────────────────────────────────────

export const dashboardService = {
  async getStats() {
    const today = new Date().toISOString().split("T")[0];
    const todayRecords = store.attendance.filter((a) => a.date === today);
    return {
      totalPolicies: store.policies.length,
      activePolicies: store.policies.filter((p) => p.status === "active").length,
      totalCustomers: store.customers.length,
      totalPremiums: store.premiums.reduce((s, p) => s + p.amount, 0),
      collectedPremiums: store.premiums.filter((p) => p.status === "collected").reduce((s, p) => s + p.amount, 0),
      pendingRenewals: store.renewals.filter((r) => r.status === "due" || r.status === "contacted").length,
      totalCommissions: store.commissions.reduce((s, c) => s + c.amount, 0),
      expiringThisWeek: store.policies.filter((p) => {
        if (p.status !== "active") return false;
        const d = p.end_date.toDate().getTime() - Date.now();
        return d > 0 && d <= 7 * 86400000;
      }).length,
      presentToday: todayRecords.filter((a) => a.status === "present").length,
      onLeaveToday: todayRecords.filter((a) => a.status === "leave").length,
      totalCommissionEarned: store.commissions.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
      premiumOverdue: store.premiums.filter((p) => p.status === "overdue").length,
      overdueRenewals: store.renewals.filter((r) => r.due_date.toDate().getTime() < Date.now() && r.status !== "renewed").length,
      amountCollected: store.premiums.filter((p) => p.status === "collected").reduce((s, p) => s + p.amount, 0),
      amountPending: store.premiums.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0),
    };
  },

  async getRecentActivity(limit: number = 10) {
    const logs = sortBy([...store.auditLogs], "createdAt", "desc").slice(0, limit);
    return logs.map((l) => ({
      id: l.id,
      icon: l.action === "create" ? "plus" : l.action === "update" ? "edit" : l.action === "delete" ? "trash" : "info",
      title: `${l.user_name} ${l.action}d ${l.module}`,
      description: l.details,
      timestamp: l.createdAt.toDate(),
    }));
  },

  async getUpcomingRenewals(): Promise<Renewal[]> {
    const now = Date.now();
    return store.renewals
      .filter((r) => r.due_date.toDate().getTime() >= now && r.status !== "renewed")
      .sort((a, b) => a.due_date.toDate().getTime() - b.due_date.toDate().getTime())
      .slice(0, 10);
  },

  async getOverdueItems() {
    return {
      premiums: store.premiums.filter((p) => p.status === "overdue").slice(0, 5),
      renewals: store.renewals.filter((r) => r.due_date.toDate().getTime() < Date.now() && r.status !== "renewed").slice(0, 5),
      overdueRenewals: store.renewals.filter((r) => r.due_date.toDate().getTime() < Date.now() && r.status !== "renewed").slice(0, 5),
      overduePremiums: store.premiums.filter((p) => p.status === "overdue").slice(0, 5),
    };
  },
};

// ── Reports Service ──────────────────────────────────────────────

export const reportsService = {
  async getExecutiveSummary() {
    const totalPremiumAmount = store.premiums.reduce((s, p) => s + p.amount, 0);
    const collectedAmount = store.premiums.filter((p) => p.status === "collected").reduce((s, p) => s + p.amount, 0);
    const pendingAmount = store.premiums.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
    const totalCommissions = store.commissions.reduce((s, c) => s + c.amount, 0);
    const renewalRate = store.renewals.length > 0
      ? Math.round((store.renewals.filter((r) => r.status === "renewed").length / store.renewals.length) * 100)
      : 0;
    return {
      totalPolicies: store.policies.length,
      activePolicies: store.policies.filter((p) => p.status === "active").length,
      totalCustomers: store.customers.length,
      totalPremiumAmount,
      collectedAmount,
      pendingAmount,
      totalCommissions,
      renewalRate,
      totalPremiumCollected: collectedAmount,
      totalCommissionEarned: store.commissions.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
      premiumCollectionRate: totalPremiumAmount > 0 ? Math.round((collectedAmount / totalPremiumAmount) * 100) : 0,
    };
  },

  async getPolicyTypeBreakdown(): Promise<Record<string, number>> {
    const breakdown: Record<string, number> = {};
    for (const p of store.policies) {
      breakdown[p.policy_type] = (breakdown[p.policy_type] || 0) + 1;
    }
    return breakdown;
  },

  async getPolicyStatusBreakdown(): Promise<Record<string, number>> {
    const breakdown: Record<string, number> = {};
    for (const p of store.policies) {
      breakdown[p.status] = (breakdown[p.status] || 0) + 1;
    }
    return breakdown;
  },

  async getMonthlyPoliciesCreated() {
    const months: Record<string, number> = {};
    for (const p of store.policies) {
      const d = p.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + 1;
    }
    return Object.entries(months).sort().map(([month, count]) => ({ month, count }));
  },

  async getTopInsurers() {
    const insurers: Record<string, { count: number; premium: number }> = {};
    for (const p of store.policies) {
      const name = p.insurer_name || "Unknown";
      if (!insurers[name]) insurers[name] = { count: 0, premium: 0 };
      insurers[name].count++;
      insurers[name].premium += p.premium_amount;
    }
    return Object.entries(insurers)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.premium - a.premium);
  },

  async getPolicyFinancials() {
    const totalPremium = store.policies.reduce((s, p) => s + p.premium_amount, 0);
    return {
      totalPremium,
      totalSumInsured: store.policies.reduce((s, p) => s + (p.sum_insured || 0), 0),
      averagePremium: store.policies.length > 0 ? Math.round(totalPremium / store.policies.length) : 0,
      avgPremium: store.policies.length > 0 ? Math.round(totalPremium / store.policies.length) : 0,
      policyCount: store.policies.length,
    };
  },

  async getMonthlyPremiumCollection() {
    const months: Record<string, { total: number; collected: number; pending: number; overdue: number; count: number }> = {};
    for (const p of store.premiums) {
      if (!months[p.period]) months[p.period] = { total: 0, collected: 0, pending: 0, overdue: 0, count: 0 };
      months[p.period].total += p.amount;
      months[p.period].count += 1;
      if (p.status === "collected") months[p.period].collected += p.amount;
      if (p.status === "pending") months[p.period].pending += p.amount;
      if (p.status === "overdue") months[p.period].overdue += p.amount;
    }
    return Object.entries(months).sort().map(([month, data]) => ({ month, amount: data.total, ...data }));
  },

  async getPremiumCollectionRate() {
    const total = store.premiums.reduce((s, p) => s + p.amount, 0);
    const collected = store.premiums.filter((p) => p.status === "collected").reduce((s, p) => s + p.amount, 0);
    return { total, collected, rate: total > 0 ? Math.round((collected / total) * 100) : 0, totalAmount: total, collectedAmount: collected };
  },

  async getCommissionSummary() {
    return commissionService.getStats();
  },

  async getMonthlyCommissions() {
    const months: Record<string, number> = {};
    for (const c of store.commissions) {
      const d = c.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + c.amount;
    }
    return Object.entries(months).sort().map(([month, amount]) => ({ month, amount }));
  },

  async getRenewalBreakdown() {
    return renewalService.getStats();
  },

  async getMonthlyRenewals() {
    const months: Record<string, { total: number; renewed: number; due: number; lost: number }> = {};
    for (const r of store.renewals) {
      const d = r.due_date.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!months[key]) months[key] = { total: 0, renewed: 0, due: 0, lost: 0 };
      months[key].total++;
      if (r.status === "renewed") months[key].renewed++;
      if (r.status === "due" || r.status === "contacted") months[key].due++;
      if (r.status === "lost") months[key].lost++;
    }
    return Object.entries(months).sort().map(([month, data]) => ({ month, ...data }));
  },

  async getRenewalConversionRate() {
    const total = store.renewals.length;
    const renewed = store.renewals.filter((r) => r.status === "renewed").length;
    return { total, renewed, rate: total > 0 ? Math.round((renewed / total) * 100) : 0 };
  },

  async getMonthlyCustomerGrowth() {
    const months: Record<string, number> = {};
    for (const c of store.customers) {
      const d = c.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + 1;
    }
    const sorted = Object.entries(months).sort();
    let cumulative = 0;
    return sorted.map(([month, count]) => {
      cumulative += count;
      return { month, count, cumulative };
    });
  },

  async getAttendanceOverview(year?: number, month?: number) {
    if (!year || !month) {
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth() + 1;
    }
    const records = store.attendance.filter((a) => {
      const d = new Date(a.date);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
    const userStats: Record<string, { present: number; absent: number; late: number; leave: number }> = {};
    for (const u of store.users.filter((u) => u.status === "active")) {
      const userRecords = records.filter((a) => a.user_id === u.id);
      userStats[u.name] = {
        present: userRecords.filter((a) => a.status === "present").length,
        absent: userRecords.filter((a) => a.status === "absent").length,
        late: userRecords.filter((a) => a.status === "late").length,
        leave: userRecords.filter((a) => a.status === "leave").length,
      };
    }
    const totalWorkedHours = records.reduce((s, a) => s + (a.worked_hours || 0), 0);
    return {
      records: records.length,
      userStats,
      present: records.filter((a) => a.status === "present").length,
      absent: records.filter((a) => a.status === "absent").length,
      late: records.filter((a) => a.status === "late").length,
      halfDay: records.filter((a) => a.status === "half-day").length,
      leave: records.filter((a) => a.status === "leave").length,
      avgHours: records.length > 0 ? +(totalWorkedHours / records.length).toFixed(1) : 0,
    };
  },
};

// ── Company Template Service ─────────────────────────────────────

export const companyTemplateService = {
  async getAll(): Promise<CompanyTemplate[]> {
    return [...store.companyTemplates];
  },

  async getByCode(code: string): Promise<CompanyTemplate | null> {
    return store.companyTemplates.find((t) => t.code === code) || null;
  },

  async getActive(): Promise<CompanyTemplate[]> {
    return store.companyTemplates.filter((t) => t.is_active);
  },
};
