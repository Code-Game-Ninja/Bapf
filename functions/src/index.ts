/**
 * BPAF Insurance Portal — Firebase Cloud Functions
 *
 * 1. autoMarkAbsent — Runs daily at 23:30 IST, marks employees absent if no check-in
 * 2. autoArchiveExpiredPolicies — Runs daily at 02:00 IST, archives policies expired ≥1 year
 * 3. computeDailyAggregations — Runs daily at 01:00 IST, pre-computes report stats
 * 4. archiveOldAuditLogs — Monthly 1st at 03:00 IST, archives audit logs >12 months
 * 5. cascadeCustomerUpdates — Trigger: propagates customer name/phone changes to policies
 * 6. syncCustomClaims — Trigger: syncs Firebase Auth custom claims when user role/status changes
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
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

// ============================================================
// 4. ARCHIVE OLD AUDIT LOGS
// Runs monthly on the 1st at 03:00 IST (21:30 UTC previous day).
// Moves audit logs older than 12 months to `archived_audit_logs`
// collection and deletes originals. Processes in batches of 250.
// ============================================================
export const archiveOldAuditLogs = onSchedule(
  {
    schedule: "30 21 1 * *", // 03:00 IST on 1st of each month
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
  },
  async () => {
    console.log(`[archiveAuditLogs] Running monthly audit log archival...`);

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
    const cutoffTimestamp = Timestamp.fromDate(twelveMonthsAgo);

    // Find audit logs older than 12 months
    const logsSnap = await db
      .collection("audit_logs")
      .where("createdAt", "<=", cutoffTimestamp)
      .get();

    if (logsSnap.empty) {
      console.log(`[archiveAuditLogs] No old audit logs to archive.`);
      return;
    }

    // Process in chunks of 250 (each log = 2 ops: set archive + delete original)
    const CHUNK_SIZE = 250;
    const docs = logsSnap.docs;
    let archivedCount = 0;

    for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
      const chunk = docs.slice(i, i + CHUNK_SIZE);
      const batch = db.batch();

      for (const logDoc of chunk) {
        // Copy to archived collection (preserve original doc ID)
        const archiveRef = db.collection("archived_audit_logs").doc(logDoc.id);
        batch.set(archiveRef, {
          ...logDoc.data(),
          archivedAt: FieldValue.serverTimestamp(),
        });

        // Delete from original collection
        batch.delete(logDoc.ref);
        archivedCount++;
      }

      await batch.commit();
      console.log(
        `[archiveAuditLogs] Committed batch ${Math.floor(i / CHUNK_SIZE) + 1} (${chunk.length} logs)`
      );
    }

    console.log(
      `[archiveAuditLogs] Done. Archived ${archivedCount} audit logs older than 12 months.`
    );
  }
);

// ============================================================
// 5. CASCADE CUSTOMER UPDATES
// Firestore trigger: when a customer document is updated,
// propagate name/phone changes to all associated policies
// (denormalized customer_name, customer_phone fields).
// ============================================================
export const cascadeCustomerUpdates = onDocumentUpdated(
  {
    document: "customers/{customerId}",
    region: "asia-south1",
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    const customerId = event.params.customerId;

    if (!before || !after) {
      console.warn("[cascadeCustomer] Missing before/after data, skipping.");
      return;
    }

    const nameChanged = before.name !== after.name;
    const phoneChanged = before.phone !== after.phone;

    if (!nameChanged && !phoneChanged) {
      return; // No relevant fields changed
    }

    console.log(
      `[cascadeCustomer] Customer ${customerId} updated — name: ${nameChanged}, phone: ${phoneChanged}`
    );

    // Find all policies linked to this customer
    const policiesSnap = await db
      .collection("policies")
      .where("customer_id", "==", customerId)
      .get();

    if (policiesSnap.empty) {
      console.log(`[cascadeCustomer] No policies found for customer ${customerId}.`);
      return;
    }

    // Build update payload
    const updateData: Record<string, string> = {};
    if (nameChanged) updateData.customer_name = after.name;
    if (phoneChanged) updateData.customer_phone = after.phone;

    // Update in batches of 250
    const CHUNK_SIZE = 250;
    const docs = policiesSnap.docs;
    let updatedCount = 0;

    for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
      const chunk = docs.slice(i, i + CHUNK_SIZE);
      const batch = db.batch();

      for (const policyDoc of chunk) {
        batch.update(policyDoc.ref, updateData);
        updatedCount++;
      }

      await batch.commit();
    }

    console.log(
      `[cascadeCustomer] Updated ${updatedCount} policies for customer ${customerId}.`
    );
  }
);

// ============================================================
// 6. SYNC CUSTOM CLAIMS
// Trigger: fires when a user document is updated in Firestore.
// If the role or status field changed, syncs the new values to
// Firebase Auth custom claims so that Storage rules (which rely
// on request.auth.token.role) always reflect the latest role.
// ============================================================
export const syncCustomClaims = onDocumentUpdated(
  {
    document: "users/{userId}",
    region: "asia-south1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    const userId = event.params.userId;

    if (!before || !after) return;

    const roleChanged = before.role !== after.role;
    const statusChanged = before.status !== after.status;

    if (!roleChanged && !statusChanged) return;

    console.log(
      `[syncCustomClaims] User ${userId} — role: ${before.role} → ${after.role}, status: ${before.status} → ${after.status}`
    );

    const auth = getAuth();

    try {
      await auth.setCustomUserClaims(userId, {
        role: after.role,
        status: after.status,
      });
      console.log(`[syncCustomClaims] Custom claims updated for user ${userId}`);
    } catch (err) {
      console.error(`[syncCustomClaims] Failed to update claims for ${userId}:`, err);
    }
  }
);
