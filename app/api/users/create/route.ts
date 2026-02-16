import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { Timestamp } from "firebase-admin/firestore";
import { rateLimit } from "@/lib/security/rate-limiter";
import { csrfProtection } from "@/lib/security/csrf";
import { logRequest } from "@/lib/utils/logger";
import { z } from "zod";

// ---- Request validation schema ----
const createUserSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
  role: z.enum(["admin", "manager", "employee"]),
  phone: z.string().optional().default(""),
  branch_id: z.string().optional().default(""),
});

/**
 * POST /api/users/create
 * Creates a new Firebase Auth user + Firestore user document.
 * Admin-only endpoint — requires valid Bearer token with admin role.
 */
export async function POST(request: NextRequest) {
  const { requestId, end: logEnd } = logRequest(request);

  // Rate limit: 5 user creations per minute per IP
  const limited = rateLimit(request, { maxRequests: 5, windowMs: 60_000 });
  if (limited) { logEnd(429); return limited; }

  // CSRF protection
  const csrfBlocked = csrfProtection(request);
  if (csrfBlocked) { logEnd(403); return csrfBlocked; }

  try {
    // ---- Auth verification: must be admin ----
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Unauthorized — Bearer token required" },
        { status: 401 }
      );
    }

    const idToken = authHeader.split("Bearer ")[1];
    const adminAuth = getAdminAuth();

    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json(
        { error: "Unauthorized — invalid or expired token" },
        { status: 401 }
      );
    }

    // Check admin role via custom claims
    if (decodedToken.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden — only admins can create users" },
        { status: 403 }
      );
    }

    // ---- Validate request body with Zod ----
    const body = await request.json();
    const parseResult = createUserSchema.safeParse(body);

    if (!parseResult.success) {
      const firstError = parseResult.error.issues[0];
      return NextResponse.json(
        { error: firstError.message },
        { status: 400 }
      );
    }

    const { name, email, password, role, phone, branch_id } = parseResult.data;

    // Create Firebase Auth user
    const adminDb = getAdminDb();

    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: name,
    });

    // Create Firestore user document (doc ID = Firebase UID)
    const now = Timestamp.now();
    await adminDb.collection("users").doc(userRecord.uid).set({
      uid: userRecord.uid,
      name,
      email,
      role,
      status: "active",
      phone: phone || "",
      branch_id: branch_id || "",
      bio: "",
      avatarUrl: "",
      createdAt: now,
      updatedAt: now,
    });

    // Set custom claims for role-based access (Storage rules rely on these)
    await adminAuth.setCustomUserClaims(userRecord.uid, { role, status: "active" });

    logEnd(201, { userId: userRecord.uid });
    return NextResponse.json(
      {
        success: true,
        user: {
          uid: userRecord.uid,
          name,
          email,
          role,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create user";
    logEnd(500, { error: message });
    // Return generic error to client — don't leak internal details
    const safeMessage = message.includes("auth/")
      ? message
      : "An unexpected error occurred while creating the user";
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
