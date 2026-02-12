import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { Timestamp } from "firebase-admin/firestore";
import { rateLimit } from "@/lib/security/rate-limiter";

/**
 * POST /api/users/create
 * Creates a new Firebase Auth user + Firestore user document.
 * Admin-only endpoint.
 */
export async function POST(request: NextRequest) {
  // Rate limit: 5 user creations per minute per IP
  const limited = rateLimit(request, { maxRequests: 5, windowMs: 60_000 });
  if (limited) return limited;

  try {
    const body = await request.json();
    const { name, email, password, role, phone, branch_id } = body;

    // Validation
    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: "name, email, password, and role are required" },
        { status: 400 }
      );
    }

    if (!["admin", "manager", "employee"].includes(role)) {
      return NextResponse.json(
        { error: "Invalid role. Must be admin, manager, or employee" },
        { status: 400 }
      );
    }

    // Create Firebase Auth user
    const adminAuth = getAdminAuth();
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

    // Set custom claims for role-based access
    await adminAuth.setCustomUserClaims(userRecord.uid, { role });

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
    console.error("Error creating user:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
