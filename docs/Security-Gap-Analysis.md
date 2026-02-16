# Security Gap Analysis — BAPF Codebase vs Executive Assessment

> **Date:** February 16, 2026
> **Compared against:** [Executive-Security-Assessment.md](Executive-Security-Assessment.md)

---

## Summary

| Category | Status |
| -------- | ------ |
| Items already meeting/exceeding assessment | **12** |
| Gaps still open (not yet implemented) | **11** |
| Current estimated security rating | **~7.5 / 10** |
| Rating after all gaps closed (per assessment) | **9.7–9.8 / 10** |

---

## Part 1 — What We Already Have (Advances)

These items from the assessment are **already implemented or exceeded** in the current codebase.

### 1. Default-Deny Catch-All Rule ✅

The assessment praised the default-deny rule. Our [firestore.rules](../firestore.rules) has this at the end of the file — any collection not explicitly matched is denied. **Matches recommendation.**

### 2. Audit Logs — Immutable & Restricted ✅

| Assessment Recommendation | Current Implementation |
| ------------------------- | ---------------------- |
| Read: admin/manager only | `isAdminOrManager()` ✅ |
| Create: active user only | `isActiveUser()` with field validation ✅ |
| Update/Delete: never | `allow update, delete: if false;` ✅ |
| Required fields validated | `user_id`, `action`, `module` all validated ✅ |

We **exceed** the assessment here — we also validate that `user_id`, `action`, and `module` are non-empty strings with `isNonEmptyString()`.

### 3. API Routes Use Admin SDK with Token Verification ✅

All four API routes verify tokens via `adminAuth.verifyIdToken()`:

| Route | Token Check | Role Check | Extra |
| ----- | ----------- | ---------- | ----- |
| `/api/auth/login` | ✅ | Status check | httpOnly cookie, audit log |
| `/api/users/create` | ✅ | Admin-only ✅ | Zod validation, CSRF, rate-limit |
| `/api/search` | ✅ | ❌ (gap) | Rate-limited |
| `/api/vision` | ✅ | N/A | Auth only |

### 4. User Creation — Admin Only ✅

Assessment: _"Admin-only enforcement on destructive operations"_

- Firestore rule: `allow create: if isAdmin()` ✅
- API route: custom claims check `decodedToken.role !== "admin"` → 403 ✅
- Zod schema validates role is one of `["admin", "manager", "employee"]` ✅

### 5. User Self-Update — Protected Fields ✅

Assessment recommended users cannot change their own `role`, `status`, or `reports_to`.

