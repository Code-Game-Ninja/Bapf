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

/**
 * Read system timezone from Firestore settings (default: "Asia/Kolkata").
 */
async function getSystemTimezone(db: FirebaseFirestore.Firestore): Promise<string> {
  try {
    const snap = await db.collection("system_config").doc("timezone").get();
    if (snap.exists) {
      const val = String(snap.data()?.value || "").trim();
      if (val) return val;
    }
  } catch { /* use default */ }
  return "Asia/Kolkata";
}

/** Returns "YYYY-MM-DD" in the given timezone for a UTC date. */
function toTZDateString(utcDate: Date, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(utcDate);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return `${y}-${m}-${d}`;
}

/** Returns the current hour in the given timezone. */
function getTZHour(utcDate: Date, tz: string): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(utcDate)
  );
}

/** Returns the day-of-week (0=Sun..6=Sat) in the given timezone. */
function getTZDayOfWeek(utcDate: Date, tz: string): number {
  // weekday "narrow" gives single letter; instead, use a temp date
  const localStr = utcDate.toLocaleString("en-US", { timeZone: tz });
  return new Date(localStr).getDay();
}

/** Start of a given local date (YYYY-MM-DD) as a Firestore Timestamp. */
function tzDayStartTimestamp(dateStr: string, tz: string): Timestamp {
  // Create date at midnight local, then shift to UTC using Intl
  const localMidnight = new Date(`${dateStr}T00:00:00`);
  const utcRepresentation = new Date(
    localMidnight.toLocaleString("en-US", { timeZone: tz })
  );
  // The difference between the two gives the UTC equivalent
  const offsetMs = localMidnight.getTime() - utcRepresentation.getTime();
  return Timestamp.fromMillis(localMidnight.getTime() + offsetMs);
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
    const tz = await getSystemTimezone(db);
    const todayStr = toTZDateString(now, tz);

    // Read working_days from admin settings (default: Mon-Sat)
    const DAY_MAP: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
    let workingDayNums = [1, 2, 3, 4, 5, 6]; // Mon-Sat default
    try {
      const snap = await db.collection("system_config").doc("working_days").get();
      if (snap.exists) {
        const raw = String(snap.data()?.value || "").toLowerCase();
        const parsed = raw.split(",").map((s: string) => DAY_MAP[s.trim()]).filter((n: number | undefined): n is number => n !== undefined);
        if (parsed.length > 0) workingDayNums = parsed;
      }
    } catch { /* use default */ }

    // Check if today is a working day using system timezone
    const dayOfWeek = getTZDayOfWeek(now, tz);
    if (!workingDayNums.includes(dayOfWeek)) {
      logger.info(`[autoMarkAbsent] Today (${todayStr}, day=${dayOfWeek}) is not a working day. Skipping.`);
      return;
    }

    logger.info(`[autoMarkAbsent] Running for ${tz} date:`, todayStr);

    // ── Auto-mark holiday absent (if enabled) ──
    let isHoliday = false;
    try {
      const holidaySnap = await db.collection("holidays").where("date", "==", todayStr).limit(1).get();
      if (!holidaySnap.empty) {
        isHoliday = true;
        // Check auto_mark_holiday_absent setting
        const settingSnap = await db.collection("system_config").doc("auto_mark_holiday_absent").get();
        const autoMarkHoliday = settingSnap.exists ? String(settingSnap.data()?.value) === "true" : false;
        if (!autoMarkHoliday) {
          logger.info("[autoMarkAbsent] Today is a holiday and auto_mark_holiday_absent is disabled. Skipping.");
          return;
        }
        logger.info("[autoMarkAbsent] Today is a holiday — will mark non-present users as 'holiday'.");
      }
    } catch (err) {
      logger.warn("[autoMarkAbsent] Holiday check failed:", err);
    }

    // ── Auto-checkout: check out users still checked in at auto_checkout_time ──
    try {
      const autoCheckoutSnap = await db.collection("system_config").doc("auto_checkout_time").get();
      const autoCheckoutTime = autoCheckoutSnap.exists ? String(autoCheckoutSnap.data()?.value || "20:00") : "20:00";
      const [acH, acM] = autoCheckoutTime.split(":").map(Number);

      // Check if current local time is past auto_checkout_time
      const localHour = getTZHour(now, tz);

      if (localHour >= acH) {
        // Find users who checked in today but haven't checked out
        const todayAttendance = await db.collection("attendance").where("date", "==", todayStr).get();
        const autoBatch = db.batch();
        let autoCheckedOut = 0;
        for (const aDoc of todayAttendance.docs) {
          const aData = aDoc.data();
          if (aData.check_in && !aData.check_out) {
            // Auto-checkout at the configured time (use local midnight + offset approach)
            const checkOutLocal = new Date(`${todayStr}T${autoCheckoutTime}:00`);
            // Convert local time to UTC using Intl
            const utcStr = checkOutLocal.toLocaleString("en-US", { timeZone: tz });
            const checkOutMs = new Date(utcStr).getTime();

            // Calculate worked hours
            const checkInMs = aData.check_in.toDate().getTime();
            const workedHours = Math.round(((checkOutMs - checkInMs) / 3_600_000) * 10) / 10;

            autoBatch.update(aDoc.ref, {
              check_out: Timestamp.fromMillis(checkOutMs),
              worked_hours: workedHours > 0 ? workedHours : 0,
              auto_checkout: true,
              updatedAt: FieldValue.serverTimestamp(),
            });
            autoCheckedOut++;
          }
        }
        if (autoCheckedOut > 0) {
          await autoBatch.commit();
          logger.info(`[autoMarkAbsent] Auto-checked out ${autoCheckedOut} user(s) at ${autoCheckoutTime}.`);
        }
      }
    } catch (err) {
      logger.warn("[autoMarkAbsent] Auto-checkout failed:", err);
    }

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
      .where("date", "==", todayStr)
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

    const dayStart = tzDayStartTimestamp(todayStr, tz);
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
          date:         todayStr,
          day_start:    dayStart,
          check_in:     null,
          check_out:    null,
          status:       isHoliday ? "holiday" : "absent",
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
      description: `Auto-marked ${totalMarked} user(s) absent for ${todayStr}`,
      user_id:     "system",
      user_name:   "System",
      metadata:    {
        date:         todayStr,
        total_absent: totalMarked,
        user_ids:     absentUserIds.slice(0, 50), // cap metadata size
      },
      createdAt: serverNow,
    });

    logger.info(`[autoMarkAbsent] Done. Marked ${totalMarked} absent.`);

    // ── Cleanup old notifications (notification_retention_days) ──
    try {
      const retentionSnap = await db.collection("system_config").doc("notification_retention_days").get();
      const retentionDays = retentionSnap.exists ? parseInt(String(retentionSnap.data()?.value), 10) : 90;
      if (retentionDays > 0) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - retentionDays);
        const oldNotifs = await db.collection("notifications")
          .where("createdAt", "<", Timestamp.fromDate(cutoff))
          .limit(500)
          .get();
        if (!oldNotifs.empty) {
          const cleanupBatch = db.batch();
          oldNotifs.docs.forEach((d) => cleanupBatch.delete(d.ref));
          await cleanupBatch.commit();
          logger.info(`[autoMarkAbsent] Cleaned up ${oldNotifs.size} old notifications (retention: ${retentionDays}d).`);
        }
      }
    } catch (err) {
      logger.warn("[autoMarkAbsent] Notification cleanup failed:", err);
    }
  }
);
