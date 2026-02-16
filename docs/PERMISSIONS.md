# Roles & Permissions — Complete Audit

> **Last audited:** February 17, 2026  
> **Sources:** `firestore.rules` (600+ lines) · `storage.rules` · all `app/dashboard/` pages · `lib/permissions.ts` · `components/global/sidebar.tsx` · `functions/src/index.ts` · `app/api/` routes

---

## Overview

The BAPF Insurance Portal uses **Role-Based Access Control (RBAC)** with three roles.  
Every user is assigned exactly one role in User Management → Edit User.

| Role | Intended For | Access Level |
|------|-------------|--------------|
| **Admin** | Business owners, IT admin | Full access to everything |
| **Manager** | Branch managers, team leads | Most features except delete (except documents), user mgmt & settings |
| **Employee** | Agents, field staff | Basic data entry and viewing — own records only |

---

## 1. Master Permission Matrix

The table below combines **Firestore rules** (actual security) with **UI enforcement** (what the user sees).

| Module | Admin | Manager | Employee |
|--------|-------|---------|----------|
| **Dashboard** | View (+ team stats) | View (+ team stats) | View (own stats only) |
| **Customers** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | UID Lookup only, Create |
| **Policies** | View all, Create, Edit, Delete, Export, CSV Import, Lock/Unlock | View all, Create, Edit, Export, CSV Import, Lock/Unlock | View assigned only, Create (upload+verify) |
| **Policies → Expiry** | View all | View all | View assigned only (filtered by `assigned_to`) |
| **Policies → Weekly** | View all | View all | View assigned only (filtered by `assigned_to`) |
| **Renewals** | View, Create, Edit, Delete, Export, Auto-Generate | View, Create, Edit, Export, Auto-Generate | View only |
| **Premiums** | View, Create, Edit, Delete, Export, Auto-Generate | View, Create, Edit, Export, Auto-Generate | ❌ No access (sidebar hidden + page guard) |
| **Commissions** | View, Create, Edit, Delete, Export, Bulk Calculate, Manage Rules | View, Create, Edit, Export, Bulk Calculate, Manage Rules | ❌ No access (sidebar hidden + page guard) |
| **Attendance** | View all, Create, Edit, Delete, Override, Manage Holidays | View all, Create, Edit, Override, Manage Holidays | View own, Check-in/out, Edit own (limited), Early checkout request |
| **Early Checkout** | Approve/Reject requests | Approve/Reject requests | Submit request (own only) |
| **Documents** | View, Upload, Edit, Delete | View, Upload, Edit, Delete | View, Upload |
| **Notifications** | View, Create, Edit, Delete, Broadcast | View, Edit, Delete own, Broadcast | View, Edit (own), Delete own |
| **Campaigns** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | ❌ No access (sidebar hidden + page guard) |
| **Reports** | View, Export | View, Export | ❌ No access (sidebar hidden + page guard) |
| **Audit Logs** | View, Export | View, Export | ❌ No access (sidebar hidden + page guard) |
| **Archives** | View, Export, Restore | View, Export, Restore | View only |
| **User Management** | View, Create, Edit roles, Deactivate, Delete | ❌ No access (page guard) | ❌ No access (page guard) |
| **Settings** | View, Edit | ❌ No access (page guard) | ❌ No access (page guard) |
| **Profile** | View, Edit (own) | View, Edit (own) | View, Edit (own) |

---

## 2. What Each Role Can Do — Detailed

### 2.1 Admin

The admin has **unrestricted access** to every feature in the system.

**Exclusive capabilities (admin only):**
- Create/edit/deactivate/delete users (User Management)
- Change any user's role (admin/manager/employee)
- Access and modify Settings (company info, branches)
- Manage company templates
- Delete customers, policies, renewals, premiums, commissions, campaigns
- Delete attendance records and daily reminders
- Clean up employee daily stats and daily reminders

**Shared with Manager:**
- View team stats on dashboard
- Create/edit premiums and commissions
- Bulk calculate commissions
- Manage commission rules (create, toggle, delete)
- Auto-generate premiums and renewals
- Override attendance records
- Approve/reject early checkout requests
- Manage holidays (add/remove)
- Broadcast notifications
- Create/edit campaigns
- View reports and audit logs with export
- Restore archived policies
- Export any data to Excel/CSV
- CSV import for policies
- Lock/unlock policies for employees

**Daily reminder popup:** Excluded (admin does not see it)

### 2.2 Manager

