/**
 * functions/src/scheduled/markExpiredPolicies.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs daily at midnight (Asia/Kolkata).
 * Finds all policies where:
 *   - status == "active"
 *   - end_date < today
 * and marks them as "expired", then creates notifications for the assigned user.
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { getDb, FieldValue, Timestamp } from "../admin";

export const markExpiredPolicies = onSchedule(
  {
    schedule: "5 0 * * *",        // 00:05 to stagger with markOverduePremiums
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
    memory: "256MiB",
  },
  async () => {
    const db = getDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    logger.info("[markExpiredPolicies] Starting. Today:", today.toISOString());

    const snap = await db
      .collection("policies")
      .where("status", "==", "active")
      .where("end_date", "<", Timestamp.fromDate(today))
      .get();

    if (snap.empty) {
      logger.info("[markExpiredPolicies] No expired policies found.");
      return;
    }

    const chunks: FirebaseFirestore.QueryDocumentSnapshot[][] = [];
    for (let i = 0; i < snap.docs.length; i += 400) {
      chunks.push(snap.docs.slice(i, i + 400));
    }

    const notificationBatch = db.batch();
    let totalUpdated = 0;

    for (const chunk of chunks) {
      const batch = db.batch();
      for (const doc of chunk) {
        const policy = doc.data();

        // Mark policy expired
        batch.update(doc.ref, {
          status: "expired",
          updatedAt: FieldValue.serverTimestamp(),
        });

        // Create notification for assigned user
        if (policy.assigned_to) {
          const notifRef = db.collection("notifications").doc();
          notificationBatch.set(notifRef, {
            user_id: policy.assigned_to,
            type: "policy_expired",
            title: "Policy Expired",
            message: `Policy ${policy.policy_number} for ${policy.customer_name} has expired.`,
            metadata: { policy_id: doc.id, policy_number: policy.policy_number },
            read: false,
            createdAt: FieldValue.serverTimestamp(),
          });
        }

        totalUpdated++;
      }
      await batch.commit();
    }

    // Commit notifications
    if (totalUpdated > 0) {
      await notificationBatch.commit();
    }

    // Write audit log
    await db.collection("audit_logs").add({
      action: "auto_mark_expired",
      module: "policies",
      description: `Auto-marked ${totalUpdated} policies as expired`,
      user_id: "system",
      user_name: "System (Scheduled Job)",
      metadata: { count: totalUpdated, date: today.toISOString().split("T")[0] },
      createdAt: FieldValue.serverTimestamp(),
    });

    logger.info(`[markExpiredPolicies] Expired ${totalUpdated} policies.`);
  }
);
