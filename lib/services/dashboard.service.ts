/**
 * Firestore Dashboard Service
 */

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Renewal, Premium } from "@/lib/types";

export async function getDashboardStats(role?: string | null) {
  try {
    return await _getDashboardStatsInner(role);
  } catch (err) {
    console.warn("[dashboard] getStats failed:", err);
    return {
      totalPolicies: 0, activePolicies: 0, totalCustomers: 0, totalPremiums: 0,
      collectedPremiums: 0, pendingRenewals: 0, totalCommissions: 0,
      expiringThisWeek: 0, presentToday: 0, onLeaveToday: 0,
      totalCommissionEarned: 0, premiumOverdue: 0, amountCollected: 0,
      amountPending: 0, overdueRenewals: 0,
    };
  }
}

async function _getDashboardStatsInner(role?: string | null) {
  const now = Timestamp.now();
  const today = new Date().toISOString().split("T")[0];
  const weekAhead = Timestamp.fromDate(new Date(Date.now() + 7 * 86400000));
  const isPrivileged = role === "admin" || role === "manager";

  // Base queries available to all authenticated roles
  const baseCounts = await Promise.all([
    getCountFromServer(collection(db, "policies")),
    getCountFromServer(query(collection(db, "policies"), where("status", "==", "active"))),
    getCountFromServer(collection(db, "customers")),
    getCountFromServer(
      query(collection(db, "renewals"), where("status", "in", ["due", "contacted"]))
    ),
    getCountFromServer(
      query(
        collection(db, "policies"),
        where("status", "==", "active"),
        where("end_date", ">=", now),
        where("end_date", "<=", weekAhead)
      )
    ),
  ]);

  const [totalPolicies, activePolicies, totalCustomers, pendingRenewals, expiringThisWeek] = baseCounts;

  // Admin/Manager-only: premiums, commissions, attendance breakdown
  let collectedAmount = 0;
  let pendingAmount = 0;
  let premiumOverdueCount = 0;
  let presentToday = 0;
  let onLeaveToday = 0;
  let totalCommissions = 0;
  let totalCommissionEarned = 0;
  let overdueRenewalCount = 0;

  if (isPrivileged) {
    const [
      collectedSnap,
      pendingSnap,
      overdueSnap,
      presentSnap,
      leaveSnap,
      paidCommSnap,
      allCommSnap,
      overdueRenSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, "premiums"), where("status", "==", "collected"), limit(1000))),
      getDocs(query(collection(db, "premiums"), where("status", "==", "pending"), limit(1000))),
      getCountFromServer(query(collection(db, "premiums"), where("status", "==", "overdue"))),
      getDocs(query(collection(db, "attendance"), where("date", "==", today), where("status", "==", "present"))),
      getDocs(query(collection(db, "attendance"), where("date", "==", today), where("status", "==", "leave"))),
      getDocs(query(collection(db, "commissions"), where("status", "==", "paid"), limit(1000))),
      getDocs(query(collection(db, "commissions"), limit(1000))),
      getCountFromServer(query(collection(db, "renewals"), where("status", "in", ["due", "contacted"]), where("due_date", "<=", now))),
    ]);

    collectedAmount = collectedSnap.docs.reduce((s, d) => s + ((d.data().amount as number) || 0), 0);
    pendingAmount   = pendingSnap.docs.reduce((s, d) => s + ((d.data().amount as number) || 0), 0);
    premiumOverdueCount = overdueSnap.data().count;
    presentToday    = presentSnap.size;
    onLeaveToday    = leaveSnap.size;
    totalCommissions      = allCommSnap.docs.reduce((s, d) => s + ((d.data().amount as number) || 0), 0);
    totalCommissionEarned = paidCommSnap.docs.reduce((s, d) => s + ((d.data().amount as number) || 0), 0);
    overdueRenewalCount   = overdueRenSnap.data().count;
  }

  return {
    totalPolicies: totalPolicies.data().count,
    activePolicies: activePolicies.data().count,
    totalCustomers: totalCustomers.data().count,
    totalPremiums: collectedAmount + pendingAmount,
    collectedPremiums: collectedAmount,
    pendingRenewals: pendingRenewals.data().count,
    totalCommissions,
    expiringThisWeek: expiringThisWeek.data().count,
    presentToday,
    onLeaveToday,
    totalCommissionEarned,
    premiumOverdue: premiumOverdueCount,
    amountCollected: collectedAmount,
    amountPending: pendingAmount,
    overdueRenewals: overdueRenewalCount,
  };
}

export async function getRecentActivity(maxResults = 10, role?: string | null) {
  // Employees cannot read audit_logs (admin/manager only)
  if (role !== "admin" && role !== "manager") return [];

  try {
    const snap = await getDocs(
      query(
        collection(db, "audit_logs"),
        orderBy("createdAt", "desc"),
        limit(maxResults)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp;
      return {
        id: d.id,
        icon:
          data.action === "create"
            ? "plus"
            : data.action === "update"
            ? "edit"
            : data.action === "delete"
            ? "trash"
            : "info",
        title: `${data.user_name} ${data.action}d ${data.module}`,
        description: data.details,
        timestamp: ts?.toDate?.() ?? new Date(),
      };
    });
  } catch (err) {
    console.warn("[dashboard] getRecentActivity failed:", err);
    return [];
  }
}

export async function getUpcomingRenewals(): Promise<Renewal[]> {
  try {
    const now = Timestamp.now();
    const snap = await getDocs(
      query(
        collection(db, "renewals"),
        where("status", "in", ["due", "contacted"]),
        where("due_date", ">=", now),
        orderBy("due_date", "asc"),
        limit(10)
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Renewal));
  } catch (err) {
    console.warn("[dashboard] getUpcomingRenewals failed:", err);
    return [];
  }
}

export async function getOverdueItems(role?: string | null) {
  try {
    const now = Timestamp.now();
    const isPrivileged = role === "admin" || role === "manager";

    const [overdueRens] = await Promise.all([
      getDocs(
        query(
          collection(db, "renewals"),
          where("status", "in", ["due", "contacted"]),
          where("due_date", "<=", now),
          orderBy("due_date", "asc"),
          limit(5)
        )
      ),
    ]);

    const renewals = overdueRens.docs.map((d) => ({ id: d.id, ...d.data() } as Renewal));

    // Only admin/manager can read all premiums
    let premiums: Premium[] = [];
    if (isPrivileged) {
      const overduePrems = await getDocs(
        query(collection(db, "premiums"), where("status", "==", "overdue"), limit(5))
      );
      premiums = overduePrems.docs.map((d) => ({ id: d.id, ...d.data() } as Premium));
    }

    return {
      premiums,
      renewals,
      overdueRenewals: renewals,
      overduePremiums: premiums,
    };
  } catch (err) {
    console.warn("[dashboard] getOverdueItems failed:", err);
    return { premiums: [], renewals: [], overdueRenewals: [], overduePremiums: [] };
  }
}

// Backward-compatible service wrapper
export const dashboardService = {
  getStats: (role?: string | null) => getDashboardStats(role),
  getRecentActivity: (maxResults?: number, role?: string | null) => getRecentActivity(maxResults, role),
  getUpcomingRenewals,
  getOverdueItems: (role?: string | null) => getOverdueItems(role),
};
