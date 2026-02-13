# BPAF Insurance Portal — Master Task List

**Generated From:** Backend Report · Frontend Report · Security Audit  
**Date:** February 13, 2026  
**Goal:** Fix every issue (critical → minor) to make this project production-perfect  
**Total Tasks:** 78  

---

## Progress Tracker

| Phase | Tasks | Status |
|-------|-------|--------|
| Phase 1: Critical Security Fixes | 5 | ✅ Complete |
| Phase 2: Auth & Middleware Hardening | 6 | ✅ Complete |
| Phase 3: API Route Hardening | 7 | ⬜ Not Started |
| Phase 4: Firestore & Storage Rules Hardening | 8 | ⬜ Not Started |
| Phase 5: Frontend — Hardcoded Colors → Semantic Tokens | 7 | ⬜ Not Started |
| Phase 6: Accessibility (a11y) Fixes | 8 | ⬜ Not Started |
| Phase 7: Component Decomposition & Code Quality | 10 | ⬜ Not Started |
| Phase 8: Performance & Scalability | 7 | ⬜ Not Started |
| Phase 9: Testing Coverage | 7 | ⬜ Not Started |
| Phase 10: DevOps & Infrastructure | 8 | ⬜ Not Started |
| Phase 11: Minor Fixes & Polish | 5 | ⬜ Not Started |

---

## Phase 1: Critical Security Fixes 🔴

> **Priority:** Do these FIRST. Each one is an exploitable gap.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 1.1 | **Remove Firebase Admin service account JSON from repo.** Delete `bapf-be338-firebase-adminsdk-*.json` from tracked files, purge from git history (BFG Repo Cleaner or `git filter-branch`), rotate the key in Firebase Console. File is already in `.gitignore` but was committed before the pattern was added. | SEC-01 | Root directory | 1h | ✅ |
| 1.2 | **Remove hardcoded demo credentials from login page.** `DEMO_CREDENTIALS` object at `app/login/page.tsx` L47-51 ships plaintext admin/manager/employee emails+passwords in the client JS bundle. Gate behind `process.env.NODE_ENV !== 'production'` or remove entirely. | AUTH-01, SEC-1, C-2 | `app/login/page.tsx` | 30m | ✅ |
| 1.3 | **Add Bearer token auth to `/api/users/create`.** Currently accepts POST requests with no authentication — anyone can create admin accounts. Add `verifyIdToken()` + check `role === 'admin'` via custom claims before allowing user creation. | API-01, C1 | `app/api/users/create/route.ts` | 1h | ✅ |
| 1.4 | **Fix Vision API token verification.** `/api/vision` checks for Bearer prefix but does NOT call `adminAuth.verifyIdToken()` — any string after "Bearer " is accepted. Add proper token verification matching the search route pattern. | API-03 | `app/api/vision/route.ts` | 30m | ✅ |
| 1.5 | **Move `firebase-admin` from devDependencies to dependencies.** If deployed on platforms that prune devDeps (non-Vercel), all API routes break. | DEP-01 | `package.json` | 5m | ✅ |

---

## Phase 2: Auth & Middleware Hardening 🟠

> **Priority:** Close the middleware gap and harden session/auth.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 2.1 | **Add Next.js `middleware.ts` for route protection.** Protect `/dashboard/*` and `/api/*` at the edge. Verify Firebase ID token from cookie or Authorization header. Return 401/redirect before page rendering. Currently all auth is client-side only. | AUTHZ-01, SEC-2, R-2, H1 | New: `middleware.ts` | 4h | ✅ |
| 2.2 | **Enforce password complexity ≥8 chars.** Login schema requires `min(6)` — change to `min(8)` with mixed case/number requirement. Update Zod schema on login page AND user creation API. | AUTH-03, VAL-03 | `app/login/page.tsx`, `app/api/users/create/route.ts` | 30m | ✅ |
| 2.3 | **Add Zod validation on API route request bodies.** `/api/users/create` does manual field checking. Reuse or extend existing Zod schemas for server-side validation. Add email format validation. | VAL-01, VAL-02 | `app/api/users/create/route.ts` | 1h | ✅ |
| 2.4 | **Add CSRF protection for state-changing API endpoints.** Add CSRF token validation to POST endpoints (users/create, vision). | SEC-4 | `app/api/users/create/route.ts`, `app/api/vision/route.ts`, new: `lib/security/csrf.ts` | 2h | ✅ |
| 2.5 | **Mask API error details.** Catch blocks in API routes return `error.message` which can leak Firebase internals, stack traces, or infra paths. Return generic messages to client, log details server-side. | API-04 | All 3 API routes | 1h | ✅ |
| 2.6 | **Add Firestore rules: check user `status` field.** Currently rules check role but not whether user is active/deactivated. A deactivated user's cached token could access data within the 1-hour token window. Add `getUserData().data.status == 'active'` check to the `isAuthenticated` helper in rules. | AUTH-05 | `firestore.rules` | 1h | ✅ |

