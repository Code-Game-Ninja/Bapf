/**
 * POST /api/customers/[id]/deactivate
 *
 * Soft-delete a customer:
 * 1. Mark customer document as inactive in Firestore
 * 2. Disable the Firebase Auth portal account (if any)
 * 3. Mark customer_portal_users record as inactive
 *
 * Auth: Admin only
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  const { id: customerId } = await params;

  if (!customerId) {
    return NextResponse.json(
      { error: "Missing customer ID" },
      { status: 400 }
    );
  }

  try {
    // 1. Mark customer as inactive in Firestore
    const customerRef = adminDb.collection("customers").doc(customerId);
    const customerSnap = await customerRef.get();

    if (!customerSnap.exists) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 }
      );
    }

    await customerRef.update({
      status: "inactive",
      deletedAt: FieldValue.serverTimestamp(),
      deleted_by: caller.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // 2. Find and disable portal account
    let portalDisabled = false;
    const portalSnap = await adminDb
      .collection("customer_portal_users")
      .where("customer_id", "==", customerId)
      .limit(1)
      .get();

    if (!portalSnap.empty) {
      const portalDoc = portalSnap.docs[0];
      const portalData = portalDoc.data();

      // Disable Firebase Auth user
      try {
        await adminAuth.updateUser(portalData.firebase_uid, {
          disabled: true,
        });
        portalDisabled = true;
      } catch (authErr) {
        console.error(
          "[deactivate] Failed to disable Firebase Auth user:",
          authErr
        );
      }

      // Mark portal user as inactive
      await portalDoc.ref.update({
        is_active: false,
        deactivated_at: FieldValue.serverTimestamp(),
        deactivated_by: caller.uid,
        updated_at: FieldValue.serverTimestamp(),
      });
    }

    // 3. Audit log
    const customerData = customerSnap.data();
    await adminDb.collection("audit_logs").add({
      action: "deactivate",
      module: "customers",
      description: `Deactivated customer: ${customerData?.name} (soft-deleted)`,
      user_id: caller.uid,
      user_name: caller.email,
      metadata: {
        customer_id: customerId,
        customer_name: customerData?.name,
        portal_disabled: portalDisabled,
      },
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      portal_disabled: portalDisabled,
      message: `Customer deactivated successfully${
        portalDisabled ? " (portal login disabled)" : ""
      }`,
    });
  } catch (err) {
    console.error("[deactivate] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
