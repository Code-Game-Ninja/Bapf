/**
 * GET  /api/renewals/config  — Get renewal window config
 * PUT  /api/renewals/config  — Update renewal window config (admin only)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { supabaseAdmin } from "@/lib/supabase/server";

const CONFIG_KEY = "renewal_window_config";

export async function GET(req: NextRequest) {
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  const { data } = await supabaseAdmin
    .from("system_config" as any)
    .select("*")
    .eq("key", CONFIG_KEY)
    .maybeSingle();

  const defaultConfig = {
    default_window_days: 90,
    per_type: {} as Record<string, number>,
  };

  return NextResponse.json((data as any)?.value ?? defaultConfig);
}

export async function PUT(req: NextRequest) {
  const caller = await requireAuth(req, ["admin"]);
  if (isAuthError(caller)) return authError(caller);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { default_window_days, per_type } = body;

  if (
    default_window_days !== undefined &&
    (typeof default_window_days !== "number" ||
      default_window_days < 1 ||
      default_window_days > 365)
  ) {
    return NextResponse.json(
      { error: "default_window_days must be between 1 and 365" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const configValue = { default_window_days: default_window_days ?? 90, per_type: per_type ?? {} };

  const { error } = await supabaseAdmin
    .from("system_config" as any)
    .upsert(
      {
        key: CONFIG_KEY,
        value: configValue,
        category: "renewals",
        description: "Renewal pipeline window configuration",
        updated_at: now,
      } as any,
      { onConflict: "key" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Audit log
  try {
    await supabaseAdmin.from("audit_logs").insert({
      action: "config_change",
      module: "renewals",
      details: `Updated renewal window config: default=${default_window_days} days`,
      user_id: caller.uid,
      user_name: caller.name ?? caller.email,
      user_role: caller.role,
      metadata: configValue,
      created_at: now,
    } as any);
  } catch { /* non-critical */ }

  return NextResponse.json(configValue);
}
