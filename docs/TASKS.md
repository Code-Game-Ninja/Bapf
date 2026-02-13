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

## Phase 4: Firestore & Storage Rules Hardening 🟡

> **Priority:** Tighten data-layer security rules.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 4.1 | **Restrict counters collection to admin/manager only.** Currently `allow write: if isAuthenticated()` — any user can manipulate auto-increment counters. Change to `isAdminOrManager()` or move counter logic to Cloud Function. | FSR-01 | `firestore.rules` | 30m | ⬜ |
| 4.2 | **Restrict audit log creation to admin SDK only.** Any authenticated user can create fake audit log entries. Change to `allow create: if false` and move all audit logging to server-side (API routes / Cloud Functions). **Note:** This is a significant architectural change — evaluate effort vs. risk. Alternative: validate required fields (userId, action, module, timestamp) in rules. | AUD-02 | `firestore.rules`, all services | 4h | ⬜ |
| 4.3 | **Add Firestore read rules for sensitive collections.** Commissions, premiums, and reports: restrict reads to `isAdminOrManager()` or add `resource.data.assigned_to == request.auth.uid` for employee access. | AUTHZ-02, AUTHZ-03 | `firestore.rules` | 4h | ⬜ |
| 4.4 | **Add field-level validation on Firestore updates.** Currently updates only check role + size. Add `request.resource.data.premium_amount > 0` and similar checks on update operations. | FSR-05 | `firestore.rules` | 2h | ⬜ |
| 4.5 | **Tighten document size limits.** `isReasonableSize()` is 1MB — generous for structured data. Reduce to 50-100KB for non-document collections (e.g., users, attendance, notifications). Keep 1MB for policy/customer docs. | FSR-02 | `firestore.rules` | 30m | ⬜ |
| 4.6 | **Restrict storage delete to admin/manager.** Currently any authenticated user can delete any document, policy file, or customer file. Add role-based delete restriction using custom claims. | STR-02, STR-03 | `storage.rules` | 1h | ⬜ |
| 4.7 | **Restrict company logo uploads to admin only.** Currently any authenticated user can overwrite the company logo. Add admin-only write gate. | STR-01 | `storage.rules` | 30m | ⬜ |
| 4.8 | **Deploy updated Firestore + Storage rules.** After all rule changes, deploy via `firebase deploy --only firestore:rules,storage`. | — | `firestore.rules`, `storage.rules` | 15m | ⬜ |

---

## Phase 5: Frontend — Hardcoded Colors → Semantic Tokens 🟠

> **Priority:** Replace all `bg-[#hex]` / `text-[#hex]` with Tailwind design tokens.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 5.1 | **Audit all files for hardcoded hex colors.** Search codebase for `bg-[#`, `text-[#`, `border-[#`, `fill-[#`, `stroke-[#`, `from-[#`, `to-[#` patterns. Build a mapping table: hex → semantic token. | D-1 | All components | 30m | ⬜ |
| 5.2 | **Replace hardcoded colors in page-level components.** Focus on `not-found.tsx`, `global-error.tsx`, `error.tsx`, `login/page.tsx`, `dashboard/page.tsx`. Map: `#161616` → `bg-background`, `#EEAE9D` → `text-primary`, `#5D5D5D` → `text-muted-foreground`, `#1e1e1e`/`#1a1a1a` → `bg-card`, `#2a2a2a` → `border-border`. | D-2, D-3 | ~5 files | 2h | ⬜ |
| 5.3 | **Replace hardcoded colors in layout components.** `sidebar.tsx`, `navbar.tsx`, `breadcrumbs.tsx`, `dashboard-layout.tsx`. | D-1 | ~4 files | 1h | ⬜ |
| 5.4 | **Replace hardcoded colors in feature components.** Search all `components/` subfolders for hex values. | D-1 | ~15-20 files | 3h | ⬜ |
| 5.5 | **Fix chart components for theming.** `premium-chart.tsx` and other Recharts components have `bg-[#1a1a1a]`, `stroke="#2a2a2a"` etc. Extract chart colors to CSS variables or a chart theme config object. | D-5 | Chart components | 1h | ⬜ |
| 5.6 | **Fix EmptyState component theming.** Action button uses hardcoded primary accent. Use `variant="default"` or semantic class. | D-4 | `components/global/empty-state.tsx` | 15m | ⬜ |
| 5.7 | **Fix light theme compatibility.** Either fully support both themes (fix all components) or remove `enableSystem` from ThemeProvider and lock to dark. | D-6 | `app/layout.tsx`, multiple components | 2h | ⬜ |

