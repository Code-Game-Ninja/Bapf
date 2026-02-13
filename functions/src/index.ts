/**
 * BPAF Insurance Portal — Firebase Cloud Functions
 *
 * 1. autoMarkAbsent — Runs daily at 23:30 IST, marks employees absent if no check-in
 * 2. autoArchiveExpiredPolicies — Runs daily at 02:00 IST, archives policies expired ≥1 year
 * 3. computeDailyAggregations — Runs daily at 01:00 IST, pre-computes report stats
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";

initializeApp();
const db = getFirestore();

// ============================================================
// 1. AUTO-MARK ABSENT
// Runs daily at 23:30 IST (18:00 UTC) — marks active employees
// absent if they have no attendance record for the day.
// Skips weekends (Sat/Sun) and holidays.
// ============================================================
export const autoMarkAbsent = onSchedule(
  {
    schedule: "30 18 * * 1-5", // 23:30 IST (Mon-Fri) = 18:30 UTC
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
  },
  async () => {
    const today = new Date();
    const dateStr = today.toLocaleDateString("en-CA"); // YYYY-MM-DD format

    console.log(`[autoMarkAbsent] Running for date: ${dateStr}`);

    // Check if today is a holiday
    const holidaySnap = await db
      .collection("holidays")
      .where("date", "==", dateStr)
      .get();

    if (!holidaySnap.empty) {
      console.log(`[autoMarkAbsent] Today is a holiday. Skipping.`);
      return;
    }

    // Get all active employees and managers
    const usersSnap = await db
      .collection("users")
      .where("status", "==", "active")
      .get();

    const activeUsers = usersSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((u: Record<string, unknown>) =>
        u.role === "employee" || u.role === "manager"
      );

    if (activeUsers.length === 0) {
      console.log(`[autoMarkAbsent] No active employees found.`);
      return;
    }

    // Get today's attendance records (includes check-ins, leaves, AND
    // any absent records from a previous run — ensures idempotency on retry)
    const attendanceSnap = await db
      .collection("attendance")
      .where("date", "==", dateStr)
      .get();

    const usersWithRecord = new Set(
      attendanceSnap.docs.map((d) => d.data().user_id)
    );

    // Mark absent for users with no attendance record at all
    const batch = db.batch();
    let absentCount = 0;

    for (const user of activeUsers) {
      // Skip if user already has ANY record for today (check-in, leave, or
      // absent from a previous function invocation — prevents duplicates)
      if (usersWithRecord.has(user.id)) {
        continue;
      }

      const ref = db.collection("attendance").doc();
      batch.set(ref, {
        user_id: user.id,
        user_name: (user as Record<string, unknown>).name || "",
        date: dateStr,
        status: "absent",
        branch_id: (user as Record<string, unknown>).branch_id || "",
        override_by: "system",
        override_reason: "Auto-marked absent (no check-in)",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      absentCount++;
    }

    if (absentCount > 0) {
      await batch.commit();
    }

    console.log(
      `[autoMarkAbsent] Done. Marked ${absentCount} employees absent out of ${activeUsers.length} active.`
    );
  }
);

// ============================================================
// 2. AUTO-ARCHIVE EXPIRED POLICIES
// Runs daily at 02:00 IST (20:30 UTC previous day).
// Archives policies that have been expired for ≥ 1 year.
// Also creates an audit log entry.
// ============================================================
export const autoArchiveExpiredPolicies = onSchedule(
  {
    schedule: "0 20 * * *", // 02:00 IST next day = 20:30 UTC (approx 20:00 for simplicity)
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
  },
  async () => {
    console.log(`[autoArchive] Running auto-archive for expired policies...`);

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const cutoffTimestamp = Timestamp.fromDate(oneYearAgo);

    // Find expired policies older than 1 year that are NOT already archived
    const policiesSnap = await db
      .collection("policies")
      .where("status", "==", "expired")
      .where("end_date", "<=", cutoffTimestamp)
      .get();

    if (policiesSnap.empty) {
      console.log(`[autoArchive] No policies to archive.`);
      return;
    }

    // Firestore batches are limited to 500 operations.
    // Each policy = 2 ops (update + audit log), so chunk at 250 policies per batch.
    const CHUNK_SIZE = 250;
    const docs = policiesSnap.docs;
    let archiveCount = 0;

    for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
      const chunk = docs.slice(i, i + CHUNK_SIZE);
      const batch = db.batch();

      for (const policyDoc of chunk) {
        batch.update(policyDoc.ref, {
          status: "archived",
          updatedAt: FieldValue.serverTimestamp(),
        });

        // Create audit log
        const auditRef = db.collection("audit_logs").doc();
        batch.set(auditRef, {
          user_id: "system",
          user_name: "System",
          action: "update",
          module: "policies",
          details: `Auto-archived expired policy ${policyDoc.data().policy_number} (expired > 1 year)`,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        archiveCount++;
      }

      await batch.commit();
      console.log(`[autoArchive] Committed batch ${Math.floor(i / CHUNK_SIZE) + 1} (${chunk.length} policies)`);
    }

    console.log(
      `[autoArchive] Done. Archived ${archiveCount} policies.`
    );
  }
);

// ============================================================
// 3. COMPUTE DAILY AGGREGATIONS
// Runs daily at 01:00 IST (19:30 UTC previous day).
// Pre-computes policy/premium/commission/renewal/customer stats
// and writes to `daily_aggregations` collection.
// ReportsService reads from this instead of scanning entire collections.
// ============================================================
export const computeDailyAggregations = onSchedule(
  {
    schedule: "30 19 * * *", // 01:00 IST = 19:30 UTC previous day
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
  },
  async () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-CA"); // YYYY-MM-DD
    console.log(`[aggregations] Computing daily aggregations for ${dateStr}...`);

    // ---- 1. Policy stats ----
    const policiesSnap = await db.collection("policies").get();
    const policyTypeBreakdown: Record<string, number> = {};
    const policyStatusBreakdown: Record<string, number> = {};
    let totalPremium = 0;
    let totalSumInsured = 0;
    let activePolicies = 0;

    for (const doc of policiesSnap.docs) {
      const d = doc.data();
      policyTypeBreakdown[d.policy_type] = (policyTypeBreakdown[d.policy_type] || 0) + 1;
      policyStatusBreakdown[d.status] = (policyStatusBreakdown[d.status] || 0) + 1;
      totalPremium += d.premium_amount || 0;
      totalSumInsured += d.sum_insured || 0;
      if (d.status === "active") activePolicies++;
    }

    // ---- 2. Premium stats ----
    const premiumsSnap = await db.collection("premiums").get();
    let premiumCollected = 0;
    let premiumPending = 0;
    let premiumOverdue = 0;

    for (const doc of premiumsSnap.docs) {
      const d = doc.data();
      if (d.status === "collected") premiumCollected += d.amount || 0;
      else if (d.status === "overdue") premiumOverdue += d.amount || 0;
      else premiumPending += d.amount || 0;
    }

    // ---- 3. Commission stats ----
    const commissionsSnap = await db.collection("commissions").get();
    let commPending = 0;
    let commApproved = 0;
    let commPaid = 0;

    for (const doc of commissionsSnap.docs) {
      const d = doc.data();
      if (d.status === "pending") commPending += d.amount || 0;
      else if (d.status === "approved") commApproved += d.amount || 0;
      else if (d.status === "paid") commPaid += d.amount || 0;
    }

    // ---- 4. Renewal stats ----
    const renewalsSnap = await db.collection("renewals").get();
    const renewalStatusBreakdown: Record<string, number> = {};
    let renewalsTotal = 0;
    let renewalsRenewed = 0;

    for (const doc of renewalsSnap.docs) {
      const d = doc.data();
      renewalStatusBreakdown[d.status] = (renewalStatusBreakdown[d.status] || 0) + 1;
      renewalsTotal++;
      if (d.status === "renewed") renewalsRenewed++;
    }

    // ---- 5. Customer count ----
    const customersSnap = await db.collection("customers").count().get();
    const totalCustomers = customersSnap.data().count;

    // ---- Write aggregation document ----
    const aggregation = {
      date: dateStr,
      computedAt: FieldValue.serverTimestamp(),

      // Policy
      totalPolicies: policiesSnap.size,
      activePolicies,
      policyTypeBreakdown,
      policyStatusBreakdown,
      totalPremiumAmount: totalPremium,
      totalSumInsured,
      avgPremium: policiesSnap.size > 0 ? Math.round(totalPremium / policiesSnap.size) : 0,

      // Premium
      premiumCollected,
      premiumPending,
      premiumOverdue,
      premiumCollectionRate:
        premiumCollected + premiumPending + premiumOverdue > 0
          ? Math.round(
              (premiumCollected / (premiumCollected + premiumPending + premiumOverdue)) * 10000
            ) / 100
          : 0,

      // Commission
      commissionPending: commPending,
      commissionApproved: commApproved,
      commissionPaid: commPaid,
      commissionTotal: commPending + commApproved + commPaid,

      // Renewal
      renewalStatusBreakdown,
      renewalRate:
        renewalsTotal > 0
          ? Math.round((renewalsRenewed / renewalsTotal) * 10000) / 100
          : 0,

      // Customer
      totalCustomers,
    };

    // Use date as doc ID for idempotency (re-runs overwrite same doc)
    await db.collection("daily_aggregations").doc(dateStr).set(aggregation);

    console.log(
      `[aggregations] Done. Wrote aggregation for ${dateStr}: ` +
        `${policiesSnap.size} policies, ${premiumsSnap.size} premiums, ` +
        `${commissionsSnap.size} commissions, ${renewalsSnap.size} renewals, ` +
        `${totalCustomers} customers.`
    );
  }
);
