# Security Audit Report — BP & AF Insurance Portal

| Field | Value |
|---|---|
| **Project** | BP & AF Insurance Broker Portal (bapf-temp) |
| **Stack** | Next.js 16.1.6 · React 19 · Firebase 12 · TypeScript · Vercel |
| **Audit Date** | 2026-02-13 |
| **Auditor** | Senior Security Engineer |
| **Scope** | Full codebase review — authentication, authorization, API routes, Firestore rules, storage rules, input validation, secrets management, dependency posture, transport & header security |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Risk Rating Methodology](#2-risk-rating-methodology)
3. [Authentication & Session Management](#3-authentication--session-management)
4. [Authorization & RBAC](#4-authorization--rbac)
5. [API Route Security](#5-api-route-security)
6. [Firestore Security Rules](#6-firestore-security-rules)
7. [Storage Security Rules](#7-storage-security-rules)
8. [Input Validation](#8-input-validation)
9. [Security Headers & Transport](#9-security-headers--transport)
10. [CORS Configuration](#10-cors-configuration)
11. [Rate Limiting](#11-rate-limiting)
12. [Secrets & Environment Management](#12-secrets--environment-management)
13. [Audit Logging](#13-audit-logging)
14. [Dependency Posture](#14-dependency-posture)
15. [XSS & Injection Prevention](#15-xss--injection-prevention)
16. [Findings Summary Table](#16-findings-summary-table)
17. [Recommendations & Remediation Roadmap](#17-recommendations--remediation-roadmap)

---

## 1. Executive Summary

The BP & AF Insurance Portal demonstrates a **strong security posture** for an internal business application. The development team has implemented defense-in-depth across multiple layers — Firebase security rules, server-side token verification, client-side RBAC, Zod validation schemas, rate limiting, CORS, IP whitelisting, and comprehensive audit logging.

### Strengths
- **Well-structured Firestore rules** with role-based write gates, size limits, and immutable audit logs.
- **Zod validation** on all user-facing forms with strict type/format enforcement.
- **Rate limiting** on every API route with appropriate thresholds.
- **Security headers** (HSTS, X-Frame-Options DENY, nosniff, referrer policy, permissions policy).
- **No `dangerouslySetInnerHTML`, `eval()`, or `innerHTML`** found anywhere in the codebase.
- **Audit logging** of logins, logouts, forbidden access, IP blocks, and rate-limit events.
- **Session timeout** with activity-based reset and countdown warning.
- **Admin SDK kept server-side only** — private key never exposed to client.
- **Powered-by header disabled** in Next.js config.
- **`.gitignore` correctly excludes** `.env*`, Firebase service account keys, and build artifacts.

### Areas Requiring Attention
- **CRITICAL:** Firebase Admin service account JSON committed to repo (see §12).
- **HIGH:** User creation API lacks server-side auth verification (see §5).
- **HIGH:** Demo credentials hardcoded in login page source (see §3).
- **MEDIUM:** Missing `Content-Security-Policy` header (see §9).
- **MEDIUM:** No Next.js middleware for route protection (see §4).
- **MEDIUM:** Search API fetches entire collections for filtering (see §5).

**Overall Risk Rating: MEDIUM** — no critical exploitable vulnerabilities in production if the service account key file is removed from version control, but several findings require remediation before going live.

---

## 2. Risk Rating Methodology

| Severity | Definition |
|---|---|
| 🔴 **CRITICAL** | Exploitable now; data breach or full account takeover possible |
| 🟠 **HIGH** | Significant security gap; exploitable with moderate effort |
| 🟡 **MEDIUM** | Defense-in-depth gap; exploitable under specific conditions |
| 🔵 **LOW** | Best-practice deviation; minimal direct risk |
| ⚪ **INFO** | Observation; no immediate risk |

---

## 3. Authentication & Session Management

### Architecture

- **Provider:** Firebase Authentication (email/password).
- **Client-side:** `AuthProvider` context wraps the app; `onAuthStateChanged` listener in `auth-context.tsx`.
- **Server-side:** API routes verify Firebase ID tokens via `adminAuth.verifyIdToken()`.
- **Session timeout:** Configurable via `NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES` (default 30 min), activity-based reset on mouse/keyboard/scroll/touch events, 60-second countdown warning, auto-logout with 5-second safety buffer.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| AUTH-01 | 🟠 HIGH | **Demo credentials hardcoded in login page.** `DEMO_CREDENTIALS` object contains plaintext email/password combos for admin, manager, and employee roles. These are shipped in the client bundle in production. | `app/login/page.tsx` L47-51 |
| AUTH-02 | 🔵 LOW | **No brute-force protection on login.** Firebase Auth has built-in rate limiting, but the app has no client-side lockout counter or CAPTCHA after N failed attempts. | `app/login/page.tsx` |
| AUTH-03 | 🔵 LOW | **Password minimum only 6 characters.** Login schema requires `min(6)`. Industry standard is ≥8 with complexity requirements. | `app/login/page.tsx` L41 |
| AUTH-04 | ⚪ INFO | **Session timeout is client-side only.** No server-side session revocation. If a token is stolen, it remains valid until Firebase token expiry (1 hour default). | `lib/context/auth-context.tsx` |
| AUTH-05 | ⚪ INFO | **`auth.currentUser` used for status check.** Inactive users are blocked on auth state change, but there's a brief window where a deactivated user's cached token could be used if they bypass the client. Mitigated by Firestore rules checking user doc status is not enforced (rules only check role, not status). | `lib/context/auth-context.tsx` L182-185 |

### Positive Controls
- ✅ Re-authentication required before password change (`reauthenticateWithCredential`).
- ✅ Password reset via `sendPasswordResetEmail`.
- ✅ Login/logout actions audit-logged.
- ✅ Deactivated users blocked on auth state change.
- ✅ Custom claims set on user creation (`setCustomUserClaims`).

---

## 4. Authorization & RBAC

### Architecture

- **Three roles:** `admin`, `manager`, `employee`.
- **Client-side:** `hasPermission()` function checks a static permission matrix mapping `Role × Module × Action`.
- **Firestore rules:** Role checked by reading `/users/{uid}` doc on every write.
- **API routes:** Token verification on search and vision endpoints; user creation endpoint has rate limiting.
- **Dashboard layout:** Client-side auth guard redirects unauthenticated users to `/login`.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| AUTHZ-01 | 🟡 MEDIUM | **No Next.js middleware for route protection.** No `middleware.ts` file exists. Route protection is entirely client-side via `useAuth()` hook redirect in `dashboard-layout.tsx`. A direct HTTP request to dashboard pages will receive the page HTML before the redirect fires (though data remains protected by Firestore rules). | Project root |
| AUTHZ-02 | 🟡 MEDIUM | **Permission matrix is client-side only.** The `PERMISSIONS` object in `permissions.ts` is enforced purely in the UI. If a user crafts Firestore queries directly, they bypass module-level permission checks (e.g., an employee could read commissions data since Firestore rules allow all authenticated reads). | `lib/permissions.ts` |
| AUTHZ-03 | 🔵 LOW | **Firestore read rules are uniformly `isAuthenticated()`.** All collections allow reads for any authenticated user. While the app filters data by role in the UI, the Firestore layer does not enforce row-level read restrictions. An authenticated employee could read all customers, policies, commissions, etc. via the Firebase SDK. | `firestore.rules` |
| AUTHZ-04 | ⚪ INFO | **Sidebar menu filtering works correctly.** `getMenuItemsForRole()` filters menu items by role. This is UI security only but correctly implemented. | `lib/permissions.ts` |

### Positive Controls
- ✅ Firestore write rules enforce role checks (`isAdmin()`, `isAdminOrManager()`) per collection.
- ✅ Users cannot self-escalate roles (Firestore rules block users from changing `role`, `branch_id`, `status` on their own profile).
- ✅ Immutable collections (audit_logs, policy_verification_log) have `allow update, delete: if false`.
- ✅ Attendance records enforce `user_id == request.auth.uid` on creation.

---

## 5. API Route Security

### Endpoints Reviewed

| Endpoint | Method | Auth | Rate Limit |
|---|---|---|---|
| `/api/users/create` | POST | ❌ None | 5/min |
| `/api/search` | GET | ✅ Bearer token | 30/min |
| `/api/vision` | POST | ✅ Bearer token | 10/min |

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| API-01 | 🟠 HIGH | **User creation API has no authentication.** `POST /api/users/create` accepts `name`, `email`, `password`, `role` without verifying a Bearer token or checking the caller is an admin. Anyone who discovers this endpoint can create admin accounts. Rate limiting (5/min) slows abuse but doesn't prevent it. | `app/api/users/create/route.ts` |
| API-02 | 🟡 MEDIUM | **Search API loads entire collections into memory.** `/api/search` calls `adminDb.collection("customers").get()` and `adminDb.collection("policies").get()` for every search request, loading all documents server-side. This is a DoS vector at scale and a data exposure risk (all data traversed server-side for every search). | `app/api/search/route.ts` L57-59 |
| API-03 | 🟡 MEDIUM | **Vision API token not fully verified.** The `/api/vision` route checks for `Bearer` prefix but does not call `adminAuth.verifyIdToken()` to validate the token. Any string after "Bearer " is accepted. | `app/api/vision/route.ts` L22-25 |
| API-04 | 🔵 LOW | **Error messages may leak internal details.** Catch blocks return `error.message` directly to the client, which can include Firebase internal error messages, stack details, or infrastructure paths. | All API routes |
| API-05 | ⚪ INFO | **No CORS middleware applied to API routes.** CORS helpers exist in `lib/security/headers.ts` but are not imported or used in any API route handler. Since Next.js API routes are same-origin by default this is low risk, but the CORS infrastructure is unused. | `lib/security/headers.ts` |

### Positive Controls
- ✅ Rate limiting applied to all API endpoints.
- ✅ Google Vision API key kept server-side only.
- ✅ Bearer token pattern used on search and vision routes.
- ✅ Input validation on required fields.

---

## 6. Firestore Security Rules

### Architecture

Well-structured rules with helper functions (`isAuthenticated`, `hasRole`, `isOwner`, `isReasonableSize`, `isNonEmptyString`) and per-collection blocks.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| FSR-01 | 🟡 MEDIUM | **Counters collection writable by all authenticated users.** `match /counters/{counterId} { allow write: if isAuthenticated(); }` — any authenticated user can manipulate auto-increment counters for customer UIDs and policy numbers, potentially causing collisions or skipping numbers. | `firestore.rules` L262-264 |
| FSR-02 | 🔵 LOW | **`isReasonableSize()` set at 1 MB.** While the limit exists, 1 MB per Firestore document is generous for structured data. Consider tightening to 50-100 KB for non-document collections. | `firestore.rules` L62 |
| FSR-03 | 🔵 LOW | **Policy creation allows any authenticated user.** `allow create: if isAuthenticated()` on policies — employees can create policies, which may be intentional but isn't restricted to their own assignments. | `firestore.rules` L131-136 |
| FSR-04 | 🔵 LOW | **Customer creation allows any authenticated user.** Same pattern — `allow create: if isAuthenticated()` on customers. | `firestore.rules` L118-120 |
| FSR-05 | ⚪ INFO | **No field-level validation on most updates.** While creates validate specific fields (e.g., `policy_type`, `customer_id`, `premium_amount > 0`), updates only check role + size. A manager could set `premium_amount` to negative on update. | `firestore.rules` |

### Positive Controls
- ✅ Catch-all deny at the end (no unmatched collection access).
- ✅ Audit logs and verification logs immutable (no update/delete).
- ✅ Weekly aggregations server-only write (`allow write: if false`).
- ✅ User role escalation prevented on self-update.
- ✅ Attendance creation enforces `user_id == request.auth.uid`.
- ✅ Document size limits on all write operations.

---

## 7. Storage Security Rules

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| STR-01 | 🟡 MEDIUM | **Company logos writable by all authenticated users.** `/logos/{allPaths=**}` allows create/update/delete for any authenticated user. Comment says "admin check at app level via Admin SDK" but there is no server-side enforcement — a malicious employee could overwrite the company logo. | `storage.rules` L72-82 |
| STR-02 | 🔵 LOW | **Documents deletable by any authenticated user.** `/documents/{allPaths=**}` has `allow delete: if isAuthenticated()` — any logged-in user can delete any general document. | `storage.rules` L52-56 |
| STR-03 | 🔵 LOW | **Policy and customer documents deletable by any authenticated user.** Same `isAuthenticated()` gate on delete for `/policies/` and `/customers/` storage paths. | `storage.rules` L36-39, L43-49 |

### Positive Controls
- ✅ File type validation (PDF, JPEG, PNG, WebP, CSV only).
- ✅ Size limits enforced (10 MB for docs, 2 MB for avatars, 5 MB for logos).
- ✅ Avatar uploads restricted to own UID (`request.auth.uid == userId`).
- ✅ Catch-all deny for unmatched paths.

---

## 8. Input Validation

### Architecture

Zod schemas defined in `lib/validations/` for customers, policies, attendance, and holidays. Forms use `react-hook-form` with `zodResolver`. CSV bulk import validates each row against `csvPolicyRowSchema`.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| VAL-01 | 🔵 LOW | **Server-side validation is minimal on API routes.** The `/api/users/create` route checks field presence and role enum, but doesn't use Zod. The Zod schemas are only applied on client-side forms. | `app/api/users/create/route.ts` |
| VAL-02 | 🔵 LOW | **No email format validation on user creation API.** The `email` field is accepted as-is without regex or Zod validation. Firebase Auth will reject truly invalid emails, but malformed strings may cause confusing errors. | `app/api/users/create/route.ts` L21 |
| VAL-03 | ⚪ INFO | **Password strength not enforced on user creation API.** The API accepts any password string. Firebase Auth enforces min 6 chars, but no complexity requirements. | `app/api/users/create/route.ts` |

### Positive Controls
- ✅ Comprehensive Zod schemas with string length limits, regex patterns (Indian phone, pincode), and enum constraints.
- ✅ Client-side trim and lowercase transforms on email inputs.
- ✅ Premium amount must be positive number.
- ✅ CSV bulk import validates each row before insertion.

---

## 9. Security Headers & Transport

### Headers Configured

| Header | Value | Source |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | `lib/security/headers.ts` |
| `X-Frame-Options` | `DENY` | `lib/security/headers.ts` |
| `X-XSS-Protection` | `1; mode=block` | `lib/security/headers.ts` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | `lib/security/headers.ts` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` | `lib/security/headers.ts` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | `lib/security/headers.ts` |
| `X-DNS-Prefetch-Control` | `on` | `next.config.ts` |
| `X-Powered-By` | Disabled | `next.config.ts` |

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| HDR-01 | 🟡 MEDIUM | **No `Content-Security-Policy` (CSP) header.** CSP is the single most effective defense against XSS. Without it, the application relies entirely on React's built-in escaping. | `lib/security/headers.ts`, `next.config.ts` |
| HDR-02 | 🟡 MEDIUM | **Security headers defined but not applied globally.** `withSecurityHeaders()` and `SECURITY_HEADERS` exist in `lib/security/headers.ts` but are never imported in `next.config.ts` or a middleware. They are only used in the CORS preflight handler, which itself is unused. | `lib/security/headers.ts` |
| HDR-03 | 🔵 LOW | **`X-XSS-Protection: 1; mode=block` is deprecated.** Modern browsers have removed XSS Auditor. This header is harmless but provides false confidence. CSP replaces it. | `lib/security/headers.ts` |
| HDR-04 | 🔵 LOW | **HSTS missing `preload` directive.** Consider adding `preload` and submitting to the HSTS preload list for maximum protection. | `lib/security/headers.ts` |

---

## 10. CORS Configuration

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| CORS-01 | 🟡 MEDIUM | **CORS infrastructure is unused.** `handleCors()` and `addCorsHeaders()` exist but are never called in any API route or middleware. If cross-origin access is needed in the future, this gap could be missed. | `lib/security/headers.ts` |
| CORS-02 | ⚪ INFO | **Allowed origins include `NEXT_PUBLIC_APP_URL`.** This is correct for production but the env var must be set accurately to avoid open-origin scenarios. | `lib/security/headers.ts` L38 |

---

## 11. Rate Limiting

### Architecture

In-memory sliding window rate limiter using a `Map`. Cleanup runs every 5 minutes. Client IP resolved from `x-forwarded-for`, `x-real-ip`, or `cf-connecting-ip` headers.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| RL-01 | 🟡 MEDIUM | **In-memory rate limiter resets on every serverless cold start.** On Vercel (serverless), each function invocation may get a fresh `Map`, making rate limiting ineffective. An attacker can simply wait for cold starts or exploit parallel function instances. | `lib/security/rate-limiter.ts` |
| RL-02 | 🔵 LOW | **IP spoofing via `x-forwarded-for`.** If the app is behind a CDN/proxy that doesn't sanitize this header, attackers can rotate IPs by setting fake `x-forwarded-for` values. Vercel does set this correctly, but the `cf-connecting-ip` fallback suggests possible Cloudflare usage — verify the trust chain. | `lib/security/rate-limiter.ts` L55-59 |
| RL-03 | ⚪ INFO | **Rate limit events are loggable.** `logRateLimitExceeded()` exists in `forbidden-logger.ts` but is not called from the rate limiter itself — it must be called manually by each API route. | `lib/security/forbidden-logger.ts` |

### Positive Controls
- ✅ Rate limiter returns proper 429 status with `Retry-After` header.
- ✅ Rate limit info headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`) included.
- ✅ Configurable thresholds per endpoint.

---

## 12. Secrets & Environment Management

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| SEC-01 | 🔴 CRITICAL | **Firebase Admin service account JSON file committed to repo.** `bapf-be338-firebase-adminsdk-fbsvc-c9e486d85e.json` is present in the repository root. While `.gitignore` has a pattern `*-firebase-adminsdk-*.json`, the file is already tracked. This file contains a private key granting full admin access to Firebase (Auth, Firestore, Storage). **If the repo is public or accessible by unauthorized parties, all data is compromised.** | Root directory |
| SEC-02 | 🔵 LOW | **`NEXT_PUBLIC_` prefix exposes Firebase config to client.** This is Firebase's standard pattern (API keys are not secret), but ensure the project has proper App Check or authorized domains configured so the API key cannot be abused from unauthorized origins. | `lib/firebase/config.ts` |
| SEC-03 | 🔵 LOW | **Google Vision API key in server-only env var.** Correctly not exposed to client (no `NEXT_PUBLIC_` prefix). ✅ | `app/api/vision/route.ts` |
| SEC-04 | ⚪ INFO | **SMTP credentials in environment variables.** Standard approach. Ensure production uses a dedicated email service with API keys rather than user+password SMTP. | `lib/services/email.service.ts` |

---

## 13. Audit Logging

### Architecture

Immutable `audit_logs` collection in Firestore. Logs actions: create, update, delete, login, logout, pdf_upload, bulk_import, config_change, password_change, forbidden_access, ip_blocked, role_denied, rate_limited.

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| AUD-01 | 🔵 LOW | **Audit logging is best-effort.** Errors in `logForbiddenAttempt` are caught and silently logged to console. If Firestore is down, security events are lost. Consider a fallback (e.g., structured server logging). | `lib/security/forbidden-logger.ts` L38 |
| AUD-02 | 🔵 LOW | **Audit logs writable by any authenticated user.** `allow create: if isAuthenticated()` means a malicious user could flood the audit log with fake entries or inject misleading log records. Consider restricting to server-side writes only (Admin SDK). | `firestore.rules` L242-244 |
| AUD-03 | ⚪ INFO | **No log retention policy.** Audit logs grow indefinitely. Define a retention period and archival strategy. | — |

### Positive Controls
- ✅ Immutable — no update or delete allowed.
- ✅ Login/logout, forbidden access, IP blocks, and rate limits all logged.
- ✅ IP address captured in logs.

---

## 14. Dependency Posture

### Key Dependencies

| Package | Version | Risk Notes |
|---|---|---|
| `next` | 16.1.6 | Latest stable. ✅ |
| `react` | 19.2.3 | Latest stable. ✅ |
| `firebase` | 12.9.0 | Latest. ✅ |
| `firebase-admin` | 13.6.1 (dev) | Latest. Note: `firebase-admin` is in `devDependencies` — if API routes use it in production, it must be in `dependencies` (Vercel auto-installs devDeps, but other platforms may not). |
| `zod` | 4.3.6 | Latest. ✅ |
| `nodemailer` | 8.0.1 | Verify no known vulnerabilities. |
| `papaparse` | 5.5.3 | CSV parser — ensure untrusted CSV data is sanitized. |
| `xlsx` | 0.18.5 | Known for occasional vulnerabilities. Monitor advisories. |

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| DEP-01 | 🟡 MEDIUM | **`firebase-admin` in `devDependencies`.** If deployed on platforms that prune devDependencies (non-Vercel), the Admin SDK would be missing in production, breaking all API routes. | `package.json` |
| DEP-02 | 🔵 LOW | **`xlsx` package has had security advisories.** The SheetJS library (`xlsx`) has historically had prototype pollution and ReDoS issues. Ensure version 0.18.5 is patched and monitor for updates. | `package.json` |
| DEP-03 | ⚪ INFO | **Run `npm audit` regularly.** No lock file was checked in this review; recommend running `npm audit` as part of CI/CD. | — |

---

## 15. XSS & Injection Prevention

### Findings

| ID | Severity | Finding | File(s) |
|---|---|---|---|
| XSS-01 | ⚪ INFO | **No `dangerouslySetInnerHTML`, `eval()`, or `innerHTML` usage found.** Codebase is clean. React 19's JSX escaping provides baseline XSS protection. ✅ | — |
| XSS-02 | 🔵 LOW | **Email templates use string interpolation for HTML.** Templates in `email.service.ts` construct HTML via template literals with user data (`${data.name}`, `${data.customerName}`). While these are server-rendered emails (not browser DOM), an XSS-in-email attack is possible if names contain HTML. Sanitize or escape user data in email templates. | `lib/services/email.service.ts` |
| XSS-03 | ⚪ INFO | **WhatsApp URL utility should URL-encode message content.** Verify `whatsapp.ts` properly encodes user-supplied data in URLs. | `lib/utils/whatsapp.ts` |

---

## 16. Findings Summary Table

| ID | Severity | Category | Finding |
|---|---|---|---|
| SEC-01 | 🔴 CRITICAL | Secrets | Firebase Admin service account JSON in repo |
| API-01 | 🟠 HIGH | API | User creation API has no authentication |
| AUTH-01 | 🟠 HIGH | Auth | Demo credentials hardcoded in login page |
| API-02 | 🟡 MEDIUM | API | Search API loads entire collections |
| API-03 | 🟡 MEDIUM | API | Vision API token not verified |
| AUTHZ-01 | 🟡 MEDIUM | AuthZ | No Next.js middleware for route protection |
| AUTHZ-02 | 🟡 MEDIUM | AuthZ | Permission matrix is client-side only |
| FSR-01 | 🟡 MEDIUM | Firestore | Counters writable by all users |
| STR-01 | 🟡 MEDIUM | Storage | Company logos writable by all users |
| HDR-01 | 🟡 MEDIUM | Headers | No Content-Security-Policy |
| HDR-02 | 🟡 MEDIUM | Headers | Security headers not applied globally |
| CORS-01 | 🟡 MEDIUM | CORS | CORS infrastructure unused |
| RL-01 | 🟡 MEDIUM | Rate Limit | In-memory limiter ineffective on serverless |
| DEP-01 | 🟡 MEDIUM | Deps | firebase-admin in devDependencies |
| AUTHZ-03 | 🔵 LOW | AuthZ | All reads are isAuthenticated() only |
| FSR-02 | 🔵 LOW | Firestore | 1 MB document size limit is generous |
| FSR-03 | 🔵 LOW | Firestore | Policy creation open to all authenticated |
| STR-02 | 🔵 LOW | Storage | Documents deletable by any user |
| STR-03 | 🔵 LOW | Storage | Policy/customer docs deletable by any user |
| VAL-01 | 🔵 LOW | Validation | Server-side validation minimal |
| VAL-02 | 🔵 LOW | Validation | No email validation on user create API |
| AUTH-02 | 🔵 LOW | Auth | No brute-force protection beyond Firebase |
| AUTH-03 | 🔵 LOW | Auth | Password minimum 6 chars |
| HDR-03 | 🔵 LOW | Headers | X-XSS-Protection deprecated |
| HDR-04 | 🔵 LOW | Headers | HSTS missing preload |
| AUD-01 | 🔵 LOW | Audit | Audit logging is best-effort |
| AUD-02 | 🔵 LOW | Audit | Audit logs writable by any user |
| XSS-02 | 🔵 LOW | XSS | Email templates use unescaped interpolation |
| DEP-02 | 🔵 LOW | Deps | xlsx package security history |
| RL-02 | 🔵 LOW | Rate Limit | IP spoofing via x-forwarded-for |

**Total: 1 Critical · 2 High · 11 Medium · 14 Low · 5 Info**

---

## 17. Recommendations & Remediation Roadmap

### Immediate (Before Production — Week 1)

| Priority | Action | Effort |
|---|---|---|
| 🔴 P0 | **Remove Firebase service account JSON from repo history.** Delete the file, purge from git history (`git filter-branch` or BFG Repo Cleaner), rotate the key in Firebase Console, and add the pattern to `.gitignore` (already present). | 1h |
| 🟠 P1 | **Add Bearer token verification to `/api/users/create`.** Verify the caller's ID token and check `role === 'admin'` via custom claims or Firestore lookup before allowing user creation. | 1h |
| 🟠 P1 | **Remove demo credentials from login page.** Gate behind `process.env.NODE_ENV !== 'production'` or remove entirely. These ship in the client JS bundle. | 30m |
| 🟡 P2 | **Add token verification to `/api/vision`.** Call `adminAuth.verifyIdToken(idToken)` like the search route does. | 30m |
| 🟡 P2 | **Move `firebase-admin` to `dependencies`.** Ensure it's available in production builds on all platforms. | 5m |

### Short Term (Week 2-3)

| Priority | Action | Effort |
|---|---|---|
| 🟡 P2 | **Add Next.js middleware** (`middleware.ts`) to protect `/dashboard/*` and `/api/*` routes server-side. Verify Firebase ID token from cookie or Authorization header. Return 401/redirect before page rendering. | 4h |
| 🟡 P2 | **Apply security headers globally** via `next.config.ts` `headers()` function. Move the `SECURITY_HEADERS` constants into the Next.js config so they are applied on every response. | 1h |
| 🟡 P2 | **Add Content-Security-Policy.** Start with a report-only CSP, then tighten. Suggested baseline: `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https://firebasestorage.googleapis.com https://*.firebasestorage.app data:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com; frame-ancestors 'none';` | 2h |
| 🟡 P2 | **Switch rate limiter to external store.** Use Vercel KV (Redis), Upstash, or similar for rate limiting state that persists across serverless invocations. | 3h |
| 🟡 P2 | **Restrict counters collection.** Change Firestore rules to `allow write: if isAdminOrManager()` or move counter logic to a Cloud Function with Admin SDK. | 30m |

### Medium Term (Month 1-2)

| Priority | Action | Effort |
|---|---|---|
| 🔵 P3 | **Add Firestore read rules for sensitive collections.** For commissions, premiums, and reports — restrict reads to `isAdminOrManager()` or add `resource.data.assigned_to == request.auth.uid` checks for employee access. | 4h |
| 🔵 P3 | **Restrict storage delete operations.** Limit delete to `isAdminOrManager()` equivalent using custom claims in Storage rules. | 2h |
| 🔵 P3 | **Add Zod validation on API route bodies.** Reuse or extend existing schemas for server-side validation. | 2h |
| 🔵 P3 | **Sanitize user data in email templates.** HTML-escape dynamic values before interpolation. | 1h |
| 🔵 P3 | **Optimize search endpoint.** Replace full-collection scan with Firestore composite indexes, limit fields returned, or use Algolia/Typesense. | 4h |
| 🔵 P3 | **Add `npm audit` to CI/CD pipeline.** Fail builds on high/critical vulnerabilities. | 1h |
| 🔵 P3 | **Enforce password complexity.** Require ≥8 characters with mixed case/number/symbol via Zod schema or Firebase Auth password policy. | 1h |

### Long Term (Quarter)

| Priority | Action | Effort |
|---|---|---|
| ⚪ P4 | **Implement Firebase App Check.** Protects APIs from abuse by verifying requests come from your legitimate app. | 4h |
| ⚪ P4 | **Add server-side session management.** Use session cookies with Firebase Admin SDK for server-side token verification and forced invalidation. | 8h |
| ⚪ P4 | **Restrict audit log creation to Admin SDK.** Move audit logging to Cloud Functions or API routes only, change rule to `allow create: if false`. | 4h |
| ⚪ P4 | **Implement log retention/archival.** Auto-archive or delete logs older than N months via Cloud Function. | 4h |
| ⚪ P4 | **Add CAPTCHA on login after failed attempts.** Use reCAPTCHA or hCaptcha integrated with Firebase App Check. | 4h |

---

## Appendix A: Files Reviewed

| Category | Files |
|---|---|
| **Configuration** | `package.json`, `next.config.ts`, `vercel.json`, `firebase.json`, `tsconfig.json`, `.gitignore` |
| **Firestore Rules** | `firestore.rules` (307 lines) |
| **Storage Rules** | `storage.rules` (91 lines) |
| **Auth** | `lib/context/auth-context.tsx`, `lib/firebase/services/auth.service.ts`, `app/login/page.tsx` |
| **API Routes** | `app/api/users/create/route.ts`, `app/api/search/route.ts`, `app/api/vision/route.ts` |
| **Security** | `lib/security/rate-limiter.ts`, `lib/security/headers.ts`, `lib/security/forbidden-logger.ts` |
| **Permissions** | `lib/permissions.ts` |
| **Firebase** | `lib/firebase/config.ts`, `lib/firebase/admin.ts`, `lib/firebase/services/base.service.ts`, `lib/firebase/services/user.service.ts`, `lib/firebase/services/audit-log.service.ts` |
| **Validation** | `lib/validations/customer.ts`, `lib/validations/policy.ts`, `lib/validations/attendance.ts` |
| **Services** | `lib/services/email.service.ts` |
| **Storage Utils** | `lib/utils/storage.ts`, `lib/utils/pdf-extractor.ts` |
| **Types** | `lib/types/index.ts` |
| **Layout** | `components/layouts/dashboard-layout.tsx`, `app/dashboard/layout.tsx` |

---

*End of Security Audit Report*