---

## Phase 6: Accessibility (a11y) Fixes 🟠

> **Priority:** Meet WCAG 2.1 AA compliance.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 6.1 | **Add skip navigation link.** Add `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to content</a>` as first child of `<body>`. Add `id="main-content"` to main content area. | A-1 | `app/layout.tsx`, `components/layouts/dashboard-layout.tsx` | 30m | ⬜ |
| 6.2 | **Add semantic `<nav>` landmark to sidebar.** Wrap sidebar navigation links in `<nav aria-label="Main navigation">`. | A-2 | `components/global/sidebar.tsx` | 15m | ⬜ |
| 6.3 | **Fix color contrast for muted text.** `#5D5D5D` on `#161616` = 3.2:1 ratio (fails WCAG AA 4.5:1). Change `--muted-foreground` to at least `#8a8a8a` (4.5:1 on dark background). | A-3 | `app/globals.css` or CSS variables file | 15m | ⬜ |
| 6.4 | **Add `aria-live` regions for loading states.** Loading indicators and state changes not announced to screen readers. Add `aria-live="polite"` and `aria-busy` to loading containers. | A-4 | Key loading components | 1h | ⬜ |
| 6.5 | **Verify modal focus trap and escape handling.** Radix UI (shadcn) should handle this, but verify with keyboard testing. Ensure focus returns to trigger element on close. | A-5 | Dialog/modal components | 30m | ⬜ |
| 6.6 | **Add `aria-label` for INR currency values.** Screen readers may not interpret formatted currency correctly. Add descriptive labels. | A-6 | Currency display components | 30m | ⬜ |
| 6.7 | **Add `aria-expanded` to mobile menu toggle.** Toggle button should communicate open/close state. | A-7 | `components/global/navbar.tsx` or mobile menu | 15m | ⬜ |
| 6.8 | **Add `eslint-plugin-jsx-a11y` to ESLint.** Catch accessibility issues at lint time going forward. | C-5 | `.eslintrc.*`, `package.json` | 30m | ⬜ |

---

## Phase 7: Component Decomposition & Code Quality 🟡

> **Priority:** Break up large components, fix code smells.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 7.1 | **Decompose `policy-form.tsx` (901 lines).** Extract: `PolicyUploadTab`, `PolicyManualTab`, `CustomerSearchField`, `PolicyFormActions` as focused sub-components. | C-1 | `components/policies/policy-form.tsx` | 4h | ⬜ |
| 7.2 | **Decompose `dashboard/page.tsx` (478 lines).** Extract: `StatCardGrid`, `RecentActivityFeed`, `QuickActionsBar`, `UpcomingRenewalsWidget`. | C-1 | `app/dashboard/page.tsx` | 3h | ⬜ |
| 7.3 | **Extract sidebar sub-components.** Create `SidebarMenuGroup` and `SidebarMenuItem` from `sidebar.tsx` (352 lines). | — | `components/global/sidebar.tsx` | 2h | ⬜ |
| 7.4 | **Decompose `customer-form.tsx` (433 lines).** Extract form field groups into sub-components. | — | `components/customers/customer-form.tsx` | 2h | ⬜ |
| 7.5 | **Extract `ForgotPasswordDialog` and `DemoCredentialsPicker` from login page.** | — | `app/login/page.tsx` | 1h | ⬜ |
| 7.6 | **Replace `navigator.platform` (deprecated).** Use `navigator.userAgentData?.platform` with fallback. | C-4 | File using `navigator.platform` | 15m | ⬜ |
| 7.7 | **Fix stale `useEffect` dependencies.** Review DashboardLayout and other components for missing deps in effect dependency arrays (e.g., `pathname`). | C-3 | Multiple components | 1h | ⬜ |
| 7.8 | **Memoize `useFirestoreCollection` filter arrays.** Either document that callers must `useMemo` filter arrays, or add internal JSON-key comparison to prevent re-renders. | S-2 | `lib/hooks/use-firestore.ts` | 30m | ⬜ |
| 7.9 | **Add barrel exports for feature folders.** Each feature folder (policies, customers, etc.) should have an `index.ts` re-exporting public components. | — | `components/*/index.ts` (new files) | 1h | ⬜ |
| 7.10 | **Sanitize user data in email templates.** HTML-escape dynamic values (`${data.name}`, `${data.customerName}`) before HTML interpolation in email templates. | XSS-02 | `lib/services/email.service.ts` | 1h | ⬜ |

