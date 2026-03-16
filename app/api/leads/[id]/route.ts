/**
 * GET    /api/leads/[id]   — Get a single lead
 * PUT    /api/leads/[id]   — Update a lead
 * DELETE /api/leads/[id]   — Soft-delete a lead (admin only)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { supabaseAdmin } from "@/lib/supabase/server";
import { protect } from "@/lib/api/protect";

// ── GET ──────────────────────────────────────────────────────────

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 60, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing lead ID" }, { status: 400 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("sales_leads")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("[leads/GET] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Employees can only view their assigned leads
    if (caller.role === "employee" && data.assigned_to !== caller.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[leads/GET] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── PUT ──────────────────────────────────────────────────────────

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 30, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing lead ID" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    // Verify lead exists and check access
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("sales_leads")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    if (caller.role === "employee" && existing.assigned_to !== caller.uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Strip fields that should not be updated directly
    const {
      id: _id,
      lead_number: _ln,
      created_by: _cb,
      created_by_name: _cbn,
      created_at: _ca,
      deleted_at: _da,
      deleted_by: _db,
      ...updateData
    } = body;

    const now = new Date().toISOString();
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("sales_leads")
      .update({ ...updateData, updated_at: now })
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      console.error("[leads/PUT] Update error:", updateErr);
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    // Audit log (best-effort)
    try {
      await supabaseAdmin.from("audit_logs").insert({
        action: "update",
        module: "sales-leads",
        details: `Updated lead: ${existing.lead_number}`,
        user_id: caller.uid,
        user_name: caller.name ?? caller.email,
        user_role: caller.role,
        created_at: now,
      });
    } catch (auditErr) {
      console.error("[leads/PUT] Audit log failed:", auditErr);
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[leads/PUT] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── DELETE ────────────────────────────────────────────────────────

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing lead ID" }, { status: 400 });
  }

  try {
    const now = new Date().toISOString();
    const { data: rows, error } = await supabaseAdmin
      .from("sales_leads")
      .update({
        deleted_at: now,
        deleted_by: caller.uid,
        updated_at: now,
      })
      .eq("id", id)
      .select();

    if (error) {
      console.error("[leads/DELETE] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Audit log (best-effort)
    try {
      await supabaseAdmin.from("audit_logs").insert({
        action: "delete",
        module: "sales-leads",
        details: `Deleted lead: ${rows[0].lead_number}`,
        user_id: caller.uid,
        user_name: caller.name ?? caller.email,
        user_role: caller.role,
        created_at: now,
      });
    } catch (auditErr) {
      console.error("[leads/DELETE] Audit log failed:", auditErr);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[leads/DELETE] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