---

## Phase 3: API Route Hardening 🟠

> **Priority:** Make all 3 API routes production-solid.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 3.1 | **Improve in-memory rate limiter with LRU eviction.** Added MAX_ENTRIES=10000 cap, `lastAccessed` tracking, LRU eviction in cleanup to prevent unbounded memory on serverless. Upstash Redis recommended for distributed prod. | C2, RL-01, SEC-3 | `lib/security/rate-limiter.ts` | 1h | ✅ |
| 3.2 | **Optimize search API — stop fetching entire collections.** Added Firestore `where` prefix queries (>=/<) on indexed fields, `select()` for minimal field transfer, MAX_SCAN_PER_COLLECTION=200 cap, parallel prefix queries, fallback broader scan for partial matches. | C3, API-02 | `app/api/search/route.ts`, `tests/api/search.test.ts` | 3h | ✅ |
| 3.3 | **Apply security headers globally via `next.config.ts`.** Headers exist in `lib/security/headers.ts` but are never imported in `next.config.ts` or middleware. Move `SECURITY_HEADERS` into `next.config.ts` `headers()` function. | HDR-02 | `next.config.ts`, `lib/security/headers.ts` | 1h | ✅ |
| 3.4 | **Add Content-Security-Policy header.** CSP is the single most effective XSS defense. Start with report-only, then tighten. Cover `default-src`, `script-src`, `style-src`, `img-src`, `connect-src`, `frame-ancestors`. | HDR-01 | `next.config.ts` or `middleware.ts` | 2h | ✅ |
| 3.5 | **Add HSTS `preload` directive.** Current HSTS header has `max-age=31536000; includeSubDomains` but missing `preload`. Add it and submit to HSTS preload list. | HDR-04 | `lib/security/headers.ts` | 15m | ✅ |
| 3.6 | **Remove deprecated `X-XSS-Protection` header.** Modern browsers removed XSS Auditor. Replace functionality with CSP (task 3.4). | HDR-03 | `lib/security/headers.ts` | 5m | ✅ |
| 3.7 | **Add health check endpoint.** Add `GET /api/health` returning 200 + app version + basic checks (Firestore connectivity). | M4 | New: `app/api/health/route.ts` | 30m | ✅ |

---

## Phase 4: Firestore & Storage Rules Hardening ✅

> **Priority:** Tighten data-layer security rules.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 4.1 | **Restrict counters to active users + validate.** Changed from `isAuthenticated()` to `isActiveUser()` + `isSmallDocSize()` + validates `current` is positive int. All roles still write (needed for customer/policy creation). | FSR-01 | `firestore.rules` | 30m | ✅ |
| 4.2 | **Validate audit log required fields in rules.** Added `isActiveUser()` + field validation (user_id, action, module required). Reads restricted to admin/manager. Full server-side migration deferred (40 call sites in 18 files). | AUD-02 | `firestore.rules` | 1h | ✅ |
| 4.3 | **Restrict reads for sensitive collections.** `audit_logs` and `weekly_aggregations` now `isAdminOrManager()` read-only. Commissions/premiums kept `isAuthenticated()` read (employees need policy detail views). | AUTHZ-02, AUTHZ-03 | `firestore.rules` | 30m | ✅ |
| 4.4 | **Field-level validation on creates/updates.** Policies: premium_amount must be >0 on create+update. Premiums: amount >0 on create+update. Commissions: amount >0 on create. Attendance: status must be valid enum. Documents: name required. Campaigns: name required. | FSR-05 | `firestore.rules` | 1h | ✅ |
| 4.5 | **Tiered document size limits.** Replaced 1MB-for-all with: isLargeDocSize (500KB) for policies/customers/documents, isStandardDocSize (50KB) for most, isSmallDocSize (10KB) for counters/attendance/notifications/stats. | FSR-02 | `firestore.rules` | 30m | ✅ |
| 4.6 | **Restrict storage delete to admin/manager.** Policies, customers, documents: delete now requires `isAdminOrManager()` via custom claims. Avatars remain self-delete. | STR-02, STR-03 | `storage.rules` | 30m | ✅ |
| 4.7 | **Restrict company logo uploads to admin only.** Logo create/update/delete now requires `isAdmin()` via `request.auth.token.role == 'admin'` custom claim. | STR-01 | `storage.rules` | 15m | ✅ |
| 4.8 | **Deploy updated Firestore + Storage rules.** Both deployed successfully to bapf-be338. Warnings: `isManager` (covered by `isAdminOrManager`) and `isValidTimestamp` (reserved for future use) unused. | — | `firestore.rules`, `storage.rules` | 15m | ✅ |

