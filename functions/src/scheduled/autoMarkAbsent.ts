/**
 * functions/src/scheduled/autoMarkAbsent.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs Mon–Sat at 11:30 IST (06:00 UTC).
 * For every active user who has no attendance record for today → creates an
 * "absent" record so the absence is captured before end-of-day reports run.
 *
 * Logic:
 *   1. Get all active users (status == "active")
 *   2. Get today's date (IST) as YYYY-MM-DD string
 *   3. Query attendance records where date == today
 *   4. For any user NOT in that set → batch-write absent record
 *   5. Write an audit log summary
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { Timestamp } from "firebase-admin/firestore";
import { getDb, FieldValue } from "../admin";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns "YYYY-MM-DD" in IST (UTC+5:30) for a given UTC date. */
function toISTDateString(utcDate: Date): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const ist = new Date(utcDate.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10); // "YYYY-MM-DD"
}

/** Start of a given IST date as a UTC Timestamp. */
function istDayStartTimestamp(istDateStr: string): Timestamp {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const startIST = new Date(`${istDateStr}T00:00:00.000Z`);
  return Timestamp.fromMillis(startIST.getTime() - IST_OFFSET_MS);
}

// ── Scheduled Function ────────────────────────────────────────────────────────

export const autoMarkAbsent = onSchedule(
  {
    // 11:30 IST = 06:00 UTC on Mon–Sat (cron: Mon=1, Sat=6)
    schedule: "30 6 * * 1-6",
    timeZone: "UTC",
    region: "asia-south1",
    memory: "256MiB",
  },
  async () => {
    const db = getDb();
    const now = new Date();
    const todayIST = toISTDateString(now);

    logger.info("[autoMarkAbsent] Running for IST date:", todayIST);

    // 1. All active users
    const usersSnap = await db
      .collection("users")
      .where("status", "==", "active")
      .get();

    if (usersSnap.empty) {
      logger.info("[autoMarkAbsent] No active users found.");
      return;
    }

    const activeUserIds = new Set(usersSnap.docs.map((d) => d.id));

    // 2. Today's attendance records
    const attendanceSnap = await db
      .collection("attendance")
      .where("date", "==", todayIST)
      .get();

    const checkedInToday = new Set(
      attendanceSnap.docs.map((d) => d.data().user_id as string)
    );

    // 3. Find users with no attendance today
    const absentUserIds = [...activeUserIds].filter(
      (uid) => !checkedInToday.has(uid)
    );

    if (absentUserIds.length === 0) {
      logger.info("[autoMarkAbsent] All active users have an attendance record. Nothing to do.");
      return;
    }

    logger.info(`[autoMarkAbsent] Marking ${absentUserIds.length} user(s) absent.`);

    // Build a uid→userData map for names/branches
    const userDataMap = new Map(
      usersSnap.docs.map((d) => [d.id, d.data()])
    );

    const dayStart = istDayStartTimestamp(todayIST);
    const serverNow = FieldValue.serverTimestamp();

    // 4. Batch write absent records in chunks of 400
    const chunks: string[][] = [];
    for (let i = 0; i < absentUserIds.length; i += 400) {
      chunks.push(absentUserIds.slice(i, i + 400));
    }

    let totalMarked = 0;
    for (const chunk of chunks) {
      const batch = db.batch();
      for (const uid of chunk) {
        const user = userDataMap.get(uid);
        const ref = db.collection("attendance").doc();
        batch.set(ref, {
          user_id:      uid,
          user_name:    user?.name ?? user?.displayName ?? "Unknown",
          branch_id:    user?.branch_id ?? null,
          date:         todayIST,
          day_start:    dayStart,
          check_in:     null,
          check_out:    null,
          status:       "absent",
          source:       "auto_system",          // distinguish from manual entries
          marked_by:    "system",
          createdAt:    serverNow,
          updatedAt:    serverNow,
        });
        totalMarked++;
      }
      await batch.commit();
    }

    // 5. Audit log
    await db.collection("audit_logs").add({
      action:      "attendance.auto_absent",
      module:      "attendance",
      description: `Auto-marked ${totalMarked} user(s) absent for ${todayIST}`,
      user_id:     "system",
      user_name:   "System",
      metadata:    {
        date:         todayIST,
        total_absent: totalMarked,
        user_ids:     absentUserIds.slice(0, 50), // cap metadata size
      },
      createdAt: serverNow,
    });

    logger.info(`[autoMarkAbsent] Done. Marked ${totalMarked} absent.`);
  }
);
