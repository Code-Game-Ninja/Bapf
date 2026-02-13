import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { logRequest } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
  const { end: logEnd } = logRequest(request);

  try {
    const { idToken } = await request.json();

    if (!idToken) {
      return NextResponse.json(
        { error: "Missing ID token" },
        { status: 400 }
      );
    }

    // Set the __session cookie
    // Firebase Hosting requires the cookie name to be "__session"
    const expiresIn = 60 * 60 * 24 * 5 * 1000; // 5 days

    const cookieStore = await cookies();
    console.log("API [Login]: Setting __session cookie", {
      secure: process.env.NODE_ENV === "production",
      expiresIn,
    });
    
    // In dev, we might be on HTTP, so secure: true will block the cookie
    const isProduction = process.env.NODE_ENV === "production";
    
    cookieStore.set("__session", idToken, {
      maxAge: expiresIn,
      httpOnly: true,
      secure: isProduction,
      path: "/",
      sameSite: "lax",
    });

    logEnd(200);
    return NextResponse.json({ status: "success" }, { status: 200 });
  } catch (error) {
    logEnd(500, { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
