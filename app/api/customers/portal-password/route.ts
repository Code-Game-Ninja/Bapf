/**
 * POST /api/customers/portal-password
 *
 * Change/reset a customer portal user's password.
 * 1. Generate new password or use provided one
 * 2. Update Firebase Auth password
 * 3. Update stored password in customer_portal_users
 *
 * Body: { portalUserId, newPassword? }
 * Auth: Admin only
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";
import crypto from "crypto";

// ── Password generator ────────────────────────────────────────────────────────

function generatePassword(length = 10): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$!";
  const all = upper + lower + digits + symbols;

  let password = "";
  password += upper[crypto.randomInt(upper.length)];
  password += lower[crypto.randomInt(lower.length)];
  password += digits[crypto.randomInt(digits.length)];
  password += symbols[crypto.randomInt(symbols.length)];

  for (let i = password.length; i < length; i++) {
    password += all[crypto.randomInt(all.length)];
  }

  return password
    .split("")
    .sort(() => crypto.randomInt(3) - 1)
    .join("");
}

// ── Route Handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { portalUserId, newPassword } = body as {
    portalUserId: string;
    newPassword?: string;
  };

  if (!portalUserId) {
    return NextResponse.json(
      { error: "Missing portalUserId" },
      { status: 400 }
    );
  }

  try {
    // Get the portal user doc
    const portalRef = adminDb.collection("customer_portal_users").doc(portalUserId);
    const portalSnap = await portalRef.get();

    if (!portalSnap.exists) {
      return NextResponse.json(
        { error: "Portal user not found" },
        { status: 404 }
      );
    }

    const portalData = portalSnap.data()!;
    const firebaseUid = portalData.firebase_uid;

    // Use provided password or generate a new one
    const password = newPassword?.trim() || generatePassword(10);

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    // Update Firebase Auth password
    await adminAuth.updateUser(firebaseUid, { password });

    // Update stored password in Firestore
    await portalRef.update({
      portal_password: password,
      password_changed_at: FieldValue.serverTimestamp(),
      password_changed_by: caller.uid,
      updated_at: FieldValue.serverTimestamp(),
    });

    // Audit log
    await adminDb.collection("audit_logs").add({
      action: "update",
      module: "customers",
      description: `Changed portal password for: ${portalData.name} (${portalData.email})`,
      user_id: caller.uid,
      user_name: caller.email,
      metadata: {
        portal_user_id: portalUserId,
        customer_id: portalData.customer_id,
        customer_name: portalData.name,
      },
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      portal_password: password,
      message: "Password updated successfully.",
    });
  } catch (err) {
    console.error("[portal-password] Error:", err);
    return NextResponse.json(
      { error: "Failed to update password" },
      { status: 500 }
    );
  }
}
