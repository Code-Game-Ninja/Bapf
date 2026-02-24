/**
 * POST /api/policies/[id]/verify
 * ─────────────────────────────────────────────────────────────────────────────
 * Record a policy verification by the employee, then mark it confirmed.
 * Creates an immutable entry in `policy_verification_log`.
 *
 * Body:
 * {
 *   checks: {
 *     policyNumberCorrect: boolean,
 *     datesCorrect: boolean,
 *     premiumCorrect: boolean,
 *     customerCorrect: boolean,
 *   }
 * }
 *
 * Rules:
 *   - Any authenticated user can verify
 *   - Checks object is required and all 4 keys must be true
 *   - Creates log entry with role + timestamp (immutable — no update/delete)
 *   - Marks policy.verification_confirmed = true
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

type Params = { params: Promise<{ id: string }> };

interface VerificationChecks {
  policyNumberCorrect: boolean;
  datesCorrect: boolean;
  premiumCorrect: boolean;
  customerCorrect: boolean;
}

export async function POST(req: NextRequest, { params }: Params) {
  const blocked = protect(req, { maxRequests: 20, windowMs: 60_000 });
  if (blocked) return blocked;

  const { id } = await params;
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  let body: { checks: VerificationChecks };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { checks } = body;
  if (!checks) {
    return NextResponse.json({ error: "Missing `checks` object in body" }, { status: 400 });
  }

  const requiredChecks: (keyof VerificationChecks)[] = [
    "policyNumberCorrect",
    "datesCorrect",
    "premiumCorrect",
    "customerCorrect",
  ];
  for (const k of requiredChecks) {
    if (typeof checks[k] !== "boolean") {
      return NextResponse.json(
        { error: `Missing or non-boolean check: ${k}` },
        { status: 422 }
      );
    }
  }

  // All checks must be true to confirm
  const allPassed = requiredChecks.every((k) => checks[k] === true);
  if (!allPassed) {
    const failed = requiredChecks.filter((k) => !checks[k]);
    return NextResponse.json(
      { error: `Verification failed. Unchecked items: ${failed.join(", ")}` },
      { status: 422 }
    );
  }

  // Ensure policy exists
  const policyRef = adminDb.collection("policies").doc(id);
  const policySnap = await policyRef.get();
  if (!policySnap.exists) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }
  const policy = policySnap.data() as Record<string, unknown>;

  const now = FieldValue.serverTimestamp();

  // 1. Write immutable verification log
  const logRef = await adminDb.collection("policy_verification_log").add({
    policy_id: id,
    verified_by_user_id: caller.uid,
    role: caller.role,
    verified_at: now,
    verification_type: caller.role === "employee" ? "employee" : "admin",
    checks,
    createdAt: now,
    updatedAt: now,
  });

  // 2. Mark policy verified
  await policyRef.update({
    verification_confirmed: true,
    verification_confirmed_by: caller.uid,
    verification_confirmed_at: now,
    updatedAt: now,
  });

  // 3. Audit log
  await adminDb.collection("audit_logs").add({
    action: "policy.verify",
    module: "policies",
    description: `Verified policy ${policy.policy_number}`,
    user_id: caller.uid,
    user_name: caller.email,
    metadata: { policy_id: id, policy_number: policy.policy_number, log_id: logRef.id },
    createdAt: now,
  });

  return NextResponse.json({ verified: true, log_id: logRef.id });
}
