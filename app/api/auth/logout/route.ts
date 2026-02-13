import { NextRequest, NextResponse } from "next/server";
import { logRequest } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
  const { end: logEnd } = logRequest(request);

  try {
    // Build response and delete __session cookie directly on it
    const response = NextResponse.json({ status: "success" }, { status: 200 });
    response.cookies.set("__session", "", {
      maxAge: 0,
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
