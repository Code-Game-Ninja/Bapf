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
import { supabaseAdmin } from "@/lib/supabase/server";
import { protect } from "@/lib/api/protect";

// ── Auto policy number (atomic — uses RPC to avoid race conditions) ──

async function getPolicyPrefix(): Promise<string> {
  const { data } = await supabaseAdmin
    .from("system_config")
    .select("value")
    .eq("key", "policy_number_prefix")
    .maybeSingle();
  if (data?.value && typeof data.value === "string" && data.value.trim()) {
    return data.value.trim().toUpperCase();
  }
  return "POL";
}

async function isAutoGenerateEnabled(): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("system_config")
    .select("value")
    .eq("key", "auto_generate_policy_number")
    .maybeSingle();
  if (data?.value === "false") return false;
  return true;
}

async function nextPolicyNumber(type: string): Promise<string> {
  const prefix = await getPolicyPrefix();
  const year = new Date().getFullYear();
  const counterKey = `policy_counter_${type}_${year}`;

  // Atomic increment via DB function — no read-then-write race
  const { data: nextCount, error: rpcError } = await supabaseAdmin.rpc(
    "increment_policy_counter",
    { counter_key: counterKey, policy_type: type, policy_year: year }
  );

  if (rpcError || nextCount == null) {
    console.error("[nextPolicyNumber] RPC failed, falling back:", rpcError);
    // Fallback: read-then-upsert (legacy, not atomic)
    const { data: existing } = await supabaseAdmin
      .from("system_config")
      .select("value")
      .eq("key", counterKey)
      .maybeSingle();

    let fallbackCount = 1;
    if (existing?.value && typeof existing.value === "object" && "count" in existing.value) {
      fallbackCount = (existing.value as { count: number }).count + 1;
    }

    const now = new Date().toISOString();
    await supabaseAdmin
      .from("system_config")
      .upsert({
        key: counterKey,
        value: { count: fallbackCount, type, year },
        category: "counters",
        updated_at: now,
      }, { onConflict: "key" });

    return `${prefix}-${year}-${String(fallbackCount).padStart(4, "0")}`;
  }

  return `${prefix}-${year}-${String(nextCount).padStart(4, "0")}`;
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

  const now = new Date().toISOString();

  // Convert date strings to ISO if needed (Supabase uses string timestamps)
  const toISODate = (v: unknown): string | null => {
    if (typeof v === "string" || typeof v === "number") {
      const d = new Date(v as string);
      if (isNaN(d.getTime())) return null;
      return d.toISOString();
    }
    return null;
  };

  const startDate = toISODate(body.start_date);
  const endDate = toISODate(body.end_date);
  if (!startDate || !endDate) {
    return NextResponse.json({ error: "Invalid date format for start_date or end_date" }, { status: 400 });
  }

  const payload = {
    policy_number: policyNumber,
    policy_type: policyType,
    customer_id: body.customer_id as string,
    customer_name: body.customer_name as string,
    start_date: startDate,
    end_date: endDate,
    premium_amount: Number(body.premium_amount),
    sum_insured: body.sum_insured ? Number(body.sum_insured) : null,
    insurer_name: (body.insurer_name as string) ?? null,
    payment_frequency: (body.payment_frequency as string) ?? null,
    status: "active",
    assigned_to: body.assigned_to as string,
    assigned_to_name: (body.assigned_to_name as string) ?? null,
    pdf_url: (body.pdf_url as string) ?? null,
    locked_for_employee: isEmployee,               // auto-lock for employees
    verification_confirmed: false,
    created_by_role: caller.role,               // stamped from token
    created_by: caller.uid,
    remark: (body.remark as string) ?? null,
    branch_id: (body.branch_id as string) ?? caller.branch_id ?? null,
    campaign_id: (body.campaign_id as string) ?? null,
    // Policy-type-specific fields
    motor_category: (body.motor_category as string) ?? null,
    vehicle_number: (body.vehicle_number as string) ?? null,
    vehicle_type: (body.vehicle_type as string) ?? null,
    health_policy_type: (body.health_policy_type as string) ?? null,
    plan_name: (body.plan_name as string) ?? null,
    life_plan_type: (body.life_plan_type as string) ?? null,
    risk_location: (body.risk_location as string) ?? null,
    marine_policy_type: (body.marine_policy_type as string) ?? null,
    liability_type: (body.liability_type as string) ?? null,
    policy_tenure: body.policy_tenure ? String(body.policy_tenure) : null,
    project_name: (body.project_name as string) ?? null,
    project_location: (body.project_location as string) ?? null,
    principal: (body.principal as string) ?? null,
    surety_bond_type: (body.surety_bond_type as string) ?? null,
    created_at: now,
    updated_at: now,
  };

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("policies")
    .insert(payload)
    .select("id")
    .single();

  if (insertError || !inserted) {
    console.error("[policies/POST] Insert failed:", insertError);
    return NextResponse.json({ error: insertError?.message || "Failed to create policy" }, { status: 500 });
  }

  // Audit log
  try {
    const { error: auditError } = await supabaseAdmin.from("audit_logs").insert({
      action: "policy.create",
      module: "policies",
      details: `Created policy ${policyNumber}`,
      user_id: caller.uid,
      user_name: caller.name ?? caller.email,
      user_role: caller.role,
      metadata: {
        policy_id: inserted.id,
        policy_number: policyNumber,
        customer_name: body.customer_name,
        policy_type: policyType,
      },
      created_at: now,
    });
    if (auditError) console.error("[policies/POST] Audit log failed:", auditError);
  } catch (auditErr) {
    console.error("[policies/POST] Audit log failed:", auditErr);
  }

  // Notify the assigned employee (skip self-assignment)
  const assignedTo = body.assigned_to as string;
  if (assignedTo && assignedTo !== caller.uid) {
    try {
      await supabaseAdmin.from("notifications").insert({
        user_id: assignedTo,
        title: "New Policy Assigned",
        message: `Policy ${policyNumber} for ${body.customer_name} has been assigned to you by ${caller.name ?? caller.email}`,
        type: "assignment",
        link: `/dashboard/policies/${inserted.id}`,
        read: false,
        created_at: now,
        updated_at: now,
      });
    } catch (notifErr) {
      console.error("[policies/POST] Notification failed:", notifErr);
    }
  }

  return NextResponse.json({ id: inserted.id, policy_number: policyNumber }, { status: 201 });
}
