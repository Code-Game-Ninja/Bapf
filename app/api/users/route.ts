/**
 * POST /api/users
 * Creates a new Supabase Auth user, then writes the database profile.
 * Admin-only — protected by verifying the caller's JWT.
 */
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { protect } from "@/lib/api/protect";
import { buildCreateUserSchema } from "@/lib/validations/settings";

// ── Auth helper ──────────────────────────────────────────────────────────────

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return { error: "Unauthorized — no token", status: 401 };
  }

  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) {
      return { error: "Unauthorized — invalid token", status: 401 };
    }

    // Get user role from users table
    const { data: profile } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin") {
      return { error: "Forbidden — admin only", status: 403 };
    }
    return { uid: user.id };
  } catch {
    return { error: "Unauthorized — invalid token", status: 401 };
  }
}

// ── POST /api/users ──────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 5, windowMs: 60_000 });
  if (blocked) return blocked;

  const auth = await requireAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: Record<string, unknown>;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // ── Server-side password length enforcement from admin settings ──
  let minPasswordLength = 6; // default fallback
  try {
    const { data } = await supabaseAdmin
      .from("system_config")
      .select("value")
      .eq("key", "password_min_length")
      .maybeSingle();
    if (data?.value) {
      minPasswordLength = parseInt(String(data.value), 10) || 6;
    }
  } catch {
    // If settings can't be read, use default
  }

  // ── Zod schema validation (runtime-safe role enum + all fields) ──
  const schema = buildCreateUserSchema(minPasswordLength);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstError?.message ?? "Validation failed" },
      { status: 422 }
    );
  }

  const { name, email, password, role, phone, branch_id } = parsed.data;
  const bio = typeof body.bio === "string" ? body.bio : undefined;

  // Read default_branch from settings as fallback when no branch_id provided
  let effectiveBranchId = branch_id ?? null;
  if (!effectiveBranchId) {
    try {
      const { data } = await supabaseAdmin
        .from("system_config")
        .select("value")
        .eq("key", "default_branch")
        .maybeSingle();
      if (data?.value) {
        const val = String(data.value).trim();
        // Only use if it looks like a UUID (branches.id is UUID)
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)) {
          effectiveBranchId = val;
        }
      }
    } catch { /* ignore */ }
  }

  try {
    // 1. Create the Supabase Auth user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email
      user_metadata: {
        name,
        role,
        branch_id: effectiveBranchId,
      },
    });

    if (authError || !authData.user) {
      console.error("[users POST] Auth error:", authError);
      if (authError?.status === 422 || authError?.message?.includes("already been registered")) {
        return NextResponse.json({ error: "Email already in use" }, { status: 409 });
      }
      return NextResponse.json({ error: authError?.message || "Failed to create user" }, { status: 500 });
    }

    const userId = authData.user.id;

    // 2. Write database profile (id = Auth UID)
    const now = new Date().toISOString();
    const profile = {
      id: userId,
      name,
      email,
      role,
      status: "active",
      phone: phone ?? null,
      branch_id: effectiveBranchId,
      bio: bio ?? null,
      created_at: now,
      updated_at: now,
    };

    const { error: profileError } = await supabaseAdmin
      .from("users")
      .insert(profile);

    if (profileError) {
      console.error("[users POST] Profile insert error:", profileError);
      // Try to clean up the auth user if profile creation fails
      try {
        await supabaseAdmin.auth.admin.deleteUser(userId);
      } catch (cleanupErr) {
        console.error("[users POST] Auth user cleanup failed:", cleanupErr);
      }
      return NextResponse.json({ error: "Failed to create user profile" }, { status: 500 });
    }

    return NextResponse.json(
      { uid: userId, email, role },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[users POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
