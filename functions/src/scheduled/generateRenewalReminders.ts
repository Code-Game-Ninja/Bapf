/**
 * functions/src/scheduled/generateRenewalReminders.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs daily at 08:00 (Asia/Kolkata).
 *
 * Two jobs in one:
 *   1. Auto-create renewal records for active policies expiring in 30 days
 *      (if a renewal record doesn't already exist).
 *   2. Send in-app reminder notifications for renewals due in 30, 15, or 7 days.
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { getDb, FieldValue, Timestamp } from "../admin";

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function dateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

export const generateRenewalReminders = onSchedule(
  {
    schedule: "0 8 * * *",         // 08:00 daily
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
    memory: "256MiB",
  },
  async () => {
    const db = getDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Read renewal_reminder_days from settings (default 30)
    let reminderWindow = 30;
    try {
      const snap = await db.collection("system_config").doc("renewal_reminder_days").get();
      if (snap.exists) {
        const v = parseInt(String(snap.data()?.value), 10);
        if (!isNaN(v) && v > 0) reminderWindow = v;
      }
    } catch { /* use default */ }

    const inWindow = addDays(today, reminderWindow);
    const in15 = addDays(today, 15);
    const in7  = addDays(today, 7);

    logger.info("[generateRenewalReminders] Date:", dateString(today), "reminderWindow:", reminderWindow);

    // ── 1. Auto-create renewal records for policies expiring in reminderWindow days ──────

    const expiringSnap = await db
      .collection("policies")
      .where("status", "==", "active")
      .where("end_date", ">=", Timestamp.fromDate(inWindow))
      .where("end_date", "<", Timestamp.fromDate(addDays(inWindow, 1)))
      .get();

    let created = 0;
    for (const policyDoc of expiringSnap.docs) {
      const policy = policyDoc.data();

      // Check if renewal record already exists
      const existing = await db
        .collection("renewals")
        .where("policy_id", "==", policyDoc.id)
        .where("status", "in", ["pending", "in_progress"])
        .limit(1)
        .get();

      if (!existing.empty) continue;

      // Create renewal record
      await db.collection("renewals").add({
        policy_id:      policyDoc.id,
        policy_number:  policy.policy_number,
        customer_id:    policy.customer_id,
        customer_name:  policy.customer_name,
        assigned_to:    policy.assigned_to,
        assigned_to_name: policy.assigned_to_name ?? "",
        due_date:       policy.end_date,
        status:         "pending",
        premium_amount: policy.premium_amount,
        policy_type:    policy.policy_type,
        insurer_name:   policy.insurer_name ?? "",
        notes:          "",
        updated_by:     "system",
        createdAt:      FieldValue.serverTimestamp(),
        updatedAt:      FieldValue.serverTimestamp(),
      });

      created++;
    }

    if (created > 0) {
      logger.info(`[generateRenewalReminders] Created ${created} renewal records.`);
    }

    // ── 2. Send reminder notifications for renewals due in reminderWindow / 15 / 7 days ──

    const reminderDays = [
      { days: reminderWindow, label: `${reminderWindow} days` },
      { days: 15, label: "15 days" },
      { days: 7,  label: "7 days"  },
    ].filter((r, i, arr) => i === arr.findIndex((a) => a.days === r.days)); // deduplicate if window ≤ 15

    let notifsSent = 0;
    const notifBatch = db.batch();

    for (const { days, label } of reminderDays) {
      const target     = addDays(today, days);
      const targetNext = addDays(today, days + 1);

      const renewalSnap = await db
        .collection("renewals")
        .where("status", "==", "pending")
        .where("due_date", ">=", Timestamp.fromDate(target))
        .where("due_date", "<",  Timestamp.fromDate(targetNext))
        .get();

      for (const rd of renewalSnap.docs) {
        const renewal = rd.data();
        if (!renewal.assigned_to) continue;

        const notifRef = db.collection("notifications").doc();
        notifBatch.set(notifRef, {
          user_id:  renewal.assigned_to,
          type:     "renewal_reminder",
          title:    `Renewal Due in ${label}`,
          message:  `Policy ${renewal.policy_number} for ${renewal.customer_name} is due for renewal in ${label}.`,
          metadata: { renewal_id: rd.id, policy_id: renewal.policy_id, policy_number: renewal.policy_number },
          read:     false,
          createdAt: FieldValue.serverTimestamp(),
        });
        notifsSent++;
      }
    }

    if (notifsSent > 0) {
      await notifBatch.commit();
      logger.info(`[generateRenewalReminders] Sent ${notifsSent} reminder notifications.`);
    }

    logger.info(`[generateRenewalReminders] Done. created=${created} notifications=${notifsSent}`);
  }
);
