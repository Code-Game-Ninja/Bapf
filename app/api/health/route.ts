/**
 * GET /api/health
 * ─────────────────────────────────────────────────────────────────────────────
 * Health check endpoint for monitoring and load-balancer probes.
 * Returns 200 with basic status info if the server is running.
 * Optionally checks Firestore connectivity.
 */

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();

  let firestoreOk = false;
  try {
    // Lazy-import admin to avoid cold-start overhead if DB is unreachable
    const { adminDb } = await import("@/lib/firebase/admin");
    const snap = await adminDb.collection("system_config").doc("health").get();
    firestoreOk = true;
    void snap; // read is enough; doc may or may not exist
  } catch {
    firestoreOk = false;
  }

  const latencyMs = Date.now() - start;

  const status = firestoreOk ? "healthy" : "degraded";
  const httpStatus = firestoreOk ? 200 : 503;

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      latencyMs,
      checks: {
        firestore: firestoreOk ? "ok" : "unreachable",
      },
    },
    { status: httpStatus }
  );
}
