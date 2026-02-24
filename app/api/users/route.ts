/**
 * POST /api/users
 * Creates a new Firebase Auth user with custom claims, then writes the Firestore profile.
 * Admin-only — protected by verifying the caller's ID token.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";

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
  const auth = await requireAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: {
    name: string;
    email: string;
    password: string;
    role: "admin" | "manager" | "employee";
    phone?: string;
    branch_id?: string;
    bio?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { name, email, password, role, phone, branch_id, bio } = body;

  if (!name || !email || !password || !role) {
    return NextResponse.json(
      { error: "Missing required fields: name, email, password, role" },
      { status: 400 }
    );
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

  if (password.length < minPasswordLength) {
    return NextResponse.json(
      { error: `Password must be at least ${minPasswordLength} characters` },
      { status: 422 }
    );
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
      ...(branch_id ? { branch_id } : {}),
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
      branch_id: branch_id ?? null,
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
    const msg = err instanceof Error ? err.message : "Internal server error";
    // Firebase Auth already-exists error
    if (typeof err === "object" && err !== null && "code" in err) {
      const code = (err as { code: string }).code;
      if (code === "auth/email-already-exists") {
        return NextResponse.json({ error: "Email already in use" }, { status: 409 });
      }
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
