# Dashboard Production Readiness Audit

Last updated: 2026-03-13
Owner: Product Engineering
Status: In Progress

## Objective

Validate that every dashboard tab renders correct real data, updates in near real time, handles empty/error states correctly, and is production ready for admin, manager, and employee roles.

## Definition Of Done

A tab is production ready only when all conditions pass:

- Data source is live (Supabase/API), no placeholder or synthetic values.
- Initial load succeeds with valid auth and role.
- Empty state is intentional and user friendly.
- Error state is visible and recoverable.
- Data refresh behavior is defined and verified.
- CRUD actions update UI and persisted data correctly.
- Audit logs are written for critical actions.
- Role-based access is enforced in UI and backend.
- No runtime errors in browser console during normal flow.

## Real-Time Baseline

Current baseline in code:

- Collection hooks poll every 30 seconds by default via `useCollection` (from `use-supabase-query.ts`).
- Dashboard summary hooks use `useSWR` with 30-60 second refresh windows.
- Some detail widgets manually call mutate/invalidate after write actions.

Production target:

- Critical widgets (attendance state, notifications, audit feed): <= 30s visible refresh.
- Secondary widgets (counts, reports summaries): <= 60s visible refresh.
- Write operations should revalidate immediately for affected widgets.

## Dashboard Tabs Inventory

### Sidebar Tabs

- [ ] /dashboard
- [ ] /dashboard/customers
- [ ] /dashboard/policies
- [ ] /dashboard/renewals
- [ ] /dashboard/premiums
- [ ] /dashboard/attendance
- [ ] /dashboard/documents
- [ ] /dashboard/notifications
- [ ] /dashboard/campaigns
- [ ] /dashboard/reports
- [ ] /dashboard/audit-logs
- [ ] /dashboard/archives
- [ ] /dashboard/users
- [ ] /dashboard/settings

### Additional Dashboard Routes To Verify

- [ ] /dashboard/customers/credentials
- [ ] /dashboard/policies/expiry
- [ ] /dashboard/policies/weekly
- [ ] /dashboard/policies/[id]
- [ ] /dashboard/customers/[id]
- [ ] /dashboard/renewals/[id]
- [ ] /dashboard/premiums/[id]
- [ ] /dashboard/documents/[id]
- [ ] /dashboard/attendance/[id]
- [ ] /dashboard/commissions
- [ ] /dashboard/commissions/[id]
- [ ] /dashboard/profile

## Current Fixes Already Applied In This Session

- Audit Logs page now handles missing `details` safely (no filter/render crash).
- Audit Logs role guard now uses auth context role.
- Dashboard `Present Today` now includes `present`, `late`, and `half-day` statuses.
- Recent activity icon mapping updated for update actions.

## Per-Tab Validation Template

Use this checklist for each tab:

- [ ] Route loads without error for allowed role.
- [ ] Data count matches direct DB query for same filter/time window.
- [ ] Refresh occurs inside expected SLA (30s or 60s).
- [ ] Create action writes correct row and appears in UI.
- [ ] Update action persists and appears in UI.
- [ ] Delete/archive action persists and appears in UI.
- [ ] Audit log entry created for protected operation.
- [ ] Empty state text and CTA are correct.
- [ ] Error handling shown when API/DB fails.
- [ ] Mobile layout renders content without clipping.

## Data Integrity Checks

For each domain table, validate both values and joins:

- [ ] users
- [ ] customers
- [ ] policies
- [ ] renewals
- [ ] premiums
- [ ] commissions
- [ ] attendance
- [ ] early_checkout_requests
- [ ] notifications
- [ ] documents
- [ ] audit_logs
- [ ] system_config
- [ ] archives

## Security And Access Checks

- [ ] Role guards match sidebar visibility and route protection.
- [ ] Unauthorized role cannot query restricted data.
- [ ] RLS behavior verified for read and write on critical tables.
- [ ] Sensitive actions are logged in `audit_logs`.

## Performance Checks

- [ ] Dashboard first paint acceptable on production build.
- [ ] No repeated failed polling loops in console/network.
- [ ] Queries use limits/indexed filters where expected.
- [ ] Heavy pages support pagination and do not render unbounded rows.

