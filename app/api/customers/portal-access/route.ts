/**
 * POST /api/customers/portal-access
 *
 * Enable or disable a customer's portal login access.
 * Does NOT soft-delete the customer — only toggles Firebase Auth disabled state
 * and the is_active flag in customer_portal_users.
 *
 * Body: { portalUserId, action: "enable" | "disable" }
 * Auth: Admin only
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 20, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { portalUserId, action } = body as {
    portalUserId: string;
    action: "enable" | "disable";
  };

  if (!portalUserId || !["enable", "disable"].includes(action)) {
    return NextResponse.json(
      { error: "Missing or invalid fields: portalUserId, action (enable|disable)" },
      { status: 400 }
    );
  }

  try {
    const portalRef = adminDb.collection("customer_portal_users").doc(portalUserId);
    const portalSnap = await portalRef.get();

    if (!portalSnap.exists) {
      return NextResponse.json({ error: "Portal user not found" }, { status: 404 });
    }

    const portalData = portalSnap.data()!;
    const firebaseUid = portalData.firebase_uid;
    const isDisabling = action === "disable";

    // Update Firebase Auth
    await adminAuth.updateUser(firebaseUid, { disabled: isDisabling });

    // Update Firestore
    await portalRef.update({
      is_active: !isDisabling,
      ...(isDisabling
        ? {
            deactivated_at: FieldValue.serverTimestamp(),
            deactivated_by: caller.uid,
          }
        : {
            reactivated_at: FieldValue.serverTimestamp(),
            reactivated_by: caller.uid,
          }),
      updated_at: FieldValue.serverTimestamp(),
    });

    // Audit log
    await adminDb.collection("audit_logs").add({
      action: isDisabling ? "deactivate" : "update",
      module: "customers",
      description: `${isDisabling ? "Disabled" : "Enabled"} portal access for: ${portalData.name} (${portalData.email})`,
      user_id: caller.uid,
      user_name: caller.email,
      metadata: {
        portal_user_id: portalUserId,
        customer_id: portalData.customer_id,
        customer_name: portalData.name,
        action,
      },
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      is_active: !isDisabling,
      message: `Portal access ${isDisabling ? "disabled" : "enabled"} for ${portalData.name}.`,
    });
  } catch (err) {
    console.error("[portal-access] Error:", err);
    return NextResponse.json({ error: "Failed to update portal access" }, { status: 500 });
  }
}
