/**
 * functions/src/scheduled/markOverduePremiums.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Runs daily at midnight (Asia/Kolkata).
 * Finds all premiums where:
 *   - status == "pending"
 *   - due_date < today
 * and marks them as "overdue", then logs an audit entry.
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { getDb, FieldValue } from "../admin";

export const markOverduePremiums = onSchedule(
  {
    schedule: "0 0 * * *",         // midnight
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
    memory: "256MiB",
  },
  async () => {
    const db = getDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    logger.info("[markOverduePremiums] Starting. Today:", today.toISOString());

    const snap = await db
      .collection("premiums")
      .where("status", "==", "pending")
      .where("due_date", "<", today)
      .get();

    if (snap.empty) {
      logger.info("[markOverduePremiums] No overdue premiums found.");
      return;
    }

    // Batch update in chunks of 400
    const chunks: FirebaseFirestore.QueryDocumentSnapshot[][] = [];
    for (let i = 0; i < snap.docs.length; i += 400) {
      chunks.push(snap.docs.slice(i, i + 400));
    }

    let totalUpdated = 0;
    for (const chunk of chunks) {
      const batch = db.batch();
      for (const doc of chunk) {
        batch.update(doc.ref, {
          status: "overdue",
          updatedAt: FieldValue.serverTimestamp(),
        });
        totalUpdated++;
      }
      await batch.commit();
    }

    // Write single audit log summary
    await db.collection("audit_logs").add({
      action: "auto_mark_overdue",
      module: "premiums",
      description: `Auto-marked ${totalUpdated} premiums as overdue`,
      user_id: "system",
      user_name: "System (Scheduled Job)",
      metadata: { count: totalUpdated, date: today.toISOString().split("T")[0] },
      createdAt: FieldValue.serverTimestamp(),
    });

    logger.info(`[markOverduePremiums] Marked ${totalUpdated} premiums as overdue.`);
  }
);
