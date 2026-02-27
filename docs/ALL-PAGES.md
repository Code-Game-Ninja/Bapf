# BAPF — All Pages & Routes Documentation

> Full audit of every page, API route, what it does, who can access it, and known issues.
> Last updated: 27 Feb 2026

---

## Table of Contents

1. [Public Routes](#1-public-routes)
2. [Dashboard Overview](#2-dashboard-overview)
3. [Customers Module](#3-customers-module)
4. [Policies Module](#4-policies-module)
5. [Renewals Module](#5-renewals-module)
6. [Premiums Module](#6-premiums-module)
7. [Commissions Module](#7-commissions-module)
8. [Users Module](#8-users-module)
9. [Documents Module](#9-documents-module)
10. [Attendance Module](#10-attendance-module)
11. [Reports & Analytics](#11-reports--analytics)
12. [Campaigns Module](#12-campaigns-module)
13. [Notifications Module](#13-notifications-module)
14. [Audit Logs Module](#14-audit-logs-module)
15. [Archives Module](#15-archives-module)
16. [Settings Module](#16-settings-module)
17. [Profile Module](#17-profile-module)
18. [API Routes](#18-api-routes)
19. [Cross-Page Status Comparison](#19-cross-page-status-comparison)
20. [Known Issues & Fixes Applied](#20-known-issues--fixes-applied)

---

## 1. Public Routes

### `/` — Root
- **File:** `app/page.tsx`
- **What it does:** Redirects to `/dashboard` immediately. The dashboard layout handles auth — if not logged in, redirects to `/login`.
- **Access:** Everyone (redirect only)

### `/login` — Login Page
- **File:** `app/login/page.tsx`
- **What it does:** Email + password login form with Zod validation. Shows demo credentials picker (dev/staging only). Has "Forgot Password" dialog. On success, redirects to the `redirect` query param or `/dashboard`.
- **Access:** Unauthenticated users only (redirects away if already logged in)
- **Features:**
  - Email/password form (react-hook-form + Zod)
  - Show/hide password toggle
  - "Forgot Password" dialog (sends Firebase password reset email)
  - Demo credentials picker for testing
  - Animated entrance with framer-motion

---

## 2. Dashboard Overview

### `/dashboard` — Main Dashboard
- **File:** `app/dashboard/page.tsx`
- **What it does:** Home page after login. Shows stats cards, recent activity feed, attendance widget, upcoming renewals, overdue alerts, and quick action buttons.
- **Access:** All authenticated users
- **Role differences:**
  - **Admin/Manager:** See secondary stat row (present today, on leave, commission earned, overdue premiums)
  - **Employee:** See basic stats only
- **Data hooks:** `useDashboardStats()`, `useRecentActivity(8)`, `useUpcomingRenewals()`, `useOverdueItems()`
- **Widgets:**
  - `StatCardGrid` — total policies, customers, renewals due, premiums collected
  - `RecentActivityFeed` — last 8 audit log entries
  - `AttendanceWidget` — today's check-in/out status
  - `QuickActionsBar` — shortcuts to common actions
  - `UpcomingRenewalsWidget` — next renewals due
  - `OverdueAlerts` — overdue premiums/renewals

---

## 3. Customers Module

### `/dashboard/customers` — Customer List
- **File:** `app/dashboard/customers/page.tsx`
- **What it does:** Lists all customers with search, pagination (20/page), and CRUD actions.
- **Access:**
  - **Admin/Manager:** Full `CustomerListView` — search, add, edit, delete, view details
  - **Employee:** Sees only `CustomerLookup` — can search for a customer by UID to view their details
- **Data hooks:** `useCustomers()`, `invalidateCustomers()`
- **Features:**
  - Search by name/email/phone/UID
  - Add Customer button → `CustomerForm` dialog
  - Table: name, email, phone, UID, actions (view/edit/delete)
  - Copy UID to clipboard
  - Mobile responsive card view

### `/dashboard/customers/[id]` — Customer Detail
- **File:** `app/dashboard/customers/[id]/page.tsx`
- **What it does:** Full profile of a single customer with linked policies.
- **Access:** All roles can view. Edit = admin/manager. Delete = admin only.
- **Data hooks:** `useCustomer(id)`, `usePoliciesByCustomer(id)`
- **Features:**
  - Customer info card (name, email, phone, address, UID)
  - Copy UID button
  - Edit customer dialog (admin/manager)
  - Delete with confirmation (admin)
  - Linked policies table with status badges
  - Back navigation

### `/dashboard/customers/credentials` — Portal Credentials
- **File:** `app/dashboard/customers/credentials/page.tsx`
- **What it does:** Manages customer portal login accounts. Shows stored passwords, lets admin change passwords and enable/disable portal access.
- **Access:** Admin/Manager only (hard guard — employees see "no permission")
- **Data hooks:** `useFirestoreCollection<PortalUser>("portal-users-all", "customer_portal_users")`
- **Features:**
  - Search portal users
  - Paginated table (20/page)
  - Show/hide password per row
  - Copy password to clipboard
  - Change password dialog (generates new or enter custom)
  - Toggle portal access (enable/disable Firebase Auth account)

---

## 4. Policies Module

### `/dashboard/policies` — Policy List
- **File:** `app/dashboard/policies/page.tsx` (695 lines)
- **What it does:** Main policy management page. Full CRUD with filtering, bulk import, and export.
- **Access:**
  - **Admin/Manager:** See all policies. Can add, edit, delete, import, export.
  - **Employee:** See only `assigned_to` policies. Can view only.
- **Data hooks:** `usePolicies()`, `usePolicyCount()`, `invalidatePolicies()`
- **Features:**
  - Search by policy number/customer name
  - Filter by status (active/expired/cancelled), type, insurer
  - Add Policy → `PolicyForm` dialog
  - Bulk Import (CSV/Excel) → `BulkImport` component
  - Bulk PDF Import → `BulkPdfImport` component
  - Export to CSV/Excel
  - Table: policy number, customer, type, premium, insurer, status, dates, actions
  - Row actions: view details, edit, delete (admin), send email reminder
  - Pagination (20/page)
  - Mobile card view

### `/dashboard/policies/[id]` — Policy Detail
- **File:** `app/dashboard/policies/[id]/page.tsx`
- **What it does:** Full detail view of a single policy with linked customer, actions, remark system.
- **Access:** All roles can view. Admin/manager can edit, archive, cancel. Employee can view if assigned.
- **Data hooks:** `usePolicy(policyId)`, `useCustomer(policy?.customer_id)`, `invalidateArchives()`
- **Features:**
  - Tabbed detail view
  - Status badge (active/expired/cancelled/archived)
  - Edit form dialog (admin/manager)
  - Lock/Unlock for employee (prevent edits)
  - Archive/Cancel with confirmation
  - Remark system (add/edit notes)
  - Copy fields (policy number, customer ID)
  - Linked customer info card
  - Action dropdown menu

### `/dashboard/policies/weekly` — Weekly Expiry View
- **File:** `app/dashboard/policies/weekly/page.tsx`
- **What it does:** Shows policies expiring in a selected ISO week with a bar chart and daily breakdown.
- **Access:** All roles. Employees see only their assigned policies.
- **Data hooks:** `usePolicies()`, `useAuth()`
- **Features:**
  - ISO week navigation (prev/next/today)
  - Bar chart (Recharts, dynamically imported for code splitting)
  - Table grouped by weekday
  - CSV/Excel export
  - Empty state

### `/dashboard/policies/expiry` — Expiry Tracker
- **File:** `app/dashboard/policies/expiry/page.tsx`
- **What it does:** Groups policies into 5 expiry buckets for renewal planning.
- **Access:** All roles. Employees see only their assigned policies.
- **Data hooks:** `usePolicies()`, `useAuth()`
- **Expiry Buckets:**
  1. Already expired
  2. Expiring in next 7 days
  3. Expiring in next 30 days
  4. Expiring in next 90 days
  5. Beyond 90 days
- **Features:**
  - Tab navigation per bucket
  - Search + pagination (20/page)
  - CSV/Excel export
  - One-click "Renew" action per policy

---

## 5. Renewals Module

### `/dashboard/renewals` — Renewals List
- **File:** `app/dashboard/renewals/page.tsx` (843 lines)
- **What it does:** Tracks policy renewal lifecycle. List view + calendar view.
- **Access:** All roles can view. Admin/manager can generate renewals, delete, and update status.
- **Data hooks:** `useRenewals()`, `useRenewalStats()`, `useOverdueRenewals()`, `invalidateRenewals()`
- **Statuses:** `due` → `contacted` → `renewed` | `lost`
- **Features:**
  - List/Calendar view toggle
  - Status filter (due/contacted/renewed/lost)
  - Search by policy number/customer name
  - Pagination (20/page)
  - Status update dialog
  - Quick action buttons (mark contacted, mark renewed)
  - WhatsApp reminder link
  - Delete renewal (admin/manager)
  - Generate renewals from expiring policies
  - Export button

### `/dashboard/renewals/[id]` — Renewal Detail
- **File:** `app/dashboard/renewals/[id]/page.tsx`
- **What it does:** Full detail for a single renewal with linked policy info.
- **Access:** All roles can view. Status update = admin/manager only.
- **Data hooks:** `useRenewal(id)`, `usePolicy(renewal?.policy_id)`
- **Features:**
  - Renewal status badge + update dropdown
  - Notes field
  - WhatsApp reminder
  - Linked policy info card
  - Timeline/history

---

## 6. Premiums Module

### `/dashboard/premiums` — Premium Tracking
- **File:** `app/dashboard/premiums/page.tsx`
- **What it does:** Tracks premium collection for all policies. Stats, filter, generate, export.
- **Access:** Admin/Manager only (hard guard — employees see "access required")
- **Data hooks:** `usePremiums(statusFilter?)`, `usePremiumStats()`, `invalidatePremiums()`
- **Statuses:** `pending` → `collected` | `overdue`
- **Features:**
  - Stats cards (pending/collected/overdue/total with ₹ amounts)
  - Status filter dropdown
  - Search by policy number/user name
  - Pagination (20/page)
  - Generate all premiums for active policies
  - Chart toggle
  - Status update dialog
  - Quick actions (mark collected)
  - Delete premium (admin)
  - Export button

### `/dashboard/premiums/[id]` — Premium Detail
- **File:** `app/dashboard/premiums/[id]/page.tsx` (340 lines)
- **What it does:** Detail view of a single premium record with status update and notes.
- **Access:** Admin/Manager only (hard guard — hooks now before guard, **fixed**)
- **Data hooks:** `usePremium(id)`, `policyService.getById()` (via useEffect)
- **Features:**
  - Status update dropdown + save
  - Notes textarea
  - Linked policy info card
  - Status badge

---

## 7. Commissions Module

### `/dashboard/commissions` — Commission Tracking
- **File:** `app/dashboard/commissions/page.tsx` (737 lines)
- **What it does:** Manages agent commissions and commission rules. Two-tab UI.
- **Access:** Admin/Manager only (guard after hooks)
- **Data hooks:** `useCommissions(statusFilter?)`, `useCommissionStats()`, `useCommissionRules()`, `invalidateCommissions()`
- **Statuses:** `pending` → `approved` → `paid`
- **Features:**
  - **Commissions Tab:**
    - Stats cards (pending/approved/paid/total with ₹ amounts)
    - Status filter + search
    - Paginated table (20/page)
    - Quick actions (Approve, Mark Paid)
    - View status dialog
    - Delete commission (admin only)
    - Export button
    - **Calculate All** — scans active policies against rules, creates pending commissions for unmatched
  - **Rules Tab:**
    - Table of commission rules (policy type, commission type, value, premium range, insurer, active toggle)
    - Add Rule dialog (react-hook-form + Zod)
    - Edit Rule — also **recalculates all pending commissions** linked to that rule
    - Toggle rule active/inactive
    - Delete rule

### `/dashboard/commissions/[id]` — Commission Detail
- **File:** `app/dashboard/commissions/[id]/page.tsx` (392 lines)
- **What it does:** Detail view of a single commission with inline status update.
- **Access:** Admin/Manager only (guard after all hooks, **fixed**)
- **Data hooks:** `useCommission(id)`, `policyService.getById()` (via useEffect)
- **Features:**
  - Commission details card (policy number, amount, status, agent, dates)
  - Linked policy card (customer, type, premium, insurer, status)
  - Status update panel (only shows forward options: approved, paid)
  - Quick action buttons (Approve, Mark Paid)
  - "Paid" terminal state — shows green checkmark, locked

### Rule Change → Recalculation Behavior
When an admin edits a commission rule:
1. The rule is updated in `commission_rules` collection
2. `recalculatePendingByRule(ruleId)` runs automatically
3. All **pending** commissions linked to that rule_id are recalculated using the new rate/type
4. **Approved and Paid commissions are NOT touched** — they're locked at their original amount
5. Toast shows how many commissions were updated (e.g., "Rule updated — 5 pending commission(s) recalculated")

---

## 8. Users Module

### `/dashboard/users` — User Management
- **File:** `app/dashboard/users/page.tsx`
- **What it does:** Manage internal users (admins, managers, employees).
- **Access:** No explicit hard guard *(potential issue — see Known Issues)*
- **Data hooks:** `useUsers()`, `useAuth()`, `useAppSettings()`
- **Features:**
  - Search by name/email
  - Role filter dropdown
  - Create User dialog (name, email, password, role, phone) with Zod validation
  - Edit User dialog
  - Password min-length from `settings.password_min_length`
  - Table: name, email, role badge, status

---

## 9. Documents Module

### `/dashboard/documents` — Document List
- **File:** `app/dashboard/documents/page.tsx`
- **What it does:** Upload, view, and manage documents linked to policies/customers.
- **Access:** All roles can view. Upload/delete actions shown conditionally for admin/manager.
- **Data hooks:** `useDocuments()`, `useDocumentStats()`
- **Features:**
  - Search by document name
  - Type filter dropdown
  - Pagination (15/page)
  - Upload dialog
  - Document type badge
  - File type icon + size display
  - Delete button (admin/manager)
  - View/download action

### `/dashboard/documents/[id]` — Document Detail
- **File:** `app/dashboard/documents/[id]/page.tsx`
- **What it does:** Full metadata view for a single document.
- **Access:** All roles can view. Download/delete = admin/manager.
- **Data hooks:** `useDocument(id)`
- **Features:**
  - Document name, type, size, linked policy/customer, uploaded by, date
  - Download + Delete actions

---

## 10. Attendance Module

### `/dashboard/attendance` — Attendance Dashboard
- **File:** `app/dashboard/attendance/page.tsx` (681 lines)
- **What it does:** Full attendance management — check-in/out, calendar, admin overview, early checkout handling, holidays.
- **Access:** All roles. Role-specific views:
  - **Employee:** Check in/out, view own calendar/history
  - **Admin/Manager:** See all staff, stats cards, approve early checkouts, manage holidays, send email reminders
- **Data hooks:** `useTodayAttendance()`, `useTodayAllAttendance()`, `useTodayStats()`, `useUserMonthAttendance()`, `useUserMonthlyStats()`, `useHolidays()`, `useAttendanceByDate()`, `usePendingEarlyCheckouts()`, `useMyTodayEarlyCheckout()`, `useAppSettings()`
- **Features:**
  - Check-in/Check-out button
  - Today stats cards (present, absent, on leave, late arrivals)
  - Calendar view with month navigation
  - Date-specific attendance records
  - Holiday Manager (add/edit/delete holidays)
  - Early checkout request + approval flow
  - Override dialog (admin can override check-in/out times)
  - Email reminder to absent staff
  - Delete attendance record

### `/dashboard/attendance/[id]` — Attendance Detail
- **File:** `app/dashboard/attendance/[id]/page.tsx`
- **What it does:** Detail view of a single attendance record.
- **Access:** All roles can view. Override = admin/manager.
- **Data hooks:** `useSWR<Attendance>()` with `attendanceService.getById()`
- **Features:**
  - Record detail (date, check-in/out times, status, duration)
  - Override dialog
  - Back button

---

## 11. Reports & Analytics

### `/dashboard/reports` — Reports Dashboard
- **File:** `app/dashboard/reports/page.tsx`
- **What it does:** Executive-grade analytics with charts, breakdowns, and export.
- **Access:** Admin/Manager only (hard guard after all hooks)
- **Data hooks:** 15+ hooks including `useExecutiveSummary()`, `usePolicyTypeBreakdown()`, `usePolicyStatusBreakdown()`, `useMonthlyPoliciesCreated()`, `useTopInsurers()`, `usePolicyFinancials()`, `useMonthlyPremiumCollection()`, `usePremiumCollectionRate()`, `useCommissionSummary()`, `useMonthlyCommissions()`, `useRenewalBreakdown()`, `useMonthlyRenewals()`, `useRenewalConversionRate()`, `useMonthlyCustomerGrowth()`, `useAttendanceOverview()`
- **Report Sections:**
  - Executive Summary cards
  - Policy breakdown (pie chart by type, bar chart by status)
  - Monthly policies created (line chart)
  - Top insurers (bar chart)
  - Premium collection (bar chart + collection rate)
  - Commission summary + monthly trend
  - Renewal breakdown + conversion rate
  - Customer growth (line chart)
  - Attendance overview (month/year selector)
- **Export:** Excel export per section

---

## 12. Campaigns Module

### `/dashboard/campaigns` — Campaign Management
- **File:** `app/dashboard/campaigns/page.tsx`
- **What it does:** Track marketing/outreach campaigns with budget, status, and channel info.
- **Access:** Admin/Manager only (hard guard)
- **Data hooks:** `useCampaigns()`, `useCampaignStats()`, `invalidateCampaigns()`
- **Statuses:** `draft` → `active` → `completed` | `paused`
- **Features:**
  - Search + status/channel filters
  - Stats cards
  - Add Campaign dialog (name, description, channel, budget, start/end dates) with Zod
  - Edit Campaign
  - Delete (admin only)
  - Table with status badges
  - Export button

---

## 13. Notifications Module

### `/dashboard/notifications` — Notification Center
- **File:** `app/dashboard/notifications/page.tsx`
- **What it does:** View and manage in-app notifications for the current user.
- **Access:** All roles see their own notifications. Admin/manager can compose/send notifications.
- **Data hooks:** `useNotifications()`, `useUnreadCount()`, `useUsers()`
- **Features:**
  - Tabs: All / Unread / Read
  - Pagination (15/page)
  - Mark as read (single)
  - Mark all as read
  - Clear all (with confirmation)
  - Compose & send notification (admin/manager → select user/all)
  - Notification type icons (info/warning/success/error)

---

## 14. Audit Logs Module

### `/dashboard/audit-logs` — Audit Logs
- **File:** `app/dashboard/audit-logs/page.tsx`
- **What it does:** View all system audit logs with filtering and detail view.
- **Access:** Admin/Manager only (hard guard)
- **Data hooks:** `useAuditLogs()`, `useAuditStats()`
- **Features:**
  - Search by user name or description
  - Action filter (create/update/delete/login/logout)
  - Module filter (users/policies/customers/commissions/etc.)
  - Date range filter
  - Pagination (20/page)
  - Click row → detail dialog (shows full JSON)
  - Stats cards
  - Export button
  - Action/module badges with colors

---

## 15. Archives Module

### `/dashboard/archives` — Archived/Cancelled/Expired Policies
- **File:** `app/dashboard/archives/page.tsx`
- **What it does:** Browse policies that are no longer active — archived, cancelled, or expired.
- **Access:** All roles can view. Restore action = admin/manager only.
- **Data hooks:** `useArchives()`, `useArchivedPolicies()`, `useCancelledPolicies()`, `useExpiredPolicies()`, `useArchiveStats()`, `invalidateArchives()`
- **Features:**
  - Tabs: All / Archived / Cancelled / Expired
  - Search filter
  - Stats cards
  - Restore policy action (admin/manager, with confirmation dialog)
  - Export button

---

## 16. Settings Module

### `/dashboard/settings` — Application Settings
- **File:** `app/dashboard/settings/page.tsx`
- **What it does:** Configure all application settings organized by category.
- **Access:** Admin only (hard guard — managers and employees see "access required")
- **Data hooks:** `useAuth()`, `useSettings()`
- **Categories (tabs):**
  - General (welcome message, company name, logo)
  - Policy (auto-numbering, verification required, etc.)
  - Attendance (check-in time, grace period, auto-checkout)
  - Branches (manage branch offices)
  - Notifications (email templates, push settings)
  - Commissions (default rates, auto-calculate toggle)
  - Holidays (manage public holidays)
  - Security (password min-length, session timeout)
  - Dropdowns (custom select options for forms)
  - Company Templates (email signatures, headers)
- **Features:**
  - Dynamic form rendering per category
  - Field types: text, email, number, time, select, switch, textarea, multi-check
  - "Seed Defaults" button
  - Audit logging on every config change

---

## 17. Profile Module

### `/dashboard/profile` — My Profile
- **File:** `app/dashboard/profile/page.tsx`
- **What it does:** View and edit own profile. See recent activity.
- **Access:** All authenticated users
- **Data hooks:** `useAuth()`, `auditLogService.getByUser()` (in useEffect)
- **Features:**
  - Profile card (name, email, phone, role badge, bio)
  - Edit dialog (name, phone, bio) with Zod validation
  - Activity log (last 15 personal audit entries)

---

## 18. API Routes

| Route | Method(s) | Purpose | Auth Required |
|---|---|---|---|
| `/api/health` | GET | Health check endpoint | No |
| `/api/users` | GET, POST | List users / Create user | Yes (admin) |
| `/api/users/[id]` | GET, PATCH, DELETE | Get/Update/Delete user | Yes (admin) |
| `/api/policies` | GET, POST | List policies / Create policy | Yes |
| `/api/policies/[id]` | GET, PATCH, DELETE | Get/Update/Delete policy | Yes |
| `/api/policies/[id]/verify` | POST | Verify a policy | Yes (admin/manager) |
| `/api/policies/[id]/lock` | POST | Lock/Unlock policy for employee | Yes (admin/manager) |
| `/api/upload` | POST | Upload file (document/PDF) | Yes |
| `/api/vision` | POST | OCR/AI extraction from uploaded PDFs | Yes |
| `/api/email` | POST | Send email | Yes |
| `/api/email/send-reminder` | POST | Send renewal/premium reminder email | Yes |
| `/api/attendance/send-notification` | POST | Send attendance-related email notification | Yes (admin/manager) |
| `/api/customers/create-portal-account` | POST | Create Firebase Auth account for customer portal | Yes (admin/manager) |
| `/api/customers/auto-create` | POST | Auto-create customer from policy data | Yes |
| `/api/customers/[id]/deactivate` | PATCH | Soft-delete (deactivate) a customer | Yes (admin) |
| `/api/customers/portal-access` | POST | Enable/Disable customer portal Firebase Auth | Yes (admin/manager) |
| `/api/customers/portal-password` | POST | Change customer portal password | Yes (admin/manager) |

---

## 19. Cross-Page Status Comparison

### Do statuses work consistently?

| Module | Statuses | Flow Direction | Consistent? |
|---|---|---|---|
| **Policies** | `active` → `expired` / `cancelled` / `archived` | Forward only (cancel/archive are terminal) | ✅ Yes |
| **Renewals** | `due` → `contacted` → `renewed` / `lost` | Mostly forward (can go back to `due`) | ✅ Yes |
| **Premiums** | `pending` → `collected` / `overdue` | Forward only | ✅ Yes |
| **Commissions** | `pending` → `approved` → `paid` | Forward only (enforced in UI + service) | ✅ Yes |
| **Campaigns** | `draft` → `active` → `completed` / `paused` | Forward (pause is reversible) | ✅ Yes |
| **Attendance** | `present` / `absent` / `leave` / `late` / `half-day` | Assigned per day | ✅ Yes |

### Common Patterns Across All Pages

| Pattern | Pages Using It |
|---|---|
| Real-time Firestore `onSnapshot` hooks | All list pages (policies, customers, renewals, premiums, commissions, documents, attendance, campaigns) |
| SWR for stats/counts | Dashboard, Premiums, Commissions, Audit Logs, Archives, Reports |
| `invalidate*()` after mutations | All mutating pages |
| `auditLogService.logAction()` | All create/update/delete operations |
| Zod validation | Login, Customers, Policies, Premiums, Commissions, Campaigns, Users, Settings, Profile |
| `ExportButton` (CSV/Excel) | Policies, Renewals, Premiums, Commissions, Audit Logs, Archives, Campaigns |
| Pagination (20/page) | Customers, Policies, Renewals, Premiums, Commissions, Audit Logs, Archives |
| Mobile responsive views | All pages (card layout on mobile, table on desktop) |
| Framer Motion animations | All dashboard pages |

---

## 20. Known Issues & Fixes Applied

### Fixed in This Audit

| # | Page | Severity | Issue | Status |
|---|---|---|---|---|
| 1 | `/dashboard/premiums/[id]` | **CRITICAL** | `usePremium()`, `useState()`, `useEffect()` called AFTER early return — violates React Rules of Hooks. Would crash at runtime. | ✅ **FIXED** — moved all hooks before guard |
| 2 | `/dashboard/commissions/[id]` | **CRITICAL** | Same hooks-after-return bug (fixed in previous session) | ✅ **FIXED** |
| 3 | Commission Rule changes | **HIGH** | Editing a rule did NOT recalculate existing pending commissions — agents would see stale amounts | ✅ **FIXED** — `recalculatePendingByRule()` now runs on every rule edit |
| 4 | `bulkCalculate` | **HIGH** | Was a stub returning `{0,0,0}` — "Calculate All" button did nothing | ✅ **FIXED** (previous session) |

### Still Present (Low/Medium Severity)

| # | Page | Severity | Issue | Recommendation |
|---|---|---|---|---|
| 1 | `/dashboard/users` | **MEDIUM** | No role guard — any authenticated user can access user management | Add hard guard: admin only |
| 2 | `/dashboard/documents` | **LOW** | No hard guard — employees see all documents | May be intentional. Add guard if documents should be restricted |
| 3 | `/dashboard/archives` | **LOW** | No hard guard — employees see archive list (restore is guarded in handler) | May be intentional for read-only |
| 4 | `/dashboard/reports` | **INFO** | 15+ hooks fire before guard blocks employees — wasteful network reads | Optimize by moving role check into hook conditions |
| 5 | `/dashboard/audit-logs` | **INFO** | Same: hooks fire before guard | Same optimization opportunity |

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────┐
│                     BAPF Application                     │
├────────────────┬────────────────────────────────────────┤
│                │                                        │
│  Public Routes │  /login                                │
│                │  / (→ redirect to /dashboard)          │
│                │                                        │
├────────────────┼────────────────────────────────────────┤
│                │                                        │
│  Dashboard     │  /dashboard (home)                     │
│  (Auth Req.)   │  /dashboard/customers/*                │
│                │  /dashboard/policies/*                  │
│                │  /dashboard/renewals/*                  │
│                │  /dashboard/premiums/*     [A/M]       │
│                │  /dashboard/commissions/*  [A/M]       │
│                │  /dashboard/users          [A/M*]      │
│                │  /dashboard/documents                  │
│                │  /dashboard/attendance                  │
│                │  /dashboard/reports        [A/M]       │
│                │  /dashboard/campaigns      [A/M]       │
│                │  /dashboard/notifications               │
│                │  /dashboard/audit-logs     [A/M]       │
│                │  /dashboard/archives                   │
│                │  /dashboard/settings       [Admin]     │
│                │  /dashboard/profile                    │
│                │                                        │
├────────────────┼────────────────────────────────────────┤
│                │                                        │
│  API Routes    │  /api/health                           │
│  (17 routes)   │  /api/users/*                          │
│                │  /api/policies/*                       │
│                │  /api/customers/*                      │
│                │  /api/upload                           │
│                │  /api/vision                           │
│                │  /api/email/*                          │
│                │  /api/attendance/*                     │
│                │                                        │
├────────────────┼────────────────────────────────────────┤
│                │                                        │
│  Data Layer    │  Firestore (direct SDK, no REST API)  │
│                │  Firebase Auth                         │
│                │  Firebase Storage (uploads)            │
│                │  SWR (caching) + onSnapshot (realtime) │
│                │                                        │
└────────────────┴────────────────────────────────────────┘

[A/M] = Admin & Manager only
[Admin] = Admin only
[A/M*] = Should be admin only but currently has no guard
```

---

*Generated from full codebase audit — 28 page routes, 17 API routes, 6 Firestore collections.*
