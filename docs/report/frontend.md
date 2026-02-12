# Frontend Code Review Report

**Project:** BP & AF Insurance Broker — Operations Management Platform  
**Review Date:** February 13, 2026  
**Reviewer:** Senior Frontend Developer & UI/UX Designer  
**Stack:** Next.js 16.1.6 · React 19 · TypeScript 5 · Tailwind CSS 4 · Firebase · SWR · Framer Motion · shadcn/ui

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture & Project Structure](#2-architecture--project-structure)
3. [Tech Stack Assessment](#3-tech-stack-assessment)
4. [Routing & Page Organization](#4-routing--page-organization)
5. [Component Architecture](#5-component-architecture)
6. [State Management & Data Fetching](#6-state-management--data-fetching)
7. [UI/UX & Design System](#7-uiux--design-system)
8. [Performance Optimization](#8-performance-optimization)
9. [Security](#9-security)
10. [Error Handling & Resilience](#10-error-handling--resilience)
11. [Accessibility (a11y)](#11-accessibility-a11y)
12. [Testing](#12-testing)
13. [Code Quality & Maintainability](#13-code-quality--maintainability)
14. [Deployment & DevOps](#14-deployment--devops)
15. [Issues & Recommendations Summary](#15-issues--recommendations-summary)
16. [Scorecard](#16-scorecard)

---

## 1. Executive Summary

This is a **well-structured, production-grade** insurance operations management platform built on the latest Next.js 16 / React 19 stack. The codebase demonstrates strong engineering fundamentals — clean separation of concerns, consistent naming conventions, comprehensive type safety, and good use of modern tooling.

### Strengths
- Clean App Router architecture with proper layouts, error boundaries, and not-found pages at every level
- Robust authentication with session timeout, auto-logout, and activity-based extension
- Well-designed service layer with abstract `BaseFirestoreService` for consistent CRUD operations
- Real-time data via Firestore `onSnapshot` hooks alongside SWR for polling-based data
- Comprehensive role-based permission system (admin / manager / employee)
- Proper lazy-loading of heavy chart components via `next/dynamic`
- Dark theme with a cohesive, branded color palette (#EEAE9D accent on #161616 background)
- Production security: CORS, rate limiter, security headers, audit logging, forbidden access logging
- Solid test infrastructure with Vitest, React Testing Library, and integration tests

### Key Concerns
- Heavy use of hardcoded color values (e.g., `bg-[#161616]`, `text-[#EEAE9D]`) instead of semantic CSS variables
- Several large components (900+ LOC in `policy-form.tsx`) that need decomposition
- Missing `loading.tsx` route segment files for instant loading states
- No middleware for auth/RBAC — guard logic lives in client components only
- Accessibility gaps: missing ARIA labels, skip-nav links, and focus management
- In-memory rate limiter resets per serverless cold start — not suitable for production

---

## 2. Architecture & Project Structure

### Directory Layout

```
app/                    # Next.js App Router pages
  api/                  # API routes (search, users, vision)
  dashboard/            # Protected dashboard with 15+ sub-modules
  login/                # Public login page
components/
  global/               # Shared layout components (sidebar, navbar, breadcrumbs, search)
  layouts/              # Dashboard layout wrapper
  policies/             # Feature-specific components
  customers/
  premiums/
  ...
  ui/                   # shadcn/ui primitives (26 components)
lib/
  context/              # React context (auth)
  firebase/             # Firebase config + services (19 services)
  hooks/                # Custom hooks (14 hooks)
  security/             # Rate limiter, CORS, headers, forbidden logger
  services/             # Non-Firebase services (email)
  types/                # TypeScript type definitions
  utils/                # Utility functions (animations, export, pdf, etc.)
  validations/          # Zod schemas (10 modules)
tests/                  # Vitest test suites
docs/                   # Documentation
```

### Assessment

| Criterion | Rating | Notes |
|-----------|--------|-------|
| Separation of concerns | ★★★★★ | Clean split between pages, components, services, hooks, types |
| Feature organization | ★★★★☆ | Feature components colocated well; could benefit from feature-level barrel exports |
| Naming conventions | ★★★★★ | Consistent kebab-case files, PascalCase components, camelCase functions |
| Scalability | ★★★★☆ | Good for 15+ modules; consider feature folders with colocated tests for 30+ |

### Recommendations
1. **Colocate tests with features** — move component tests alongside their components (e.g., `components/policies/__tests__/`)
2. **Add barrel exports** — each feature folder should have an `index.ts` re-exporting public components
3. **Consider a `middleware.ts`** — centralize auth and RBAC checks at the edge instead of client-side guards

---

## 3. Tech Stack Assessment

| Technology | Version | Purpose | Verdict |
|-----------|---------|---------|---------|
| Next.js | 16.1.6 | Framework | ✅ Latest — cutting edge |
| React | 19.2.3 | UI Library | ✅ Latest with concurrent features |
| TypeScript | ^5 | Type safety | ✅ Strict mode enabled |
| Tailwind CSS | ^4 | Styling | ✅ v4 with OKLCH color format |
| Firebase | ^12.9.0 | Backend-as-a-Service | ✅ Auth, Firestore, Storage |
| SWR | ^2.4.0 | Data fetching | ✅ Good fit with Firebase — polling + dedup |
| Framer Motion | ^12.34.0 | Animations | ✅ Used consistently across pages |
| shadcn/ui | new-york | Component library | ✅ 26 primitives installed |
| Zod | ^4.3.6 | Schema validation | ✅ Validated forms with react-hook-form |
| Recharts | ^3.7.0 | Charts | ✅ Lazy-loaded correctly |
| react-hook-form | ^7.71.1 | Form management | ✅ With zodResolver |
| Vitest | ^4.0.18 | Testing | ✅ Fast, modern test runner |

### Potential Concerns
- **`nodemailer`** is a server-side package — ensure it's only imported in API routes / server components to avoid bundle bloat
- **`xlsx`** (SheetJS) is dynamically imported in `export-report.ts` — ✅ correctly done
- **`papaparse`** — verify tree-shaking; full bundle is ~50KB

---

## 4. Routing & Page Organization

### Route Structure

```
/                      → Redirect to /dashboard or /login
/login                 → Login page (public)
/dashboard             → Main dashboard (protected)
/dashboard/customers   → Customer list
/dashboard/customers/[id] → Customer detail
/dashboard/policies    → Policy list
/dashboard/policies/[id]  → Policy detail
/dashboard/policies/expiry → Expiry view
/dashboard/policies/weekly → Weekly view
/dashboard/renewals    → Renewal list + [id]
/dashboard/premiums    → Premium list + [id]
/dashboard/commissions → Commission management
/dashboard/attendance  → Attendance + [id]
/dashboard/documents   → Document management
/dashboard/notifications → Notifications
/dashboard/campaigns   → Campaign management
/dashboard/reports     → Reports & analytics
/dashboard/audit-logs  → Audit log viewer
/dashboard/archives    → Archived records
/dashboard/users       → User management (admin)
/dashboard/settings    → App settings
/dashboard/profile     → User profile
```

### What's Done Well
- ✅ Root `layout.tsx` wraps all providers (Theme → Auth → SWR → Tooltip → Toaster)
- ✅ Dashboard layout wraps sidebar + navbar + breadcrumbs
- ✅ `error.tsx` at both root and dashboard levels
- ✅ `not-found.tsx` at both root and dashboard levels
- ✅ `global-error.tsx` for catastrophic failures
- ✅ Dynamic segments `[id]` for detail pages

### Issues

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| R-1 | Medium | **No `loading.tsx` files** — pages show no instant loading skeleton while JS bundles download | Add `loading.tsx` segment files to dashboard sub-routes for instant loading UX |
| R-2 | High | **No `middleware.ts`** — auth guard is client-side only in `DashboardLayout` | Add Next.js middleware to redirect unauthenticated/unauthorized users at the edge |
| R-3 | Low | Root page is fully client-side just to redirect | Consider using `middleware.ts` or `redirect()` in a server component instead |

---

## 5. Component Architecture

### Patterns Used

| Pattern | Implementation | Quality |
|---------|---------------|---------|
| Compound components | shadcn/ui `Card`, `Dialog`, `Form`, etc. | ✅ Excellent |
| Container/Presentational | Dashboard hooks + page component | ✅ Good |
| Render props / slots | `EmptyState` with icon + action callback | ✅ Clean |
| Error boundaries | Class-based `ErrorBoundary` with fallback prop | ✅ Proper |
| Lazy loading | `next/dynamic` for charts | ✅ Correct `ssr: false` |
| Provider pattern | Auth → SWR → Theme → Tooltip wrappers | ✅ Good ordering |

### Component Size Audit

| Component | Lines | Verdict |
|-----------|-------|---------|
| `policy-form.tsx` | 901 | ⚠️ **Too large** — break into sub-components |
| `sidebar.tsx` | 352 | ⚠️ Could extract `SidebarMenuItem` and `SidebarMenuGroup` |
| `customer-form.tsx` | 433 | ⚠️ Moderate — extract form field groups |
| `search.tsx` | 264 | ✅ Acceptable |
| `dashboard/page.tsx` | 478 | ⚠️ Extract stat cards, activity feed, quick actions into sub-components |
| `login/page.tsx` | 327 | ⚠️ Extract forgot-password dialog, demo-credentials section |
| `navbar.tsx` | 177 | ✅ Good |
| `breadcrumbs.tsx` | 109 | ✅ Good |
| `empty-state.tsx` | ~45 | ✅ Excellent — small, focused |
| `error-boundary.tsx` | ~75 | ✅ Excellent |

### Recommendations
1. **Decompose `policy-form.tsx`** — extract: `PolicyUploadTab`, `PolicyManualTab`, `CustomerSearchField`, `PolicyFormActions` — each as a focused sub-component
2. **Extract sidebar menu items** into a `SidebarMenuGroup` component with collapsible logic
3. **Dashboard page** — extract `StatCardGrid`, `RecentActivityFeed`, `QuickActionsBar`, `UpcomingRenewalsWidget`
4. **Login page** — extract `ForgotPasswordDialog` and `DemoCredentialsPicker`

---

## 6. State Management & Data Fetching

### Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│  React      │────►│  SWR Hooks   │────►│  Firebase        │
│  Components │     │  (polling)   │     │  Services        │
│             │◄────│              │◄────│  (Firestore SDK) │
└─────────────┘     └──────────────┘     └─────────────────┘
       │                                         ▲
       │            ┌──────────────┐              │
       └───────────►│  Firestore   │──────────────┘
                    │  onSnapshot  │  (real-time)
                    │  hooks       │
                    └──────────────┘
```

### What's Done Well
- ✅ **Dual data strategy** — SWR for dashboard stats (polling 30-60s intervals), `onSnapshot` for real-time collections
- ✅ **SWR Provider** with smart error retry, exponential backoff, and `isPaused` when unauthenticated
- ✅ **BaseFirestoreService** — abstract class provides `getById`, `getAll`, `create`, `update`, `delete`, `subscribe`, pagination
- ✅ **Auth context** with session timeout, activity monitoring, and countdown warning
- ✅ **Deduping** — SWR `dedupingInterval` prevents redundant fetches

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| S-1 | Medium | **No global loading state** for initial Firebase auth resolution | Consider adding a splash screen or skeleton at app level during `loading: true` |
| S-2 | Low | `useFirestoreCollection` recreates query on every render if `filters` array is not memoized | Document that callers must `useMemo` their filter arrays, or memoize internally via JSON key comparison |
| S-3 | Medium | `useDashboardStats` calls `dashboardService.getStats()` which may aggregate multiple Firestore reads — no caching strategy for expensive aggregations | Consider a server-side aggregation via Cloud Functions writing to a `stats` collection |
| S-4 | Low | `useMediaQuery` defaults to `false` on server causing hydration mismatch if layout depends on it | Use `useEffect` with layout-shift mitigation or CSS media queries instead for layout changes |

---

## 7. UI/UX & Design System

### Color Palette

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| Background | `oklch(1 0 0)` | `#161616` | App background |
| Foreground | `oklch(0.145 0 0)` | `#F5F4F4` | Primary text |
| Primary | `oklch(0.205 0 0)` | `#EEAE9D` | CTAs, accent — warm salmon |
| Muted | `oklch(0.97 0 0)` | `#2a2a2a` | Subtle backgrounds |
| Muted FG | `oklch(0.556 0 0)` | `#5D5D5D` | Secondary text |
| Card | `oklch(1 0 0)` | `#1e1e1e` | Card surfaces |
| Destructive | `oklch(0.577...)` | `oklch(0.704...)` | Error/delete actions |

### What's Done Well
- ✅ Custom dark theme with branded warm accent (`#EEAE9D`)
- ✅ Dual font system: Quicksand (body) + Cabin (headings) — imported via `next/font/google`
- ✅ Design tokens via CSS custom properties
- ✅ Custom scrollbar styling
- ✅ `safe-area-inset` padding for mobile notch compatibility
- ✅ `themeColor` meta set for mobile browsers
- ✅ Smooth transitions with Framer Motion variants (consistent across pages)

### Issues

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| D-1 | High | **Hardcoded colors everywhere** — `bg-[#161616]`, `text-[#EEAE9D]`, `text-[#5D5D5D]`, `bg-[#1a1a1a]`, `border-[#2a2a2a]` used instead of semantic tokens | Replace with `bg-background`, `text-primary`, `text-muted-foreground`, `bg-card`, `border-border` throughout |
| D-2 | Medium | `not-found.tsx` (root) uses hardcoded `bg-[#161616]` — breaks light theme | Use `bg-background` and `text-foreground` |
| D-3 | Medium | `global-error.tsx` uses hardcoded dark colors — breaks light theme | Same — use semantic tokens |
| D-4 | Low | The `EmptyState` action button is hardcoded to primary accent colors | Use themed variant: `variant="default"` or a custom semantic class |
| D-5 | Medium | `premium-chart.tsx` has all dark-theme hardcoded colors (`bg-[#1a1a1a]`, `stroke="#2a2a2a"`) | Pass chart colors from CSS variables or use a chart theme config |
| D-6 | Low | Light theme appears to be available but dark is default and most components are hardcoded for dark | Either remove `enableSystem` from `ThemeProvider` or fix all components for both themes |

### Typography

- **Quicksand** — Primary body font. Rounded, friendly, good readability at body sizes.
- **Cabin** — Heading/accent font. Used for `.font-cabin` class on headings.
- Observation: Good font pairing. Both are Google Fonts loaded with `next/font` — zero layout shift.

### Spacing & Layout
- Consistent use of Tailwind spacing scale
- Responsive grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` for stat cards
- Main content padding: `p-4 md:p-6` — appropriate escalation
- Sidebar width: 250px expanded, 60px collapsed — animated with Framer Motion

---

## 8. Performance Optimization

### What's Done Well

| Optimization | Implementation | Impact |
|-------------|---------------|--------|
| Code splitting | Charts lazy-loaded via `next/dynamic` + `ssr: false` | ✅ Major — Recharts (~200KB) deferred |
| Font optimization | `next/font/google` with variable fonts | ✅ Zero layout shift, preloaded |
| Image optimization | `next/image` configured with AVIF + WebP | ✅ Automatic compression |
| Static asset caching | `Cache-Control: immutable` for `_next/static` | ✅ Aggressive caching |
| API no-cache | `Cache-Control: no-store` for `/api/*` | ✅ Fresh data |
| SWR deduping | `dedupingInterval: 5000` globally | ✅ Prevents duplicate requests |
| Dynamic XLSX import | `await import("xlsx")` in export function | ✅ ~300KB deferred |
| Turbopack | Enabled in `next.config.ts` | ✅ Faster dev builds |
| `reactStrictMode` | Enabled | ✅ Catches issues early |

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| P-1 | Medium | **No `loading.tsx` segments** — users see nothing during route transitions | Add skeleton-based `loading.tsx` to key routes |
| P-2 | Medium | **All dashboard pages are `"use client"`** — no server components leveraged for initial data | Consider server components with Suspense for initial page loads |
| P-3 | Low | `framer-motion` (~60KB) imported on every page via layout | Consider replacing simple opacity/translate animations with CSS transitions, keep framer only for complex animations |
| P-4 | Low | `lucide-react` tree-shakes well but 40+ icons imported across files | Verify bundle analysis — consider icon sprites for frequently repeated icons |
| P-5 | Medium | `useFirestoreCollection` opens persistent `onSnapshot` listeners — no cleanup when component unmounts during tab idle | Listeners clean up on unmount ✅, but consider pausing when tab is hidden via `document.visibilityState` |

---

## 9. Security

### What's Done Well

| Feature | Implementation | Assessment |
|---------|---------------|-----------|
| Session timeout | 30-min configurable, activity-based extension, countdown warning | ✅ Excellent |
| CORS | Whitelist-based origin checking | ✅ Good |
| Security headers | X-Frame-Options, HSTS, CSP, XSS protection | ✅ Comprehensive |
| Rate limiter | Sliding-window per IP | ⚠️ In-memory — resets per cold start |
| Audit logging | Login/logout, CRUD, forbidden access, IP blocks | ✅ Thorough |
| Forbidden logger | Logs unauthorized access attempts to Firestore | ✅ Good |
| `poweredByHeader: false` | Hides Next.js fingerprint | ✅ Good |
| Firestore rules | Security rules file exists with indexes | ✅ Good |
| Demo credentials | Exposed in login page | ⚠️ Must be removed for production |

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| SEC-1 | **Critical** | **Demo credentials** (`admin@bpaf.in / Admin@123`) are hardcoded in `login/page.tsx` | Remove or guard behind `NODE_ENV === 'development'` |
| SEC-2 | High | **No Next.js middleware** — all auth checks are client-side | Add `middleware.ts` to protect `/dashboard/*` and API routes at the edge |
| SEC-3 | High | **In-memory rate limiter** resets on every serverless cold start | Use Vercel KV, Upstash Redis, or Firestore-based rate limiting |
| SEC-4 | Medium | No CSRF protection on API routes | Add CSRF token validation for state-changing API endpoints |
| SEC-5 | Medium | Firebase Admin SDK credentials JSON file in repo root | Ensure it's in `.gitignore` — verify it's not committed |
| SEC-6 | Low | `console.error` in production for error boundaries | Replace with a structured error reporting service (Sentry, etc.) |

---

## 10. Error Handling & Resilience

### What's Done Well
- ✅ **Multi-level error boundaries**: `global-error.tsx` → dashboard `error.tsx` → component-level `<ErrorBoundary>`
- ✅ **`friendlyError()` utility** — maps Firestore/network errors to user-friendly messages
- ✅ **SWR error retry** with exponential backoff, skips on permission errors
- ✅ **`isPaused`** on SWR when unauthenticated — prevents "client offline" errors
- ✅ **Graceful degradation** — fallback UI shows retry buttons
- ✅ **Dev-only error details** in error boundary

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| E-1 | Medium | No error reporting service (Sentry, LogRocket, etc.) | Add production error tracking |
| E-2 | Low | `console.error` used for error logging | Centralize logging behind an abstraction |
| E-3 | Low | `global-error.tsx` uses inline HTML `<html><body>` — may conflict with root layout | This is correct per Next.js docs for `global-error.tsx`, but ensure styles are properly inlined |

---

## 11. Accessibility (a11y)

### What's Done Well
- ✅ shadcn/ui components built on Radix UI (inherently accessible with ARIA)
- ✅ `TooltipProvider` wrapping the app
- ✅ `suppressHydrationWarning` on `<html>` for theme (prevents hydration error, not an a11y issue)
- ✅ Semantic HTML in error pages and empty states

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| A-1 | High | **No skip navigation link** — keyboard users can't skip sidebar | Add `<a href="#main-content" className="sr-only focus:not-sr-only">Skip to content</a>` |
| A-2 | High | **Sidebar navigation** lacks `<nav>` landmark and `aria-label` | Wrap sidebar links in `<nav aria-label="Main navigation">` |
| A-3 | Medium | **Color contrast** — `#5D5D5D` on `#161616` has a ratio of ~3.2:1 (fails WCAG AA 4.5:1 for body text) | Lighten muted text to at least `#8a8a8a` for AA compliance |
| A-4 | Medium | **Loading states** not announced to screen readers | Add `aria-live="polite"` regions and `aria-busy` attributes |
| A-5 | Medium | **Modal dialogs** — verify focus trap and escape key handling (likely handled by Radix, but verify) | Test with screen readers |
| A-6 | Low | No `lang` region for INR currency formatting | Add `aria-label` with formatted currency for screen readers |
| A-7 | Low | Mobile menu likely missing `aria-expanded` state on toggle button | Add `aria-expanded={mobileMenuOpen}` |

---

## 12. Testing

### Infrastructure
- ✅ **Vitest** with React Testing Library and jsdom
- ✅ **Path aliases** configured in `vitest.config.ts`
- ✅ **Coverage** configured for `lib/`, `app/api/`, `components/`
- ✅ **Firestore rules** tested separately with `vitest.emulator.config.ts`

### Test Coverage

| Category | Files | Assessment |
|---------|-------|-----------|
| API routes | `search.test.ts`, `users-create.test.ts` | ✅ |
| Security | `rate-limiter.test.ts` | ✅ |
| Utils | `export-report.test.ts`, `policy.test.ts` | ✅ |
| Integration | `attendance-flow.test.ts`, `lock-enforcement.test.ts`, `policy-flow.test.ts`, `verification-popup.test.ts` | ✅ |
| Firestore rules | `firestore-rules.test.ts` | ✅ |
| Component unit tests | — | ❌ **Missing** |
| Hook unit tests | — | ❌ **Missing** |
| E2E tests | — | ❌ **Missing** |

### Recommendations
1. **Add component tests** for key UI components: `PolicyForm`, `CustomerForm`, `Sidebar`, `Navbar`, `GlobalSearch`
2. **Add hook tests** for `useFirestoreCollection`, `useAuth`, `useDashboard*`
3. **Add E2E tests** using Playwright or Cypress for critical flows: login → create customer → add policy → record premium
4. **Test coverage target**: aim for 70%+ across `lib/` and `components/`

---

## 13. Code Quality & Maintainability

### Strengths
- ✅ **TypeScript strict mode** enabled — no `any` abuse visible
- ✅ **Consistent code style** — comments, section separators (`// ---- Section ----`), JSDoc on hooks
- ✅ **Zod schemas** for all form validations — runtime type safety
- ✅ **Centralized permissions** — single `PERMISSIONS` matrix for RBAC
- ✅ **Abstract base class** for Firestore services — DRY CRUD operations
- ✅ **14 domain-specific hooks** — clean data access layer
- ✅ **10 Zod validation schemas** — covering all entities
- ✅ **Separate validation constants** (Indian states, policy types, insurers)
- ✅ **`friendlyError()`** abstraction for user-facing error messages

### Concerns

| # | Severity | Issue | Recommendation |
|---|----------|-------|----------------|
| C-1 | Medium | `policy-form.tsx` at 901 lines violates single-responsibility | Decompose into 4-5 smaller components |
| C-2 | Low | Login page has hardcoded demo credential objects | Move to env vars or a dev-only config |
| C-3 | Low | Some `useEffect` dependencies may be stale (e.g., `DashboardLayout` closes mobile on `isMobile` change but doesn't track pathname) | Review and add pathname to dependency arrays where needed |
| C-4 | Low | `navigator.platform` is deprecated | Use `navigator.userAgentData?.platform` with fallback |
| C-5 | Low | ESLint config is minimal — only Next.js core vitals + TypeScript | Add `eslint-plugin-jsx-a11y` for accessibility linting and `eslint-plugin-react-hooks` exhaustive deps |

---

## 14. Deployment & DevOps

### Current Setup
- ✅ **Vercel** deployment with `vercel.json` config
- ✅ Region set to `bom1` (Mumbai) — correct for Indian market
- ✅ `@vercel/analytics` included for performance monitoring
- ✅ Firebase hosting config exists (likely for Firestore rules deployment)
- ✅ Build and dev scripts defined
- ✅ Seed script for Firebase data

### Recommendations
1. **Add `vercel.json` rewrites** for clean URLs if needed
2. **Set up preview deployments** for PRs
3. **Add CI pipeline** — run `lint`, `type-check`, and `test` before deploy
4. **Add bundle analysis** — `@next/bundle-analyzer` to monitor JS bundle size
5. **Set up Sentry** or similar for production error tracking
6. **Add `robots.txt` and `sitemap.xml`** if public-facing

---

## 15. Issues & Recommendations Summary

### Priority Matrix

| Priority | ID | Category | Issue |
|----------|-----|----------|-------|
| 🔴 Critical | SEC-1 | Security | Remove hardcoded demo credentials from production |
| 🔴 Critical | SEC-2 | Security | Add Next.js middleware for auth/RBAC at the edge |
| 🟠 High | D-1 | Design | Replace all hardcoded colors with semantic tokens |
| 🟠 High | SEC-3 | Security | Replace in-memory rate limiter with persistent store |
| 🟠 High | A-1 | A11y | Add skip navigation link |
| 🟠 High | A-2 | A11y | Add semantic landmarks to sidebar |
| 🟠 High | A-3 | A11y | Fix color contrast for muted text |
| 🟡 Medium | R-1 | Routing | Add `loading.tsx` segment files |
| 🟡 Medium | P-2 | Performance | Leverage server components for initial data |
| 🟡 Medium | C-1 | Code quality | Decompose large components (policy-form, dashboard) |
| 🟡 Medium | E-1 | Resilience | Add production error tracking (Sentry) |
| 🟡 Medium | S-3 | Data | Server-side aggregation for dashboard stats |
| 🟢 Low | P-3 | Performance | Evaluate Framer Motion bundle impact |
| 🟢 Low | C-4 | Code quality | Replace deprecated `navigator.platform` |
| 🟢 Low | C-5 | Code quality | Enhance ESLint with a11y and hooks plugins |

### Quick Wins (< 1 day each)
1. Guard demo credentials behind `process.env.NODE_ENV !== "production"`
2. Replace hardcoded `bg-[#161616]` etc. with `bg-background` across ~10 files
3. Add `<nav aria-label="Main navigation">` to sidebar
4. Add skip-nav link in root layout
5. Add `loading.tsx` skeletons to top 5 dashboard routes
6. Add `eslint-plugin-jsx-a11y` to ESLint config

---

## 16. Scorecard

| Category | Score | Max | Notes |
|----------|-------|-----|-------|
| Architecture & Structure | 9 | 10 | Clean App Router usage, good service layer |
| Component Design | 7 | 10 | Some oversized components need decomposition |
| State Management | 8 | 10 | Dual SWR + Firestore realtime is smart |
| UI/UX & Design | 7 | 10 | Great dark theme; hardcoded colors hurt flexibility |
| Performance | 7 | 10 | Good lazy loading; missing `loading.tsx` and server components |
| Security | 6 | 10 | Good foundations but critical issues (demo creds, no middleware) |
| Accessibility | 5 | 10 | Radix helps but significant gaps remain |
| Error Handling | 8 | 10 | Multi-layer boundaries, friendly errors, good retry logic |
| Testing | 6 | 10 | Good infra but missing component & E2E tests |
| Code Quality | 8 | 10 | TypeScript strict, consistent patterns |
| DevOps & Deployment | 7 | 10 | Vercel + Firebase; needs CI and monitoring |
| **Overall** | **78** | **110** | **71% — Good foundation, needs security & a11y hardening** |

---

### Verdict

This is a **solid, well-engineered codebase** that demonstrates strong architectural thinking and modern React patterns. The dual data-fetching strategy (SWR + Firestore realtime), comprehensive permission system, and multi-layer error handling are particularly impressive for an internal business tool.

**Top 3 actions before going to production:**
1. Remove demo credentials and add Next.js middleware for auth
2. Fix hardcoded colors and accessibility gaps
3. Add component tests and production error tracking

The codebase is ~80% production-ready and requires approximately **2-3 sprints** of focused hardening to reach full production quality.

---

*Report generated by Senior Frontend Developer review — February 13, 2026*
