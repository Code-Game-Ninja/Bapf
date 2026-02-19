/**
 * PUT  /api/policies/[id]  — Update policy (lock-enforced)
 * DELETE /api/policies/[id] — Delete policy (admin only)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

type Params = { params: Promise<{ id: string }> };

// ── GET helper ────────────────────────────────────────────────────────────────

async function getPolicy(id: string) {
  const snap = await adminDb.collection("policies").doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() } as Record<string, unknown>;
}

// ── PUT ───────────────────────────────────────────────────────────────────────

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const policy = await getPolicy(id);
  if (!policy) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  // Employees cannot edit locked policies — only remark is allowed
  if (caller.role === "employee" && policy.lockedForEmployee) {
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { body = {}; }

    const allowedKeys = new Set(["remark", "updatedAt"]);
    const attempted = Object.keys(body).filter((k) => !allowedKeys.has(k));
    if (attempted.length > 0) {
      return NextResponse.json(
        { error: `Policy is locked. Employees may only update: remark. Attempted: ${attempted.join(", ")}` },
        { status: 403 }
      );
    }

    // Allow remark-only update
    await adminDb.collection("policies").doc(id).update({
      remark: body.remark ?? null,
      remark_updated_by: caller.uid,
      remark_updated_at: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ id });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Strip fields that must not be updated directly
  const { id: _id, createdAt: _ca, created_by: _cb, created_by_role: _cbr, policy_number: _pn, ...safe } = body;
  void _id; void _ca; void _cb; void _cbr; void _pn;

  // Convert date strings to Timestamps
  const toTs = (v: unknown): Timestamp | unknown =>
    typeof v === "string" || typeof v === "number" ? Timestamp.fromDate(new Date(v as string)) : v;

  if (safe.start_date) safe.start_date = toTs(safe.start_date);
  if (safe.end_date)   safe.end_date   = toTs(safe.end_date);

  await adminDb.collection("policies").doc(id).update({
    ...safe,
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Audit
  await adminDb.collection("audit_logs").add({
    action: "policy.update",
    module: "policies",
    description: `Updated policy ${policy.policy_number}`,
    user_id: caller.uid,
    user_name: caller.email,
    metadata: { policy_id: id, policy_number: policy.policy_number, changed_fields: Object.keys(safe) },
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ id });
}

// ── DELETE ────────────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  const policy = await getPolicy(id);
  if (!policy) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  await adminDb.collection("policies").doc(id).delete();

  // Audit
  await adminDb.collection("audit_logs").add({
    action: "policy.delete",
    module: "policies",
    description: `Deleted policy ${policy.policy_number}`,
    user_id: caller.uid,
    user_name: caller.email,
    metadata: {
      policy_id: id,
      policy_number: policy.policy_number,
      reason: req.nextUrl.searchParams.get("reason") ?? "Admin deletion",
    },
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ deleted: true });
}
