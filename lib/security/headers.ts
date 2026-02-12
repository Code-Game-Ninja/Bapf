/**
 * Security Headers & CORS Configuration
 *
 * Provides security headers middleware and CORS helpers for API routes.
 */

import { NextRequest, NextResponse } from "next/server";

// ---- Security Headers ----

export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

/**
 * Apply security headers to a response.
 */
export function withSecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

// ---- CORS ----

/** Allowed origins for CORS. Add production domains here. */
const ALLOWED_ORIGINS = [
  ...(process.env.NODE_ENV !== "production"
    ? ["http://localhost:3000", "http://localhost:3001"]
    : []),
  process.env.NEXT_PUBLIC_APP_URL,
].filter(Boolean) as string[];

const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const ALLOWED_HEADERS = [
  "Content-Type",
  "Authorization",
  "X-Requested-With",
  "X-CSRF-Token",
];

/**
 * Handle CORS preflight and set CORS headers.
 * Returns a preflight response for OPTIONS requests, or null for other methods.
 */
export function handleCors(
  request: NextRequest
): NextResponse | null {
  const origin = request.headers.get("origin") || "";
  const isAllowed = ALLOWED_ORIGINS.includes(origin);

  if (request.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 });
    if (isAllowed) {
      response.headers.set("Access-Control-Allow-Origin", origin);
    }
    response.headers.set(
      "Access-Control-Allow-Methods",
      ALLOWED_METHODS.join(", ")
    );
    response.headers.set(
      "Access-Control-Allow-Headers",
      ALLOWED_HEADERS.join(", ")
    );
    response.headers.set("Access-Control-Max-Age", "86400");
    return withSecurityHeaders(response);
  }

  return null; // Not a preflight — continue processing
}

/**
 * Add CORS headers to an existing response.
 */
export function addCorsHeaders(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  const origin = request.headers.get("origin") || "";
  const isAllowed = ALLOWED_ORIGINS.includes(origin);

  if (isAllowed) {
    response.headers.set("Access-Control-Allow-Origin", origin);
  }
  response.headers.set(
    "Access-Control-Allow-Methods",
    ALLOWED_METHODS.join(", ")
  );

  return response;
}

// ---- IP Restriction ----

/**
 * Check if the request IP is in the whitelist.
 * Reads from OFFICE_IP_WHITELIST env var (comma-separated).
 * Returns null if no whitelist configured or IP is allowed.
 * Returns a 403 response if IP is blocked.
 */
export function checkIpRestriction(
  request: NextRequest
): NextResponse | null {
  const whitelist = process.env.OFFICE_IP_WHITELIST;
  if (!whitelist) return null; // No restriction configured

  const allowedIps = whitelist
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);

  if (allowedIps.length === 0) return null;

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  // Allow localhost always
  if (
    clientIp === "127.0.0.1" ||
    clientIp === "::1" ||
    clientIp === "localhost"
  ) {
    return null;
  }

  if (!allowedIps.includes(clientIp)) {
    return NextResponse.json(
      { error: "Access denied. IP not authorized." },
      { status: 403 }
    );
  }

  return null;
}
