/**
 * PUT  /api/users/[id] — Update user role, status, or profile (Admin only)
 * DELETE /api/users/[id] — Delete user from Auth + Firestore (Admin only)
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { protect } from "@/lib/api/protect";
import { z } from "zod";

// ── Auth helper ──────────────────────────────────────────────────────────────

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return { error: "Unauthorized", status: 401 };
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.role !== "admin") return { error: "Forbidden", status: 403 };
    return { callerUid: decoded.uid };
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
    const snap = await adminDb.collection("system_config").doc("password_min_length").get();
    if (snap.exists) {
      minPasswordLength = parseInt(String(snap.data()!.value), 10) || 6;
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

    const authUpdates: Record<string, unknown> = {};
    if (body.name) authUpdates.displayName = body.name;
    if (body.email) authUpdates.email = body.email;
    if (body.password) authUpdates.password = body.password;
    if (body.status === "inactive") authUpdates.disabled = true;
    if (body.status === "active") authUpdates.disabled = false;

    if (Object.keys(authUpdates).length > 0) {
      await adminAuth.updateUser(userId, authUpdates);
    }

    // Update custom claims if role or branch changed
    if (body.role || body.branch_id !== undefined) {
      const existing = await adminAuth.getUser(userId);
      const currentClaims = (existing.customClaims as Record<string, unknown>) ?? {};
      await adminAuth.setCustomUserClaims(userId, {
        ...currentClaims,
        ...(body.role ? { role: body.role } : {}),
        ...(body.branch_id !== undefined ? { branch_id: body.branch_id } : {}),
      });
    }

    // Update Firestore profile
    const firestoreUpdates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (body.name) firestoreUpdates.name = body.name;
    if (body.email) firestoreUpdates.email = body.email;
    if (body.role) firestoreUpdates.role = body.role;
    if (body.status) firestoreUpdates.status = body.status;
    if (body.phone !== undefined) firestoreUpdates.phone = body.phone;
    if (body.branch_id !== undefined) firestoreUpdates.branch_id = body.branch_id;
    if (body.bio !== undefined) firestoreUpdates.bio = body.bio;

    await adminDb.collection("users").doc(userId).update(firestoreUpdates);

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
    // Delete from Firebase Auth
    await adminAuth.deleteUser(userId);
    // Delete Firestore profile
    await adminDb.collection("users").doc(userId).delete();

    return NextResponse.json({ success: true, userId });
  } catch (err: unknown) {
    console.error("[users DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
