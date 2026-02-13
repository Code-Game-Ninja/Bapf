import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { logRequest } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
  const { end: logEnd } = logRequest(request);

  try {
    const { idToken } = await request.json();

    if (!idToken) {
      logEnd(400);
      return NextResponse.json(
        { error: "Missing ID token" },
        { status: 400 }
      );
    }

    // ---- Verify token server-side ----
    const adminAuth = getAdminAuth();
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch {
      logEnd(401);
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    // ---- Fetch user profile from Firestore (Admin SDK — bypasses rules) ----
    const adminDb = getAdminDb();
    const userSnap = await adminDb.collection("users").doc(decodedToken.uid).get();

    if (!userSnap.exists) {
      logEnd(404);
      return NextResponse.json(
        { error: "User profile not found. Contact admin." },
        { status: 404 }
      );
    }

    const userData = userSnap.data()!;

    if (userData.status !== "active") {
      logEnd(403);
      return NextResponse.json(
        { error: "Account is deactivated. Contact admin." },
        { status: 403 }
      );
    }

    // ---- Update lastLoginAt (best-effort) ----
    adminDb
      .collection("users")
      .doc(decodedToken.uid)
      .update({ lastLoginAt: new Date(), updatedAt: new Date() })
      .catch(() => {});

    // ---- Write audit log (best-effort) ----
    adminDb
      .collection("audit_logs")
      .add({
        user_id: decodedToken.uid,
        user_name: userData.name || "",
        action: "login",
        module: "auth",
        details: `User logged in: ${userData.email}`,
        ip_address: request.headers.get("x-forwarded-for") || "",
        pdfUploaded: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .catch(() => {});

    // ---- Build user payload (matches User interface minus Timestamps) ----
    const userPayload = {
      id: userSnap.id,
      uid: userData.uid || decodedToken.uid,
      name: userData.name || "",
      email: userData.email || "",
      role: userData.role,
      status: userData.status,
      phone: userData.phone || "",
      branch_id: userData.branch_id || "",
      bio: userData.bio || "",
      avatarUrl: userData.avatarUrl || "",
      createdAt: userData.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      updatedAt: userData.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };

    // ---- Set session cookie + return user data ----
    const response = NextResponse.json(
      { status: "success", user: userPayload },
      { status: 200 }
    );

    response.cookies.set("__session", idToken, {
      maxAge: 60 * 60 * 24 * 5, // 5 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax",
    });

    logEnd(200, { userId: decodedToken.uid });
    return response;
  } catch (error) {
    logEnd(500, { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
