/**
 * Next.js Proxy — Security Headers & Route Protection
 *
 * Runs on the edge before page rendering (Next.js 16 "proxy" convention).
 *
 * - /api/*       → requires Bearer token for protected endpoints (returns 401)
 * - /dashboard/* → security headers only; auth enforced client-side by AuthProvider
 *
 * Full Firebase token verification happens in API routes via verifyIdToken().
 * Dashboard auth is handled client-side by AuthProvider + DashboardLayout guard.
 */

import { NextRequest, NextResponse } from "next/server";

// ---- Security Headers ----

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Strict-Transport-Security":
    "max-age=31536000; includeSubDomains; preload",
  "Content-Security-Policy":
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://apis.google.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://*.firebasestorage.app",
      "media-src 'self' data: blob:",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://vision.googleapis.com https://*.ingest.sentry.io",
      "frame-src 'self' https://firebasestorage.googleapis.com https://*.firebasestorage.app https://*.firebaseapp.com blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
};

// ---- Paths ----

/** Public paths that don't require authentication */
const PUBLIC_PATHS = ["/login", "/api/health"];

/** API paths that handle their own auth via verifyIdToken() — kept for reference.
 *  All /api/* routes now require a Bearer token at the proxy level. */
// const SELF_AUTH_API_PATHS = [
//   "/api/users/create",
//   "/api/search",
//   "/api/vision",
// ];

// ---- Helpers ----

/**
 * Extract Firebase ID token from the request.
 * Checks Authorization header first, then __session cookie.
 */
function getToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const sessionCookie = request.cookies.get("__session");
  if (sessionCookie?.value) {
    return sessionCookie.value;
  }

  return null;
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

// ---- Proxy (Next.js 16 convention) ----

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ---- Root redirect ----
  // If logged-in cookie exists, go to dashboard; otherwise go to login.
  // Login page also has a client-side check that redirects authenticated users.
  if (pathname === "/") {
    const token = getToken(request);
    const dest = token ? "/dashboard" : "/login";
    return applySecurityHeaders(
      NextResponse.redirect(new URL(dest, request.url))
    );
  }

  // Skip public paths
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return applySecurityHeaders(NextResponse.next());
  }

  // Skip static assets and Next.js internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // ---- All API routes require a Bearer token (catch-all) ----
  if (pathname.startsWith("/api/")) {
    const token = getToken(request);
    if (!token) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Unauthorized — Bearer token required" },
          { status: 401 }
        )
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // ---- Dashboard pages ----
  // Auth is enforced client-side by AuthProvider + DashboardLayout guard.
  // No server-side cookie check — avoids redirect loops when cookie is
  // not yet available after login.
  if (pathname.startsWith("/dashboard")) {
    return applySecurityHeaders(NextResponse.next());
  }

  // ---- All other routes: just apply headers ----
  return applySecurityHeaders(NextResponse.next());
}

// ---- Matcher ----

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
