# Product Requirements Document (PRD)

## BP and AF Insurance Broker Pvt. Ltd. — Insurance Operations Web Application

**Version:** 2.0.0
**Phase:** Phase-1 (Single Branch)
**Date:** February 11, 2026
**Status:** Active Development (Existing Codebase)

---

## 1. Executive Summary

A **web-based, internal (in-office) insurance operations platform** for BP and AF Insurance Broker Pvt. Ltd. The system manages customers, policies, renewals, premiums, attendance, notifications, reports, and archives with strict role-based access control. Built for **300–500 users**, it must be fast (< 3 sec page load), secure, modular, and scalable for multi-branch expansion in Phase-2.

### Tech Stack (Production-Grade, Realtime)

| Layer | Technology | Version |
|---|---|---|
| Frontend | **Next.js (App Router)** with TypeScript | 16.x |
| React | **React** | 19.x |
| Styling | **Tailwind CSS** + **shadcn/ui** (50+ components, custom themed) | 4.x |
| Backend / API | **Next.js API Routes + Firebase Admin SDK** | — |
| Database | **Firebase Firestore** (NoSQL, realtime) | 12.9.0 |
| Authentication | **Firebase Authentication** (Email/Password) | 12.9.0 |
| File Storage | **Firebase Cloud Storage** | 12.9.0 |
| PDF Extraction | **pdfjs-dist** (Indian insurer format support) | — |
| CSV Parsing | **papaparse** (bulk import) | — |
| Data Fetching | **SWR** (caching, 30s auto-refresh) | — |
| Forms | **react-hook-form** + **zod** (validation) | — |
| Animations | **framer-motion** (page transitions, hover effects) | — |
| Charts | **recharts** (Area, Bar, Pie, Line) | — |
| Notifications | **sonner** (toasts) + In-app (Firestore realtime) | — |
| Theming | **next-themes** (dark/light) | — |
| Icons | **lucide-react** | — |
| UI Primitives | **@radix-ui/*** + **cmdk** (command palette) | — |
| Hosting | **Vercel** (primary) or Firebase Hosting | — |
| Analytics | **@vercel/analytics** | — |
| Export | **xlsx**, **json2csv**, CSV/PDF export utils | — |

### Key Differentiators (Already Built)

- **PDF Intelligence** — Upload insurance PDFs, auto-extract policy number, dates, premium, customer info using `pdfjs-dist` with Indian format support (Bajaj, ICICI, HDFC, TATA AIG, LIC, Star Health, New India Assurance)
- **Fuzzy Customer Matching** — Dice coefficient name similarity + phone/email matching when creating policies
- **Bulk CSV Import** — Import hundreds of policies from CSV with auto-customer-creation and duplicate detection
- **Dynamic Admin-Configurable Dropdowns** — Policy types, insurers, payment frequencies are all editable from Settings
- **Real-time Firebase** — Live data sync across all connected clients with SWR 30-second auto-refresh
- **Session Management** — Configurable timeout with visual countdown in navbar; auto-logout on inactivity
- **Atomic Counters** — Policy numbers (`TYPE-YEAR-NNNN`) and customer UIDs (`C-XXXX`) use Firestore transactions

---

## 2. ER Diagram — Database Schema (from Diagram)

The following schema is derived from the official ER diagram provided. **All 14 entities, their fields, types, keys, and relationships are documented below.** Firestore collections must map 1:1 to these entities.

> 📎 Source: `docs/Untitled diagram-2026-02-02-140245 (1).png`

### 2.0.1 Entity Definitions

#### BRANCH
```typescript
interface Branch {
  id: number;              // PK
  name: string;
  is_active: boolean;
}
```

#### ROLE
```typescript
interface Role {
  id: number;              // PK
  name: string;
}
```

#### CONFIGURATION
```typescript
interface Configuration {
  id: number;              // PK
  key: string;
  value: string;
  category: string;
}
```

#### USER
```typescript
interface User {
  id: number;              // PK
  role_id: number;         // FK → Role.id
  branch_id: number;       // FK → Branch.id
  manager_id: number;      // FK → User.id (self-ref)
  name: string;
  email: string;
  status: string;          // "active" | "inactive" | "suspended"
}
```

#### CUSTOMER
```typescript
interface Customer {
  id: number;              // PK
  branch_id: number;       // FK → Branch.id
  uid_4_digit: string;     // Unique 4-digit UID (e.g., "C-4827")
  name: string;
  phone: string;
  email: string;
}
```

#### POLICY
```typescript
interface Policy {
  id: string;                              // Firestore doc ID
  customer_id: string;                     // FK → Customer.id
  branch_id: string;                       // FK → Branch.id
  assigned_employee_id: string;            // FK → User.id
  campaign_id?: string;                    // FK → Campaign.id (optional)
  policy_number: string;                   // Auto-generated: TYPE-YEAR-NNNN
  policy_type: string;                     // Dynamic — admin-managed dropdown
  start_date: string;                      // YYYY-MM-DD
  end_date: string;                        // YYYY-MM-DD
  premium: number;                         // Premium amount
  payment_frequency: 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
  insurer_name?: string;                   // Dynamic dropdown (ICICI, Bajaj, etc.)
  sum_insured?: number;                    // Sum insured amount
  policy_pdf_path?: string;                // Firebase Storage path
  locked_for_employee: boolean;            // Employee cannot edit after save
  verification_confirmed: boolean;         // Verification popup confirmed
  is_archived: boolean;
  created_by_role: 'admin' | 'manager' | 'employee';
  remark?: string;                         // Editable by all roles
  remark_updated_by?: string;
  remark_updated_at?: string;
  created_at: string;
  updated_at: string;
}
```

#### ATTENDANCE
```typescript
interface Attendance {
  id: number;              // PK
  user_id: number;         // FK → User.id
  branch_id: number;       // FK → Branch.id
  work_date: Date;
  check_in: Time;
  check_out: Time;
  worked_hours: number;    // float
  status: string;          // "present" | "half_day" | "absent"
}
```

#### POLICY_VERIFICATION_LOG
```typescript
interface PolicyVerificationLog {
  id: number;                    // PK
  policy_id: number;             // FK → Policy.id
  verified_by_user_id: number;   // FK → User.id
  role: string;                  // "admin" | "manager" | "employee"
  verified_at: DateTime;
}
```

#### NOTIFICATION
```typescript
interface Notification {
  id: string;
  user_id: string;         // FK → User.id
  policy_id?: string;      // FK → Policy.id (optional)
  channel: 'email' | 'whatsapp' | 'in_app';
  title: string;           // Notification title
  message: string;         // Notification body
  status: 'sent' | 'failed' | 'pending';
  read: boolean;           // Mark-as-read tracking
  triggered_at: string;
  created_at: string;
}
```

#### PREMIUM
```typescript
interface Premium {
  id: number;              // PK
  policy_id: number;       // FK → Policy.id
  user_id: number;         // FK → User.id
  amount: number;          // float
  period: string;          // "weekly" | "monthly" | "yearly"
  status: string;          // "pending" | "approved" | "paid"
}
```

#### WEEKLY_AGGREGATION
```typescript
interface WeeklyAggregation {
  id: number;              // PK
  policy_id: number;       // FK → Policy.id
  week_number: number;
  year: number;
  type: string;            // "created" | "expiring" | "renewed"
}
```

#### DOCUMENT
```typescript
interface Document {
  id: string;
  policy_id?: string;      // FK → Policy.id (optional)
  customer_id?: string;    // FK → Customer.id (optional)
  uploaded_by: string;     // FK → User.id
  file_name: string;       // Original file name
  file_path: string;       // Firebase Storage path
  document_type: string;   // Policy Copy, ID Proof, etc.
  branch_id: string;
  created_at: string;
}
```

> **Accepted file formats:** PDF, DOC, DOCX, JPG, JPEG, PNG (max 10MB)

#### CAMPAIGN
```typescript
interface Campaign {
  id: string;
  name: string;
  channel: 'email' | 'call' | 'meeting' | 'referral' | 'web';
  budget: number;
  policies_linked: string[];  // Array of policy IDs
  branch_id: string;
  created_at: string;
}
```

#### RENEWAL
```typescript
interface Renewal {
  id: number;              // PK
  policy_id: number;       // FK → Policy.id
  updated_by: number;      // FK → User.id
  status: string;          // "due" | "contacted" | "renewed" | "lost"
  updated_at: DateTime;
}
```

### 2.0.2 Entity Relationships (from ER Diagram)

```
ROLE ──assigns──▶ USER
BRANCH ──has──▶ USER
BRANCH ──has──▶ CUSTOMER
USER ──creates──▶ POLICY
USER ──marks──▶ ATTENDANCE
USER ──tracks──▶ ATTENDANCE
USER ──receives──▶ NOTIFICATION
CUSTOMER ──owns──▶ POLICY
CUSTOMER ──owns──▶ DOCUMENT
POLICY ──verified_by──▶ POLICY_VERIFICATION_LOG
POLICY ──generates──▶ PREMIUM
POLICY ──triggers──▶ NOTIFICATION
POLICY ──linked_to──▶ PREMIUM
POLICY ──summarized_in──▶ WEEKLY_AGGREGATION
POLICY ──contains──▶ DOCUMENT
POLICY ──has──▶ RENEWAL
POLICY ──uploads──▶ DOCUMENT
CAMPAIGN ──belongs_to──▶ POLICY
CAMPAIGN ──has──▶ RENEWAL
CONFIGURATION ──has──▶ ROLE (system config)
```

### 2.0.3 ER Diagram → Firestore Mapping

| ER Entity | Firestore Collection | Notes |
|---|---|---|
| BRANCH | `branches` | Single doc in Phase-1, collection for Phase-2 |
| ROLE | `roles` | Static docs: admin, manager, employee |
| CONFIGURATION | `config` | Key-value config docs, admin-editable |
| USER | `users` | Synced with Firebase Auth, includes role_id, branch_id, manager_id |
| CUSTOMER | `customers` | Has unique uid_4_digit |
| POLICY | `policies` | Core entity — most relationships |
| ATTENDANCE | `attendance` | Per-user per-day records |
| POLICY_VERIFICATION_LOG | `policy_verification_log` | Audit trail, one per employee-created policy |
| NOTIFICATION | `notifications` | Per-user, realtime via onSnapshot |
| PREMIUM | `premiums` | Per-policy, linked to user |
| WEEKLY_AGGREGATION | `weekly_aggregations` | Computed by Cloud Function (weekly) |
| DOCUMENT | `documents` | Linked to policy + customer, file in Storage |
| CAMPAIGN | `campaigns` | Marketing campaigns |
| RENEWAL | `renewals` | Separate collection (not field on policy) — tracks history |

---

## 3. User Roles & Permissions (RBAC)

### 3.1 Role Definitions

| Role | Scope |
|---|---|
| **Admin** | Full system access, all branches, all data, settings, user management |
| **Manager** | Own branch — team oversight, reports, policy management, no settings |
| **Employee** | Own records — personal workspace, assigned policies, own attendance, no commission/report access |

### 3.2 Permission Matrix (Core)

| Feature | Admin | Manager | Employee |
|---|---|---|---|
| Dashboard | Full | Team-scoped | Personal |
| Customer CRUD | Full CRUD | Create, View, Edit | Create + Retrieve (via UID only) |
| Customer List/Search | ✅ | ✅ | ❌ (UID only) |
| Policy Create | ✅ (manual/PDF) | ✅ (manual/PDF) | ✅ (PDF mandatory) |
| Policy Edit (after save) | ✅ | ✅ | ❌ (READ-ONLY) |
| Policy Delete | ✅ | ✅ | ❌ |
| Policy Bulk Import | ✅ | ✅ | ❌ |
| Renewals | ✅ View/Update | ✅ View/Update | ✅ View/Update |
| Commissions View | ✅ | ✅ | ❌ (hidden entirely) |
| Commission Rules Config | ✅ | ❌ | ❌ |
| Attendance Check-in/out | ✅ | ✅ | ✅ (own only) |
| Attendance View Team | ✅ | ✅ | ❌ |
| Attendance Override | ✅ | ✅ | ❌ |
| Reports & Analytics | ✅ | ✅ | ❌ |
| Documents Upload/View | ✅ | ✅ | ✅ |
| Documents Delete | ✅ | ✅ | ❌ |
| Campaigns | ✅ (full) | ✅ (no delete) | ❌ |
| Notifications | ✅ View/Config | ✅ View | ✅ View |
| Audit Logs | ✅ View/Export | ✅ View/Export | ❌ |
| User Management | ✅ | ❌ | ❌ |
| Settings | ✅ | ❌ | ❌ |

### 3.3 RBAC Implementation

- Firebase Auth Custom Claims: `{ role: "admin" | "manager" | "employee", branchId: "..." }`
- **All permissions enforced server-side** (API routes + Firestore Security Rules)
- Frontend hides UI elements per role but is **never trusted** for authorization
- Log all forbidden access attempts

---

## 4. Authentication & Security

| Requirement | Implementation |
|---|---|
| Secure Login/Logout | Firebase Auth (email/password) |
| Role-based Access | Firestore user doc role field (not Custom Claims) |
| Session Timeout | Configurable idle timer with visual countdown in navbar |
| Activity Detection | Listens for mousemove, keypress, click, scroll |
| Password Reset | Firebase `sendPasswordResetEmail()` on login + profile page |
| Office IP Restriction | Middleware check in Next.js API routes (optional, configurable) |
| Backend-enforced Permissions | Firestore Security Rules (291 lines) + API middleware |
| Audit Logging | Immutable `audit_logs` collection — IP tracking, action trail |
| Auth Fallback | 5-second safety timeout if Firebase auth listener doesn't fire |
| Demo Mode | Feature flag `NEXT_PUBLIC_ENABLE_DEMO_MODE` for demo login buttons |

---

## 5. UI/UX Standards (LOCKED)

### 5.1 Color System (Strict — No Deviation)

| Usage | Color |
|---|---|
| Primary & Accent | `#5D5D5D` |
| Buttons & Popups | `#888888` |
| Base Background | `#161616` |
| Alternate / Highlight | `#EEAE9D` |
| White (Text / Cards) | `#F5F4F4` |

> ❌ **No yellow, blue, or bright accent colors anywhere.**

### 5.2 Typography (Strict)

| Area | Font | Style |
|---|---|---|
| Headings / Labels | **CABIN** | UPPERCASE + BOLD |
| Body / Tables / Forms | **Quicksand** | UPPERCASE |

### 5.3 Global Components

- Top navigation bar
- Left sidebar (role-based, collapsible)
- Breadcrumbs
- Notification bell (realtime via FCM)
- User profile menu
- Confirmation modals
- Loading spinners & empty states
- Toast notifications

### 5.4 Responsive Design (All Devices)

- **Desktop:** 1280px+ (primary workspace)
- **Laptop:** 1024px–1279px (full functionality)
- **Tablet:** 768px–1023px (collapsible sidebar, stacked layouts)
- **Mobile:** 320px–767px (hamburger menu, single-column, touch-optimized)
- **Strategy:**
  - Mobile-first Tailwind breakpoints (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`)
  - Sidebar → bottom sheet or hamburger on mobile
  - Data tables → card/list view on small screens
  - Charts resize via Recharts `ResponsiveContainer`
  - Touch targets ≥ 44px on mobile
  - Form fields stack vertically on mobile
  - Modals → full-screen sheets on mobile

---

## 6. Module Specifications

### 6.1 Dashboard (Role-Based, Realtime)

**Firestore Collections:** `policies`, `customers`, `attendance`, `notifications`

#### Admin Dashboard
- Total active policies (realtime counter)
- Total premium collected (aggregated)
- Policies expiring: This Week / Month / Year (computed buckets)
- Renewal success rate (%)
- Attendance overview (present/late/absent counts)
- Notification summary
- **Charts:** Premium Trend (line), Policies by Type (pie), Attendance Trend (bar)
- Expiring Policies table (next 30 days)
- Auto-refresh every 30 seconds (SWR)

#### Manager Dashboard
- 4–5 metric cards: Team Policies, Renewals Due, Team Premium (toggle-able), Late/Absent Today, Attendance Rate
- Tables: Expiring Policies, Employee Performance, Today's Attendance
- Premium visibility controlled by admin setting `managerCanSeePremium`
- Branch-scoped data only

#### Employee Dashboard
- 4 metric cards: Assigned Policies, Renewals Due, Worked Today, Notifications
- Check In/Out buttons directly on dashboard
- Renewals due list, Recent notifications, Quick actions
- No premium/commission data shown

**Realtime:** SWR with 30-second auto-refresh + Firestore `onSnapshot` for notifications.

---

### 6.2 Customer Management

**Firestore Collection:** `customers` *(Schema defined in Section 2 — ER Diagram → CUSTOMER entity)*

#### Rules

| Rule | Detail |
|---|---|
| UID Generation | System-generated unique 4-digit code (e.g., `C-4827`), shown once with copy option |
| Employee Retrieval | Must enter exact 4-digit UID — no list view, no global search |
| Admin/Manager | Full list view, search, filter, pagination |
| Creation | All roles can create |
| Edit | Admin + Manager only |
| Delete | Admin only |

---

### 6.3 Policy Management (CORE MODULE)

**Firestore Collections:** `policies`, `policy_verification_log`, `renewals`, `documents`

*(All schemas defined in Section 2 — ER Diagram → POLICY, POLICY_VERIFICATION_LOG, RENEWAL, DOCUMENT entities)*

#### Role-Based Policy Rules

| Action | Admin | Manager | Employee |
|---|---|---|---|
| Create (manual) | ✅ | ✅ | ✅ |
| Create (PDF upload) | ✅ | ✅ | ✅ (mandatory) |
| Edit after save | ✅ | ✅ | ❌ (403 Forbidden) |
| Delete | ✅ | ✅ | ❌ |
| Bulk CSV Import | ✅ | ✅ | ❌ |
| View | All | All | Assigned / via Customer UID |

#### Employee Policy Flow

1. Upload PDF (mandatory, PDF only, max size from config)
2. System auto-extracts: policy number, dates, premium
3. Extracted data appears in editable form
4. Employee corrects/fills missing fields
5. **Mandatory Verification Popup** appears:
   - ☐ Policy number is correct
   - ☐ Policy start and end dates are correct
   - ☐ Premium amount is correct
   - ☐ Uploaded PDF matches entered details
   - ☐ **"I confirm that the above information is correct as per the policy document."**
6. Save blocked until all checkboxes checked
7. On save: `lockedForEmployee = true`, policy is **READ-ONLY** for employee
8. UX badges: "EDITABLE UNTIL SAVE" → "READ-ONLY" after save

#### PDF Handling (Backend)

- MIME type validation: `application/pdf`
- Max size from `config.MAX_POLICY_PDF_SIZE_MB`
- Upload to Firebase Storage: `policies/{policyId}/{filename}.pdf`
- Extraction via `pdfjs-dist` with Indian insurer format support
- **Supported Insurers:** Bajaj Allianz, ICICI Lombard, HDFC Ergo, TATA AIG, LIC, New India Assurance, Star Health
- **Extracts:** policy number, dates, premium, customer name, phone, email, address, insurer, sum insured
- **Confidence scoring** on extracted data
- **Fuzzy Customer Matching** — Dice coefficient name similarity + phone/email verification
- **Backend never auto-saves extracted data** — only saves final verified data

#### API Error Codes

| Code | Scenario |
|---|---|
| 400 | PDF missing / invalid |
| 403 | Employee trying to update locked policy |
| 415 | Unsupported file type |
| 422 | Verification not confirmed |

---

### 6.4 Policy Expiry & Renewal

#### Expiry Buckets (Computed Daily by Cloud Function)

- **This Week:** endDate within 7 days
- **This Month:** endDate within 30 days
- **This Year:** endDate within 365 days

#### Renewal Statuses

`due` → `contacted` → `renewed` | `lost`

#### Weekly Policy Breakdown

- Policies created per week
- Policies expiring per week
- Policies renewed per week
- **Exports:** CSV, Excel, JSON (UI + API)

---

### 6.5 Commission Module (Separate from Premium)

**Firestore Collections:** `commissions`, `commission_rules`

#### Commission Schema
```typescript
interface Commission {
  id: string;
  policy_id: string;       // FK → Policy
  user_id: string;         // FK → User (employee)
  amount: number;
  month: string;           // YYYY-MM
  status: 'pending' | 'approved' | 'paid';
  created_at: string;
}
```

#### Commission Rule Schema
```typescript
interface CommissionRule {
  id: string;
  policy_type: string;
  percentage?: number;
  flat_amount?: number;
  tier_min?: number;
  tier_max?: number;
  effective_date: string;
  branch_id: string;
}
```

| Role | Visibility |
|---|---|
| Admin | Full access + rule configuration |
| Manager | View summaries + per-employee breakdown |
| Employee | **Hidden entirely** |

#### Features
- Rule-based commission calculation (percentage OR flat amount)
- Tier support (min/max premium ranges)
- Monthly breakdown per employee
- Batch payout (mark multiple as "paid")
- Top earners ranking
- CSV export

---

### 6.6 Premium Module (Tracking)

**Firestore Collection:** `premiums`

| Role | Visibility |
|---|---|
| Admin | Always |
| Manager | Only if Admin enables via config |
| Employee | **Hidden** |

#### Features

- Policy-wise premium breakdown
- Employee-wise premium breakdown
- Weekly / Monthly / Yearly reports
- Export: CSV, Excel, JSON

---

### 6.7 Attendance Management (Office-Based)

**Firestore Collection:** `attendance` *(Schema defined in Section 2 — ER Diagram → ATTENDANCE entity)*

#### Rules

| Rule | Value |
|---|---|
| Working Days | Monday – Saturday |
| Min Hours (Full Day) | 6 hours |
| Max Hours | 8 hours |
| Late Threshold | Configurable by Admin |
| Auto-Absent | If no check-in by end of day |

#### Notifications

- Late check-in alert (configurable — default after 9:30 AM)
- Absent alert
- Weekly summary
- **Manager Override** — Admin/Manager can override any employee's attendance status
- **Monthly Summary** — present days, half days, absent days, total worked hours
- **Check-in/out windows** — configurable start/end times

---

### 6.8 Daily Reminder Pop-Up

| Property | Detail |
|---|---|
| Who | Employees + Managers |
| Trigger | No policy uploaded yesterday |
| Behavior | Appears on first login, once per day, cannot be permanently dismissed |
| Excluded | Admin |

---

### 6.9 Archived Policies

| Rule | Detail |
|---|---|
| Archive Trigger | Policies expired ≥ 1 year (auto-moved by scheduled Cloud Function) |
| Access | Read-only for all roles |
| Renewals | Disabled |
| Notifications | Disabled |
| Export | Admin + Manager |

---

### 6.10 Document Management

- Policy documents (PDF, DOC, DOCX, JPG, JPEG, PNG) — linked to policy record
- Customer documents — linked to customer record
- Secure upload/download via Firebase Storage
- **Storage paths:** `policies/{id}/documents/`, `customers/{id}/documents/`, `users/{id}/avatar/`, `campaigns/{id}/assets/`
- Role-based access (Firestore Security Rules + Storage Rules)
- Version safe (new uploads don't overwrite)
- Folder-style UI view with type badges
- Document type categorization (Policy Copy, ID Proof, etc.)

---

### 6.11 Notifications

**Channels:** Email (SendGrid/Nodemailer), WhatsApp (Twilio/WhatsApp Business API), In-app (FCM)

**Triggers:**
- Policy expiry approaching
- Renewal status updates
- Policy assignment
- Attendance alerts (late/absent)
- Premium approval
- Weekly summaries

**Firestore Collection:** `notifications` with realtime `onSnapshot` for in-app bell icon.

---

### 6.12 Marketing Module (No Leads)

*(Schema defined in Section 2 — ER Diagram → CAMPAIGN entity)*

- Campaign list
- Budget vs premium tracking
- Linked policies per campaign (array of policy IDs)
- ROI calculation (policy-based)
- Channel types: email, call, meeting, referral, web
- Performance metrics: total policies, budget, cost-per-policy
- Branch-scoped

---

### 6.13 Audit Logs Module (NEW)

**Firestore Collection:** `audit_logs`

```typescript
interface AuditLog {
  id: string;
  user_id: string;
  user_email: string;
  action: string;           // create, update, delete, login, logout, etc.
  entity_type: string;      // policy, customer, user, etc.
  entity_id: string;
  details: string;
  ip_address?: string;
  branch_id?: string;
  created_at: string;
}
```

| Rule | Detail |
|---|---|
| Immutability | **No updates or deletes allowed — ever. Append-only.** |
| Access | Admin + Manager can view/export. Employee cannot access. |
| Features | Filterable by action/entity/date, searchable, CSV export |
| Stats | Total logs, PDF uploads, data modified, unique users |

---

### 6.14 Reports & Analytics Module (NEW)

**Access:** Admin + Manager only

| Tab | Charts & Data |
|---|---|
| Overview | Key metrics, trends |
| Policies | Policy creation trends, type distribution (pie), premium trends (line) |
| Attendance | Attendance trends (bar), late/absent patterns |
| Commission | Employee commission breakdown, monthly trends |
| Performance | Employee performance ranking |

- Date range & branch filters
- Charts: Area, Bar, Pie, Line (Recharts)
- **Export:** CSV, Excel, PDF

---

### 6.15 Global Search (NEW)

- **API route:** `GET /api/search?q=term`
- Server-side search via Firebase Admin SDK
- Searches across: policy_number, policy_type, insurer_name, customer name, email, phone, uid
- Relevance scoring (exact match > partial match)
- Autocomplete UI in navbar via `cmdk` command palette

---

### 6.16 User Management (Admin Only, NEW)

- **API route:** `POST /api/users/create` — Firebase Auth + Firestore doc creation
- Auto-generated password shown once with copy-to-clipboard
- Rollback: deletes Auth user if Firestore write fails
- Stats: total, admins, managers, employees, inactive
- Activate/deactivate toggle
- Role/branch/manager assignment
- Search & filter by role, status

---

### 6.17 Profile Page (NEW)

- Avatar, name, role, email, branch, join date
- Editable: phone, bio
- Read-only: name, email
- Password change via Firebase re-authentication
- All roles can view own profile

---

### 6.18 Company Templates (NEW)

**Firestore Collection:** `company_templates`

- Insurance company branding templates (colors, header/footer text, logos)
- **Default templates:** LIC, HDFC Ergo, ICICI Lombard, Bajaj Allianz, TATA AIG, New India Assurance, Star Health
- Used for PDF extraction pattern matching
- Admin-managed via Settings

---

## 7. Admin Configuration (Dynamic — No Hard Coding)

**Firestore Collections:** `config` (runtime config) + `system_config` (dynamic dropdowns)

Admin can configure (stored in Firestore + localStorage cache):

| Config Key | Type | Default |
|---|---|---|
| `WORKING_DAYS` | string[] | ["Mon","Tue","Wed","Thu","Fri","Sat"] |
| `MIN_WORKING_HOURS` | number | 6 |
| `MAX_WORKING_HOURS` | number | 8 |
| `LATE_THRESHOLD_MINUTES` | number | 15 |
| `PREMIUM_VISIBLE_TO_MANAGER` | boolean | true |
| `MAX_POLICY_PDF_SIZE_MB` | number | 10 |
| `EMPLOYEE_POLICY_EDIT_LOCK` | boolean | true |
| `POLICY_VERIFICATION_REQUIRED` | boolean | true |
| `NOTIFICATION_EMAIL_ENABLED` | boolean | true |
| `NOTIFICATION_WHATSAPP_ENABLED` | boolean | false |
| `BRANCH_MODE` | "single" \| "multi" | "single" |
| `SESSION_TIMEOUT_MINUTES` | number | 30 |
| `OFFICE_IP_WHITELIST` | string[] | [] |
| `ENABLE_IP_RESTRICTION` | boolean | false |

**Dynamic Dropdowns** (via `system_config`):
- `policy_types` — admin-editable policy type list
- `payment_frequencies` — monthly, quarterly, half-yearly, annual
- `insurer_names` — 12 Indian insurers (LIC, Bajaj, ICICI, HDFC, TATA AIG, etc.)

**Settings Page — 10 Tabs:**

| Tab | Features |
|---|---|
| General | Company name, email, phone, address |
| Policy | Policy type configuration |
| Attendance | Working days, min/max hours, late threshold, check-in/out windows |
| Branches | Single/multi branch mode, add/manage branches |
| Notifications | Email/WhatsApp toggles, notification templates with variables |
| Commissions | Per-policy-type percentage/flat commission rules |
| Holidays | Add/remove holidays with date picker |
| Security | Session timeout, IP restriction, manager premium visibility toggle |
| Dropdowns | Dynamic add/remove options for system dropdowns |
| Company Templates | Insurance company brand templates (colors, header/footer text) |

---

## 8. Background Jobs (Firebase Cloud Functions)

| Job | Schedule | Purpose |
|---|---|---|
| Expiry Bucket Recalculation | Daily (midnight) | Update `expiryBucket` field on all active policies |
| Auto-Archive | Daily (midnight) | Move policies expired ≥ 1 year to archived status |
| Auto-Absent | Daily (end of business) | Mark employees with no check-in as absent |
| Weekly Aggregations | Every Sunday | Compute weekly policy/renewal/attendance rollups |
| Monthly Premium Reports | 1st of month | Generate monthly premium summaries |
| Notification Dispatcher | Triggered + Scheduled | Send email/WhatsApp/FCM notifications |

---

## 9. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Concurrent Users | 300–500 |
| Page Load | < 3 seconds |
| API Response | < 500ms (p95) |
| Uptime | 99.9% |
| Security | HTTPS, encrypted at rest (Firestore default), secure APIs |
| Scalability | Modular architecture, multi-branch ready |
| Responsiveness | Fully responsive — Desktop, Laptop, Tablet, Mobile (320px+) |
| Data Backup | Firestore automated backups |

---

## 10. Phase Plan

### Phase-1 (Current — MVP)

- Single branch operation
- All modules listed above
- Core RBAC, policies, customers, attendance, notifications, premiums, archives

### Phase-2 (Future)

- Multi-branch enablement (`branchId` already in schemas)
- Email ingestion (auto-policy creation from email)
- Advanced analytics & dashboards
- AI-powered PDF extraction improvements

---

## 11. Firestore Collections Overview (Matches ER Diagram + Existing Codebase)

```
├── branches/                     # BRANCH entity — multi-branch ready
├── roles/                        # ROLE entity — admin, manager, employee
├── config/                       # CONFIGURATION entity — key/value/category
├── system_config/                # Dynamic dropdowns (policy_types, insurers, frequencies)
├── users/                        # USER entity — role, branch_id, manager_id
├── customers/                    # CUSTOMER entity — uid_4_digit, branch_id
├── policies/                     # POLICY entity — core, most FK relationships
├── attendance/                   # ATTENDANCE entity — user_id, branch_id
├── policy_verification_log/      # POLICY_VERIFICATION_LOG entity — audit trail
├── notifications/                # NOTIFICATION entity — user_id, policy_id, title, message, read
├── premiums/                     # PREMIUM entity — policy_id, user_id
├── commissions/                  # Commission calculations per policy/employee/month
├── commission_rules/             # Commission rule definitions (%, flat, tiers)
├── weekly_aggregations/          # WEEKLY_AGGREGATION entity — rollup data
├── documents/                    # DOCUMENT entity — policy_id, customer_id, file_name
├── campaigns/                    # CAMPAIGN entity — policies_linked, budget, channel
├── renewals/                     # RENEWAL entity — policy_id, updated_by, notes
├── audit_logs/                   # Immutable action trail — IP, action, entity tracking
├── company_templates/            # Insurance company branding (LIC, HDFC, Bajaj, etc.)
├── counters/                     # Atomic sequential counters (policy numbers, customer UIDs)
└── holidays/                     # Admin-defined holiday calendar
```

---

## 12. Firebase Services Architecture

All services live in `lib/firebase/services/` as singleton instances extending `BaseFirestoreService`.

### BaseFirestoreService (Abstract Base Class)

Every service inherits these generic methods:

| Method | Description |
|---|---|
| `getById(id)` | Fetch single document by ID |
| `getAll(options?)` | Fetch all docs with optional filters, ordering, limit |
| `getPaginated(options?)` | Cursor-based pagination with `hasMore` detection |
| `create(data)` | Auto-ID document creation, strips undefined, auto-timestamps |
| `createWithId(id, data)` | Create document with specific ID |
| `update(id, data)` | Partial update with server timestamp |
| `delete(id)` | Delete document |
| `subscribeToDocument(id, cb)` | Real-time single doc listener |
| `subscribeToCollection(cb, options?)` | Real-time filtered collection listener |
| `count(options?)` | Server-side aggregated count |
| `getNextCounter(name, startAt)` | Atomic sequential counter (Firestore transactions) |

### Service Instances (16 total)

| Service | Collection | Key Methods |
|---|---|---|
| `policyService` | `policies` | generatePolicyNumber, getExpiringPolicies, lockPolicy, archivePolicy, search, getPoliciesWithCustomers, bulkImport |
| `customerService` | `customers` | generateUID, createCustomer, getByUID, search, emailExists |
| `attendanceService` | `attendance` | checkIn, checkOut, markStatus (override), getMonthlySummary, getByBranchAndDate |
| `renewalService` | `renewals` | updateStatus, createForPolicy, getRenewalsWithPolicies, getDueThisWeek |
| `commissionService` | `commissions` | createForPolicy, getMonthlySummary, markAsPaid (batch), getTopEarners |
| `commissionRuleService` | `commission_rules` | calculateCommission, getActiveRules, getByPolicyType |
| `dashboardService` | (orchestration) | getAdminStats, getManagerStats, getEmployeeStats, getQuickStats |
| `notificationService` | `notifications` | createNotification, sendRenewalReminder, subscribeToUserNotifications, deleteOldNotifications |
| `campaignService` | `campaigns` | linkPolicy, unlinkPolicy, getPerformanceMetrics, getCampaignsWithStats |
| `documentService` | `documents` | createDocument, getByCustomer, getByPolicy, getRecent |
| `userService` | `users` | getByEmail, getTeamMembers, activateUser, deactivateUser, assignManager |
| `auditLogService` | `audit_logs` | logAction, logLogin, logLogout, getActionCounts, deleteOldLogs |
| `storageService` | (Firebase Storage) | upload, uploadWithProgress, uploadPolicyDocument, uploadCustomerDocument, deleteFile |
| `branchService` | `branches` | getByCode, getByRegion, getAllRegions |
| `configService` | `system_config` | getConfig (auto-seeds defaults), updateConfig, addOption, removeOption |
| `companyTemplateService` | `company_templates` | getAll (seeds 7 defaults), getByCompanyName (fuzzy), save, delete |

---

## 13. Build, Deploy & Test

### Scripts

```bash
pnpm dev          # Start development server (localhost:3000)
pnpm build        # Production build
pnpm start        # Start production server
pnpm lint         # ESLint
pnpm test         # Jest tests
pnpm seed         # Seed Firebase with demo data
```

### Firebase Deployment

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
firebase deploy   # Full hosting deployment
```

### Test Credentials (After Seeding)

| Role | Email | Password |
|---|---|---|
| Admin | admin@bpaf.com | password123 |
| Manager | manager@bpaf.com | password123 |
| Employee | employee@bpaf.com | password123 |

---

## 14. MVP Screen Checklist

- [x] Login / Auth / Forgot Password
- [x] Role-based Dashboards (Admin, Manager, Employee) with charts
- [x] Customer Add & UID Retrieval
- [x] Policy PDF Upload & Auto-extraction (Indian insurer support)
- [x] Policy Verification Popup
- [x] Policy Bulk CSV Import
- [x] Expiry Views (7/30/90 days) & Weekly Breakdown
- [x] Renewal Pipeline Management
- [x] Commission Module (rules, batch payout, top earners)
- [x] Premium Module (permission-based)
- [x] Attendance Module (check-in/out, override, monthly summary)
- [x] Daily Reminder Pop-up
- [x] Archived Policies
- [x] Document Management (multi-format, type categorization)
- [x] Notifications (in-app, realtime, mark-as-read)
- [x] Admin Configuration Panel (10 tabs)
- [x] Reports & Analytics (5 tabs, charts, export)
- [x] Global Search (autocomplete, cross-module)
- [x] Audit Logs (immutable, filterable, exportable)
- [x] User Management (create with auth, auto-password)
- [x] Profile Page (avatar, bio, password change)
- [x] Company Templates (7 Indian insurers)
- [x] Export (CSV / Excel / JSON / PDF)