Current rule blocks self-modification of `role`, `branch_id`, and `status`:
```js
!request.resource.data.diff(resource.data).affectedKeys()
    .hasAny(['role', 'branch_id', 'status'])
```
**Matches recommendation** (slightly different field list — `branch_id` instead of `reports_to`/`client_id`, which don't exist yet).

### 6. Premiums & Commissions — Write Restricted ✅

| Collection | Create | Update | Delete |
| ---------- | ------ | ------ | ------ |
| Premiums | Admin/Manager + amount validation ✅ | Admin/Manager + amount validation ✅ | Admin only ✅ |
| Commissions | Admin/Manager + amount validation ✅ | Admin/Manager ✅ | Admin only ✅ |

We **exceed** the assessment by validating `amount > 0` on create.

### 7. Holidays — Admin/Manager Write ✅

Assessment: `allow write: if isAdminOrManager();`
Current: `allow write: if isAdminOrManager() && isSmallDocSize();`
**Exceeds** — we also enforce doc size limits.

### 8. System Config — Admin Write Only ✅

Assessment: `allow write: if isAdmin();`
Current: `allow write: if isAdmin() && isStandardDocSize();` ✅

### 9. Document Size Limits (Bonus — Not in Assessment) ✅

The codebase implements a **three-tier size limit system** not mentioned in the assessment:
- Large docs (policies, customers, documents): 500 KB
- Standard docs: 50 KB
- Small docs (counters, notifications, attendance): 10 KB

This is a **defense-in-depth** measure exceeding the assessment scope.

### 10. Storage Rules — Reviewed & Secured (Assessment Said "Not Reviewed") ✅

The assessment gave Storage rules a rating of "—" (not reviewed). Our storage.rules actually has:
- File type validation (PDF, JPEG, PNG, WebP, CSV only) ✅
- Size limits (50 MB docs, 2 MB avatars, 5 MB logos) ✅
- Avatar upload restricted to self (`request.auth.uid == userId`) ✅
- Logo upload restricted to admin only ✅
- Delete restricted to admin/manager ✅
- Default-deny catch-all ✅

### 11. Field-Level Validation on Create ✅

Multiple collections enforce required fields on create (not mentioned in assessment):
- Policies: `policy_type`, `customer_id`, `premium_amount > 0`
- Attendance: `date`, `status` (enum validated)
- Early checkout: `reason`, `status == 'pending'`
- Notifications: `user_id`, `message`

### 12. Policy Verification Log — Immutable ✅

The `policy_verification_log` collection uses `allow update, delete: if false;` — append-only, correctly protected.

---

## Part 2 — What We're Missing (Gaps)

These are recommendations from the assessment that are **not yet implemented**.

### GAP 1 — 🔴 CRITICAL: Policies Read Rule Too Broad

**Assessment says:**
```js
allow read: if isAdminOrManager()
  || resource.data.assigned_to == request.auth.uid;
```

**Current code:**
```js
allow read: if isAuthenticated();
```

**Impact:** Any authenticated employee can read ALL policies via browser console / direct Firestore SDK call. Exposes premium amounts, customer data, commission info, internal notes.

**Files affected:**
- [firestore.rules](../firestore.rules) — policies rule
- [lib/hooks/use-policies.ts](../lib/hooks/use-policies.ts) — `usePolicies()` fetches all with no filter
- [app/dashboard/policies/expiry/page.tsx](../app/dashboard/policies/expiry/page.tsx) — calls `usePolicies()` unfiltered
- [app/dashboard/policies/weekly/page.tsx](../app/dashboard/policies/weekly/page.tsx) — calls `usePolicies()` unfiltered

---

### GAP 2 — 🔴 CRITICAL: Customers Read Rule Too Broad

**Assessment says:**
```js
allow read: if isAdminOrManager()
  || resource.data.created_by == request.auth.uid;
```

**Current code:**
```js
allow read: if isAuthenticated();
```

**Impact:** Any employee can fetch the entire customer database.

---

### GAP 3 — 🔴 CRITICAL: Renewals Read Rule Too Broad

**Assessment says:**
```js
allow read: if isAdminOrManager()
  || resource.data.assigned_to == request.auth.uid;
```

**Current code:**
```js
allow read: if isAuthenticated();
```

---

### GAP 4 — 🔴 CRITICAL: Premiums Read Rule Too Broad

**Assessment says:**
```js
allow read: if isAdminOrManager();
```
(Employees should **never** read premiums.)

**Current code:**
```js
allow read: if isAuthenticated();
```

---

### GAP 5 — 🔴 CRITICAL: Commissions Read Rule Too Broad

**Assessment says:**
```js
allow read: if isAdmin()
  || (isManager() && resource.data.assigned_manager == request.auth.uid);
```

**Current code:**
```js
allow read: if isAuthenticated();
```

---

### GAP 6 — 🟡 MEDIUM: Search API Has No Role Scoping

The `/api/search` route uses Admin SDK (bypasses all Firestore rules) and performs **no role-based data filtering**. Any authenticated user can search across all customers and all policies.

**Assessment didn't call this out explicitly** — this is an additional gap found during the audit.

---

### GAP 7 — 🟡 MEDIUM: Renewals Create Too Broad

**Assessment says:**
```js
allow create: if isAdminOrManager()
  || request.resource.data.assigned_to == request.auth.uid;
```

**Current code:**
```js
allow create: if isActiveUser() && isStandardDocSize();
```

Employee can create a renewal for **any** policy, not just their assigned ones.

---

### GAP 8 — 🟡 MEDIUM: Notifications Read Not Restricted

**Assessment says:**
```js
allow read: if isAdmin()
  || resource.data.user_id == request.auth.uid;
```

**Current code:**
```js
allow read: if isAuthenticated();
```

Any user could read another user's notifications by querying with a different `user_id`.

---

### GAP 9 — 🟡 MEDIUM: Notifications Create Too Broad

**Assessment says:**
```js
allow create: if isActiveUser()
  && request.resource.data.user_id == request.auth.uid;
```

**Current code:**
```js
allow create: if isActiveUser()
  && isSmallDocSize()
  && isNonEmptyString(request.resource.data.user_id);
```

An employee can create a notification targeted at **any** user. No enforcement that `user_id == request.auth.uid`.

> **Note:** This may be intentional — the system creates notifications *for other users* (e.g., manager gets notified when employee checks in). If so, document the decision.

---

### GAP 10 — 🟢 LOW: `hasPermission()` Defined but Never Used

The function exists in [lib/permissions.ts](../lib/permissions.ts) with a complete `PERMISSIONS` matrix, but **no component or page imports or calls it**. All UI role checks use inline `role === "admin"` comparisons.

This creates risk of **UI/rules mismatch** over time.

---

### GAP 11 — 🟢 LOW: No Manager–Team Hierarchy (`reports_to`)

The assessment's production-ready rules use `reports_to` for manager-team isolation. This field **does not exist** in the current user schema. Managers currently see the same data as admins (no team scoping).

The proposed `reportsToMe()` function, `canReadPolicy()`, and team-isolation logic are **not implemented**.

---

## Part 3 — Side-by-Side Scorecard

| Layer | Assessment Rating | Current Actual | Notes |
| ----- | ----------------- | -------------- | ----- |
| Firestore rules | 7/10 | **6.5/10** | Reads still overly permissive; good write restrictions |
| UI guards | 9/10 | **8.5/10** | Sidebar filtering works; data hooks unguarded |
| Role model | 10/10 | **8/10** | No `reports_to`, no `client` role |
| Audit logging | 10/10 | **10/10** | Matches — immutable, restricted, validated |
| API auth | 10/10 | **9/10** | Search API missing role scoping |
| Storage rules | — (not reviewed) | **9/10** | Strong — file type, size, ownership enforced |
| Doc size limits | — (not assessed) | **10/10** | Three-tier system, excellent |

---

## Part 4 — Recommended Fix Order

### 🔴 Priority 1 — Critical (Fix Immediately)

| # | Gap | Effort |
| - | --- | ------ |
| 1 | Policies read rule — restrict to owner/admin/manager | ~30 min |
| 2 | Customers read rule — restrict to creator/admin/manager | ~15 min |
| 3 | Premiums read rule — restrict to admin/manager only | ~10 min |
| 4 | Commissions read rule — restrict to admin/manager only | ~10 min |
| 5 | Renewals read rule — restrict to owner/admin/manager | ~15 min |

> **Important:** After updating Firestore rules, the hooks (`usePolicies`, `useRenewals`, etc.) **must also add `where()` clauses** for employees. Firestore rejects queries that *could* return unauthorized docs — the query itself must match the rule scope.

### 🟡 Priority 2 — Medium

| # | Gap | Effort |
| - | --- | ------ |
| 6 | Search API — add role-based data scoping | ~1 hr |
| 7 | Renewals create rule — enforce ownership | ~15 min |
| 8 | Notifications read rule — restrict to owner | ~10 min |
| 9 | Notifications create — evaluate & document intent | ~15 min |

### 🟢 Priority 3 — Low / Architectural

| # | Gap | Effort |
| - | --- | ------ |
| 10 | Wire up `hasPermission()` across components | ~3–4 hrs |
| 11 | Implement `reports_to` hierarchy for manager isolation | ~1–2 days |

---

## Part 5 — Quick Wins Already in Place

Things the codebase does **better** than the assessment assumed:

1. **Storage rules fully implemented** — assessment said "not reviewed" but they're solid
2. **Document size limits** — three-tier system prevents abuse/DDoS via oversized docs
3. **Field validation on create** — `premium_amount > 0`, enum checks on attendance status, etc.
4. **Policy verification log** — immutable append-only, not mentioned in assessment
5. **Early checkout request workflow** — proper self-only create + admin/manager approval
6. **Rate limiting on API routes** — prevents brute-force and abuse
7. **CSRF protection on user creation** — not mentioned in assessment
8. **Session timeout with activity monitoring** — configurable, with countdown warning
9. **Custom claims on storage rules** — uses `request.auth.token.role` (faster than Firestore lookups)
10. **Counter collection protection** — validates `current` is a positive integer

---

## Conclusion

The codebase is **well-architected** with solid write restrictions, immutable audit logs, validated API routes, and good storage rules. The primary vulnerability is the **classic RBAC anti-pattern identified in the assessment**: relying on UI filtering rather than Firestore rules for read access.

Fixing the 5 critical read rules (estimated ~1.5 hrs) would move the security rating from **~7.5** to **~9.0**. Adding the medium-priority fixes would push it to **~9.5**. Full implementation of `reports_to` hierarchy and `hasPermission()` integration would achieve the target **9.7–9.8 / 10**.
