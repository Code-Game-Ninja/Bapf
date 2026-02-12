/**
 * BPAF Insurance Portal — Firebase Cloud Functions
 *
 * 1. autoMarkAbsent — Runs daily at 23:30 IST, marks employees absent if no check-in
 * 2. autoArchiveExpiredPolicies — Runs daily at 02:00 IST, archives policies expired ≥1 year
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

    // Get today's attendance records
    const attendanceSnap = await db
      .collection("attendance")
      .where("date", "==", dateStr)
      .get();

    const checkedInUserIds = new Set(
      attendanceSnap.docs.map((d) => d.data().user_id)
    );

    // Also check for approved leaves
    const leaveRecords = attendanceSnap.docs
      .filter((d) => d.data().status === "leave")
      .map((d) => d.data().user_id);
    const onLeaveIds = new Set(leaveRecords);

    // Mark absent for users with no check-in and no leave
    const batch = db.batch();
    let absentCount = 0;

    for (const user of activeUsers) {
      if (checkedInUserIds.has(user.id) || onLeaveIds.has(user.id)) {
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

    const batch = db.batch();
    let archiveCount = 0;

    for (const doc of policiesSnap.docs) {
      batch.update(doc.ref, {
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
        details: `Auto-archived expired policy ${doc.data().policy_number} (expired > 1 year)`,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      archiveCount++;
    }

    await batch.commit();
    console.log(
      `[autoArchive] Done. Archived ${archiveCount} policies.`
    );
  }
);
