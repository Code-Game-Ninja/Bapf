/**
 * GET  /api/commission-rates  — List commission rates
 * POST /api/commission-rates  — Create rate (admin only)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const db = supabaseAdmin as any;
  const { searchParams } = new URL(req.url);
  const insurer = searchParams.get("insurer") ?? "";
  const policy_type = searchParams.get("policy_type") ?? "";
  const active_only = searchParams.get("active_only") !== "false";

  let query = db
    .from("commission_rates")
    .select("*")
    .order("insurer_name", { ascending: true })
    .order("policy_type", { ascending: true });

  if (insurer) query = query.ilike("insurer_name", `%${insurer}%`);
  if (policy_type) query = query.eq("policy_type", policy_type);
  if (active_only) query = query.eq("is_active", true);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  const db = supabaseAdmin as any;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { insurer_name, policy_type, rate_type, rate_value, effective_from, effective_to } = body;

  if (!insurer_name || !policy_type || !rate_type || rate_value === undefined) {
    return NextResponse.json(
      { error: "insurer_name, policy_type, rate_type, and rate_value are required" },
      { status: 400 }
    );
  }

  if (!["percentage", "flat"].includes(rate_type)) {
    return NextResponse.json({ error: "rate_type must be percentage or flat" }, { status: 400 });
  }

  if (rate_type === "percentage" && (rate_value < 0 || rate_value > 100)) {
    return NextResponse.json(
      { error: "Percentage rate must be between 0 and 100" },
      { status: 400 }
    );
  }

  if (rate_value < 0) {
    return NextResponse.json({ error: "rate_value must be non-negative" }, { status: 400 });
  }

  const now = new Date().toISOString();

  const { data: created, error } = await db
    .from("commission_rates")
    .insert({
      insurer_name,
      policy_type,
      rate_type,
      rate_value,
      effective_from: effective_from ?? new Date().toISOString().split("T")[0],
      effective_to: effective_to ?? null,
      is_active: true,
      created_by: caller.uid,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Audit log
  try {
    await supabaseAdmin.from("audit_logs").insert({
      action: "create",
      module: "commission_rates",
      details: `Created commission rate: ${insurer_name} / ${policy_type} = ${rate_value}${rate_type === "percentage" ? "%" : " flat"}`,
      user_id: caller.uid,
      user_name: caller.name ?? caller.email,
      user_role: caller.role,
      metadata: { rate_id: created.id, insurer_name, policy_type, rate_type, rate_value },
      created_at: now,
    } as any);
  } catch { /* non-critical */ }

  return NextResponse.json(created, { status: 201 });
}
