/**
 * functions/src/triggers/onAuditLogCreate.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Firestore trigger: fires when a new audit log entry is created.
 *
 * Sends in-app notifications to relevant users for key events:
 *   - policy.create  → notify all admins/managers
 *   - policy.delete  → notify all admins
 *   - premium.paid   → notify assigned agent
 *   - renewal.won    → notify assigned agent
 *   - user.create    → notify new user (welcome)
 *   - user.delete    → notify all admins
 */

import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { getDb, FieldValue } from "../admin";

// Map of audit log actions to notification configs
const NOTIFICATION_MAP: Record<
  string,
  {
    recipientStrategy: "assigned" | "admins" | "managers_and_admins" | "target_user";
    titleFn:   (log: FirebaseFirestore.DocumentData, companyName?: string) => string;
    messageFn: (log: FirebaseFirestore.DocumentData) => string;
    type: string;
  }
> = {
  "policy.create": {
    recipientStrategy: "managers_and_admins",
    type: "policy_created",
    titleFn:   (l) => "New Policy Created",
    messageFn: (l) => `${l.user_name} created policy ${l.metadata?.policy_number ?? ""} for ${l.metadata?.customer_name ?? "a customer"}.`,
  },
  "policy.delete": {
    recipientStrategy: "admins",
    type: "policy_deleted",
    titleFn:   (l) => "Policy Deleted",
    messageFn: (l) => `${l.user_name} deleted policy ${l.metadata?.policy_number ?? ""}. Reason: ${l.metadata?.reason ?? "—"}`,
  },
  "premium.paid": {
    recipientStrategy: "managers_and_admins",
    type: "premium_paid",
    titleFn:   (l) => "Premium Payment Received",
    messageFn: (l) => `${l.user_name} recorded payment of ₹${l.metadata?.amount ?? ""} for policy ${l.metadata?.policy_number ?? ""}.`,
  },
  "renewal.won": {
    recipientStrategy: "managers_and_admins",
    type: "renewal_won",
    titleFn:   (l) => "Renewal Completed",
    messageFn: (l) => `${l.user_name} completed renewal for policy ${l.metadata?.policy_number ?? ""}.`,
  },
  "user.create": {
    recipientStrategy: "target_user",
    type: "welcome",
    titleFn:   (_l, companyName) => `Welcome to ${companyName}`,
    messageFn: (l) => `Your account has been created. You can now log in with your credentials.`,
  },
};

export const onAuditLogCreate = onDocumentCreated(
  {
    document: "audit_logs/{logId}",
    region: "asia-south1",
  },
  async (event) => {
    const db = getDb();
    const log = event.data?.data();
    if (!log) return;

    const action: string = log.action ?? "";
    const config = NOTIFICATION_MAP[action];
    if (!config) return; // Not a tracked action

    logger.info(`[onAuditLogCreate] Processing action: ${action}`);

    const recipients = await getRecipients(config.recipientStrategy, log);
    if (recipients.length === 0) return;

    // Read company name from settings for dynamic notifications
    let companyName = "BP & AF Insurance";
    try {
      const snap = await db.collection("system_config").doc("company_name").get();
      if (snap.exists) companyName = String(snap.data()?.value || companyName);
    } catch { /* use default */ }

    // Check push_notifications_enabled setting (gates in-app notification creation)
    try {
      const pushSnap = await db.collection("system_config").doc("push_notifications_enabled").get();
      if (pushSnap.exists && String(pushSnap.data()?.value) === "false") {
        logger.info(`[onAuditLogCreate] In-app notifications disabled. Skipping action: ${action}`);
        return;
      }
    } catch { /* default = enabled */ }

    const batch = db.batch();
    for (const uid of recipients) {
      const ref = db.collection("notifications").doc();
      batch.set(ref, {
        user_id:  uid,
        type:     config.type,
        title:    config.titleFn(log, companyName),
        message:  config.messageFn(log),
        metadata: log.metadata ?? {},
        read:     false,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();

    logger.info(`[onAuditLogCreate] Sent ${recipients.length} notifications for action: ${action}`);
  }
);

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getRecipients(
  strategy: string,
  log: FirebaseFirestore.DocumentData
): Promise<string[]> {
  const db = getDb();
  switch (strategy) {
    case "admins": {
      const snap = await db
        .collection("users")
        .where("role", "==", "admin")
        .where("status", "==", "active")
        .get();
      return snap.docs.map((d) => d.id).filter((uid) => uid !== log.user_id);
    }

    case "managers_and_admins": {
      const snap = await db
        .collection("users")
        .where("role", "in", ["admin", "manager"])
        .where("status", "==", "active")
        .get();
      return snap.docs.map((d) => d.id).filter((uid) => uid !== log.user_id);
    }

    case "assigned": {
      const uid: string | undefined = log.metadata?.assigned_to;
      return uid ? [uid] : [];
    }

    case "target_user": {
      const uid: string | undefined = log.metadata?.target_uid ?? log.metadata?.uid;
      return uid ? [uid] : [];
    }

    default:
      return [];
  }
}
