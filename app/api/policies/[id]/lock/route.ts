/**
 * POST /api/policies/[id]/lock
 * ─────────────────────────────────────────────────────────────────────────────
 * Toggle or force the lockedForEmployee flag.
 * Admin and manager only.
 *
 * Body: { lock?: boolean }
 *   - If `lock` is true  → lock the policy for employees
 *   - If `lock` is false → unlock
 *   - If omitted         → toggle current state
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  const blocked = protect(req, { maxRequests: 20, windowMs: 60_000 });
  if (blocked) return blocked;

  const { id } = await params;
  const caller = await requireAuth(req, ["admin", "manager"]);
  if (isAuthError(caller)) return authError(caller);

  const ref = adminDb.collection("policies").doc(id);
  const snap = await ref.get();

  if (!snap.exists) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  const current = snap.data() as Record<string, unknown>;

  let body: { lock?: boolean } = {};
  try { body = await req.json(); } catch { /* omitted body = toggle */ }

  const newLocked = typeof body.lock === "boolean" ? body.lock : !current.lockedForEmployee;

  await ref.update({
    lockedForEmployee: newLocked,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await adminDb.collection("audit_logs").add({
    action: newLocked ? "policy.lock" : "policy.unlock",
    module: "policies",
    description: `${newLocked ? "Locked" : "Unlocked"} policy ${current.policy_number} for employees`,
    user_id: caller.uid,
    user_name: caller.email,
    metadata: { policy_id: id, policy_number: current.policy_number, locked: newLocked },
    createdAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ id, lockedForEmployee: newLocked });
}
