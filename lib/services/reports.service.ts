/**
 * Firestore Reports Service — aggregated analytics
 */

import {
  collection, query, where, orderBy, getDocs, getCountFromServer,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";

export async function getExecutiveSummary() {
  const [totalSnap, activeSnap, custSnap, premSnap, commSnap, renewalSnap] = await Promise.all([
    getCountFromServer(collection(db, "policies")),
    getCountFromServer(query(collection(db, "policies"), where("status", "==", "active"))),
    getCountFromServer(collection(db, "customers")),
    getDocs(query(collection(db, "premiums"))),
    getDocs(query(collection(db, "commissions"))),
    getDocs(query(collection(db, "renewals"))),
  ]);

  const premiums = premSnap.docs.map((d) => d.data());
  const comms = commSnap.docs.map((d) => d.data());
  const renewals = renewalSnap.docs.map((d) => d.data());

  const totalPremiumAmount = premiums.reduce((s, p) => s + ((p.amount as number) || 0), 0);
  const collectedAmount = premiums.filter((p) => p.status === "collected").reduce((s, p) => s + ((p.amount as number) || 0), 0);
  const totalCommissions = comms.reduce((s, c) => s + ((c.amount as number) || 0), 0);
  const paidCommissions = comms.filter((c) => c.status === "paid").reduce((s, c) => s + ((c.amount as number) || 0), 0);
  const renewalRate = renewals.length > 0
    ? Math.round((renewals.filter((r) => r.status === "renewed").length / renewals.length) * 100)
    : 0;

  return {
    totalPolicies: totalSnap.data().count,
    activePolicies: activeSnap.data().count,
    totalCustomers: custSnap.data().count,
    totalPremiumAmount,
    collectedAmount,
    pendingAmount: premiums.filter((p) => p.status === "pending").reduce((s, p) => s + ((p.amount as number) || 0), 0),
    totalCommissions,
    renewalRate,
    totalPremiumCollected: collectedAmount,
    totalCommissionEarned: paidCommissions,
    premiumCollectionRate: totalPremiumAmount > 0 ? Math.round((collectedAmount / totalPremiumAmount) * 100) : 0,
  };
}

export async function getPolicyTypeBreakdown(): Promise<Record<string, number>> {
  const snap = await getDocs(collection(db, "policies"));
  const breakdown: Record<string, number> = {};
  snap.docs.forEach((d) => {
    const type = d.data().policy_type || "other";
    breakdown[type] = (breakdown[type] || 0) + 1;
  });
  return breakdown;
}

export async function getPolicyStatusBreakdown(): Promise<Record<string, number>> {
  const snap = await getDocs(collection(db, "policies"));
  const breakdown: Record<string, number> = {};
  snap.docs.forEach((d) => {
    const status = d.data().status || "unknown";
    breakdown[status] = (breakdown[status] || 0) + 1;
  });
  return breakdown;
}

export async function getMonthlyPoliciesCreated() {
  const snap = await getDocs(query(collection(db, "policies"), orderBy("createdAt", "asc")));
  const months: Record<string, number> = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    const ts = data.createdAt;
    if (!ts) return;
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    months[key] = (months[key] || 0) + 1;
  });
  return Object.entries(months).sort().map(([month, count]) => ({ month, count }));
}

export async function getTopInsurers() {
  const snap = await getDocs(collection(db, "policies"));
  const insurers: Record<string, { count: number; premium: number }> = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    const name = data.insurer_name || "Unknown";
    if (!insurers[name]) insurers[name] = { count: 0, premium: 0 };
    insurers[name].count++;
    insurers[name].premium += (data.premium_amount as number) || 0;
  });
  return Object.entries(insurers)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.premium - a.premium);
}

export async function getPolicyFinancials() {
  const snap = await getDocs(collection(db, "policies"));
  const policies = snap.docs.map((d) => d.data());
  const totalPremium = policies.reduce((s, p) => s + ((p.premium_amount as number) || 0), 0);
  const averagePremium = policies.length > 0 ? Math.round(totalPremium / policies.length) : 0;
  return {
    totalPremium,
    totalSumInsured: policies.reduce((s, p) => s + ((p.sum_insured as number) || 0), 0),
    averagePremium,
    // Alias fields used in pages:
    avgPremium: averagePremium,
    policyCount: policies.length,
  };
}

