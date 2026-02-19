/**
 * functions/src/triggers/onPolicyWrite.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Firestore trigger: fires on CREATE or UPDATE of a policy document.
 *
 * On CREATE:
 *   - Generates a commission record for the assigned_to user if an active
 *     commission rule exists for the policy_type.
 *
 * On UPDATE (status changes to "cancelled"):
 *   - Marks any pending commission for this policy as "cancelled".
 */

import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { getDb, FieldValue } from "../admin";

export const onPolicyWrite = onDocumentWritten(
  {
    document: "policies/{policyId}",
    region: "asia-south1",
  },
  async (event) => {
    const db = getDb();
    const policyId = event.params.policyId;
    const before   = event.data?.before?.data();
    const after    = event.data?.after?.data();

    // ── Policy CREATED ────────────────────────────────────────────────────────
    if (!before && after) {
      logger.info(`[onPolicyWrite] Policy created: ${policyId}`);
      await handlePolicyCreated(policyId, after);
      return;
    }

    // ── Policy UPDATED ────────────────────────────────────────────────────────
    if (before && after) {
      // Status changed to "cancelled" → cancel pending commissions
      if (before.status !== "cancelled" && after.status === "cancelled") {
        logger.info(`[onPolicyWrite] Policy cancelled: ${policyId}`);
        await cancelPolicyCommissions(policyId);
      }
      return;
    }

    // Deleted — nothing to do
  }
);

// ── Helpers ──────────────────────────────────────────────────────────────────

async function handlePolicyCreated(policyId: string, policy: FirebaseFirestore.DocumentData) {
  const db = getDb();
  const { policy_type, premium_amount, assigned_to, assigned_to_name = "", customer_id, policy_number } = policy;

  if (!assigned_to || !premium_amount || !policy_type) {
    logger.warn(`[onPolicyWrite] Missing fields on policy ${policyId}, skipping commission.`);
    return;
  }

  // Find active commission rule for this policy_type
  const rulesSnap = await db
    .collection("commission_rules")
    .where("policy_type", "==", policy_type)
    .where("isActive", "==", true)
    .limit(1)
    .get();

  if (rulesSnap.empty) {
    logger.info(`[onPolicyWrite] No active commission rule for type "${policy_type}".`);
    return;
  }

  const rule = rulesSnap.docs[0].data();
  let commissionAmount = 0;

  if (rule.commission_type === "percentage") {
    commissionAmount = (premium_amount * rule.value) / 100;
  } else if (rule.commission_type === "flat") {
    commissionAmount = rule.value;
  }

  commissionAmount = Math.round(commissionAmount * 100) / 100;

  // Create commission record
  await db.collection("commissions").add({
    policy_id:       policyId,
    policy_number:   policy_number ?? "",
    policy_type,
    user_id:         assigned_to,
    user_name:       assigned_to_name,
    customer_id:     customer_id ?? "",
    rule_id:         rulesSnap.docs[0].id,
    commission_type: rule.commission_type,
    rate:            rule.value,
    premium_amount,
    commission_amount: commissionAmount,
    status:          "pending",
    createdAt:       FieldValue.serverTimestamp(),
    updatedAt:       FieldValue.serverTimestamp(),
  });

  // Notify the agent
  await db.collection("notifications").add({
    user_id:  assigned_to,
    type:     "commission_earned",
    title:    "New Commission Earned",
    message:  `You earned ₹${commissionAmount.toLocaleString("en-IN")} commission on policy ${policy_number}.`,
    metadata: { policy_id: policyId, commission_amount: commissionAmount },
    read:     false,
    createdAt: FieldValue.serverTimestamp(),
  });

  logger.info(`[onPolicyWrite] Commission ₹${commissionAmount} created for user ${assigned_to}.`);
}

async function cancelPolicyCommissions(policyId: string) {
  const db = getDb();
  const snap = await db
    .collection("commissions")
    .where("policy_id", "==", policyId)
    .where("status", "==", "pending")
    .get();

  if (snap.empty) return;

  const batch = db.batch();
  snap.docs.forEach((doc) =>
    batch.update(doc.ref, { status: "cancelled", updatedAt: FieldValue.serverTimestamp() })
  );
  await batch.commit();

  logger.info(`[onPolicyWrite] Cancelled ${snap.size} commissions for policy ${policyId}.`);
}
