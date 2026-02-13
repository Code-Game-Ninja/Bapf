import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { logRequest } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
  const { end: logEnd } = logRequest(request);

  try {
    const cookieStore = await cookies();
    cookieStore.delete("__session");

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
