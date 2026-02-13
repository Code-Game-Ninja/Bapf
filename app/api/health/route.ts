/**
 * GET /api/health
 * Health check endpoint for monitoring and load balancers.
 * Returns app status, version, and timestamp.
 */

import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      version: process.env.npm_package_version || "1.0.0",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "unknown",
    },
    { status: 200 }
  );
}
