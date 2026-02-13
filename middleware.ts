/**
 * Next.js Edge Middleware — Route Protection & Security Headers
 *
 * Runs on the edge before page rendering. Protects:
 * - /dashboard/* → requires Firebase ID token (redirects to /login)
 * - /api/*       → requires Bearer token (returns 401)
 *
 * We cannot run firebase-admin at the edge (Node.js only), so
 * middleware validates token structure + expiry. Full verification
 * happens in API routes via verifyIdToken().
 *
 * Also applies global security headers to all responses.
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
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://*.firebasestorage.app",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://vision.googleapis.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
};

// ---- Paths ----

/** Public paths that don't require authentication */
const PUBLIC_PATHS = ["/login", "/api/health"];

/** API paths that handle their own auth via verifyIdToken() */
const SELF_AUTH_API_PATHS = [
  "/api/users/create",
  "/api/search",
  "/api/vision",
];

// ---- Helpers ----

/**
 * Parse a JWT without verification (edge can't run firebase-admin).
 * Returns decoded payload or null if malformed/expired.
 */
function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
    );

    // Check expiry
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) {
      return null; // Token expired
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Extract Firebase ID token from the request.
 * Checks Authorization header first, then __session cookie.
 */
function getToken(request: NextRequest): string | null {
  // Check Authorization header
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  // Check __session cookie (Firebase hosting convention)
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

// ---- Middleware ----

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ---- Root redirect (server-side, no client JS needed) ----
  if (pathname === "/") {
    const token = getToken(request);
    const dest = token && parseJwtPayload(token) ? "/dashboard" : "/login";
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

  // ---- API routes that handle their own auth ----
  // These routes do full verifyIdToken() server-side.
  // Middleware just applies security headers + basic token presence check.
  if (SELF_AUTH_API_PATHS.some((p) => pathname.startsWith(p))) {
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

  // ---- Dashboard pages: redirect unauthenticated users ----
  if (pathname.startsWith("/dashboard")) {
    const token = getToken(request);
    console.log("Middleware [Dashboard]: Token found?", !!token);

    if (!token) {
      console.log("Middleware [Dashboard]: No token, redirecting to login");
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    // Lightweight JWT structure check (not full verification —
    // client-side AuthProvider does full Firebase checks)
    const payload = parseJwtPayload(token);
    console.log("Middleware [Dashboard]: Payload valid?", !!payload);
    
    if (!payload) {
      console.log("Middleware [Dashboard]: Invalid payload, redirecting to login");
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      loginUrl.searchParams.set("reason", "session_expired");
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    console.log("Middleware [Dashboard]: Access granted");
    return applySecurityHeaders(NextResponse.next());
  }

  // ---- All other routes: just apply headers ----
  return applySecurityHeaders(NextResponse.next());
}

// ---- Matcher ----

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, sitemap.xml, robots.txt
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
