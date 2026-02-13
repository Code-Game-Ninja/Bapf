# Roles & Permissions — Complete Audit

> **Last audited:** June 2025  
> **Sources:** `firestore.rules` (562 lines) · all `app/dashboard/` pages · `lib/permissions.ts` · `components/global/sidebar-config.ts`

---

## Overview

The BAPF Insurance Portal uses **Role-Based Access Control (RBAC)** with three roles.  
Every user is assigned exactly one role in User Management → Edit User.

| Role | Intended For | Access Level |
|------|-------------|--------------|
| **Admin** | Business owners, IT admin | Full access to everything |
| **Manager** | Branch managers, team leads | Most features except delete, user mgmt & settings |
| **Employee** | Agents, field staff | Basic data entry and viewing — own records only |

---

## 1. Master Permission Matrix

The table below combines **Firestore rules** (actual security) with **UI enforcement** (what the user sees).

| Module | Admin | Manager | Employee |
|--------|-------|---------|----------|
| **Dashboard** | View (+ team stats) | View (+ team stats) | View (own stats only) |
| **Customers** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View (lookup only), Create |
| **Policies** | View, Create, Edit, Delete, Export, Lock, CSV Import | View, Create, Edit, Export | View (assigned only), Create (upload + verify) |
| **Renewals** | View, Create, Edit, Delete, Export, Auto-Generate | View, Create, Edit, Export | View only |
| **Premiums** | View, Create, Edit, Delete, Export, Auto-Generate | View, Create, Edit, Export | — No access (sidebar hidden) |
| **Commissions** | View, Create, Edit, Delete, Export, Calculate | View, Create, Edit, Export, Calculate | — No access (sidebar hidden) |
| **Attendance** | View all, Create, Edit, Delete, Override, Holidays | View all, Create, Edit, Override | View own, Check-in/out, Early checkout request |
| **Early Checkout** | Approve/Reject requests | Approve/Reject requests | Submit request (own) |
| **Documents** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View, Create |
| **Notifications** | View, Create, Edit, Delete, Broadcast | View, Edit | View, Edit (own) |
| **Campaigns** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | — No access (page guard) |
| **Reports** | View, Export | View, Export | — No access (sidebar hidden) |
| **Audit Logs** | View, Export | View, Export | — No access (page guard) |
| **Archives** | View, Export, Restore | View, Export, Restore | View only |
| **User Management** | View, Create, Edit, Delete | — No access (page guard) | — No access (page guard) |
| **Settings** | View, Edit | — No access (page guard) | — No access (page guard) |
| **Profile** | View, Edit (own) | View, Edit (own) | View, Edit (own) |

---

## 2. Firestore Security Rules — Per Collection

Every Firestore read/write is validated server-side. The rules below are the **actual enforced permissions**.

