# Permissions Audit Report — PERMISSIONS.md vs. Codebase

**Project:** BP & AF Insurance Broker Portal  
**Audit Date:** February 16, 2026  
**Auditor:** Senior Full-Stack Developer  
**Scope:** Full codebase audit against `docs/PERMISSIONS.md` — Firestore rules, UI guards, API routes, Cloud Functions, Storage rules, `lib/permissions.ts`  
**Methodology:** Line-by-line comparison of every documented permission against actual code behavior

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Critical Findings](#2-critical-findings)
3. [Firestore Rules vs. Documentation](#3-firestore-rules-vs-documentation)
4. [UI Permission Guards — Per Module](#4-ui-permission-guards--per-module)
5. [API Route Security Gaps](#5-api-route-security-gaps)
6. [Cloud Functions Review](#6-cloud-functions-review)
7. [Storage Rules vs. Documentation](#7-storage-rules-vs-documentation)
8. [`lib/permissions.ts` Matrix Mismatches](#8-libpermissionsts-matrix-mismatches)
9. [PERMISSIONS.md Internal Contradictions](#9-permissionsmd-internal-contradictions)
10. [Missing Features Documented but Not Implemented](#10-missing-features-documented-but-not-implemented)
11. [Undocumented Features in Code](#11-undocumented-features-in-code)
12. [Full Findings Table](#12-full-findings-table)
13. [Recommendations — Prioritized](#13-recommendations--prioritized)

---

## 1. Executive Summary

The audit identified **47 findings** across the entire codebase when compared against PERMISSIONS.md. The system has a **strong security foundation** — Firestore rules, page-level guards, and sidebar filtering all work correctly for the common cases. However, there are significant gaps in **defense-in-depth**, **documentation accuracy**, and **missing UI features** that PERMISSIONS.md claims exist.

### Severity Distribution

| Severity | Count | Description |
|----------|-------|-------------|
| **CRITICAL** | 1 | Broken page rendering — campaigns table/list entirely missing |
| **HIGH** | 4 | Employee Edit button triggers Firestore rejection, no rate limit on login, client-side role trust on reload, Firestore rules stricter than documented |
| **MEDIUM** | 16 | Missing Export/Delete buttons, unguarded components, API gaps, documentation mismatches |
| **LOW** | 14 | Defense-in-depth gaps (mitigated by outer guards), cosmetic issues, minor doc errors |
| **INFO** | 6 | Dead code, informational notes |
| **DOC-ONLY** | 6 | PERMISSIONS.md internal contradictions requiring doc updates only |

### Key Metrics

| Metric | Value |
|--------|-------|
| Modules audited | 17 (all dashboard modules + API + Functions + Storage) |
| Firestore collections audited | 23 (all) |
| API routes audited | 6 (all) |
| Cloud Functions audited | 6 (all) |
| Sidebar links correct | 15/15 (100%) |
| Page-level guards correct | 7/7 (100%) |
| Firestore rules matching docs | 19/23 (83%) |
| `permissions.ts` entries matching | 27/39 (69%) |

---

## 2. Critical Findings

### CRIT-01: Campaigns Page — Table/List/Filters Entirely Missing

| Field | Detail |
|-------|--------|
| **File** | `app/dashboard/campaigns/page.tsx` |
| **PERMISSIONS.md** | Admin & Manager can View, Create, Edit, Delete, Export campaigns |
| **Actual Code** | The page renders a header with "New Campaign" button and an edit dialog, but the **data table, stats cards, filters, and list view are missing** from the JSX. Variables like `handleDelete`, `editCampaign`, filter state, and the `Trash2` import are defined but unused — the rendering block appears to have been accidentally removed or commented out. |
| **Impact** | Admins and managers cannot view, filter, or interact with existing campaigns. The page is functionally broken. |

### HIGH-01: Employee Policy Edit Button → Firestore Rejection

| Field | Detail |
|-------|--------|
| **File** | `app/dashboard/policies/[id]/page.tsx` line ~184 |
| **PERMISSIONS.md** | §1/§4.3: Employee can "Edit if unlocked" · §3.6: `update: isAdminOrManager()` |
| **Actual Code** | The policy detail page shows an Edit button when `isAssigned && !policy.lockedForEmployee` — employees see it, click it, fill the form, and then get a Firestore permission denied error on save. The Firestore rule only allows admin/manager updates. |
| **Impact** | Employee experiences a hard error after investing time filling out an edit form. Either the rule needs updating to allow employee edits with lock checking, or the UI Edit button must be hidden for employees and PERMISSIONS.md §1/§4.3 corrected. |

### HIGH-02: No Rate Limiting on Login Endpoint

| Field | Detail |
|-------|--------|
| **File** | `app/api/auth/login/route.ts` |
| **PERMISSIONS.md** | Not documented (API rate limits not covered) |
| **Actual Code** | Login endpoint has **no `rateLimit()` call**. All other state-changing endpoints (`/api/users/create`: 5/min, `/api/search`: 30/min, `/api/vision`: 10/min) have rate limiting. |
| **Impact** | Unlimited brute-force credential stuffing is possible via repeated Firebase Auth + login API calls. |

### HIGH-03: Firestore Rules Stricter Than Documented (Premiums + Commissions Read)

| Field | Detail |
|-------|--------|
| **Firestore rules** | `premiums` read: `isAdminOrManager()` · `commissions` read: `isAdminOrManager()` |
| **PERMISSIONS.md §3.8/§3.9** | Says read is `isAuthenticated()` for both |
| **Impact** | Documentation overstates access. Employees are blocked at the Firestore level from reading these collections, which is consistent with the page guards but contradicts §3. Developers relying on §3 as the source of truth would write incorrect code. |

### HIGH-04: Client-Side Role Trust on Reload

| Field | Detail |
|-------|--------|
| **File** | `lib/context/auth-context.tsx` lines 152-187 |
| **Actual Code** | On page reload, user role is fetched client-side from Firestore using the client SDK. Unlike login (which uses Admin SDK server-side), this path is trust-on-first-read. The UI role controls what buttons/pages are shown. |
| **Mitigation** | Firestore security rules still enforce actual write permissions server-side, so this is a UI bypass risk only. |

---

## 3. Firestore Rules vs. Documentation

### Discrepancies

| # | Collection | Operation | PERMISSIONS.md §3 Says | Actual Rule | Severity |
|---|-----------|-----------|----------------------|-------------|----------|
| 1 | **policies** | Read | `isAuthenticated()` (filtered in UI) | `isAdminOrManager() \|\| (isActiveUser() && resource.data.assigned_to == request.auth.uid)` | **Medium** — rules are stricter than documented (employee scoped server-side) |
| 2 | **premiums** | Read | `isAuthenticated()` | `isAdminOrManager()` — employees fully blocked | **High** — doc says any auth user can read |
| 3 | **commissions** | Read | `isAuthenticated()` | `isAdminOrManager()` — employees fully blocked | **High** — same as premiums |
| 4 | **notifications** | Read | `isAuthenticated()` | `isAdmin() \|\| (isAuthenticated() && resource.data.user_id == request.auth.uid)` — admin or owner only | **Medium** — rules restrict managers from reading all notifications |
| 5 | **notifications** | Delete | `isAdmin \|\| owner` | Adds `isActiveUser()` check — deactivated users can't delete | **Low** — subtly stricter |
| 6 | **premiums** | Update | `isAdminOrManager + amount>0` always | Amount validated only when `amount` field is changed | **Low** — rule is better; doc imprecise |

### Matching Rules (19/23)

All other collections (`users`, `branches`, `roles`, `system_config`, `customers`, `renewals`, `commission_rules`, `attendance`, `early_checkout_requests`, `documents`, `campaigns`, `audit_logs`, `weekly_aggregations`, `company_templates`, `holidays`, `counters`, `daily_reminders`, `employee_daily_stats`, `policy_verification_log`) — **match PERMISSIONS.md §3**.

### Structural Issues

| Check | Result |
|-------|--------|
| Catch-all deny rule | **Missing** — comment at line 573 says "DENY EVERYTHING ELSE" but no actual rule. Firestore defaults to deny, but explicit rule is best practice. |
| Collections in rules not in docs | None |
| Collections in docs not in rules | None |
| `daily_aggregations` collection | Written by Cloud Function but has **no Firestore rule** and is **not documented** in §3 |
| `archived_audit_logs` collection | Written by Cloud Function but has **no Firestore rule** and is **not documented** in §3 |

---

## 4. UI Permission Guards — Per Module

### 4.1 Dashboard Home

| Element | PERMISSIONS.md | Code | Status |
|---------|---------------|------|--------|
| Team stats row | Admin + Manager | `isAdminOrManager` guard | **OK** |
| Quick Actions (Record Premium, Reports, Audit Logs) | Admin + Manager | Guarded by `isAdmin` check | **OK** |
| "Premium Collected" stat card | Should be hidden from employees | Shown to ALL roles — links to `/dashboard/premiums` (blocked by page guard) | **MISMATCH** — employees see premium data and a dead-end link |

### 4.2 Sidebar

All 15 sidebar links correctly filtered by role. **No issues.**

### 4.3 Page Guards

| Page | Required | Implemented | Status |
|------|----------|-------------|--------|
| Premiums | admin + manager | `isAdminOrManager` | **OK** |
| Commissions | admin + manager | `isAdminOrManager` | **OK** |
| Campaigns | admin + manager | `isAdminOrManager` | **OK** |
| Reports | admin + manager | `isAdminOrManager` | **OK** |
| Audit Logs | admin + manager | `isAdminOrManager` | **OK** |
| Users | admin only | `role !== "admin"` | **OK** |
| Settings | admin only | `role !== "admin"` | **OK** |

### 4.4 Customers

| Issue | Detail | Severity |
|-------|--------|----------|
| Employee can't create customers | PERMISSIONS.md §1 says Employee can "Create" customers. Employee gets `<CustomerLookup />` component which has **no create/add button**. Firestore allows it (`isActiveUser()`). | **Medium** |

### 4.5 Policies

| Issue | Detail | Severity |
|-------|--------|----------|
| No Delete button for any role | PERMISSIONS.md says admin can delete policies. No delete button exists on list or detail page. Firestore rule (`isAdmin()`) exists but is unreachable from UI. | **Medium** |
| Employee Edit → Firestore rejection | See HIGH-01 above | **High** |
| `user.uid` vs `user.id` mismatch | Policy list uses `user.uid` for filtering, `usePolicies` hook uses `user.id` for Firestore query. If these differ, employees see zero or wrong policies. | **Medium** |

### 4.6 Renewals

| Issue | Detail | Severity |
|-------|--------|----------|
| WhatsApp button visible to employees (list page) | Desktop table and mobile cards show the WhatsApp button to ALL roles. The `markContacted` write is guarded, but employees can still trigger outbound WhatsApp links. Detail page correctly hides it. | **Medium** |
| Status dialog opens for employees | Clicking a row opens `StatusUpdateDialog` for all roles. Save button is disabled and a message appears, but the form UI is misleading. | **Low** |
| No Export button | PERMISSIONS.md says admin/manager can Export renewals. No export functionality exists. | **Medium** |
| No Delete button | PERMISSIONS.md says admin can Delete renewals. No delete button in UI. Firestore rule exists. | **Medium** |

### 4.7 Premiums

| Issue | Detail | Severity |
|-------|--------|----------|
| No Export button | Documented as available for admin/manager. Not implemented. | **Medium** |
| No Delete button | Admin should be able to delete. Not implemented. | **Medium** |
| `PremiumStatusDialog` — no role guard | No `canUpdate` check in component. Protected by page guard + Firestore rules. | **Low** |
| `PremiumQuickActions` — no role guard | Same defense-in-depth gap. | **Low** |

### 4.8 Commissions

| Issue | Detail | Severity |
|-------|--------|----------|
| No Export button | Documented. Not implemented. | **Medium** |
| No Delete button for records | Admin should be able to delete. Not implemented. | **Medium** |
| `CommissionStatusDialog` — no role guard | No component-level guard. Protected by outer layers. | **Low** |
| `CommissionQuickActions` — no role guard | Same pattern. | **Low** |

### 4.9 Campaigns

| Issue | Detail | Severity |
|-------|--------|----------|
| **Page table/list missing** | See CRIT-01 above. | **Critical** |
| `handleDelete` not admin-only | Delete function runs for any admin/manager, but Firestore only allows admin. Manager gets Firestore error. | **Low** |
| No Export button | Documented. Not implemented. | **Medium** |

### 4.10 Attendance

| Issue | Detail | Severity |
|-------|--------|----------|
| No Delete button | Admin should be able to delete attendance records. Not implemented. | **Medium** |

### 4.11 Documents

| Issue | Detail | Severity |
|-------|--------|----------|
| No Edit UI | PERMISSIONS.md says admin/manager can edit docs. No edit form or button exists. Firestore allows `isAdminOrManager()` updates. | **Medium** |

### 4.12 Archives

| Issue | Detail | Severity |
|-------|--------|----------|
| No Export button | Documented for admin/manager. Not implemented. | **Medium** |
| `isAdmin` prop misnamed | Prop is `isAdmin={dbUser?.role === "admin" \|\| dbUser?.role === "manager"}` — name should be `isAdminOrManager`. Value is correct. | **Low** |

### 4.13 Notifications, Profile, Users, Settings

**No discrepancies found.** All guards match PERMISSIONS.md.

---

## 5. API Route Security Gaps

PERMISSIONS.md does not document API route-level security. All findings below are undocumented gaps.

| # | Route | Issue | Severity |
|---|-------|-------|----------|
| 1 | `/api/auth/login` | **No rate limiting.** Only state-changing endpoint without it. | **High** |
| 2 | `/api/auth/login` | **No CSRF protection.** Other POST endpoints have it. | **Low** |
| 3 | `/api/auth/login` | Session cookie stores raw ID token (1hr expiry) with 5-day `maxAge`. | **Info** |
| 4 | `/api/auth/login` | IP address logged via spoofable `x-forwarded-for` header. | **Info** |
| 5 | `/api/auth/logout` | No auth verification — any request clears the cookie. No rate limit. | **Low** |
| 6 | `/api/health` | Exposes `NODE_ENV` to unauthenticated callers. | **Info** |
| 7 | `/api/search` | Response includes `userId` (Firebase UID) — unnecessary data exposure. | **Medium** |
| 8 | `/api/search` | Employee scoping uses custom claims (`decodedToken.role`), subject to sync delay. | **Medium** |
| 9 | `/api/search` | Fallback scan reads up to 200 docs/collection — potential cost abuse at 30 req/min. | **Low** |
| 10 | `/api/users/create` | Role check uses custom claims — same sync delay risk. | **Medium** |
| 11 | `/api/users/create` | **No audit log** on user creation (a highly privileged operation). | **Low** |
| 12 | `/api/vision` | **No role-based access** — any authenticated user can invoke paid Vision API. | **Medium** |
| 13 | `/api/vision` | **No payload size validation** — arbitrary base64 payloads accepted. | **Medium** |
| 14 | `/api/vision` | No `mimeType` validation — client-supplied type is trusted. | **Low** |

---

## 6. Cloud Functions Review

| Function | Trigger | Issue | Severity |
|----------|---------|-------|----------|
| `computeDailyAggregations` | Cron 01:00 | Reads entire `policies`, `premiums`, `commissions`, `renewals` collections. Will hit memory/timeout limits at scale. Writes to `daily_aggregations` — **undocumented collection with no Firestore rule**. | **Medium** |
| `syncCustomClaims` | Firestore trigger | No error recovery — failed `setCustomUserClaims` leaves Firestore and Auth roles out of sync. | **Low** |
| `archiveOldAuditLogs` | Cron (1st of month) | Writes to `archived_audit_logs` — **undocumented collection with no Firestore rule**. | **Low** |

All functions are scheduled/triggered (no callable HTTP functions) — good security posture.

---

## 7. Storage Rules vs. Documentation

PERMISSIONS.md has **no per-path storage rules documentation** (only 2 sentences in §6 Layer 4).

| # | Issue | Severity |
|---|-------|----------|
| 1 | Storage rules use `request.auth.token.role` (custom claims) while Firestore rules use `get(/users/uid).data.role`. During sync delay (~1-5s), different roles may be enforced. | **Medium** |
| 2 | Any authenticated user can **overwrite existing policy files** (`allow update: if isAuthenticated()`). An employee not assigned to a policy could replace its uploaded documents. | **Medium** |
| 3 | Per-path storage access model (policies/, customers/, documents/, avatars/, logos/) is not documented in PERMISSIONS.md. | **Medium** |

---

## 8. `lib/permissions.ts` Matrix Mismatches

The centralized `permissions.ts` matrix is currently **unused** (`hasPermission()` is never called) but represents the intended permission model. It has 12 mismatches against PERMISSIONS.md:

| # | Module | Role | `permissions.ts` Has | PERMISSIONS.md Says | Issue |
|---|--------|------|---------------------|---------------------|-------|
| 1 | documents | manager | `view, create, edit, export` | View, Upload, Edit, **Delete** | Missing `delete`, has unused `export` |
| 2 | notifications | employee | `view, edit` | View, Edit (own), **Delete own** | Missing `delete` |
| 3 | notifications | manager | `view, edit` | View, Edit, **Broadcast** | Missing broadcast concept |
| 4 | archives | admin | `view, export` | View, Export, **Restore** | Missing `restore` action |
| 5 | archives | manager | `view, export` | View, Export, **Restore** | Missing `restore` action |
| 6 | customers | employee | `view, create` | **UID Lookup only**, Create | `view` is broader than "UID Lookup" |
| 7 | policies | employee | `view, create` | View assigned, Create, **Edit if unlocked** | Missing `edit` (but Firestore blocks it anyway) |
| 8 | `Action` type | — | `view \| create \| edit \| delete \| export` | Also uses: broadcast, restore, override, approve, import, lock | Incomplete action model |

---

## 9. PERMISSIONS.md Internal Contradictions

| # | Section A | Section B | Contradiction |
|---|-----------|-----------|---------------|
| 1 | §1 Master Matrix: Employee Renewals = "View only" | §4.4 Policies → Expiry: Renew button = "Employee ✅" | Code correctly hides Renew for employees (matches §1). §4.4 is wrong. |
| 2 | §1 Master Matrix: Employee Policies = "Edit if unlocked" | §3.6 Firestore Rules: `update: isAdminOrManager()` | Firestore blocks employee edits. §1/§4.3 contradict §3.6. |
| 3 | §1 Master Matrix: Manager Notifications = "View, Edit, Broadcast" | §4.11 UI: All roles can "Delete own notifications" | §1 doesn't list "Delete own" for Manager |
| 4 | §3.6 Policy Read: "`isAuthenticated()`" | Actual rule: `isAdminOrManager() \|\| (isActiveUser() && assigned_to == uid)` | §3.6 documents a weaker rule than what's deployed |
| 5 | §3.8 Premium Read: "`isAuthenticated()`" | Actual rule: `isAdminOrManager()` | Same pattern — doc overstates access |
| 6 | §3.9 Commission Read: "`isAuthenticated()`" | Actual rule: `isAdminOrManager()` | Same pattern |

---

## 10. Missing Features Documented but Not Implemented

These features are documented in PERMISSIONS.md but do **not exist** in the codebase:

| # | Module | Feature | Who Should Have It | Status |
|---|--------|---------|-------------------|--------|
| 1 | Renewals | Export button | Admin, Manager | **Not implemented** |
| 2 | Renewals | Delete button | Admin | **Not implemented** |
| 3 | Premiums | Export button | Admin, Manager | **Not implemented** |
| 4 | Premiums | Delete button | Admin | **Not implemented** |
| 5 | Commissions | Export button | Admin, Manager | **Not implemented** |
| 6 | Commissions | Delete button (records) | Admin | **Not implemented** |
| 7 | Campaigns | Export button | Admin, Manager | **Not implemented** |
| 8 | Campaigns | Data table / list view | Admin, Manager | **Not implemented** (CRIT-01) |
| 9 | Archives | Export button | Admin, Manager | **Not implemented** |
| 10 | Attendance | Delete button | Admin | **Not implemented** |
| 11 | Documents | Edit UI (form/button) | Admin, Manager | **Not implemented** |
| 12 | Policies | Delete button | Admin | **Not implemented** |
| 13 | Customers | Employee create button | Employee | **No UI path** (CustomerLookup has no create) |

---

## 11. Undocumented Features in Code

These exist in code but have **no coverage** in PERMISSIONS.md:

| # | Feature | Location | What It Does |
|---|---------|----------|-------------|
| 1 | `/api/vision` OCR endpoint | `app/api/vision/route.ts` | Google Cloud Vision API — accessible by any authenticated user |
| 2 | `/api/search` global search | `app/api/search/route.ts` | Cross-collection search with employee scoping via custom claims |
| 3 | `/api/health` health check | `app/api/health/route.ts` | Unauthenticated health endpoint exposing `NODE_ENV` |
| 4 | `daily_aggregations` collection | Cloud Function output | No Firestore rule, not documented in §3 |
| 5 | `archived_audit_logs` collection | Cloud Function output | No Firestore rule, not documented in §3 |
| 6 | Storage per-path rules | `storage.rules` | 5 storage paths with different access models — not in §3 |
| 7 | Per-endpoint rate limits | Various API routes | Different limits per route — not documented |
| 8 | Session timeout behavior | `auth-context.tsx` | 30min default, configurable client-side, cookie 5-day maxAge |
| 9 | Custom claims sync delay | `syncCustomClaims` function | ~1-5s window where Storage/API rules enforce stale roles |

---

## 12. Full Findings Table

| # | Severity | Module | Finding | File(s) |
|---|----------|--------|---------|---------|
| 1 | **CRITICAL** | Campaigns | Table/list/filters entirely missing from page JSX | `campaigns/page.tsx` |
| 2 | **HIGH** | Policies | Employee Edit button → Firestore `isAdminOrManager()` rejects | `policies/[id]/page.tsx` |
| 3 | **HIGH** | API Auth | No rate limiting on `/api/auth/login` | `api/auth/login/route.ts` |
| 4 | **HIGH** | Firestore Docs | Premiums + Commissions read rules stricter than §3 documents | `firestore.rules` |
| 5 | **HIGH** | Auth Context | Client-side role trust on page reload (UI bypass risk) | `auth-context.tsx` |
| 6 | **MEDIUM** | Dashboard | "Premium Collected" card shown to employees with dead-end link | `stat-card-grid.tsx` |
| 7 | **MEDIUM** | Customers | Employee has no UI path to create customers | `customer-lookup.tsx` |
| 8 | **MEDIUM** | Policies | No Delete button (admin-only) | `policies/[id]/page.tsx` |
| 9 | **MEDIUM** | Policies | `user.uid` vs `user.id` mismatch in employee filter | `policies/page.tsx` + `use-policies.ts` |
| 10 | **MEDIUM** | Renewals | WhatsApp button visible to employees on list page | `renewals/page.tsx` |
| 11 | **MEDIUM** | Renewals | No Export button | `renewals/page.tsx` |
| 12 | **MEDIUM** | Renewals | No Delete button (admin-only) | `renewals/page.tsx` |
| 13 | **MEDIUM** | Premiums | No Export button | `premiums/page.tsx` |
| 14 | **MEDIUM** | Premiums | No Delete button (admin-only) | `premiums/page.tsx` |
| 15 | **MEDIUM** | Commissions | No Export button | `commissions/page.tsx` |
| 16 | **MEDIUM** | Commissions | No Delete button (admin-only) | `commissions/page.tsx` |
| 17 | **MEDIUM** | Campaigns | No Export button | `campaigns/page.tsx` |
| 18 | **MEDIUM** | Archives | No Export button | `archives/page.tsx` |
| 19 | **MEDIUM** | Attendance | No Delete button (admin-only) | `attendance/page.tsx` |
| 20 | **MEDIUM** | Documents | No Edit UI | `documents/page.tsx` |
| 21 | **MEDIUM** | Notifications | Read rule stricter than documented (admin or owner only) | `firestore.rules` |
| 22 | **MEDIUM** | Storage | Any auth user can overwrite policy storage files | `storage.rules` |
| 23 | **MEDIUM** | Storage | Rules use custom claims vs Firestore `get()` — sync delay risk | `storage.rules` |
| 24 | **MEDIUM** | Storage | Per-path access not documented in PERMISSIONS.md | `storage.rules` |
| 25 | **MEDIUM** | API Vision | No role-based access — any user can call paid Vision API | `api/vision/route.ts` |
| 26 | **MEDIUM** | API Vision | No payload size validation | `api/vision/route.ts` |
| 27 | **MEDIUM** | API Search | Employee scoping uses custom claims (sync delay risk) | `api/search/route.ts` |
| 28 | **MEDIUM** | API Search | Response includes `userId` — unnecessary data exposure | `api/search/route.ts` |
| 29 | **MEDIUM** | API Users | Role check uses custom claims (sync delay risk) | `api/users/create/route.ts` |
| 30 | **MEDIUM** | Functions | `computeDailyAggregations` writes to undocumented collection | `functions/src/index.ts` |
| 31 | **MEDIUM** | `permissions.ts` | Manager documents missing `delete`, has wrong `export` | `lib/permissions.ts` |
| 32 | **MEDIUM** | `permissions.ts` | Employee notifications missing `delete` | `lib/permissions.ts` |
| 33 | **MEDIUM** | Auth Context | Session timeout configurable via public env var (client manipulation) | `auth-context.tsx` |
| 34 | **LOW** | Renewals | Status dialog opens for employees (save blocked, UX misleading) | `renewal-actions.tsx` |
| 35 | **LOW** | Premiums | `PremiumStatusDialog` — no component-level role guard | `premium-actions.tsx` |
| 36 | **LOW** | Premiums | `PremiumQuickActions` — no component-level role guard | `premium-actions.tsx` |
| 37 | **LOW** | Commissions | `CommissionStatusDialog` — no component-level role guard | `commission-actions.tsx` |
| 38 | **LOW** | Commissions | `CommissionQuickActions` — no component-level role guard | `commission-actions.tsx` |
| 39 | **LOW** | Campaigns | `handleDelete` not restricted to admin (manager would get Firestore error) | `campaigns/page.tsx` |
| 40 | **LOW** | Archives | `isAdmin` prop misnamed (value is correct) | `archives/page.tsx` |
| 41 | **LOW** | API Auth | No CSRF on login | `api/auth/login/route.ts` |
| 42 | **LOW** | API Auth | No auth verify on logout | `api/auth/logout/route.ts` |
| 43 | **LOW** | API Users | No audit log on user creation | `api/users/create/route.ts` |
| 44 | **LOW** | Functions | `syncCustomClaims` no error recovery | `functions/src/index.ts` |
| 45 | **LOW** | Firestore | Notifications delete subtly stricter (requires `isActiveUser`) | `firestore.rules` |
| 46 | **LOW** | Firestore | No explicit catch-all deny rule (relies on Firestore default) | `firestore.rules` |
| 47 | **LOW** | API Vision | No `mimeType` validation | `api/vision/route.ts` |

---

## 13. Recommendations — Prioritized

### P0 — Fix Immediately (Security + Broken Features)

| # | Action | Effort |
|---|--------|--------|
| 1 | **Add rate limiting to `/api/auth/login`** — copy pattern from `/api/users/create` (e.g., 10 req/min) | 10 min |
| 2 | **Fix campaigns page** — restore the data table/list/filter JSX | 30 min |
| 3 | **Fix employee policy Edit button** — either hide for employees OR update Firestore rule to allow employee updates with lock check | 20 min |
| 4 | **Add explicit catch-all deny rule** to `firestore.rules` | 5 min |

### P1 — Fix This Sprint (Permission Accuracy)

| # | Action | Effort |
|---|--------|--------|
| 5 | **Hide WhatsApp button** from employees on renewals list page (desktop table + mobile cards) | 10 min |
| 6 | **Add role guards** to `PremiumStatusDialog`, `PremiumQuickActions`, `CommissionStatusDialog`, `CommissionQuickActions` | 30 min |
| 7 | **Fix `user.uid` vs `user.id` mismatch** in policy employee filtering | 15 min |
| 8 | **Add payload size limit** to `/api/vision` endpoint | 10 min |
| 9 | **Add role-based access** to `/api/vision` (admin + manager only, or per-user quota) | 15 min |
| 10 | **Fix storage rule** — restrict policy file updates to `isAdminOrManager()` or `assigned_to` check | 15 min |

### P2 — Fix This Month (Missing Features + Docs)

| # | Action | Effort |
|---|--------|--------|
| 11 | **Implement Export buttons** for renewals, premiums, commissions, campaigns, archives (reuse existing Excel export pattern) | 2-3 hrs |
| 12 | **Implement Delete buttons** (admin-only) for renewals, premiums, commissions, attendance, policies | 2 hrs |
| 13 | **Add Document Edit UI** for admin/manager | 1 hr |
| 14 | **Add customer create path** for employees (button in CustomerLookup component) | 30 min |
| 15 | **Update PERMISSIONS.md** — fix all 6 internal contradictions and 4 Firestore doc inaccuracies | 1 hr |
| 16 | **Update `permissions.ts`** matrix to match PERMISSIONS.md, add missing action types | 30 min |
| 17 | **Document API routes** — add per-route security matrix to PERMISSIONS.md | 1 hr |
| 18 | **Document storage rules** — add per-path access table to PERMISSIONS.md | 30 min |
| 19 | **Add Firestore rules** for `daily_aggregations` and `archived_audit_logs` collections | 15 min |

### P3 — Backlog (Nice to Have)

| # | Action | Effort |
|---|--------|--------|
| 20 | **Add Next.js middleware** for global auth gate on `/dashboard/**` and `/api/**` | 2 hrs |
| 21 | **Add CSRF protection** to login endpoint | 15 min |
| 22 | **Add audit log** on user creation in `/api/users/create` | 15 min |
| 23 | **Remove `userId`** from `/api/search` response | 5 min |
| 24 | **Add error recovery** to `syncCustomClaims` Cloud Function | 1 hr |
| 25 | **Rename `isAdmin` prop** to `isAdminOrManager` in archives page | 5 min |

---

*End of audit. Total estimated remediation effort: ~15 hours across all priorities.*
