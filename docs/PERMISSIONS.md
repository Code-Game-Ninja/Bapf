# 🔐 BP & AF Insurance Broker — Permissions & Authorization

> **Version:** 1.0 — Production-Ready  
> **Date:** February 18, 2026  
> **Source of Truth:** `lib/permissions.ts`  
> **Enforcement:** Firestore Rules → API Routes → Client UI (3-layer)

---

## Table of Contents

1. [Roles](#1-roles)
2. [Master Permission Matrix](#2-master-permission-matrix)
3. [Module-Level Permissions](#3-module-level-permissions)
4. [Sidebar / Navigation Visibility](#4-sidebar--navigation-visibility)
5. [UI Button & Action Visibility](#5-ui-button--action-visibility)
6. [Policy Locking System](#6-policy-locking-system)
7. [API Route Protection](#7-api-route-protection)
8. [Firestore Security Rules Summary](#8-firestore-security-rules-summary)
9. [Security Middleware Stack](#9-security-middleware-stack)
10. [Implementation Reference](#10-implementation-reference)
11. [Permission Enforcement Layers](#11-permission-enforcement-layers)
12. [Quick Reference Cards](#12-quick-reference-cards)

---

## 1. Roles

The system has exactly **3 roles**, defined in `lib/types/index.ts`:

```typescript
export type UserRole = "admin" | "manager" | "employee";
```

| Role | Description | Count (typical) |
|------|-------------|-----------------|
| **Admin** | Full system access. Manages users, settings, and all data. Can unlock policies, delete anything. | 1–2 |
| **Manager** | Manages daily operations. Can view reports, audit logs, commissions, premiums. Can restore archived policies. Cannot manage users or settings. | 2–5 |
| **Employee** | Field agent / data-entry operator. Can create policies (PDF required + verification), view assigned data. Most actions are read-only. | 5–50+ |

### User Status

```typescript
export type UserStatus = "active" | "inactive";
```

- Only `active` users can log in
- `inactive` accounts are blocked at Firebase Auth level + login API

---

## 2. Master Permission Matrix

### Actions

```typescript
export type Action = "view" | "create" | "edit" | "delete" | "export" | "restore" | "broadcast";
```

### Full Matrix

| Module | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| **Dashboard** | view | view | view |
| **Customers** | view, create, edit, delete, export | view, create, edit, export | view, create |
| **Policies** | view, create, edit, delete, export | view, create, edit, export | view, create |
| **Renewals** | view, create, edit, delete, export | view, create, edit, export | view |
| **Premiums** | view, create, edit, delete, export | view, create, edit, export | ❌ |
| **Commissions** | view, create, edit, delete, export | view, create, edit, export | ❌ |
| **Attendance** | view, create, edit, delete, export | view, create, edit, export | view, create, edit |
| **Documents** | view, create, edit, delete, export | view, create, edit, delete, export | view, create |
| **Notifications** | view, create, edit, delete, broadcast | view, edit, delete, broadcast | view, edit, delete |
| **Campaigns** | view, create, edit, delete, export | view, create, edit, export | ❌ |
| **Reports** | view, export | view, export | ❌ |
| **Audit Logs** | view, export | view, export | ❌ |
| **Archives** | view, export | view, export, restore | view |
| **Users** | view, create, edit, delete | ❌ | ❌ |
| **Settings** | view, edit | ❌ | ❌ |
| **Profile** | view, edit | view, edit | view, edit |

> **Legend:** ❌ = No access at all (module not visible in sidebar)

---

## 3. Module-Level Permissions

### 3.1 Dashboard

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View dashboard stats | ✅ | ✅ | ✅ |
| View all-branch stats | ✅ | ✅ | ❌ (own branch only) |
| View quick actions bar | ✅ (extra admin actions) | ✅ | ✅ |
| View overdue alerts | ✅ | ✅ | ✅ (own assignments) |
| View upcoming renewals | ✅ | ✅ | ✅ (own assignments) |

---

### 3.2 Customers

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View customer list (full table) | ✅ | ✅ | ❌ |
| View customer via UID lookup | ✅ | ✅ | ✅ |
| Create customer (form) | ✅ | ✅ | ✅ |
| Auto-create customer (PDF scan) | ✅ | ✅ | ✅ |
| Edit customer details | ✅ | ✅ | ❌ |
| Delete customer | ✅ | ❌ | ❌ |
| Export customer data (CSV/Excel) | ✅ | ✅ | ❌ |
| View customer linked policies | ✅ | ✅ | ✅ (own policies) |

**Employee-specific behavior:**
- Employees see the `CustomerLookup` component (UID search), not the full customer table
- Employee can create customers manually or auto-create from PDF extraction
- Employee cannot edit or delete any customer

---

### 3.3 Policies ⭐ (Most Complex)

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View all policies | ✅ | ✅ | ❌ (own assignments only) |
| Create policy (manual entry) | ✅ | ✅ | ❌ |
| Create policy (PDF upload) | ✅ | ✅ | ✅ (PDF **required**) |
| Edit policy details | ✅ | ✅ | ❌ (locked after save) |
| Edit remark only | ✅ | ✅ | ✅ (if not locked) |
| Delete policy | ✅ | ❌ | ❌ |
| Export policies (CSV/Excel) | ✅ | ✅ | ❌ |
| View expiry view | ✅ | ✅ | ❌ |
| View weekly view | ✅ | ✅ | ❌ |
| Lock/unlock for employee | ✅ | ❌ | ❌ |
| Verification (5-step) | N/A | N/A | ✅ (mandatory) |
| Bulk CSV import | ✅ | ✅ | ❌ |

**Employee Policy Rules (Critical):**
1. **PDF document is mandatory** — employees cannot create policies without uploading a PDF/image
2. **5-step verification is mandatory** — policy number, dates, premium, customer info, final confirmation
3. **Policy locks immediately after save** — `lockedForEmployee: true` is set by the API
4. **Locked policy = read-only for employee** — employee gets HTTP 403 on update attempt
5. **Only admin can unlock** a policy for employee re-editing
6. Employee defaults to "Upload Document" tab (not "Manual Entry")

---

### 3.4 Renewals

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View all renewals | ✅ | ✅ | ✅ |
| Create renewal | ✅ | ✅ | ❌ |
| Update renewal status | ✅ | ✅ | ❌ |
| Delete renewal | ✅ | ❌ | ❌ |
| Export renewals | ✅ | ✅ | ❌ |

---

### 3.5 Premiums

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View premiums | ✅ | ✅ | ❌ |
| Create premium record | ✅ | ✅ | ❌ |
| Update premium (collect/edit) | ✅ | ✅ | ❌ |
| Delete premium | ✅ | ❌ | ❌ |
| Export premiums | ✅ | ✅ | ❌ |
| View revenue dashboard | ✅ | ✅ | ❌ |

> Employees have **zero access** to premiums — the sidebar item is hidden.

---

### 3.6 Commissions

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View all commissions | ✅ | ✅ | ❌ |
| View own commissions | N/A | N/A | ✅ (via Firestore rule) |
| Create commission | ✅ | ✅ | ❌ |
| Approve/update commission | ✅ | ✅ | ❌ |
| Delete commission | ✅ | ❌ | ❌ |
| Manage commission rules | ✅ | ❌ | ❌ |
| Export commissions | ✅ | ✅ | ❌ |

**Note:** In the Firestore security rules, employees can read commissions where `resource.data.user_id == request.auth.uid` (their own records only). The sidebar link is hidden, but the read permission exists for API/embed use.

---

### 3.7 Attendance

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View attendance records | ✅ (all users) | ✅ (all users) | ✅ (own only) |
| Check in | ✅ | ✅ | ✅ |
| Check out | ✅ | ✅ | ✅ |
| Override attendance | ✅ | ✅ | ❌ |
| Delete attendance record | ✅ | ❌ | ❌ |
| Approve early checkout | ✅ | ✅ | ❌ |
| Request early checkout | ❌ | ❌ | ✅ |
| Manage holidays | ✅ | ✅ | ❌ |
| Export attendance | ✅ | ✅ | ❌ |

---

### 3.8 Documents

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View documents | ✅ | ✅ | ✅ |
| Upload document | ✅ | ✅ | ✅ |
| Edit document metadata | ✅ | ✅ | ❌ |
| Delete document | ✅ | ✅ | ❌ |
| Export document list | ✅ | ✅ | ❌ |

---

### 3.9 Notifications

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View own notifications | ✅ | ✅ | ✅ |
| Mark as read | ✅ (own) | ✅ (own) | ✅ (own) |
| Delete notification | ✅ | ✅ | ✅ (own only) |
| Create notification | ✅ | ✅ | ❌ |
| Broadcast to all users | ✅ | ✅ | ❌ |

---

### 3.10 Campaigns

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View campaigns | ✅ | ✅ | ❌ |
| Create campaign | ✅ | ✅ | ❌ |
| Edit campaign | ✅ | ✅ | ❌ |
| Delete campaign | ✅ | ❌ | ❌ |
| Export campaigns | ✅ | ✅ | ❌ |

---

### 3.11 Reports

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View reports | ✅ | ✅ | ❌ |
| Export reports (CSV/Excel) | ✅ | ✅ | ❌ |

---

### 3.12 Audit Logs

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View audit logs | ✅ | ✅ | ❌ |
| Export audit logs | ✅ | ✅ | ❌ |
| Create audit log entry | ✅ (auto) | ✅ (auto) | ✅ (auto) |
| Edit audit log | ❌ | ❌ | ❌ |
| Delete audit log | ❌ | ❌ | ❌ |

> **Audit logs are immutable.** No role can update or delete them. They are append-only records created automatically on every mutation.

---

### 3.13 Archives

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View archived policies | ✅ | ✅ | ✅ |
| Export archives | ✅ | ✅ | ❌ |
| Restore archived policy | ❌ | ✅ | ❌ |

> **Restore** is a unique permission only managers have. Admin can achieve the same by directly editing policy status.

---

### 3.14 User Management

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View user list | ✅ | ❌ | ❌ |
| Create user | ✅ | ❌ | ❌ |
| Edit user (role, status, branch) | ✅ | ❌ | ❌ |
| Delete/deactivate user | ✅ | ❌ | ❌ |
| Set custom claims | ✅ | ❌ | ❌ |

> **Admin-only.** The sidebar item and page are completely hidden from manager and employee.

---

### 3.15 Settings

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View system config | ✅ | ❌ | ❌ |
| Edit system config | ✅ | ❌ | ❌ |

> **Admin-only.** Includes session timeout, office IP whitelist, and other system-wide configuration.

---

### 3.16 Profile

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View own profile | ✅ | ✅ | ✅ |
| Edit own profile (name, bio, avatar) | ✅ | ✅ | ✅ |
| Change own password | ✅ | ✅ | ✅ |

---

## 4. Sidebar / Navigation Visibility

| Menu Item | Icon | Admin | Manager | Employee |
|-----------|------|:-----:|:-------:|:--------:|
| Dashboard | `LayoutDashboard` | ✅ | ✅ | ✅ |
| Customers | `Users` | ✅ | ✅ | ✅ |
| Policies | `FileText` | ✅ | ✅ | ✅ |
| ↳ All Policies | | ✅ | ✅ | ✅ |
| ↳ Expiry View | | ✅ | ✅ | ❌ |
| ↳ Weekly View | | ✅ | ✅ | ❌ |
| Renewals | `CalendarClock` | ✅ | ✅ | ✅ |
| Premiums | `DollarSign` | ✅ | ✅ | ❌ |
| Commissions | `Wallet` | ✅ | ✅ | ❌ |
| Attendance | `Clock` | ✅ | ✅ | ✅ |
| Documents | `FolderOpen` | ✅ | ✅ | ✅ |
| Notifications | `Bell` | ✅ | ✅ | ✅ |
| Campaigns | `Megaphone` | ✅ | ✅ | ❌ |
| Reports | `BarChart3` | ✅ | ✅ | ❌ |
| Audit Logs | `Shield` | ✅ | ✅ | ❌ |
| Archives | `Archive` | ✅ | ✅ | ✅ |
| User Management | `UserCog` | ✅ | ❌ | ❌ |
| Settings | `Settings` | ✅ | ❌ | ❌ |

---

## 5. UI Button & Action Visibility

### Per-Component Guard Patterns

| Component / Page | Check | What's Hidden |
|------------------|-------|---------------|
| **Customers page** | `canEdit = role === "admin" \|\| role === "manager"` | Edit button |
| **Customers page** | `canDelete = role === "admin"` | Delete button |
| **Customer detail** | Same as above | Edit/Delete buttons |
| **Policy form** | `isEmployee = user?.role === "employee"` | Manual entry tab (upload-only) |
| **Policy expiry page** | `role !== "admin" && role !== "manager"` | Entire page (redirects) |
| **Renewals page** | `isAdminOrManager` | Update status buttons |
| **Renewals page** | `user?.role === "admin"` | Delete button |
| **Premium actions** | `canUpdate = role === "admin" \|\| "manager"` | Edit/collect forms |
| **Commission actions** | Same as above | Edit/approve forms |
| **Commissions page** | `dbUser?.role === "admin"` | Delete button |
| **Documents page** | `isAdminOrManager` | Delete action |
| **Notifications page** | `isAdminOrManager` | Broadcast/create buttons |
| **Campaigns page** | `dbUser?.role === "admin"` | Delete button |
| **Dashboard quick actions** | `isAdmin` prop | Extra admin quick actions |
| **Daily reminder popup** | `user.role === "admin" → hidden` | Admins skip daily reminders |

---

## 6. Policy Locking System

### How It Works

```
Employee creates policy (with PDF + verification)
        ↓
API sets: lockedForEmployee = true
        ↓
Employee tries to edit → 403 FORBIDDEN
        ↓
Admin clicks "Unlock" → lockedForEmployee = false
        ↓
Employee can now edit remark only
        ↓
Admin clicks "Lock" → lockedForEmployee = true (re-locked)
```

### Lock Rules Matrix

| Scenario | Admin | Manager | Employee |
|----------|:-----:|:-------:|:--------:|
| Edit locked policy | ✅ | ✅ | ❌ (403) |
| Edit unlocked policy | ✅ | ✅ | ✅ (remark only) |
| Lock a policy | ✅ | ❌ | ❌ |
| Unlock a policy | ✅ | ❌ | ❌ |

### Enforcement Layers

| Layer | How |
|-------|-----|
| **Firestore Rules** | `allow update: if isEmployee() && resource.data.lockedForEmployee == false && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['remark', 'updatedAt'])` |
| **API Route** | Checks `policy.lockedForEmployee === true` + `auth.role === "employee"` → returns 403 |
| **Audit Log** | Forbidden attempts are logged with action `"forbidden_access"` |
| **UI** | Edit buttons hidden for employees on locked policies |

### Employee Field Restrictions (When Unlocked)

Even when unlocked, employees can ONLY update:
- `remark` — free-text note
- `updatedAt` — auto-set

All other fields (policy_type, premium, dates, customer, etc.) are **blocked at Firestore rules level**.

---

## 7. API Route Protection

### Middleware Pattern

Every API route uses this flow:

```typescript
// 1. Verify Firebase ID token
const auth = await verifyAuth(req);  // → { uid, email, role, branchId }

// 2. Check required role
requireRole(auth, "admin", "manager");  // → throws 403 if not

// 3. Whitelist allowed fields per role
const allowedFields = auth.role === "employee" 
  ? ["remark"]
  : ["policy_type", "customer_id", "customer_name", ...];

// 4. Audit log on every mutation
await adminDb.collection("audit_logs").add({ ... });
```

### Route-Level Role Requirements

| API Route | Method | Required Roles | Notes |
|-----------|--------|---------------|-------|
| `POST /api/auth/register` | POST | admin | Create new user account |
| `POST /api/auth/reset-password` | POST | any authenticated | Send password reset email |
| `POST /api/policies` | POST | admin, manager, employee | Employee: requires PDF + verification |
| `PUT /api/policies/[id]` | PUT | admin, manager, employee | Employee: lock enforcement + remark-only |
| `DELETE /api/policies/[id]` | DELETE | admin | Hard delete |
| `POST /api/policies/[id]/lock` | POST | admin | Toggle lock state |
| `POST /api/policies/[id]/verify` | POST | employee | Save verification record |
| `POST /api/customers` | POST | admin, manager, employee | Create customer |
| `POST /api/customers/auto-create` | POST | admin, manager, employee | Auto-create from PDF extraction |
| `PUT /api/customers/[id]` | PUT | admin, manager | Edit customer |
| `DELETE /api/customers/[id]` | DELETE | admin | Delete customer |
| `POST /api/vision` | POST | any authenticated | Google Vision OCR proxy |
| `POST /api/upload` | POST | any authenticated | Firebase Storage upload |
| `POST /api/users` | POST | admin | Create user |
| `PUT /api/users/[id]` | PUT | admin | Edit user |
| `DELETE /api/users/[id]` | DELETE | admin | Deactivate user |

---

## 8. Firestore Security Rules Summary

### Collection Access Control

| Collection | Read | Create | Update | Delete |
|-----------|------|--------|--------|--------|
| **users** | own doc or admin/manager | admin only | own doc (limited fields) or admin | admin only |
| **customers** | any authenticated | any authenticated | admin, manager | admin only |
| **policies** | admin/manager=all, employee=own `assigned_to` | any authenticated | admin/manager=all fields, employee=remark only (if unlocked) | admin only |
| **policy_verification_log** | admin, manager | any authenticated | ❌ (immutable) | ❌ (immutable) |
| **renewals** | any authenticated | any authenticated | any authenticated | admin, manager |
| **premiums** | admin, manager | admin, manager | admin, manager | admin only |
| **commissions** | admin/manager=all, employee=own `user_id` | admin, manager | admin, manager | admin only |
| **commission_rules** | admin, manager | admin only | admin only | admin only |
| **attendance** | admin/manager=all, employee=own `user_id` | any authenticated | admin/manager=all, employee=own (check_out only) | admin only |
| **early_checkout_requests** | admin, manager, or own `user_id` | any authenticated | admin, manager (approve/reject) | admin only |
| **notifications** | own `user_id` only | admin, manager | own only (mark read) | own or admin |
| **documents** | any authenticated | any authenticated | admin, manager | admin, manager |
| **campaigns** | any authenticated | admin, manager | admin, manager | admin only |
| **audit_logs** | admin, manager | any authenticated (auto) | ❌ (immutable) | ❌ (immutable) |
| **company_templates** | any authenticated | admin only | admin only | admin only |
| **system_config** | admin only | admin only | admin only | ❌ |
| **holidays** | any authenticated | admin, manager | admin, manager | admin, manager |
| **daily_reminders** | own `user_id` | any authenticated | ❌ | ❌ |

### Immutable Collections

These collections can **never** be updated or deleted by any role:

- `audit_logs` — append-only system trail
- `policy_verification_log` — immutable verification records

---

## 9. Security Middleware Stack

### Layer Stack (in order)

```
Request
  ↓
┌─────────────────────────────┐
│ 1. IP Restriction           │  → 403 if IP not in OFFICE_IP_WHITELIST
│    (lib/security/headers.ts) │     (optional, env-configurable)
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 2. Rate Limiter             │  → 429 if > 20 req/min per IP
│    (lib/security/rate-      │     Sliding window, LRU eviction
│     limiter.ts)             │
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 3. CSRF Protection          │  → 403 if Origin/Referer mismatch
│    (lib/security/csrf.ts)   │     on POST/PUT/PATCH/DELETE
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 4. Security Headers         │  → HSTS, X-Frame-Options: DENY,
│    (lib/security/headers.ts) │    nosniff, referrer-policy, etc.
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 5. Firebase Auth (ID Token) │  → 401 if no/invalid token
│    (lib/api/auth-           │     Decodes: uid, email, role
│     middleware.ts)          │
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 6. Role Check               │  → 403 if role not in allowed list
│    (requireRole())          │
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 7. Business Logic           │  → Policy lock check, field
│    (route handler)          │     whitelisting, validation
└─────────────┬───────────────┘
              ↓
┌─────────────────────────────┐
│ 8. Audit Logging            │  → Every mutation logged
│    (auditLogService)        │     Forbidden attempts logged too
└─────────────────────────────┘
```

### Forbidden Attempt Logging

All denied access attempts are logged with specific audit actions:

| Audit Action | Trigger |
|-------------|---------|
| `forbidden_access` | Employee tries to edit locked policy |
| `ip_blocked` | Request from non-whitelisted IP |
| `role_denied` | User tries action beyond their role |
| `rate_limited` | User exceeds rate limit |

---

## 10. Implementation Reference

### Checking Permissions in Code

```typescript
import { hasPermission, getAllowedActions, getMenuItemsForRole } from "@/lib/permissions";

// Check single permission
if (hasPermission(user.role, "policies", "delete")) {
  // Show delete button
}

// Get all allowed actions for a module
const actions = getAllowedActions(user.role, "customers");
// admin → ["view", "create", "edit", "delete", "export"]
// employee → ["view", "create"]

// Get sidebar items for role
const menuItems = getMenuItemsForRole(user.role);
```

### Common Guard Patterns in Components

```typescript
// Pattern 1: Boolean flags
const { user } = useAuth();
const isAdmin = user?.role === "admin";
const isManager = user?.role === "manager";
const isEmployee = user?.role === "employee";
const isAdminOrManager = isAdmin || isManager;

// Pattern 2: Page-level redirect
if (!dbUser || dbUser.role !== "admin") {
  return <NotFound />;
}

// Pattern 3: Conditional button rendering
{isAdminOrManager && (
  <Button onClick={handleDelete}>Delete</Button>
)}

// Pattern 4: Role-specific UI
{isEmployee ? (
  <CustomerLookup />   // UID search only
) : (
  <CustomerTable />    // Full data table
)}
```

### Firebase Custom Claims (Auth Token)

```typescript
// Set on user creation (Admin SDK)
await adminAuth.setCustomUserClaims(uid, {
  role: "employee",       // UserRole
  branch_id: "branch-1",  // Branch assignment
});

// Available in Firestore rules as:
// request.auth.token.role
// request.auth.token.branch_id

// Available in API routes after verifyIdToken:
// decoded.role, decoded.branch_id
```

---

## 11. Permission Enforcement Layers

```
┌──────────────────────────────────────────────────────────┐
│  Layer 5: CLIENT-SIDE (Defense-in-Depth ONLY)            │
│  • Sidebar filtering (getMenuItemsForRole)               │
│  • Button visibility (isAdmin, isAdminOrManager)         │
│  • Tab restrictions (employee → upload-only)             │
│  ⚠️ NOT a security boundary — users can bypass via       │
│     browser devtools. Never rely on this alone.           │
└──────────────────────────────┬───────────────────────────┘
                               ↓
┌──────────────────────────────────────────────────────────┐
│  Layer 4: NEXT.JS API ROUTES (Server-Side)               │
│  • verifyAuth() — validates ID token                     │
│  • requireRole() — checks role against allowed list      │
│  • Field whitelisting — per-role allowed update fields   │
│  • Business rules — lock enforcement, archived check     │
│  • Audit logging — records every mutation + denial       │
└──────────────────────────────┬───────────────────────────┘
                               ↓
┌──────────────────────────────────────────────────────────┐
│  Layer 3: FIRESTORE SECURITY RULES (Database-Level)      │
│  • request.auth.token.role checks                        │
│  • Field-level restrictions (hasOnly())                  │
│  • Policy lock enforcement at DB level                   │
│  • Immutable collections (audit_logs, verification)      │
│  • Owner-only access (notifications, attendance)         │
└──────────────────────────────┬───────────────────────────┘
                               ↓
┌──────────────────────────────────────────────────────────┐
│  Layer 2: CLOUD FUNCTIONS (Server-Side Triggers)         │
│  • onWrite triggers — server-validated                   │
│  • Scheduled jobs — no client bypass possible            │
│  • Auto-generated audit logs, notifications              │
└──────────────────────────────┬───────────────────────────┘
                               ↓
┌──────────────────────────────────────────────────────────┐
│  Layer 1: FIREBASE AUTH (Identity)                       │
│  • Email/password authentication                         │
│  • Custom claims: role, branch_id                        │
│  • ID token verification on every request                │
│  • Active/inactive status enforcement                    │
└──────────────────────────────────────────────────────────┘
```

---

## 12. Quick Reference Cards

### 🟢 Admin — Full Access

```
✅ Everything
✅ Create/edit/delete users
✅ System settings
✅ Lock/unlock policies
✅ Delete anything
✅ Export anything
✅ View audit logs
❌ Restore archived (use edit instead)
```

### 🟡 Manager — Operations Lead

```
✅ View everything admin sees (except users/settings)
✅ Create/edit customers, policies, renewals, premiums, commissions
✅ Export data
✅ Restore archived policies (unique to manager)
✅ Broadcast notifications
✅ Manage attendance
❌ Delete customers, policies, premiums, commissions
❌ Manage users or settings
❌ Lock/unlock policies
❌ Manage commission rules
```

### 🔴 Employee — Field Agent

```
✅ Dashboard (own stats)
✅ Create customers (+ auto-create from PDF)
✅ Create policies (PDF required + verification)
✅ View own assigned policies
✅ View renewals (read-only)
✅ Check in/out attendance
✅ Request early checkout
✅ Upload documents
✅ View own notifications
✅ View archives (read-only)
✅ Edit own profile
❌ Edit/delete anything after creation
❌ Premiums, commissions, campaigns, reports
❌ Audit logs, user management, settings
❌ Export data
❌ Bulk import
```

---

## Email System

> 📌 **Email service integration will be added in a future update.** The permissions for email-related actions (notification delivery, expiry reminders, password resets) will be documented once the email backend is implemented.

---

## Changelog

| Date | Version | Change |
|------|---------|--------|
| 2026-02-18 | 1.0 | Initial permissions matrix — all 16 modules, 3 roles, 7 actions |

---

*This document is the single source of truth for all permission and authorization decisions in the BP & AF Insurance Broker system. Any changes to permissions must be reflected here, in `lib/permissions.ts`, in Firestore security rules, and in API route middleware simultaneously.*