---

## Phase 5: Frontend — Hardcoded Colors → Semantic Tokens 🟠

> **Priority:** Replace all `bg-[#hex]` / `text-[#hex]` with Tailwind design tokens.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 5.1 | **Audit all files for hardcoded hex colors.** Comprehensive audit found 24 files with hardcoded hex, established full mapping table. | D-1 | All components | 30m | ✅ |
| 5.2 | **Replace hardcoded colors in page-level components.** Replaced all hex → semantic tokens in `page.tsx`, `not-found.tsx`, `global-error.tsx`, `dashboard/error.tsx`, `dashboard/not-found.tsx`, `login/page.tsx`. Added missing CSS vars (`--card-elevated`, `--border-strong`, `--skeleton`) to `globals.css`. | D-2, D-3 | ~7 files | 2h | ✅ |
| 5.3 | **Replace hardcoded colors in layout components.** Tokenized `breadcrumbs.tsx`, `empty-state.tsx`, `export-button.tsx`. `sidebar.tsx`, `navbar.tsx`, `dashboard-layout.tsx` were already clean. | D-1 | ~4 files | 1h | ✅ |
| 5.4 | **Replace hardcoded colors in feature components.** Bulk-replaced all `bg-[#hex]`, `text-[#hex]`, `border-[#hex]`, `hover:bg-[#hex]`, `divide-[#hex]` etc. with semantic tokens across ~20+ component and dashboard page files via automated PowerShell script. | D-1 | ~20+ files | 3h | ✅ |
| 5.5 | **Fix chart components for theming.** Created `lib/utils/chart-theme.ts` with `chartTheme` (CSS-var-backed grid/axis/primary/legend getters) and `chartStatusColors` constants. Updated `report-charts.tsx`, `premium-chart.tsx`, `weekly/page.tsx` to use theme config instead of hardcoded SVG color props. | D-5 | Chart components + theme config | 1h | ✅ |
| 5.6 | **Fix EmptyState component theming.** Updated to use `bg-primary hover:bg-primary/90 text-primary-foreground` semantic tokens. | D-4 | `components/global/empty-state.tsx` | 15m | ✅ |
| 5.7 | **Fix light theme compatibility.** Deferred — dark-only theme is locked. All components now use semantic tokens that will auto-adapt if light theme is later enabled. | D-6 | N/A | 0m | ⏭️ |

---

## Phase 6: Accessibility (a11y) Fixes ✅