### 2.1 Users (`/users/{userId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All authenticated users |
| **Create** | `isAdmin()` + valid role field | Admin only |
| **Update** | `isAdmin()` OR owner (self — can't change `role`, `branch_id`, `status`) | Admin (any field), Self (non-protected only) |
| **Delete** | `isAdmin()` | Admin only |

### 2.2 Branches (`/branches/{branchId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 2.3 Roles (`/roles/{roleId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 2.4 System Config (`/system_config/{configId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 2.5 Customers (`/customers/{customerId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + name required | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.6 Policies (`/policies/{policyId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All (employee filtered in UI to `assigned_to`) |
| **Create** | `isActiveUser()` + policy_type, customer_id, premium_amount > 0 | All active users |
| **Update** | `isAdminOrManager()` + premium_amount > 0 if changed | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.7 Renewals (`/renewals/{renewalId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.8 Premiums (`/premiums/{premiumId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All (employee filtered in UI) |
| **Create** | `isAdmin()` (unrestricted) OR `isAdminOrManager()` + amount > 0 | Admin, Manager |
| **Update** | `isAdmin()` (unrestricted) OR `isAdminOrManager()` + amount > 0 | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.9 Commissions (`/commissions/{commissionId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All (employee filtered in UI) |
| **Create** | `isAdminOrManager()` + amount > 0 | Admin, Manager |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.10 Commission Rules (`/commission_rules/{ruleId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdminOrManager()` | Admin, Manager |

### 2.11 Attendance (`/attendance/{attendanceId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + date, status required + status ∈ `[present, absent, leave, half-day, late]` + (own `user_id == auth.uid` OR `isAdminOrManager()`) | Self (check-in), Admin/Manager (mark absent/leave) |
| **Update** | `isAdminOrManager()` OR employee (own record, can't change `override_by`/`override_reason`) | Admin/Manager (any field), Employee (own, limited) |
| **Delete** | `isAdmin()` | Admin only |

### 2.12 Early Checkout Requests (`/early_checkout_requests/{requestId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` + reason required + status must be `pending` | Self only |
| **Update** | `isAdminOrManager()` | Admin, Manager (approve/reject) |
| **Delete** | `isAdmin()` | Admin only |

### 2.13 Notifications (`/notifications/{notificationId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + user_id required | All active users (creates notifications for other users) |
| **Update** | Owner only (`resource.data.user_id == auth.uid`) | Self only (mark as read) |
| **Delete** | `isAdmin()` OR owner | Admin, Self |

### 2.14 Documents (`/documents/{documentId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + name required | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.15 Campaigns (`/campaigns/{campaignId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isAdminOrManager()` + name required | Admin, Manager |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 2.16 Audit Logs (`/audit_logs/{logId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager only |
| **Create** | `isActiveUser()` + user_id, action, module required | All active users (client-side logging) |
| **Update** | `false` | Nobody — immutable |
| **Delete** | `false` | Nobody — immutable |

### 2.17 Weekly Aggregations (`/weekly_aggregations/{aggId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager |
| **Write** | `false` | Nobody — Cloud Functions only |

### 2.18 Company Templates (`/company_templates/{templateId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 2.19 Holidays (`/holidays/{holidayId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 2.20 Counters (`/counters/{counterId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isActiveUser()` + current must be positive int | All (auto-increment for UIDs) |

### 2.21 Daily Reminders (`/daily_reminders/{reminderId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` | Self only |
| **Update** | Owner only | Self only |
| **Delete** | `isAdmin()` | Admin only |

### 2.22 Employee Daily Stats (`/employee_daily_stats/{statId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` | Self only |
| **Update** | Owner only | Self only |
| **Delete** | `isAdmin()` | Admin only |

### 2.23 Policy Verification Log (`/policy_verification_log/{logId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + policy_id required | All active users |
| **Update** | `false` | Nobody — immutable |
| **Delete** | `false` | Nobody — immutable |

### 2.24 Catch-All

All undefined collections are **denied** by default. No collection outside the ones listed above is accessible.

---

## 3. Dashboard UI — Role-Gated Elements

This section documents what each role **sees** in the UI.

### 3.1 Dashboard Home

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Personal stat cards | ✅ | ✅ | ✅ |
| Team stats row (Present Today, On Leave, etc.) | ✅ | ✅ | ❌ |
| Quick Actions bar | ✅ | ✅ | ✅ |
| "Audit Logs" quick action | ✅ | ✅ | ❌ |
| Overdue alerts | ✅ | ✅ | ✅ |
| Upcoming renewals | ✅ | ✅ | ✅ |
| Recent activity feed | ✅ | ✅ | ✅ |

### 3.2 Customers

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Full customer list | ✅ | ✅ | ❌ |
| Customer Lookup (UID only) | ❌ | ❌ | ✅ |
| Add Customer button | ✅ | ✅ | ❌ |
| Edit customer | ✅ | ✅ | ❌ |
| Delete customer | ✅ | ❌ | ❌ |
| Customer detail → Edit button | ✅ | ✅ | ❌ |
| Customer detail → Delete button | ✅ | ❌ | ❌ |

### 3.3 Policies

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| All policies list | ✅ | ✅ | ❌ |
| Assigned policies only | ❌ | ❌ | ✅ |
| Create policy (Manual entry) | ✅ | ✅ | ❌ |
| Create policy (Upload + verify) | ✅ | ✅ | ✅ |
| CSV Import button | ✅ | ✅ | ❌ |
| Edit any policy | ✅ | ✅ | ❌ |
| Edit assigned & unlocked policy | ❌ | ❌ | ✅ |
| Lock/Unlock policy for employee | ✅ | ✅ | ❌ |
| Delete policy | ✅ (rules) | ❌ (rules) | ❌ |

### 3.4 Renewals

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View renewals list | ✅ | ✅ | ✅ |
| Auto-Generate (30 days) button | ✅ | ✅ | ❌ |

### 3.5 Premiums

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ✅ | ❌ |
| Auto-Generate premiums button | ✅ | ✅ | ❌ |
| Premium quick actions | ✅ | ✅ | ❌ |

### 3.6 Commissions

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ✅ | ❌ |
| Calculate All button | ✅ | ✅ | ❌ |
| Add Rule dialog | ✅ | ✅ | ❌ |

### 3.7 Attendance

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| "My Attendance" tab | ✅ | ✅ | ✅ |
| Check-in / Check-out buttons | ✅ | ✅ | ✅ |
| Early checkout request button | ✅ | ✅ | ✅ |
| Today's team stats cards | ✅ | ✅ | ❌ |
| Pending early checkout panel | ✅ | ✅ | ❌ |
| "Team" tab (all employees) | ✅ | ✅ | ❌ |
| Override attendance dialog | ✅ | ✅ | ❌ |
| "Holidays" tab | ✅ | ✅ | ❌ |
| Manage holidays (add/remove) | ✅ | ✅ | ❌ |

> **Note:** Holiday Firestore rules only allow `isAdmin()` to write, so manager would be blocked by Firestore when trying to add/remove holidays. See §5 Mismatches.

### 3.8 Documents

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View documents | ✅ | ✅ | ✅ |
| Upload document | ✅ | ✅ | ✅ |
| Delete document button | ✅ | ✅ | ❌ |

> **Note:** UI shows delete button for manager but Firestore rules only allow `isAdmin()`. See §5 Mismatches.

### 3.9 Notifications

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View notifications | ✅ | ✅ | ✅ |
| Mark as read | ✅ | ✅ | ✅ |
| Delete own notifications | ✅ | ✅ | ✅ |
| Broadcast Notification button | ✅ | ✅ | ❌ |

### 3.10 Campaigns

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ✅ | ❌ |
| **Page guard** (blocks page) | ✅ | ✅ | ❌ (blocked) |

### 3.11 Reports

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ✅ | ❌ |
| Page guard | ❌ | ❌ | ❌ |

> **⚠ No in-page guard:** Employee can access `/dashboard/reports` directly via URL.

### 3.12 Audit Logs

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ✅ | ❌ |
| **Page guard** (blocks page) | ✅ | ✅ | ❌ (blocked) |

### 3.13 Archives

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View archived policies | ✅ | ✅ | ✅ |
| Actions column (Restore) | ✅ | ✅ | ❌ |

### 3.14 User Management

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ❌ | ❌ |
| **Page guard** (strict admin) | ✅ | ❌ (blocked) | ❌ (blocked) |

### 3.15 Settings

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ❌ | ❌ |
| **Page guard** (strict admin) | ✅ | ❌ (blocked) | ❌ (blocked) |

### 3.16 Profile

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View/edit own profile | ✅ | ✅ | ✅ |

### 3.17 Daily Reminder Popup

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| "No policies uploaded" popup | ❌ (excluded) | ✅ | ✅ |

---

## 4. Sidebar Navigation by Role

| Menu Item | Admin | Manager | Employee |
|-----------|:-----:|:-------:|:--------:|
| Dashboard | ✅ | ✅ | ✅ |
| Customers | ✅ | ✅ | ✅ |
| Policies (+ Expiry / Weekly) | ✅ | ✅ | ✅ |
| Renewals | ✅ | ✅ | ✅ |
| Premiums | ✅ | ✅ | ❌ |
| Commissions | ✅ | ✅ | ❌ |
| Attendance | ✅ | ✅ | ✅ |
| Documents | ✅ | ✅ | ✅ |
| Notifications | ✅ | ✅ | ✅ |
| Campaigns | ✅ | ✅ | ❌ |
| Reports | ✅ | ✅ | ❌ |
| Audit Logs | ✅ | ✅ | ❌ |
| Archives | ✅ | ✅ | ✅ |
| User Management | ✅ | ❌ | ❌ |
| Settings | ✅ | ❌ | ❌ |

---

## 5. Mismatches & Issues Found

### 5.1 `lib/permissions.ts` Is **Unused**

The centralized `hasPermission()` function and `PERMISSIONS` matrix in `lib/permissions.ts` are **defined but never called** by any page or component. All UI role checks use inline `role === "admin"` comparisons. The sidebar uses its own `ALL_MENU_ITEMS` roles array.

**Impact:** Low (permissions.ts matches reality for most modules, but see below).

### 5.2 `permissions.ts` Says Manager Can't Create/Edit Premiums & Commissions — But They Can

| Module | permissions.ts says | Firestore rules allow | UI allows |
|--------|--------------------|-----------------------|-----------|
| Premiums | Manager: `view, export` | Manager: create, update ✅ | Manager: auto-generate ✅ |
| Commissions | Manager: `view, export` | Manager: create, update ✅ | Manager: calculate, add rules ✅ |

**Impact:** `permissions.ts` is stale/wrong for these modules. Since it's unused, no functional impact.

### 5.3 Documents Delete — UI Shows Button for Manager, Rules Block It

- **UI:** Delete button renders for `isAdmin` (which is `admin || manager` in the page code).
- **Firestore rules:** `allow delete: if isAdmin()` — admin only.
- **Result:** Manager sees delete button → clicks it → Firestore rejects with "Missing or insufficient permissions".

**Fix needed:** Either update Firestore rule to `isAdminOrManager()` or hide the delete button from manager.

### 5.4 Holidays — UI Shows Manager Can Manage, Rules Block It

- **UI:** "Holidays" tab is visible for `isAdmin` (which is `admin || manager`).
- **Firestore rules:** `allow write: if isAdmin()` — admin only.
- **Result:** Manager sees the holiday manager → tries to add/delete a holiday → Firestore rejects.

**Fix needed:** Either update Firestore rule to `isAdminOrManager()` or hide the Holidays tab from manager.

### 5.5 No In-Page Guards on Premiums, Commissions, Reports

These pages are hidden from employees **only via sidebar**. There is no in-page access guard. An employee who navigates directly to `/dashboard/premiums`, `/dashboard/commissions`, or `/dashboard/reports` via URL **will see the page** (minus write-action buttons).

- **Premiums & Commissions:** Firestore reads use `isAuthenticated()`, so data loads for employees.
- **Reports:** Uses `weekly_aggregations` which has `isAdminOrManager()` read rule — employee would get empty data anyway.

**Fix recommended:** Add in-page role guards like other sensitive pages (Campaigns, Audit Logs).

### 5.6 Variable Naming: `isAdmin` Means "Admin or Manager"

Throughout dashboard pages, the variable `isAdmin` is set as:
```js
const isAdmin = dbUser?.role === "admin" || dbUser?.role === "manager";
```
This is misleading — the variable should be named `isAdminOrManager`. Current naming increases risk of future bugs.

---

## 6. What Each Role Can Do — Summary

### Admin

- **Full control** over every module — create, read, update, delete, and export
- **Only role** that can manage users (invite, edit roles, deactivate)
- **Only role** that can access Settings (company info, branches, templates)
- **Only role** that can manage holidays
- **Only role** that can manage company templates
- Can broadcast notifications to all users
- Can view Audit Logs to monitor all user activity
- Can delete customers, policies, documents, premiums, commissions, campaigns
- Can lock/unlock policies for employees
- Can override attendance records
- Can approve/reject early checkout requests
- Can restore archived policies
- Can export any data to Excel/CSV
- Excluded from daily reminder popup

### Manager

- Can **view and edit** most modules
- Can create and manage premiums, commissions, commission rules
- Can create and edit campaigns, attendance, documents, renewals
- Can override attendance and approve early checkout requests
- Can broadcast notifications
- Can view reports and audit logs (read-only)
- Can restore archived policies
- **Cannot** delete any records (enforced by Firestore rules)
- **Cannot** manage users or access settings
- **Cannot** manage holidays or company templates (Firestore blocks)
- Subject to daily reminder popup

### Employee

- **Limited access** — primarily data entry and own-record viewing
- Can **create** customers and policies (upload + verify flow)
- Can **check in/out** and request early checkout
- Can **edit** own attendance records (no override fields)
- Can **upload** documents
- Can **view** renewals, archives, dashboard (own stats only)
- Can **view** own policies (assigned only) and edit if not locked
- Sees customer lookup (UID search) instead of full list
- **Cannot** access premiums, commissions, campaigns, reports, audit logs, users, or settings
- Subject to daily reminder popup

---

## 7. How Permissions Are Enforced

### Layer 1 — Client-side UI

- **Sidebar filtering:** Menu items rendered based on `item.roles.includes(role)` in `components/global/sidebar.tsx`
- **In-page guards:** Some pages render an "Access required" message (Campaigns, Audit Logs, Users, Settings)
- **Conditional rendering:** Action buttons (Edit, Delete, Export) are hidden when the role lacks permission

### Layer 2 — Firestore Security Rules

- Every read/write is validated by `firestore.rules` (562 lines)
- Helper functions check role from the user's Firestore document: `isAdmin()`, `isManager()`, `isEmployee()`, `isAdminOrManager()`
- Active status is checked via `isActiveUser()` for write operations
- Deactivated users are blocked even within their auth token window

### Layer 3 — API Routes

- Server-side routes (`/api/auth/*`, `/api/users/*`, etc.) verify Firebase Auth tokens
- Login uses Admin SDK to bypass Firestore rules for initial user data fetch
- Session cookies (`__session`) are HttpOnly and validated server-side

### Layer 4 — Firebase Storage

- Storage rules in `storage.rules` control file uploads/downloads

---

## 8. Changing a User's Role

1. Go to **User Management** (Admin only)
2. Click the user's row → **Edit**
3. Select new role from the dropdown (Admin / Manager / Employee)
4. Save — change takes effect on the user's next page load

---

## 9. Adding a New Module

To add a new module to the RBAC system:

1. Add the module name to the `AppModule` type in `lib/permissions.ts`
2. Add the allowed actions for each role in the `PERMISSIONS` matrix
3. Add a sidebar entry in `ALL_MENU_ITEMS` with the appropriate roles
4. Add Firestore Security Rules for the new collection in `firestore.rules`
5. Add an in-page role guard if the page should be fully blocked for unauthorized roles
6. **Actually use `hasPermission()`** in components — currently unused (see §5.1)
