import { NextRequest, NextResponse } from "next/server";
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

    // Build response and set __session cookie directly on it
    // (cookies() from next/headers doesn't reliably attach Set-Cookie
    //  when returning a separate NextResponse)
    const response = NextResponse.json({ status: "success" }, { status: 200 });

    response.cookies.set("__session", idToken, {
      maxAge: 60 * 60 * 24 * 5, // 5 days in SECONDS
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: "lax",
    });

    logEnd(200);
    return response;
  } catch (error) {
    logEnd(500, { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