**Can do everything admin can EXCEPT:**
- ❌ Cannot access User Management
- ❌ Cannot access Settings
- ❌ Cannot manage company templates
- ❌ Cannot delete: customers, policies, renewals, premiums, commissions, campaigns, attendance
- ❌ Cannot delete daily reminders or employee daily stats

**Key capabilities:**
- View full dashboard with team stats
- Full CRUD on customers (except delete)
- Full CRUD on policies (except delete), including CSV import
- Create/edit premiums, commissions, and commission rules
- Bulk calculate commissions
- Auto-generate premiums and renewals
- Override attendance and approve early checkouts
- Manage holidays
- Broadcast notifications
- Create/edit campaigns (cannot delete)
- View reports and audit logs with export
- Restore archived policies
- Upload and delete documents

**Daily reminder popup:** Shows if no policies uploaded today

### 2.3 Employee

**Limited to data entry and own-record viewing:**

| What they CAN do | What they CANNOT do |
|-------------------|---------------------|
| View dashboard (own stats only) | See team stats row |
| Look up customers by UID | See full customer list |
| Create new customers | Edit or delete customers |
| Create policies (upload + verify) | CSV import policies |
| View assigned policies only | See all policies |
| View renewals | Edit policies, Create/edit/delete renewals |
| Check in/out for attendance | Override attendance |
| Request early checkout | Approve/reject early checkouts |
| Edit own attendance (limited fields) | Change override fields |
| Upload documents | Delete documents |
| View/mark-read own notifications | Broadcast notifications |
| View archives | Restore archived policies |
| Edit own profile | — |

**Cannot access at all:**
- ❌ Premiums, Commissions, Campaigns, Reports, Audit Logs, User Management, Settings

**Daily reminder popup:** Shows if no policies uploaded today

---

## 3. Firestore Security Rules — Per Collection

Every Firestore read/write is validated server-side. The rules below are the **actual enforced permissions** (source of truth).

