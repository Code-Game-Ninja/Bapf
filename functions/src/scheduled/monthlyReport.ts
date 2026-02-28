/**
 * functions/src/scheduled/monthlyReport.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs on the 1st of every month at 01:00 IST (19:30 UTC previous day).
 * Generates a monthly summary report for the previous calendar month and writes
 * it to `reports/{YYYY-MM}`.
 *
 * Reported fields:
 *   - policies: created, active, expired, cancelled, by type
 *   - premiums:  collected, overdue, pending
 *   - commissions: earned total + per-agent top 5
 *   - renewals:    due, completed, conversion rate
 *   - customers:   new this month, total active
 *   - attendance:  avg rate across all employees
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { Timestamp } from "firebase-admin/firestore";
import { getDb, FieldValue } from "../admin";

// ── Helper: last month bounds ─────────────────────────────────────────────────

function lastMonthBounds(): { start: Date; end: Date; label: string } {
  const now = new Date();
  const year  = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const month = now.getUTCMonth() === 0 ? 11 : now.getUTCMonth() - 1; // 0-indexed

  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const end   = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999)); // last day of month

  const label = `${year}-${String(month + 1).padStart(2, "0")}`;
  return { start, end, label };
}

// ── Scheduled Function ────────────────────────────────────────────────────────

export const monthlyReport = onSchedule(
  {
    // 19:30 UTC on last day of month → 01:00 IST on 1st of next month
    schedule: "30 19 28-31 * *",
    timeZone: "UTC",
    region: "asia-south1",
    memory: "512MiB",
    timeoutSeconds: 540,
  },
  async () => {
    const db = getDb();
    const { start, end, label } = lastMonthBounds();
    const startTs = Timestamp.fromDate(start);
    const endTs   = Timestamp.fromDate(end);

    logger.info(`[monthlyReport] Generating report for: ${label}`, { start, end });

    const serverNow = FieldValue.serverTimestamp();

    // ── Policies ──────────────────────────────────────────────────────────────
    const policiesSnap = await db.collection("policies")
      .where("createdAt", ">=", startTs)
      .where("createdAt", "<=", endTs)
      .get();

    const policiesByType: Record<string, number> = {};
    const policiesByStatus: Record<string, number> = {};
    let totalPremiumCollected = 0;

    for (const doc of policiesSnap.docs) {
      const d = doc.data();
      policiesByType[d.policy_type as string]      = (policiesByType[d.policy_type as string] ?? 0) + 1;
      policiesByStatus[d.status as string]         = (policiesByStatus[d.status as string] ?? 0) + 1;
      if (d.status === "active") totalPremiumCollected += Number(d.premium_amount) || 0;
    }

    // ── Premiums ──────────────────────────────────────────────────────────────
    const premiumsSnap = await db.collection("premiums")
      .where("createdAt", ">=", startTs)
      .where("createdAt", "<=", endTs)
      .get();

    let premiumPaid    = 0;
    let premiumOverdue = 0;
    let premiumPending = 0;

    for (const doc of premiumsSnap.docs) {
      const d = doc.data();
      const amt = Number(d.amount) || 0;
      if (d.status === "paid")    premiumPaid    += amt;
      if (d.status === "overdue") premiumOverdue += amt;
      if (d.status === "pending") premiumPending += amt;
    }

    // ── Commissions ───────────────────────────────────────────────────────────
    const commissionsSnap = await db.collection("commissions")
      .where("createdAt", ">=", startTs)
      .where("createdAt", "<=", endTs)
      .get();

    let totalCommission = 0;
    const commissionByAgent: Record<string, number> = {};

    for (const doc of commissionsSnap.docs) {
      const d = doc.data();
      const amt = Number(d.amount) || 0;
      totalCommission += amt;
      const agentId = d.agent_id as string ?? d.user_id as string ?? "unknown";
      commissionByAgent[agentId] = (commissionByAgent[agentId] ?? 0) + amt;
    }

    // Top 5 agents by commission
    const topAgents = Object.entries(commissionByAgent)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([agentId, amount]) => ({ agentId, amount }));

    // ── Renewals ──────────────────────────────────────────────────────────────
    const renewalsDueSnap = await db.collection("renewals")
      .where("due_date", ">=", startTs)
      .where("due_date", "<=", endTs)
      .get();

    const renewalsDue       = renewalsDueSnap.size;
    let   renewalsCompleted = 0;
    for (const doc of renewalsDueSnap.docs) {
      if (doc.data().status === "completed") renewalsCompleted++;
    }
    const conversionRate = renewalsDue > 0 ? Math.round((renewalsCompleted / renewalsDue) * 100) : null;

    // ── Customers ─────────────────────────────────────────────────────────────
    const newCustomersSnap = await db.collection("customers")
      .where("createdAt", ">=", startTs)
      .where("createdAt", "<=", endTs)
      .get();

    const totalCustomersSnap = await db.collection("customers").count().get();

    // ── Attendance ────────────────────────────────────────────────────────────
    const attendanceSnap = await db.collection("attendance")
      .where("createdAt", ">=", startTs)
      .where("createdAt", "<=", endTs)
      .get();

    let presentCount = 0;
    let absentCount  = 0;
    for (const doc of attendanceSnap.docs) {
      if (doc.data().status === "present") presentCount++;
      else absentCount++;
    }
    const totalAtt      = presentCount + absentCount;
    const attendanceRate = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : null;

    // ── Write report doc ─────────────────────────────────────────────────────
    const reportDoc = {
      type:         "monthly",
      period:       label,
      month_start:  startTs,
      month_end:    endTs,
      policies: {
        total:        policiesSnap.size,
        by_type:      policiesByType,
        by_status:    policiesByStatus,
        total_premium: totalPremiumCollected,
      },
      premiums: {
        total:     premiumsSnap.size,
        paid:      premiumPaid,
        overdue:   premiumOverdue,
        pending:   premiumPending,
        collection_rate: (premiumPaid + premiumOverdue + premiumPending) > 0
          ? Math.round((premiumPaid / (premiumPaid + premiumOverdue + premiumPending)) * 100)
          : null,
      },
      commissions: {
        total:      commissionsSnap.size,
        amount:     totalCommission,
        top_agents: topAgents,
      },
      renewals: {
        due:         renewalsDue,
        completed:   renewalsCompleted,
        conversion_rate: conversionRate,
      },
      customers: {
        new:          newCustomersSnap.size,
        total_active: totalCustomersSnap.data().count,
      },
      attendance: {
        present:      presentCount,
        absent:       absentCount,
        rate_percent: attendanceRate,
      },
      generatedAt: serverNow,
      createdAt:   serverNow,
      updatedAt:   serverNow,
    };

    // Tag with financial year from settings
    try {
      const fySnap = await db.collection("system_config").doc("financial_year_start").get();
      const fyRaw = fySnap.exists ? String(fySnap.data()?.value || "01-01") : "01-01";
      const [fyMM] = fyRaw.split("-").map(Number);
      const fyMonth = fyMM >= 1 && fyMM <= 12 ? fyMM : 1;
      const reportMonth = start.getUTCMonth() + 1; // 1-indexed
      const reportYear = start.getUTCFullYear();
      const fyStartYear = reportMonth >= fyMonth ? reportYear : reportYear - 1;
      (reportDoc as Record<string, unknown>).financial_year = `${fyStartYear}-${String(fyStartYear + 1).slice(2)}`;
    } catch { /* not critical */ }

    await db.collection("reports").doc(label).set(reportDoc);

    // Audit
    await db.collection("audit_logs").add({
      action:      "system.monthly_report",
      module:      "system",
      description: `Monthly report generated for ${label}`,
      user_id:     "system",
      user_name:   "System",
      metadata:    {
        period:   label,
        policies: policiesSnap.size,
        premiums: premiumsSnap.size,
        premium_collected: premiumPaid,
      },
      createdAt: serverNow,
    });

    logger.info(`[monthlyReport] Done. Report written to reports/${label}`);
  }
);