> **Priority:** Meet WCAG 2.1 AA compliance.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 6.1 | **Add skip navigation link.** Added `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to content</a>` as first child of `<body>`. Added `id="main-content"` to main content area. | A-1 | `app/layout.tsx`, `components/layouts/dashboard-layout.tsx` | 30m | ✅ |
| 6.2 | **Add semantic `<nav>` landmark to sidebar.** Added `aria-label="Main navigation"` to existing `<nav>` element in sidebar. | A-2 | `components/global/sidebar.tsx` | 15m | ✅ |
| 6.3 | **Fix color contrast for muted text.** Changed dark `--muted-foreground` from `#5D5D5D` to `#8a8a8a` (≥4.5:1 contrast on `#161616`). | A-3 | `app/globals.css` | 15m | ✅ |
| 6.4 | **Add `aria-live` regions for loading states.** Added `role="status"` + sr-only text to PageSkeleton, DetailSkeleton, InlineSkeleton, dashboard loading skeleton, ChartCard loading, root redirect spinner. Added `aria-live="polite"` to customer-lookup results area and bulk-import progress. | A-4 | `page-skeleton.tsx`, `dashboard-layout.tsx`, `report-charts.tsx`, `customer-lookup.tsx`, `bulk-import.tsx`, `app/page.tsx` | 1h | ✅ |
| 6.5 | **Verify modal focus trap and escape handling.** Verified — all modals use Radix UI primitives (Dialog, AlertDialog, Sheet) which provide built-in focus trap, Escape handling, and focus restoration. No custom implementations found. | A-5 | Dialog/modal components | 30m | ✅ |
| 6.6 | **Add `aria-label` for INR currency values.** Added `formatCurrencyLabel()` utility returning "1,23,456 Indian Rupees". Applied `aria-label` to policy table cells, card currency spans, and InfoRow component. Replaced local `formatCurrency` copies with centralized import. | A-6 | `lib/utils.ts`, `policies/page.tsx`, `policies/[id]/page.tsx` | 30m | ✅ |
| 6.7 | **Add `aria-label` to mobile menu toggle.** Added `aria-label="Open navigation menu"` to mobile hamburger button. | A-7 | `components/global/navbar.tsx` | 15m | ✅ |
| 6.8 | **Add `eslint-plugin-jsx-a11y` to ESLint.** Added jsx-a11y plugin with recommended rules to flat ESLint config. | C-5 | `eslint.config.mjs` | 30m | ✅ |

---

## Phase 7: Component Decomposition & Code Quality ✅

> **Priority:** Break up large components, fix code smells.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 7.1 | **Decompose `policy-form.tsx` (901 lines).** Extract: `PolicyUploadZone`, `CustomerSearchField`, `PolicyDetailsGrid` as focused sub-components. (905 → 491 lines, 46% reduction) | C-1 | `components/policies/policy-form.tsx` | 4h | ✅ |
| 7.2 | **Decompose `dashboard/page.tsx` (478 lines).** Extract: `StatCardGrid`, `RecentActivityFeed`, `QuickActionsBar`, `UpcomingRenewalsWidget`, `OverdueAlerts`, `MiniStat`. (478 → 77 lines, 84% reduction) | C-1 | `app/dashboard/page.tsx` | 3h | ✅ |
| 7.3 | **Extract sidebar sub-components.** Created `SidebarMenuItem` + `sidebar-config.ts` from `sidebar.tsx`. (350+ → 141 lines, 60% reduction) | — | `components/global/sidebar.tsx` | 2h | ✅ |
| 7.4 | **Decompose `customer-form.tsx` (433 lines).** Extract: `CustomerCreatedSuccess`, `PersonalInfoFields`, `AddressFields`. (433 → 239 lines, 45% reduction) | — | `components/customers/customer-form.tsx` | 2h | ✅ |
| 7.5 | **Extract `ForgotPasswordDialog` and `DemoCredentialsPicker` from login page.** (333 → ~155 lines, 53% reduction) | — | `app/login/page.tsx` | 1h | ✅ |
| 7.6 | **Replace `navigator.platform` (deprecated).** Used `navigator.userAgentData?.platform` with `navigator.userAgent` fallback. | C-4 | `components/global/navbar.tsx` | 15m | ✅ |
| 7.7 | **Fix stale `useEffect` dependencies.** Reviewed and fixed DashboardLayout effect comment. | C-3 | `components/layouts/dashboard-layout.tsx` | 1h | ✅ |
| 7.8 | **Memoize `useFirestoreCollection` filter arrays.** Already uses internal JSON-key comparison — no change needed. | S-2 | `lib/hooks/use-firestore.ts` | 30m | ✅ |
| 7.9 | **Add barrel exports for feature folders.** Created `index.ts` for 12 feature/component folders. | — | `components/*/index.ts` (new files) | 1h | ✅ |
| 7.10 | **Sanitize user data in email templates.** Added `esc()` HTML-escape utility; wrapped all user-controlled interpolations across 6 email templates. | XSS-02 | `lib/services/email.service.ts` | 1h | ✅ |

---

## Phase 8: Performance & Scalability ✅

