/**
 * PUT  /api/users/[id] — Update user role, status, or profile (Admin only)
 * DELETE /api/users/[id] — Delete user from Auth + database (Admin only)
 */
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { protect } from "@/lib/api/protect";
import { z } from "zod";

// ── Auth helper ──────────────────────────────────────────────────────────────

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return { error: "Unauthorized", status: 401 };
  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) return { error: "Unauthorized — invalid token", status: 401 };

    // Get role from users table
    const { data: profile } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin") return { error: "Forbidden", status: 403 };
    return { callerUid: user.id };
  } catch {
    return { error: "Unauthorized — invalid token", status: 401 };
  }
}

// ── PUT /api/users/[id] ───────────────────────────────────────────────────────

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  const auth = await requireAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: userId } = await params;

  // ── Fetch admin-configured password min-length ──
  let minPasswordLength = 6;
  try {
    const { data } = await supabaseAdmin
      .from("system_config")
      .select("value")
      .eq("key", "password_min_length")
      .maybeSingle();
    if (data?.value) {
      minPasswordLength = parseInt(String(data.value), 10) || 6;
    }
  } catch { /* use default */ }

  // ── Build Zod schema dynamically (all fields optional for PATCH-style PUT) ──
  const updateUserSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    email: z.string().email().optional(),
    password: z.string().min(minPasswordLength, `Password must be at least ${minPasswordLength} characters`).optional(),
    role: z.enum(["admin", "manager", "employee"]).optional(),
    status: z.enum(["active", "inactive"]).optional(),
    phone: z.string().max(20).optional(),
    branch_id: z.string().optional(),
    bio: z.string().max(500).optional(),
  }).strict();

  let body: z.infer<typeof updateUserSchema>;

  try {
    const raw = await req.json();
    const result = updateUserSchema.safeParse(raw);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten().fieldErrors },
        { status: 422 }
      );
    }
    body = result.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    // Update Supabase Auth user if needed
    const authUpdates: Record<string, unknown> = {};
    if (body.email) authUpdates.email = body.email;
    if (body.password) authUpdates.password = body.password;
    // Store branch_id in user_metadata
    const metadataUpdates: Record<string, unknown> = {};
    if (body.name) metadataUpdates.name = body.name;
    if (body.branch_id !== undefined) metadataUpdates.branch_id = body.branch_id;

    // NOTE: Auth and DB updates are non-atomic. If the DB update fails after auth
    // succeeds, we attempt to rollback auth changes, but password changes cannot be reverted.
    if (Object.keys(authUpdates).length > 0 || Object.keys(metadataUpdates).length > 0) {
      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ...authUpdates,
        ...(Object.keys(metadataUpdates).length > 0 ? { user_metadata: metadataUpdates } : {}),
        // Handle ban_duration for inactive status
        ...(body.status === "inactive" ? { ban_duration: "876600h" } : {}), // ~100 years
        ...(body.status === "active" ? { ban_duration: "none" } : {}),
      });
      if (authError) {
        console.error("[users PUT] Auth update error:", authError);
        return NextResponse.json({ error: authError.message }, { status: 500 });
      }
    }

    // Update database profile
    const now = new Date().toISOString();
    const dbUpdates: Record<string, unknown> = { updated_at: now };
    if (body.name !== undefined) dbUpdates.name = body.name;
    if (body.email !== undefined) dbUpdates.email = body.email;
    if (body.role !== undefined) dbUpdates.role = body.role;
    if (body.status !== undefined) dbUpdates.status = body.status;
    if (body.phone !== undefined) dbUpdates.phone = body.phone;
    if (body.branch_id !== undefined) dbUpdates.branch_id = body.branch_id;
    if (body.bio !== undefined) dbUpdates.bio = body.bio;

    const { error: dbError } = await supabaseAdmin
      .from("users")
      .update(dbUpdates)
      .eq("id", userId);

    if (dbError) {
      console.error("[users PUT] DB update error:", dbError);
      // Attempt to rollback auth changes using current DB state
      try {
        const { data: currentUser } = await supabaseAdmin
          .from("users")
          .select("name, email, status, branch_id")
          .eq("id", userId)
          .single();
        if (currentUser) {
          await supabaseAdmin.auth.admin.updateUserById(userId, {
            ...(body.email ? { email: currentUser.email } : {}),
            user_metadata: { name: currentUser.name, branch_id: currentUser.branch_id },
            ...(body.status ? (currentUser.status === "inactive" ? { ban_duration: "876600h" } : { ban_duration: "none" }) : {}),
          });
        }
      } catch (rollbackErr) {
        console.error("[users PUT] Auth rollback failed — state may be inconsistent:", rollbackErr);
      }
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, userId });
  } catch (err: unknown) {
    console.error("[users PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── DELETE /api/users/[id] ────────────────────────────────────────────────────

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const blocked = protect(req, { maxRequests: 5, windowMs: 60_000 });
  if (blocked) return blocked;

  const auth = await requireAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: userId } = await params;

  // Prevent self-deletion
  if (auth.callerUid === userId) {
    return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
  }

  try {
    // Delete from Supabase Auth
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) {
      console.error("[users DELETE] Auth delete error:", authError);
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    // Delete database profile
    const { error: dbError } = await supabaseAdmin
      .from("users")
      .delete()
      .eq("id", userId);

    if (dbError) {
      console.error("[users DELETE] DB delete error:", dbError);
      return NextResponse.json({ error: "User deleted from auth but database cleanup failed" }, { status: 500 });
    }

    return NextResponse.json({ success: true, userId });
  } catch (err: unknown) {
    console.error("[users DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
