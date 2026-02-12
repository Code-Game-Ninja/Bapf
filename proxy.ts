/**
 * Next.js Proxy (formerly Middleware)
 *
 * Applies security headers, CORS, and IP restriction to all routes.
 * Runs at the edge on every request.
 */

import { NextRequest, NextResponse } from "next/server";

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ---- CORS preflight handling for /api routes ----
  if (pathname.startsWith("/api") && request.method === "OPTIONS") {
    const origin = request.headers.get("origin") || "";
    const response = new NextResponse(null, { status: 204 });
    const allowedOrigins = [
      ...(process.env.NODE_ENV !== "production"
        ? ["http://localhost:3000", "http://localhost:3001"]
        : []),
      process.env.NEXT_PUBLIC_APP_URL,
    ].filter(Boolean) as string[];

    if (allowedOrigins.includes(origin)) {
      response.headers.set("Access-Control-Allow-Origin", origin);
    }
    response.headers.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    response.headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With"
    );
    response.headers.set("Access-Control-Max-Age", "86400");
    return applySecurityHeaders(response);
  }

  // ---- IP Restriction (API routes only, when configured) ----
  if (pathname.startsWith("/api")) {
    const whitelist = process.env.OFFICE_IP_WHITELIST;
    if (whitelist) {
      const allowedIps = whitelist.split(",").map((ip) => ip.trim()).filter(Boolean);
      if (allowedIps.length > 0) {
        const clientIp =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          "";
        const isLocal = clientIp === "127.0.0.1" || clientIp === "::1";
        if (!isLocal && !allowedIps.includes(clientIp)) {
          return NextResponse.json(
            { error: "Access denied. IP not authorized." },
            { status: 403 }
          );
        }
      }
    }
  }

  // ---- Apply security headers to all responses ----
  const response = NextResponse.next();
  return applySecurityHeaders(response);
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()"
  );
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains"
  );
  return response;
}

export const config = {
  matcher: [
    // Apply to all routes except static files and images
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