### 3.1 Users (`/users/{userId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All authenticated users |
| **Create** | `isAdmin()` + valid role field | Admin only |
| **Update** | `isAdmin()` OR owner (self — can't change `role`, `branch_id`, `status`) | Admin (any field), Self (non-protected only) |
| **Delete** | `isAdmin()` | Admin only |

### 3.2 Branches (`/branches/{branchId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 3.3 Roles (`/roles/{roleId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 3.4 System Config (`/system_config/{configId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 3.5 Customers (`/customers/{customerId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + name required | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.6 Policies (`/policies/{policyId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager() \|\| (isActiveUser() && assigned_to == uid)` | Admin/Manager (all), Employee (assigned only) |
| **Create** | `isActiveUser()` + policy_type, customer_id, premium_amount > 0 | All active users |
| **Update** | `isAdminOrManager()` + premium_amount > 0 if changed | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.7 Renewals (`/renewals/{renewalId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.8 Premiums (`/premiums/{premiumId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager only |
| **Create** | `isAdminOrManager()` + amount > 0 | Admin, Manager |
| **Update** | `isAdminOrManager()` + amount > 0 if changed | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.9 Commissions (`/commissions/{commissionId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager only |
| **Create** | `isAdminOrManager()` + amount > 0 | Admin, Manager |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.10 Commission Rules (`/commission_rules/{ruleId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdminOrManager()` | Admin, Manager |

### 3.11 Attendance (`/attendance/{attendanceId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + date, status required + status in `[present, absent, leave, half-day, late]` + (own `user_id == auth.uid` OR `isAdminOrManager()`) | Self (check-in), Admin/Manager (mark absent/leave) |
| **Update** | `isAdminOrManager()` OR employee (own record, can't change `override_by`/`override_reason`) | Admin/Manager (any field), Employee (own, limited) |
| **Delete** | `isAdmin()` | Admin only |

### 3.12 Early Checkout Requests (`/early_checkout_requests/{requestId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` + reason required + status must be `pending` | Self only |
| **Update** | `isAdminOrManager()` | Admin, Manager (approve/reject) |
| **Delete** | `isAdmin()` | Admin only |

### 3.13 Notifications (`/notifications/{notificationId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + user_id required | All active users |
| **Update** | Owner only (`resource.data.user_id == auth.uid`) | Self only (mark as read) |
| **Delete** | `isAdmin()` OR owner | Admin, Self |

### 3.14 Documents (`/documents/{documentId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + name required | All active users |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdminOrManager()` | Admin, Manager |

### 3.15 Campaigns (`/campaigns/{campaignId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isAdminOrManager()` + name required | Admin, Manager |
| **Update** | `isAdminOrManager()` | Admin, Manager |
| **Delete** | `isAdmin()` | Admin only |

### 3.16 Audit Logs (`/audit_logs/{logId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager only |
| **Create** | `isActiveUser()` + user_id, action, module required | All active users (client-side logging) |
| **Update** | `false` | Nobody — immutable |
| **Delete** | `false` | Nobody — immutable |

### 3.17 Weekly Aggregations (`/weekly_aggregations/{aggId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager |
| **Write** | `false` | Nobody — Cloud Functions only |

### 3.18 Company Templates (`/company_templates/{templateId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdmin()` | Admin only |

### 3.19 Holidays (`/holidays/{holidayId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isAdminOrManager()` | Admin, Manager |

### 3.20 Counters (`/counters/{counterId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Write** | `isActiveUser()` + current must be positive int | All (auto-increment for UIDs) |

### 3.21 Daily Reminders (`/daily_reminders/{reminderId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` | Self only |
| **Update** | Owner only | Self only |
| **Delete** | `isAdmin()` | Admin only |

### 3.22 Employee Daily Stats (`/employee_daily_stats/{statId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + own `user_id == auth.uid` | Self only |
| **Update** | Owner only | Self only |
| **Delete** | `isAdmin()` | Admin only |

### 3.23 Policy Verification Log (`/policy_verification_log/{logId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAuthenticated()` | All |
| **Create** | `isActiveUser()` + policy_id required | All active users |
| **Update** | `false` | Nobody — immutable |
| **Delete** | `false` | Nobody — immutable |

### 3.24 Daily Aggregations (`/daily_aggregations/{aggId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager |
| **Write** | `false` | Nobody — Cloud Functions only (Admin SDK bypasses rules) |

### 3.25 Archived Audit Logs (`/archived_audit_logs/{logId}`)

| Operation | Rule | Who |
|-----------|------|-----|
| **Read** | `isAdminOrManager()` | Admin, Manager |
| **Write** | `false` | Nobody — Cloud Functions only (Admin SDK bypasses rules) |

### 3.26 Catch-All

All undefined collections are **explicitly denied** by a catch-all rule: `match /{document=**} { allow read, write: if false; }`. No collection outside the ones listed above is accessible.

---

## 4. Dashboard UI — Role-Gated Elements

This section documents what each role **sees** in the UI per page.

### 4.1 Dashboard Home (`/dashboard`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Personal stat cards | ✅ | ✅ | ✅ |
| Team stats row (Present Today, On Leave, etc.) | ✅ | ✅ | ❌ |
| Quick Actions bar | ✅ | ✅ | ✅ |
| "Add Customer" quick action | ✅ | ✅ | ✅ |
| "New Policy" quick action | ✅ | ✅ | ✅ |
| "Record Premium" quick action | ✅ | ✅ | ❌ |
| "View Reports" quick action | ✅ | ✅ | ❌ |
| "Audit Logs" quick action | ✅ | ✅ | ❌ |
| Overdue alerts | ✅ | ✅ | ✅ |
| Upcoming renewals | ✅ | ✅ | ✅ |
| Recent activity feed | ✅ | ✅ | ✅ |

### 4.2 Customers (`/dashboard/customers`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Full customer list | ✅ | ✅ | ❌ |
| Customer Lookup (UID only) | ❌ | ❌ | ✅ |
| Add Customer button | ✅ | ✅ | ❌ |
| Edit customer | ✅ | ✅ | ❌ |
| Delete customer | ✅ | ❌ | ❌ |
| Customer detail → Edit button | ✅ | ✅ | ❌ |
| Customer detail → Delete button | ✅ | ❌ | ❌ |

### 4.3 Policies (`/dashboard/policies`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| All policies list | ✅ | ✅ | ❌ |
| Assigned policies only | ❌ | ❌ | ✅ |
| "Add Policy" button | ✅ | ✅ | ✅ |
| Create policy (Upload + verify) | ✅ | ✅ | ✅ |
| CSV Import button | ✅ | ✅ | ❌ |
| Bulk Import dialog | ✅ | ✅ | ❌ |
| Edit any policy | ✅ | ✅ | ❌ |
| Edit assigned & unlocked policy | ❌ | ❌ | ❌ |
| Lock/Unlock policy for employee | ✅ | ✅ | ❌ |
| Delete policy | ✅ | ❌ | ❌ |

### 4.4 Policies → Expiry (`/dashboard/policies/expiry`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View expiring policies | ✅ (all) | ✅ (all) | ✅ (assigned only) |
| Renew button | ✅ | ✅ | ❌ |

### 4.5 Policies → Weekly (`/dashboard/policies/weekly`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View weekly policy data | ✅ (all) | ✅ (all) | ✅ (assigned only) |

### 4.6 Renewals (`/dashboard/renewals`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View renewals list | ✅ | ✅ | ✅ |
| Auto-Generate (30 days) button | ✅ | ✅ | ❌ |

### 4.7 Premiums (`/dashboard/premiums`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| **Page guard** (blocks entire page) | ✅ | ✅ | ❌ (blocked) |
| Sidebar link visible | ✅ | ✅ | ❌ |
| Auto-Generate premiums button | ✅ | ✅ | — |
| Premium quick actions (status change) | ✅ | ✅ | — |
| Premium chart toggle | ✅ | ✅ | — |

### 4.8 Commissions (`/dashboard/commissions`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| **Page guard** (blocks entire page) | ✅ | ✅ | ❌ (blocked) |
| Sidebar link visible | ✅ | ✅ | ❌ |
| Calculate All button | ✅ | ✅ | — |
| Commission Rules tab | ✅ | ✅ | — |
| Add Rule dialog | ✅ | ✅ | — |
| Toggle/Delete rule | ✅ | ✅ | — |

### 4.9 Attendance (`/dashboard/attendance`)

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

### 4.10 Documents (`/dashboard/documents`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View documents | ✅ | ✅ | ✅ |
| Upload document | ✅ | ✅ | ✅ |
| Delete document button | ✅ | ✅ | ❌ |

### 4.11 Notifications (`/dashboard/notifications`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View notifications | ✅ | ✅ | ✅ |
| Mark as read | ✅ | ✅ | ✅ |
| Delete own notifications | ✅ | ✅ | ✅ |
| Broadcast Notification button | ✅ | ✅ | ❌ |

### 4.12 Campaigns (`/dashboard/campaigns`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| **Page guard** (blocks entire page) | ✅ | ✅ | ❌ (blocked) |
| Sidebar link visible | ✅ | ✅ | ❌ |

### 4.13 Reports (`/dashboard/reports`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| **Page guard** (blocks entire page) | ✅ | ✅ | ❌ (blocked) |
| Sidebar link visible | ✅ | ✅ | ❌ |

### 4.14 Audit Logs (`/dashboard/audit-logs`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| **Page guard** (blocks entire page) | ✅ | ✅ | ❌ (blocked) |
| Sidebar link visible | ✅ | ✅ | ❌ |

### 4.15 Archives (`/dashboard/archives`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View archived policies | ✅ | ✅ | ✅ |
| Actions column (Restore) | ✅ | ✅ | ❌ |

### 4.16 User Management (`/dashboard/users`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ❌ | ❌ |
| **Page guard** (strict admin-only) | ✅ | ❌ (blocked) | ❌ (blocked) |

### 4.17 Settings (`/dashboard/settings`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| Sidebar link visible | ✅ | ❌ | ❌ |
| **Page guard** (strict admin-only) | ✅ | ❌ (blocked) | ❌ (blocked) |

### 4.18 Profile (`/dashboard/profile`)

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| View/edit own profile | ✅ | ✅ | ✅ |

### 4.19 Daily Reminder Popup

| UI Element | Admin | Manager | Employee |
|------------|:-----:|:-------:|:--------:|
| "No policies uploaded" popup | ❌ (excluded) | ✅ | ✅ |

---

## 5. Sidebar Navigation by Role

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

## 6. How Permissions Are Enforced

### Layer 1 — Client-side UI

- **Sidebar filtering:** Menu items rendered based on `item.roles.includes(role)` in `components/global/sidebar.tsx`
- **In-page guards:** Pages with `if (!isAdminOrManager) return <Shield />` block:
  - Premiums, Commissions, Reports, Campaigns, Audit Logs → admin/manager required
  - Users, Settings → admin-only (`dbUser.role !== "admin"`)
- **Conditional rendering:** Action buttons (Edit, Delete, Export, Override) are hidden when the role lacks permission
- **Alternate views:** Customers page shows `<CustomerLookup />` for employees instead of full list

### Layer 2 — Firestore Security Rules

- Every read/write is validated by `firestore.rules` (562 lines)
- Helper functions check role from the user's Firestore document: `isAdmin()`, `isManager()`, `isEmployee()`, `isAdminOrManager()`
- Active status is checked via `isActiveUser()` for write operations
- Deactivated users are blocked even within their auth token window
- Document size limits enforced: small (10KB), standard (50KB), large (500KB)

### Layer 3 — API Routes

- Server-side routes (`/api/auth/*`, `/api/users/*`, etc.) verify Firebase Auth tokens
- Login uses Admin SDK to bypass Firestore rules for initial user data fetch
- Session cookies (`__session`) are HttpOnly and validated server-side

### Layer 4 — Firebase Storage

- Storage rules in `storage.rules` control file uploads/downloads
- Uses Firebase Auth **custom claims** (`request.auth.token.role`) for role checks
- Custom claims are synced automatically via Cloud Function `syncCustomClaims` whenever a user's role or status changes in Firestore

### Layer 5 — Cloud Functions

| Function | Trigger | Purpose |
|----------|---------|--------|
| `autoMarkAbsent` | Scheduled (23:30 IST, Mon–Fri) | Marks absent employees with no attendance record |
| `autoArchiveExpiredPolicies` | Scheduled (02:00 IST daily) | Archives policies expired ≥1 year |
| `computeDailyAggregations` | Scheduled (01:00 IST daily) | Pre-computes report stats |
| `archiveOldAuditLogs` | Scheduled (1st of month, 03:00 IST) | Archives audit logs >12 months |
| `cascadeCustomerUpdates` | Firestore trigger (customer update) | Propagates name/phone changes to policies |
| `syncCustomClaims` | Firestore trigger (user update) | Syncs role/status to Auth custom claims for Storage rules |

---

## 7. `lib/permissions.ts` — Centralized Matrix

The file defines a `PERMISSIONS` matrix and exports `hasPermission()`, `getAccessibleModules()`, `getMenuItemsForRole()`, and `getAllowedActions()`.

**Current status:** `hasPermission()` is **defined but never called** by any page or component. All pages use inline `role === "admin" || role === "manager"` checks. The sidebar uses `ALL_MENU_ITEMS.roles` for filtering.

The matrix is kept in sync for reference purposes. Here's the current state:

| Module | Admin | Manager | Employee |
|--------|-------|---------|----------|
| dashboard | view | view | view |
| customers | view, create, edit, delete, export | view, create, edit, export | view, create |
| policies | view, create, edit, delete, export | view, create, edit, export | view, create |
| renewals | view, create, edit, delete, export | view, create, edit, export | view |
| premiums | view, create, edit, delete, export | view, create, edit, export | — |
| commissions | view, create, edit, delete, export | view, create, edit, export | — |
| attendance | view, create, edit, delete, export | view, create, edit, export | view, create, edit |
| documents | view, create, edit, delete, export | view, create, edit, delete, export | view, create |
| notifications | view, create, edit, delete, broadcast | view, edit, delete, broadcast | view, edit, delete |
| campaigns | view, create, edit, delete, export | view, create, edit, export | — |
| reports | view, export | view, export | — |
| audit-logs | view, export | view, export | — |
| archives | view, export, restore | view, export, restore | view |
| users | view, create, edit, delete | — | — |
| settings | view, edit | — | — |
| profile | view, edit | view, edit | view, edit |

---

## 8. Known Issues & Discrepancies

### 8.1 `hasPermission()` Unused (Low)

**Impact:** Low  
**Location:** `lib/permissions.ts`

The centralized `hasPermission()` function is never called. All 15+ pages duplicate inline role checks like `role === "admin" || role === "manager"`. This creates maintenance risk — changing permissions requires editing many files.

**Recommendation:** Gradually refactor pages to use `hasPermission(role, module, action)`.

### 8.2 Data Fetching Before Role Guard (Info)

**Impact:** Informational  
**Location:** Premiums, Commissions, Reports, Audit Logs pages

Pages with role guards call SWR data-fetching hooks **before** the guard check (required by React Rules of Hooks). This means an unauthorized user triggers a network request before the guard blocks rendering. The request will fail at Firestore rules anyway, but it's a wasted call.

**Recommendation:** Pass `null` as the SWR key when the user doesn't have permission.

---

## 9. Changing a User's Role

1. Go to **User Management** (Admin only, sidebar → "User Management")
2. Click the user's row → **Edit**
3. Select new role from the dropdown (Admin / Manager / Employee)
4. Save — change takes effect on the user's next page load

---

## 10. Adding a New Module

To add a new module to the RBAC system:

1. Add the module name to the `AppModule` type in `lib/permissions.ts`
2. Add the allowed actions for each role in the `PERMISSIONS` matrix
3. Add a sidebar entry in `ALL_MENU_ITEMS` with the appropriate roles
4. Add Firestore Security Rules for the new collection in `firestore.rules`
5. Add an in-page role guard if the page should be fully blocked for unauthorized roles
6. Add conditional rendering for action buttons based on role
7. **Consider using `hasPermission()`** in components instead of inline checks

---

## 11. Previous Issues — Resolved

| Issue | Status | Details |
|-------|--------|---------|
| Hooks-before-return violation (premiums, commissions, reports) | ✅ Fixed Feb 2026 | Moved all hooks above role guard early returns |
| `permissions.ts` manager premiums/commissions wrong actions | ✅ Fixed | Updated to `view, create, edit, export` |
| Documents delete Firestore rule mismatch | ✅ Fixed | Rule updated to `isAdminOrManager()` |
| Holidays Firestore rule manager mismatch | ✅ Fixed | Rule updated to `isAdminOrManager()` |
| Missing page guards (premiums, commissions, reports) | ✅ Fixed | Added "Admin or Manager access required" guards |
| Misleading `isAdmin` variable naming | ✅ Fixed | Renamed to `isAdminOrManager` across all pages |
| Policies/expiry missing employee filter | ✅ Fixed Feb 2026 | Added `assigned_to` filter via `visiblePolicies` useMemo |
| Policies/weekly missing employee filter | ✅ Fixed Feb 2026 | Added `assigned_to` filter via `allPolicies` useMemo |
| QuickActionsBar links visible to employees | ✅ Fixed Feb 2026 | Record Premium, View Reports, Audit Logs now hidden for employees |
| Premiums dual `allow create` bypassing amount validation | ✅ Fixed Feb 2026 | Consolidated to single rule: `isAdminOrManager()` + `amount > 0` |
| Notifications delete using `isAuthenticated()` | ✅ Fixed Feb 2026 | Changed to `isActiveUser()` to block deactivated users |
| Custom claims not synced on role change | ✅ Fixed Feb 2026 | Added `syncCustomClaims` Cloud Function trigger |
| User create not setting `status` in custom claims | ✅ Fixed Feb 2026 | `/api/users/create` now sets `{ role, status: "active" }` |
| Duplicate Firestore indexes | ✅ Fixed Feb 2026 | Removed 4 duplicate indexes (commissions, notifications x2, audit_logs) |
| Login endpoint missing rate limiting | ✅ Fixed Feb 2026 | Added 10 req/min per IP rate limit to `/api/auth/login` |
| Campaigns page missing data table | ✅ Fixed Feb 2026 | Restored stats cards, filters, and full data table |
| Employee policy Edit button visible despite Firestore deny | ✅ Fixed Feb 2026 | Edit button now admin/manager only |
| Missing Firestore catch-all deny rule | ✅ Fixed Feb 2026 | Added explicit `match /{document=**} { allow read, write: if false; }` |
| WhatsApp button visible to employees on renewals | ✅ Fixed Feb 2026 | Wrapped in `isAdminOrManager` guard |
| Premium/Commission status dialogs missing role guard | ✅ Fixed Feb 2026 | Added `canUpdate` guards to PremiumStatusDialog, PremiumQuickActions, CommissionStatusDialog, CommissionQuickActions |
| `user.id` vs `user.uid` mismatch in use-policies.ts | ✅ Fixed Feb 2026 | Changed to `user.uid` in 4 places (employee filter + SWR keys) |
| Vision API missing role guard and payload limit | ✅ Fixed Feb 2026 | Added admin/manager role check, 20MB payload limit, mimeType whitelist |
| Storage rules policy update too permissive | ✅ Fixed Feb 2026 | Changed from `isAuthenticated()` to `isAdminOrManager()` |
| Missing Firestore rules for daily_aggregations, archived_audit_logs | ✅ Fixed Feb 2026 | Added read: `isAdminOrManager()`, write: denied (Cloud Functions use Admin SDK) |
| permissions.ts matrix mismatches (8+ entries) | ✅ Fixed Feb 2026 | Added restore, broadcast actions; fixed manager docs delete, employee notifications delete |
| PERMISSIONS.md 6 internal contradictions | ✅ Fixed Feb 2026 | Fixed policy read/premium read/commission read rules, employee edit claims, renew button, manager notifications |