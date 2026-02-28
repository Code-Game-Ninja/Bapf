/**
 * POST /api/users
 * Creates a new Firebase Auth user with custom claims, then writes the Firestore profile.
 * Admin-only — protected by verifying the caller's ID token.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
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
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.role !== "admin") {
      return { error: "Forbidden — admin only", status: 403 };
    }
    return { uid: decoded.uid };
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
    const snap = await adminDb.collection("system_config").doc("password_min_length").get();
    if (snap.exists) {
      minPasswordLength = parseInt(String(snap.data()!.value), 10) || 6;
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
      const branchSnap = await adminDb.collection("system_config").doc("default_branch").get();
      if (branchSnap.exists) {
        const val = String(branchSnap.data()!.value || "").trim();
        if (val) effectiveBranchId = val;
      }
    } catch { /* ignore */ }
  }

  try {
    // 1. Create the Firebase Auth user
    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: name,
    });

    // 2. Set custom claims (role available in client-side ID token)
    await adminAuth.setCustomUserClaims(userRecord.uid, {
      role,
      ...(effectiveBranchId ? { branch_id: effectiveBranchId } : {}),
    });

    // 3. Write Firestore profile (doc ID = Auth UID)
    const now = FieldValue.serverTimestamp();
    const profile = {
      uid: userRecord.uid,
      name,
      email,
      role,
      status: "active",
      phone: phone ?? null,
      branch_id: effectiveBranchId,
      bio: bio ?? null,
      createdAt: now,
      updatedAt: now,
    };
    await adminDb.collection("users").doc(userRecord.uid).set(profile);

    return NextResponse.json(
      { uid: userRecord.uid, email: userRecord.email, role },
      { status: 201 }
    );
  } catch (err: unknown) {
    // Firebase Auth already-exists error
    if (typeof err === "object" && err !== null && "code" in err) {
      const code = (err as { code: string }).code;
      if (code === "auth/email-already-exists") {
        return NextResponse.json({ error: "Email already in use" }, { status: 409 });
      }
    }
    console.error("[users POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