---

## Phase 8: Performance & Scalability 🟡

> **Priority:** Fix scaling bottlenecks before they bite.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 8.1 | **Optimize client-side search in PolicyService.** Replace `searchPolicies()` full-collection fetch with Firestore `where` + `orderBy` prefix queries. | C3 | `lib/firebase/services/policy.service.ts` | 3h | ⬜ |
| 8.2 | **Optimize client-side search in CustomerService.** Replace `searchByNameOrPhone()` full-collection fetch with Firestore native queries. | C3 | `lib/firebase/services/customer.service.ts` | 2h | ⬜ |
| 8.3 | **Pre-compute report aggregations via Cloud Function.** Add a scheduled Cloud Function that computes policy/premium/commission stats daily and writes to `weekly_aggregations` collection. ReportsService reads from this instead of fetching entire collections. | C4, S-3 | `functions/src/index.ts`, `lib/firebase/services/reports.service.ts` | 8h | ⬜ |
| 8.4 | **Add `loading.tsx` route segment files.** Add skeleton-based loading states to top-level dashboard routes: `/dashboard`, `/dashboard/policies`, `/dashboard/customers`, `/dashboard/renewals`, `/dashboard/reports`. | R-1, P-1 | New: 5+ `loading.tsx` files | 3h | ⬜ |
| 8.5 | **Pause `onSnapshot` listeners when tab hidden.** Use `document.visibilityState` to pause/resume Firestore listeners when user switches tabs.  | P-5 | `lib/hooks/use-firestore.ts` | 1h | ⬜ |
| 8.6 | **Add Cloud Function batch chunking.** `autoArchiveExpiredPolicies` may exceed Firestore's 500-write batch limit. Chunk into batches of 500. | H6 | `functions/src/index.ts` | 1h | ⬜ |
| 8.7 | **Add idempotency to `autoMarkAbsent`.** Check if attendance record already exists for user+date before creating absent record. Prevents duplicates on function retry. | H5 | `functions/src/index.ts` | 1h | ⬜ |

---

## Phase 9: Testing Coverage 🟡

> **Priority:** Close testing gaps to prevent regressions.

| # | Task | Source | Files | Effort | Status |
|---|------|--------|-------|--------|--------|
| 9.1 | **Add Firestore rules tests using Firebase Emulator.** Test all collection read/write rules for all 3 roles. Catch rule regressions before deployment. Config already exists: `vitest.emulator.config.ts`. | H2 | `tests/security/firestore-rules.test.ts` | 6h | ⬜ |
| 9.2 | **Add service-layer unit tests.** Test PolicyService, CustomerService, RenewalService, PremiumService business logic. Mock Firestore SDK. | M6 | New: `tests/services/*.test.ts` | 8h | ⬜ |
| 9.3 | **Add component tests for key UI components.** Test `PolicyForm`, `CustomerForm`, `Sidebar`, `Navbar`, `GlobalSearch` with React Testing Library. | — | New: `tests/components/*.test.ts` | 8h | ⬜ |
| 9.4 | **Add hook tests.** Test `useFirestoreCollection`, `useAuth`, `useDashboard*` hooks with `@testing-library/react-hooks`. | — | New: `tests/hooks/*.test.ts` | 4h | ⬜ |
| 9.5 | **Add Cloud Functions tests.** Test `autoMarkAbsent` and `autoArchiveExpiredPolicies` with Firebase Emulator. | — | New: `tests/functions/*.test.ts` | 4h | ⬜ |
| 9.6 | **Add E2E tests for critical flows.** Using Playwright: login → create customer → add policy → record premium → verify dashboard stats. | — | New: `e2e/*.spec.ts`, `playwright.config.ts` | 8h | ⬜ |
| 9.7 | **Set up test coverage target.** Configure Vitest coverage reporting, set threshold at 70% for `lib/` and `components/`. Add to CI pipeline. | — | `vitest.config.ts` | 1h | ⬜ |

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