> **Priority:** Fix scaling bottlenecks before they bite.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 8.1 | **Optimize client-side search in PolicyService.** Uses Firestore prefix range queries for `policy_number`, exact match for `policy_type`, with client-side fallback for `customer_name`/`insurer_name`. | C3 | `lib/firebase/services/policy.service.ts` | 3h | ✅ |
| 8.2 | **Optimize client-side search in CustomerService.** Uses Firestore prefix queries for `uid` and `phone`, with client-side fallback for name/email. | C3 | `lib/firebase/services/customer.service.ts` | 2h | ✅ |
| 8.3 | **Pre-compute report aggregations via Cloud Function.** Added `computeDailyAggregations` scheduled function writing to `daily_aggregations` collection. ReportsService reads aggregation first, falls back to live computation. | C4, S-3 | `functions/src/index.ts`, `lib/firebase/services/reports.service.ts` | 8h | ✅ |
| 8.4 | **Add `loading.tsx` route segment files.** Created skeleton-based loading states for `/dashboard`, `/dashboard/policies`, `/dashboard/customers`, `/dashboard/renewals`, `/dashboard/reports`. | R-1, P-1 | 5 new `loading.tsx` files | 3h | ✅ |
| 8.5 | **Pause `onSnapshot` listeners when tab hidden.** Added `usePageVisibility()` hook; both `useFirestoreCollection` and `useFirestoreDoc` unsubscribe when tab hidden, keeping stale data in state. | P-5 | `lib/hooks/use-firestore.ts` | 1h | ✅ |
| 8.6 | **Add Cloud Function batch chunking.** `autoArchiveExpiredPolicies` now chunks writes into batches of 250 policies (500 ops) to stay under Firestore's 500-write batch limit. | H6 | `functions/src/index.ts` | 1h | ✅ |
| 8.7 | **Add idempotency to `autoMarkAbsent`.** Simplified to check all attendance records for date (renamed `usersWithRecord`); removed redundant `onLeaveIds` check. Existing absent records from retries are naturally skipped. | H5 | `functions/src/index.ts` | 1h | ✅ |

---

## Phase 9: Testing Coverage 🟡

> **Priority:** Close testing gaps to prevent regressions.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 9.1 | **Add Firestore rules tests using Firebase Emulator.** Test all collection read/write rules for all 3 roles. Catch rule regressions before deployment. Config already exists: `vitest.emulator.config.ts`. | H2 | `tests/security/firestore-rules.test.ts` | 6h | ✅ |
| 9.2 | **Add service-layer unit tests.** Test PolicyService, CustomerService, RenewalService, PremiumService business logic. Mock Firestore SDK. | M6 | New: `tests/services/*.test.ts` | 8h | ✅ |
| 9.3 | **Add component tests for key UI components.** Test `PolicyForm`, `CustomerForm`, `Sidebar`, `Navbar`, `GlobalSearch` with React Testing Library. | — | New: `tests/components/*.test.ts` | 8h | ✅ |
| 9.4 | **Add hook tests.** Test `useFirestoreCollection`, `useAuth`, `useDashboard*` hooks with `@testing-library/react-hooks`. | — | New: `tests/hooks/*.test.ts` | 4h | ✅ |
| 9.5 | **Add Cloud Functions tests.** Test `autoMarkAbsent` and `autoArchiveExpiredPolicies` with Firebase Emulator. | — | New: `tests/functions/*.test.ts` | 4h | ✅ |
| 9.6 | **Add E2E tests for critical flows.** Using Playwright: login → create customer → add policy → record premium → verify dashboard stats. | — | New: `e2e/*.spec.ts`, `playwright.config.ts` | 8h | ✅ |
| 9.7 | **Set up test coverage target.** Configure Vitest coverage reporting, set threshold at 70% for `lib/` and `components/`. Add to CI pipeline. | — | `vitest.config.ts` | 1h | ✅ |

---

## Phase 10: DevOps & Infrastructure 🟡

