/**
 * POST /api/customers/auto-create
 * ─────────────────────────────────────────────────────────────────────────────
 * Create-or-find a customer from OCR-extracted PDF data.
 *
 * Body:
 * {
 *   name:     string          (required)
 *   email?:   string
 *   phone?:   string
 *   address?: string
 *   city?:    string
 *   state?:   string
 *   pincode?: string
 * }
 *
 * Behaviour:
 *   1. Look up by phone (preferred) then by email.
 *   2. If found → return existing customer with `{ found: true }`.
 *   3. If not found → create, return with `{ found: false }`.
 *
 * Auth: admin, manager, employee
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

// ── POST ────────────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 20, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  let body: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Missing required field: name" }, { status: 422 });
  }

  const col = adminDb.collection("customers");

  // 1. Search by phone
  if (body.phone) {
    const byPhone = await col
      .where("phone", "==", body.phone.trim())
      .limit(1)
      .get();

    if (!byPhone.empty) {
      const doc = byPhone.docs[0];
      return NextResponse.json({ id: doc.id, ...doc.data(), found: true });
    }
  }

  // 2. Search by email
  if (body.email) {
    const byEmail = await col
      .where("email", "==", body.email.trim().toLowerCase())
      .limit(1)
      .get();

    if (!byEmail.empty) {
      const doc = byEmail.docs[0];
      return NextResponse.json({ id: doc.id, ...doc.data(), found: true });
    }
  }

  // 3. Create new customer
  const now = FieldValue.serverTimestamp();

  const payload = {
    name:          body.name.trim(),
    email:         body.email?.trim().toLowerCase() ?? null,
    phone:         body.phone?.trim() ?? null,
    address:       body.address?.trim() ?? null,
    city:          body.city?.trim() ?? null,
    state:         body.state?.trim() ?? null,
    pincode:       body.pincode?.trim() ?? null,
    status:        "active",
    source:        "auto_ocr",       // distinguish from manually-entered customers
    created_by:    caller.uid,
    branch_id:     caller.branch_id ?? null,
    createdAt:     now,
    updatedAt:     now,
  };

  const ref = await col.add(payload);

  // Audit
  await adminDb.collection("audit_logs").add({
    action:      "customer.auto_create",
    module:      "customers",
    description: `Auto-created customer ${body.name} from OCR extract`,
    user_id:     caller.uid,
    user_name:   caller.email,
    metadata:    { customer_id: ref.id, name: body.name, phone: body.phone ?? null, email: body.email ?? null },
    createdAt:   now,
  });

  return NextResponse.json({ id: ref.id, ...payload, found: false }, { status: 201 });
}
