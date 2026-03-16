/**
 * GET  /api/leads/[id]/documents   — List documents for a lead
 * POST /api/leads/[id]/documents   — Add document metadata to a lead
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

  const { id: leadId } = await params;
  if (!leadId) {
    return NextResponse.json({ error: "Missing lead ID" }, { status: 400 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("lead_documents")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[lead-docs/GET] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? []);
  } catch (err) {
    console.error("[lead-docs/GET] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── POST ─────────────────────────────────────────────────────────

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 30, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const { id: leadId } = await params;
  if (!leadId) {
    return NextResponse.json({ error: "Missing lead ID" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const file_name = body.file_name as string;
  const file_path = body.file_path as string;
  const file_url = body.file_url as string;

  if (!file_name || !file_path || !file_url) {
    return NextResponse.json(
      { error: "file_name, file_path, and file_url are required" },
      { status: 400 }
    );
  }

  try {
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin
      .from("lead_documents")
      .insert({
        lead_id: leadId,
        file_name,
        file_path,
        file_url,
        file_size: (body.file_size as number) || null,
        document_type: (body.document_type as string) || "general",
        uploaded_by: caller.uid,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();

    if (error) {
      console.error("[lead-docs/POST] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Add timeline entry
    await supabaseAdmin.from("lead_timeline").insert({
      lead_id: leadId,
      action: "document_uploaded",
      description: `Document uploaded: ${file_name}`,
      performed_by: caller.uid,
      performed_by_name: caller.name ?? caller.email,
      created_at: now,
      updated_at: now,
    });

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("[lead-docs/POST] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