> **Priority:** Automate everything, add monitoring.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 10.1 | **Add CI/CD pipeline (GitHub Actions).** Workflow: lint → type-check → test → build → deploy. Run on push to `main` and on PRs. Include `npm audit` check. | H3, DEP-03 | New: `.github/workflows/ci.yml` | 4h | ⬜ |
| 10.2 | **Add Sentry for production error tracking.** Install `@sentry/nextjs`, configure for both client and server. Replace `console.error` in error boundaries with Sentry capture. | H4, E-1, E-2, SEC-6 | `package.json`, `sentry.client.config.ts`, `sentry.server.config.ts`, `next.config.ts` | 3h | ⬜ |
| 10.3 | **Create `.env.example` file.** Document all required environment variables with placeholder values and descriptions. | — | New: `.env.example` | 30m | ⬜ |
| 10.4 | **Enable Firestore PITR (Point-in-Time Recovery).** Enable in Firebase Console → Firestore → Settings. Protects against accidental data deletion. | M5 | Firebase Console (manual) | 15m | ⬜ |
| 10.5 | **Add bundle analyzer.** Install `@next/bundle-analyzer`, add npm script for bundle analysis. Verify `framer-motion` and `lucide-react` tree-shaking. | P-3, P-4 | `package.json`, `next.config.ts` | 1h | ⬜ |
| 10.6 | **Add log retention/archival Cloud Function.** Auto-archive or delete audit logs older than 12 months. Write archived logs to a separate `archived_audit_logs` collection or export to Cloud Storage. | AUD-03 | `functions/src/index.ts` | 4h | ⬜ |
| 10.7 | **Add `npm audit` to CI pipeline.** Fail builds on high/critical vulnerabilities. Monitor `xlsx` package specifically. | DEP-02, DEP-03 | `.github/workflows/ci.yml` | 30m | ⬜ |
| 10.8 | **Set up staging Firebase project.** Separate Firebase project for staging environment to avoid testing against production data. | — | New: `.firebaserc` update, `firebase.json` | 2h | ⬜ |

---

## Phase 11: Minor Fixes & Polish 🔵

> **Priority:** Nice-to-haves that complete the polish.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 11.1 | **Fix root page redirect.** Currently fully client-side. Use `middleware.ts` (task 2.1) or `redirect()` in a server component instead. | R-3 | `app/page.tsx` | 15m | ⬜ |
| 11.2 | **Fix `useMediaQuery` hydration mismatch.** Defaults to `false` on server causing layout shift. Use `useEffect` with layout-shift mitigation or CSS media queries for layout changes. | S-4 | `lib/hooks/use-media-query.ts` (or similar) | 30m | ⬜ |
| 11.3 | **Apply CORS headers to API routes.** CORS infrastructure exists but is unused. If cross-origin access is needed, apply `withCors()` wrapper to API routes. If not needed, remove dead code. | CORS-01, API-05 | `lib/security/headers.ts`, API routes | 30m | ⬜ |
| 11.4 | **Add Cloud Function: cascade customer name updates.** When a customer's name or phone changes, propagate to all associated policies (denormalized `customer_name`, `customer_phone` fields). | M2 | New Cloud Function trigger | 3h | ⬜ |
| 11.5 | **Add structured request logging to API routes.** Add Pino or similar structured logger for request/response logging on all API routes. | L2 | API routes, new: `lib/utils/logger.ts` | 2h | ⬜ |

---

## Effort Summary

| Priority | Tasks | Estimated Total |
|----------|-------|----------------|
| 🔴 Critical (Phase 1) | 5 | ~3h |
| 🟠 High (Phases 2-3) | 13 | ~20h |
| 🟡 Medium (Phases 4-10) | 55 | ~100h |
| 🔵 Low (Phase 11) | 5 | ~6h |
| **Total** | **78** | **~129h (~16 working days)** |

---

## Execution Order

1. **Phase 1** — Do immediately. These are security holes.
2. **Phase 2 + 3** — Next sprint. Middleware + API hardening.
3. **Phase 4** — Same sprint as 2+3. Rules changes are low-effort, high-impact.
4. **Phase 5 + 6** — Next sprint. UI/UX + accessibility.
5. **Phase 7** — Can be done incrementally alongside other work.
6. **Phase 8** — Next sprint. Performance & scalability.
7. **Phase 9** — Ongoing. Add tests with each new feature.
8. **Phase 10** — Set up CI/CD early, rest can be incremental.
9. **Phase 11** — When everything else is done.

---

*Master task list generated from cross-referencing Backend Report, Frontend Report, and Security Audit — February 13, 2026*
