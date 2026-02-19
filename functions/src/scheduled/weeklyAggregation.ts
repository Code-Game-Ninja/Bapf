/**
 * functions/src/scheduled/weeklyAggregation.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs every Sunday at 23:30 IST (18:00 UTC Sunday).
 * Aggregates the past 7 days of data per branch into
 * `aggregations/{branchId}_weekly_{YYYY-WXX}` documents.
 *
 * Aggregated fields:
 *   - policies: total created, by type, total premium
 *   - premiums:  total collected, total overdue
 *   - commissions: total earned
 *   - attendance: avg present rate (users present / working days)
 *   - customers: new this week
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { Timestamp } from "firebase-admin/firestore";
import { getDb, FieldValue } from "../admin";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** ISO week number (1-53). */
function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/** Returns the start (Mon) and end (Sun) of the completed week in UTC. */
function lastWeekBounds(): { start: Date; end: Date; label: string } {
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0 = Sun
  const sinceMonday = (dayOfWeek + 6) % 7;

  const end = new Date(now);
  end.setUTCDate(now.getUTCDate() - dayOfWeek);
  end.setUTCHours(23, 59, 59, 999);

  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 6);
  start.setUTCHours(0, 0, 0, 0);

  const week = isoWeek(start);
  const label = `${start.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;

  void sinceMonday;
  return { start, end, label };
}

// ── Scheduled Function ────────────────────────────────────────────────────────

export const weeklyAggregation = onSchedule(
  {
    schedule: "0 18 * * 0",   // 18:00 UTC Sunday = 23:30 IST Sunday
    timeZone: "UTC",
    region: "asia-south1",
    memory: "512MiB",
    timeoutSeconds: 300,
  },
  async () => {
    const db = getDb();
    const { start, end, label } = lastWeekBounds();
    const startTs = Timestamp.fromDate(start);
    const endTs   = Timestamp.fromDate(end);

    logger.info(`[weeklyAggregation] Running for week: ${label}`, { start, end });

    // ── Fetch all branches ────────────────────────────────────────────────────
    const branchesSnap = await db.collection("branches").get();
    const branchIds: string[] = branchesSnap.docs.map((d) => d.id);
    // Also aggregate for "all" (no branch filter)
    const targets = ["all", ...branchIds];

    const serverNow = FieldValue.serverTimestamp();

    for (const branchId of targets) {
      try {
        const filter = <T extends FirebaseFirestore.Query>(q: T): T =>
          branchId === "all" ? q : (q.where("branch_id", "==", branchId) as T);

        // ── Policies ──────────────────────────────────────────────────────────
        const policiesQ = filter(
          db.collection("policies")
            .where("createdAt", ">=", startTs)
            .where("createdAt", "<=", endTs)
        );
        const policiesSnap = await policiesQ.get();
        const policiesByType: Record<string, number> = {};
        let totalPremium = 0;
        for (const doc of policiesSnap.docs) {
          const d = doc.data();
          policiesByType[d.policy_type as string] = (policiesByType[d.policy_type as string] ?? 0) + 1;
          totalPremium += Number(d.premium_amount) || 0;
        }

        // ── Premiums ──────────────────────────────────────────────────────────
        const premiumsQ = filter(
          db.collection("premiums")
            .where("createdAt", ">=", startTs)
            .where("createdAt", "<=", endTs)
        );
        const premiumsSnap = await premiumsQ.get();
        let premiumCollected = 0;
        let premiumOverdue   = 0;
        for (const doc of premiumsSnap.docs) {
          const d = doc.data();
          if (d.status === "paid")    premiumCollected += Number(d.amount) || 0;
          if (d.status === "overdue") premiumOverdue   += Number(d.amount) || 0;
        }

        // ── Commissions ───────────────────────────────────────────────────────
        const commissionsQ = filter(
          db.collection("commissions")
            .where("createdAt", ">=", startTs)
            .where("createdAt", "<=", endTs)
        );
        const commissionsSnap = await commissionsQ.get();
        let totalCommission = 0;
        for (const doc of commissionsSnap.docs) {
          totalCommission += Number(doc.data().amount) || 0;
        }

        // ── Customers ─────────────────────────────────────────────────────────
        const customersQ = filter(
          db.collection("customers")
            .where("createdAt", ">=", startTs)
            .where("createdAt", "<=", endTs)
        );
        const customersSnap = await customersQ.get();

        // ── Attendance ────────────────────────────────────────────────────────
        const attendanceQ = filter(
          db.collection("attendance")
            .where("createdAt", ">=", startTs)
            .where("createdAt", "<=", endTs)
        );
        const attendanceSnap = await attendanceQ.get();
        let presentCount = 0;
        let absentCount  = 0;
        for (const doc of attendanceSnap.docs) {
          if (doc.data().status === "present") presentCount++;
          else absentCount++;
        }
        const totalAttendance = presentCount + absentCount;
        const attendanceRate  = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : null;

        // ── Write aggregation doc ─────────────────────────────────────────────
        const docId = `${branchId}_weekly_${label}`;
        await db.collection("aggregations").doc(docId).set({
          type:       "weekly",
          period:     label,
          branch_id:  branchId,
          week_start: startTs,
          week_end:   endTs,
          policies: {
            total:       policiesSnap.size,
            by_type:     policiesByType,
            total_premium: totalPremium,
          },
          premiums: {
            total:     premiumsSnap.size,
            collected: premiumCollected,
            overdue:   premiumOverdue,
          },
          commissions: {
            total:  commissionsSnap.size,
            amount: totalCommission,
          },
          customers: {
            new: customersSnap.size,
          },
          attendance: {
            present:      presentCount,
            absent:       absentCount,
            rate_percent: attendanceRate,
          },
          generatedAt: serverNow,
          createdAt:   serverNow,
          updatedAt:   serverNow,
        });

        logger.info(`[weeklyAggregation] Written: ${docId}`);
      } catch (err) {
        logger.error(`[weeklyAggregation] Failed branch ${branchId}:`, err);
      }
    }

    // Audit summary
    await db.collection("audit_logs").add({
      action:      "system.weekly_aggregation",
      module:      "system",
      description: `Weekly aggregation completed for ${label}`,
      user_id:     "system",
      user_name:   "System",
      metadata:    { week: label, branches: branchIds.length },
      createdAt:   serverNow,
    });

    logger.info(`[weeklyAggregation] Completed for ${label}. Branches: ${targets.length}`);
  }
);