## Test Execution Plan

### Automated

- [x] `npm run build` (pass)
- [x] `npm run lint` (completed with warnings, no blocking errors)
- [x] `npm run test` (184/184 tests passing)
- [ ] `npm run test:e2e` or Playwright critical flow (currently failing in customer create step)

### Manual Smoke

- [ ] Login as admin and validate all tabs.
- [ ] Login as manager and validate role-limited tabs.
- [ ] Login as employee and validate role-limited tabs.
- [ ] Perform one create/update/delete flow in each major module.

## Release Gates

Do not ship until all pass:

- [ ] No P0/P1 defects open for dashboard scope.
- [ ] No data mismatch defects between UI and DB checks.
- [ ] No authorization leak defects.
- [ ] E2E critical flow passes in production-like environment.
- [ ] Stakeholder sign-off for admin and manager workflows.

## Findings Log

### 2026-03-13

- Fixed: Audit Logs filter/render crash on missing `details`.
- Fixed: Audit Logs role guard source alignment.
- Fixed: Dashboard present count now includes late and half-day.
- Verified: No dashboard route appears to use mock or hardcoded dataset sources.
- Verified: Dashboard routes are primarily powered by Supabase via hooks/services.
- Fixed: Settings hooks now auto-refresh and revalidate on focus.
- Fixed: Archive status hooks now auto-refresh and revalidate on focus.
- Fixed: Document detail hook now auto-refreshes and revalidates on focus.
- Fixed: Attendance detail route now refreshes every 30s and revalidates on focus.
- Fixed: Policy count refresh cadence aligned with policy list cadence.
- Evidence: Playwright critical flow now executes against local app and authenticates successfully.
- Finding: Critical flow fails on customer creation verification; downstream tests are skipped due serial mode.

## Phase 2 Execution Evidence

Executed commands:

- `npx playwright install chromium` (success)
- `npx playwright test e2e/critical-flow.spec.ts`

Observed results:

- Login test: pass
- Customers page navigation/open-create-form test: pass
- Create customer test: fail (expected created customer confirmation not found)
- Remaining tests: not executed because suite is serial and stopped on failure

Current status:

- Critical-flow E2E suite is not yet release-ready.
- Dashboard production-readiness manual verification is partially complete via automation evidence but blocked at customer-create path.

## Static Audit Summary (Route-Level)

High confidence outcomes from route scan:

- Most listing pages use polling-backed hooks and are near real time (30-60s).
- Some detail/settings/archive paths do not auto-refresh and can become stale.

Primary stale-data risks to fix before production:

1. Settings hooks missing refresh interval can leave users with stale configuration.
2. Archive page sub-queries without refresh interval can show outdated state.
3. Document detail route may remain stale without periodic revalidation.
4. Attendance detail route lacks periodic revalidation.
5. Policy list count and list data can temporarily diverge due to mixed refresh windows.

## Priority Blockers (P0/P1)

- [x] P0: Add refresh interval and/or focus revalidation for settings data hooks.
- [x] P0: Add refresh interval for archive data hooks.
- [x] P1: Add refresh interval for document detail hook.
- [x] P1: Add refresh interval for attendance detail hook.
- [x] P1: Align policy count refresh cadence with policy list cadence.
- [ ] P0: Fix customer creation E2E flow (or product flow) so critical-flow suite can complete end-to-end.

## Lint Hardening Backlog (Pre-Release)

Lint currently reports warnings across dashboard pages and shared components.
These are not compile blockers, but should be cleaned before release for stability.

- [ ] Remove unused variables/imports on dashboard routes and shared components.
- [ ] Replace explicit `any` usage in dashboard pages with strict types.
- [ ] Resolve React hook dependency warnings (`exhaustive-deps`).
- [ ] Replace raw `img` tags with optimized image usage where required.
- [ ] Resolve setState-in-effect warnings in affected components.

## Next Execution Step

Run a full tab-by-tab audit and mark each checklist item pass/fail with evidence (query snapshots, API responses, and UI screenshots).