export const reportsService = {
  getExecutiveSummary,
  getPolicyTypeBreakdown,
  getPolicyStatusBreakdown,
  getMonthlyPoliciesCreated,
  getTopInsurers,
  getPolicyFinancials,
  getMonthlyPremiumCollection: async () => {
    const snap = await getDocs(query(collection(db, "premiums"), orderBy("createdAt", "asc")));
    const months: Record<string, { collected: number; pending: number; overdue: number; total: number }> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt;
      if (!ts) return;
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      if (!months[key]) months[key] = { collected: 0, pending: 0, overdue: 0, total: 0 };
      months[key].total += (data.amount as number) || 0;
      if (data.status === "collected") months[key].collected += (data.amount as number) || 0;
      else if (data.status === "pending") months[key].pending += (data.amount as number) || 0;
      else if (data.status === "overdue") months[key].overdue += (data.amount as number) || 0;
    });
    return Object.entries(months).sort().map(([month, v]) => ({ month, collected: v.collected, pending: v.pending, overdue: v.overdue }));
  },
  getPremiumCollectionRate: async () => {
    const stats = await import("@/lib/services/premium.service").then(m => m.getPremiumStats());
    return { rate: stats.collectionRate, collected: stats.collectedAmount, total: stats.totalAmount, totalAmount: stats.totalAmount, collectedAmount: stats.collectedAmount };
  },
  getCommissionSummary: async () => {
    const stats = await import("@/lib/services/commission.service").then(m => m.getCommissionStats());
    return stats;
  },
  getMonthlyCommissions: async () => {
    const snap = await getDocs(query(collection(db, "commissions"), orderBy("createdAt", "asc")));
    const months: Record<string, number> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt;
      if (!ts) return;
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + ((data.amount as number) || 0);
    });
    return Object.entries(months).sort().map(([month, amount]) => ({ month, amount }));
  },
  getRenewalBreakdown: async () => {
    const stats = await import("@/lib/services/renewal.service").then(m => m.getRenewalStats());
    return stats;
  },
  getMonthlyRenewals: async () => {
    const snap = await getDocs(query(collection(db, "renewals"), orderBy("createdAt", "asc")));
    const months: Record<string, { due: number; renewed: number; lost: number }> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt;
      if (!ts) return;
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      if (!months[key]) months[key] = { due: 0, renewed: 0, lost: 0 };
      months[key].due++;
      if (data.status === "renewed") months[key].renewed++;
      else if (data.status === "lapsed" || data.status === "cancelled") months[key].lost++;
    });
    return Object.entries(months).sort().map(([month, v]) => ({ month, due: v.due, renewed: v.renewed, lost: v.lost }));
  },
  getRenewalConversionRate: async () => {
    const stats = await import("@/lib/services/renewal.service").then(m => m.getRenewalStats());
    const rate = stats.total > 0 ? Math.round((stats.renewed / stats.total) * 100) : 0;
    return { rate, renewed: stats.renewed, total: stats.total };
  },
  getMonthlyCustomerGrowth: async () => {
    const snap = await getDocs(query(collection(db, "customers"), orderBy("createdAt", "asc")));
    const months: Record<string, number> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt;
      if (!ts) return;
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + 1;
    });
    let cumulative = 0;
    return Object.entries(months).sort().map(([month, count]) => {
      cumulative += count;
      return { month, count, cumulative };
    });
  },
  getAttendanceOverview: async (year?: number, month?: number) => {
    const snap = await getDocs(collection(db, "attendance"));
    const records = snap.docs.map((d) => d.data());
    const filtered = records.filter((r) => {
      if (!year && !month) return true;
      const parts = (r.date as string || "").split("-");
      if (year && parseInt(parts[0]) !== year) return false;
      if (month && parseInt(parts[1]) !== month) return false;
      return true;
    });
    const present = filtered.filter((r) => r.status === "present").length;
    const totalHours = filtered.reduce((s, r) => s + ((r.worked_hours as number) || 0), 0);
    return {
      total: filtered.length,
      present,
      absent: filtered.filter((r) => r.status === "absent").length,
      late: filtered.filter((r) => r.status === "late").length,
      halfDay: filtered.filter((r) => r.status === "half-day").length,
      leave: filtered.filter((r) => r.status === "leave").length,
      avgHours: present > 0 ? Math.round((totalHours / present) * 10) / 10 : 0,
    };
  },
};
