/**
 * POST /api/policies
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side policy creation with role-based validation.
 *
 * Rules:
 *   - All roles can create policies
 *   - Employees: pdf_url is REQUIRED (must have uploaded the PDF first)
 *   - The policy is immediately locked for employees after creation
 *   - policy_number is auto-generated server-side (prevents race conditions)
 *   - created_by_role is stamped from the token (cannot be spoofed)
 *   - Writes an audit log entry
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";

// ── Auto policy number (atomic — uses a counter document in a transaction) ──

async function getPolicyPrefix(): Promise<string> {
  const snap = await adminDb.collection("system_config").doc("policy_number_prefix").get();
  if (snap.exists) {
    const val = snap.data()?.value;
    if (typeof val === "string" && val.trim()) return val.trim().toUpperCase();
  }
  return "POL";
}

async function isAutoGenerateEnabled(): Promise<boolean> {
  const snap = await adminDb.collection("system_config").doc("auto_generate_policy_number").get();
  if (snap.exists) {
    const val = snap.data()?.value;
    if (val === false || val === "false") return false;
  }
  return true;
}

async function nextPolicyNumber(type: string): Promise<string> {
  const prefix = await getPolicyPrefix();
  const year = new Date().getFullYear();
  const counterRef = adminDb.collection("system_config").doc(`policy_counter_${type}_${year}`);

  const newNumber = await adminDb.runTransaction(async (tx) => {
    const counterSnap = await tx.get(counterRef);
    let current = 0;
    if (counterSnap.exists) {
      current = (counterSnap.data()?.count as number) || 0;
    }
    const next = current + 1;
    tx.set(counterRef, { count: next, type, year, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return next;
  });

  return `${prefix}-${year}-${String(newNumber).padStart(4, "0")}`;
}

// ── POST ──────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 30, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Employees must upload a PDF before creating a policy
  if (caller.role === "employee" && !body.pdf_url) {
    return NextResponse.json(
      { error: "Employees must attach a PDF document before creating a policy." },
      { status: 400 }
    );
  }

  // Required fields
  const required = ["policy_type", "customer_id", "customer_name", "start_date", "end_date", "premium_amount", "assigned_to"];
  for (const field of required) {
    if (!body[field]) {
      return NextResponse.json({ error: `Missing required field: ${field}` }, { status: 400 });
    }
  }

  const policyType = body.policy_type as string;
  // Determine policy number:
  // - If user supplied one, use it
  // - If auto-generate is enabled (the default), generate atomically
  // - If auto-generate is disabled and no number provided, reject the request
  const suppliedNumber = typeof body.policy_number === "string" && body.policy_number.trim()
    ? body.policy_number.trim()
    : null;

  let policyNumber: string;
  if (suppliedNumber) {
    policyNumber = suppliedNumber;
  } else {
    const autoGen = await isAutoGenerateEnabled();
    if (!autoGen) {
      return NextResponse.json(
        { error: "Auto-generate policy numbers is disabled. Please provide a policy number." },
        { status: 400 }
      );
    }
    policyNumber = await nextPolicyNumber(policyType);
  }

  const isEmployee = caller.role === "employee";

  const now = FieldValue.serverTimestamp();

  // Convert date strings to Timestamps if needed
  const toTimestamp = (v: unknown): Timestamp | unknown => {
    if (typeof v === "string" || typeof v === "number") {
      return Timestamp.fromDate(new Date(v as string));
    }
    return v;
  };

  const payload = {
    policy_number: policyNumber,
    policy_type: policyType,
    customer_id: body.customer_id,
    customer_name: body.customer_name,
    start_date: toTimestamp(body.start_date),
    end_date: toTimestamp(body.end_date),
    premium_amount: Number(body.premium_amount),
    sum_insured: body.sum_insured ? Number(body.sum_insured) : null,
    insurer_name: body.insurer_name ?? null,
    payment_frequency: body.payment_frequency ?? null,
    status: "active",
    assigned_to: body.assigned_to,
    assigned_to_name: body.assigned_to_name ?? null,
    pdf_url: body.pdf_url ?? null,
    lockedForEmployee: isEmployee,               // auto-lock for employees
    verification_confirmed: false,
    created_by_role: caller.role,               // stamped from token
    created_by: caller.uid,
    remark: body.remark ?? null,
    branch_id: body.branch_id ?? caller.branch_id ?? null,
    campaign_id: body.campaign_id ?? null,
    // Policy-type-specific fields
    motor_category: body.motor_category ?? null,
    vehicle_number: body.vehicle_number ?? null,
    vehicle_type: body.vehicle_type ?? null,
    health_policy_type: body.health_policy_type ?? null,
    plan_name: body.plan_name ?? null,
    life_plan_type: body.life_plan_type ?? null,
    risk_location: body.risk_location ?? null,
    marine_policy_type: body.marine_policy_type ?? null,
    liability_type: body.liability_type ?? null,
    policy_tenure: body.policy_tenure ?? null,
    project_name: body.project_name ?? null,
    project_location: body.project_location ?? null,
    principal: body.principal ?? null,
    surety_bond_type: body.surety_bond_type ?? null,
    createdAt: now,
    updatedAt: now,
  };

  const ref = await adminDb.collection("policies").add(payload);

  // Audit log
  await adminDb.collection("audit_logs").add({
    action: "policy.create",
    module: "policies",
    description: `Created policy ${policyNumber}`,
    user_id: caller.uid,
    user_name: body.assigned_to_name ?? caller.email,
    metadata: {
      policy_id: ref.id,
      policy_number: policyNumber,
      customer_name: body.customer_name,
      policy_type: policyType,
    },
    createdAt: now,
  });

  return NextResponse.json({ id: ref.id, policy_number: policyNumber }, { status: 201 });
}
