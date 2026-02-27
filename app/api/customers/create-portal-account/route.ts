/**
 * POST /api/customers/create-portal-account
 *
 * After creating a customer in Firestore, call this to:
 * 1. Create a Firebase Auth user (role=customer)
 * 2. Store mapping in `customer_portal_users`
 * 3. Return credentials to admin/manager (no email sent)
 *
 * Body: { customerId, name, email, phone? }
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
  const blocked = protect(req, { maxRequests: 5, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) {
    return authError(caller);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { customerId, name, email, phone } = body as {
    customerId: string;
    name: string;
    email: string;
    phone?: string;
  };

  if (!customerId || !name || !email) {
    return NextResponse.json(
      { error: "Missing required fields: customerId, name, email" },
      { status: 400 }
    );
  }

  try {
    // Check if portal account already exists
    const existingSnap = await adminDb
      .collection("customer_portal_users")
      .where("customer_id", "==", customerId)
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      return NextResponse.json(
        { message: "Portal account already exists", existing: true },
        { status: 200 }
      );
    }

    // Generate password
    const plainPassword = generatePassword(10);

    // Create or update Firebase Auth user
    let firebaseUid: string;
    try {
      const userRecord = await adminAuth.createUser({
        email: email as string,
        password: plainPassword,
        displayName: name as string,
        disabled: false,
      });
      firebaseUid = userRecord.uid;
      await adminAuth.setCustomUserClaims(firebaseUid, { role: "customer" });
    } catch (authErr: unknown) {
      if (
        typeof authErr === "object" &&
        authErr !== null &&
        "code" in authErr &&
        (authErr as { code: string }).code === "auth/email-already-exists"
      ) {
        const existing = await adminAuth.getUserByEmail(email as string);
        // Safety check: never hijack an internal staff account
        const existingClaims = existing.customClaims;
        if (existingClaims?.role && existingClaims.role !== "customer") {
          return NextResponse.json(
            { error: "This email belongs to a staff account and cannot be used for a customer portal" },
            { status: 409 }
          );
        }
        firebaseUid = existing.uid;
        await adminAuth.updateUser(firebaseUid, { password: plainPassword });
        await adminAuth.setCustomUserClaims(firebaseUid, { role: "customer" });
      } else {
        throw authErr;
      }
    }

    // Store in Firestore (including password for admin/manager viewing in credentials page)
    await adminDb
      .collection("customer_portal_users")
      .doc(firebaseUid)
      .set({
        customer_id: customerId,
        firebase_uid: firebaseUid,
        name,
        email,
        phone: phone || "",
        portal_password: plainPassword,
        is_active: true,
        first_login: false,
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
        created_by: caller.uid,
      });

    return NextResponse.json({
      success: true,
      firebase_uid: firebaseUid,
      portal_email: email,
      message: "Portal account created successfully.",
    });
  } catch (err) {
    console.error("[create-portal-account] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
