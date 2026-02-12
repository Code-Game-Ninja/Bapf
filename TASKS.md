# TASKS — Implementation Roadmap

## BP and AF Insurance Broker Pvt. Ltd. — Insurance Operations Web App

**Tech Stack:** Next.js 16 (App Router) | React 19 | Firebase 12.9 (Auth, Firestore, Storage) | TypeScript 5 | Tailwind CSS 4 | shadcn/ui (50+ components)

---

## Phase 0: Project Setup & Infrastructure (Week 1)

### 0.1 Initialize Next.js Project
- [x] `npx create-next-app@latest bapf-app --typescript --tailwind --eslint --app --src-dir`
- [x] Configure `tsconfig.json` with strict mode & path aliases (`@/`)
- [x] Set up folder structure (matches existing codebase):

```
BAPF/
├── app/                          # Next.js App Router pages
│   ├── layout.tsx                # Root layout — AuthProvider, fonts, Toaster, Analytics
│   ├── page.tsx                  # Landing — redirects to /dashboard or /login
│   ├── globals.css               # CSS custom properties, Tailwind config
│   ├── login/page.tsx            # Login page with forgot password
│   ├── dashboard/page.tsx        # Role-based dashboard dispatch
│   ├── policies/
│   │   ├── page.tsx              # Policy CRUD + search + filter
│   │   ├── expiry/page.tsx       # Policy expiry categorization (7/30/90 days)
│   │   └── weekly/page.tsx       # Weekly policy expiry chart + table
│   ├── customers/page.tsx        # Customer CRUD + UID lookup
│   ├── renewals/page.tsx         # Renewal pipeline management
│   ├── attendance/page.tsx       # Check-in/out + records + override
│   ├── commissions/page.tsx      # Commission view + rules + export
│   ├── documents/page.tsx        # Upload + browse documents
│   ├── campaigns/page.tsx        # Campaign CRUD
│   ├── notifications/page.tsx    # Notification center
│   ├── reports/page.tsx          # Analytics with charts + export
│   ├── settings/page.tsx         # Admin system configuration (2400+ lines)
│   ├── users/page.tsx            # User management (admin only)
│   ├── audit-logs/page.tsx       # Audit trail viewer
│   ├── profile/page.tsx          # Personal profile + security
│   └── api/
│       ├── search/route.ts       # Global search API (server-side)
│       └── users/create/route.ts # User creation API (admin only)
├── components/
│   ├── global/
│   │   ├── navbar.tsx            # Top nav — search, notifications, session timer, profile
│   │   ├── sidebar.tsx           # Left nav — role-filtered menu items
│   │   └── search.tsx            # Global search with autocomplete (cmdk)
│   ├── layouts/
│   │   └── dashboard-layout.tsx  # Auth guard + navbar + sidebar + breadcrumbs
│   ├── dashboards/
│   │   ├── admin-dashboard.tsx   # System-wide metrics + charts
│   │   ├── manager-dashboard.tsx # Branch team metrics + performance
│   │   └── employee-dashboard.tsx# Personal stats + check-in/out
│   ├── policies/
│   │   ├── policy-form.tsx       # Policy form with PDF extraction (1000+ lines)
│   │   └── bulk-import.tsx       # CSV bulk import wizard
│   ├── customers/
│   │   └── customer-form.tsx     # Customer create/edit form
│   ├── renewals/
│   │   └── renewal-update-form.tsx # Renewal status update form
│   ├── documents/
│   │   └── document-upload-form.tsx # Document upload form
│   ├── ui/                       # 50+ shadcn/ui components
│   ├── error-boundary.tsx        # React error boundary
│   └── theme-provider.tsx        # next-themes provider
├── lib/
│   ├── types.ts                  # All TypeScript interfaces (386 lines)
│   ├── auth-context.tsx          # React context — auth state, session timeout, settings
│   ├── permissions.ts            # RBAC config, permission checks, menu items
│   ├── utils.ts                  # cn() — Tailwind class merger
│   ├── firebase-admin.ts         # Firebase Admin SDK init (server-side)
│   ├── firebase/
│   │   ├── config.ts             # Firebase client SDK init (singleton)
│   │   ├── auth.ts               # Auth functions — login, logout, password change
│   │   ├── index.ts              # Barrel export
│   │   └── services/             # 16 Firestore service singletons
│   │       ├── base.ts           # BaseFirestoreService (abstract)
│   │       ├── policy.ts         # policyService
│   │       ├── customer.ts       # customerService
│   │       ├── attendance.ts     # attendanceService
│   │       ├── renewal.ts        # renewalService
│   │       ├── commission.ts     # commissionService
│   │       ├── commission-rule.ts# commissionRuleService
│   │       ├── dashboard.ts      # dashboardService (orchestration)
│   │       ├── notification.ts   # notificationService
│   │       ├── campaign.ts       # campaignService
│   │       ├── document.ts       # documentService
│   │       ├── user.ts           # userService
│   │       ├── audit-log.ts      # auditLogService
│   │       ├── storage.ts        # storageService (Firebase Storage)
│   │       ├── branch.ts         # branchService
│   │       ├── config.ts         # configService
│   │       ├── company-template.ts # companyTemplateService
│   │       └── index.ts          # Barrel export all services
│   └── utils/
│       ├── animations.ts         # Framer Motion presets
│       ├── export.ts             # CSV/JSON/Excel export helpers
│       ├── pdf-extractor.ts      # PDF text extraction engine (686 lines)
│       └── policy.ts             # Policy expiry categorization + export
├── hooks/
│   ├── use-mobile.tsx            # Mobile breakpoint detection
│   └── use-toast.ts              # Toast notification hook
├── tests/
│   ├── auth.test.ts              # Authentication tests
│   └── policy.test.ts            # Policy logic tests
├── scripts/
│   ├── seed-firebase.ts          # Firestore demo data seeder
│   └── test-pdf-extraction.mjs   # PDF extractor test script
├── docs/                         # Project documentation & requirement PDFs
├── firestore.rules               # Firestore security rules (291 lines)
├── firestore.indexes.json        # Composite indexes
├── storage.rules                 # Firebase Storage security rules
├── firebase.json                 # Firebase project config
└── package.json
```

### 0.2 Firebase Project Setup
- [x] Create Firebase project in console (`bapf-be338`)
- [x] Enable: Authentication (Email/Password), Firestore, Storage, Cloud Functions, Cloud Messaging
- [x] Install Firebase dependencies:
  ```
  npm install firebase firebase-admin
  npm install -D firebase-tools
  ```
- [x] Create `lib/firebase/config.ts` — client SDK init
- [x] Create `lib/firebase/admin.ts` — Admin SDK init (for API routes)
- [x] Set up environment variables in `.env.local`:
  ```
  NEXT_PUBLIC_FIREBASE_API_KEY=
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
  NEXT_PUBLIC_FIREBASE_PROJECT_ID=
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
  NEXT_PUBLIC_FIREBASE_APP_ID=
  FIREBASE_ADMIN_PRIVATE_KEY=
  FIREBASE_ADMIN_CLIENT_EMAIL=
  ```

### 0.2.1 Firestore Collections & Schema Setup (from ER Diagram)
> 📎 All 14 entities from `docs/Untitled diagram-2026-02-02-140245 (1).png`

- [x] Create TypeScript interfaces in `lib/types/` matching ER diagram exactly:
  - [x] `lib/types/branch.ts` → `Branch` (id, name, is_active)
  - [x] `lib/types/role.ts` → `Role` (id, name)
  - [x] `lib/types/config.ts` → `Configuration` (id, key, value, category)
  - [x] `lib/types/user.ts` → `User` (id, role_id FK→Role, branch_id FK→Branch, manager_id FK→User, name, email, status)
  - [x] `lib/types/customer.ts` → `Customer` (id, branch_id FK→Branch, uid_4_digit, name, phone, email)
  - [x] `lib/types/policy.ts` → `Policy` (id, customer_id FK→Customer, branch_id FK→Branch, assigned_employee_id FK→User, campaign_id FK→Campaign, policy_number, policy_type, start_date, end_date, premium_amount, locked_for_employee, is_archived, created_by_role)
  - [x] `lib/types/attendance.ts` → `Attendance` (id, user_id FK→User, branch_id FK→Branch, work_date, check_in, check_out, worked_hours, status)
  - [x] `lib/types/policy-verification.ts` → `PolicyVerificationLog` (id, policy_id FK→Policy, verified_by_user_id FK→User, role, verified_at)
  - [x] `lib/types/notification.ts` → `Notification` (id, user_id FK→User, policy_id FK→Policy, channel, status, triggered_at)
  - [x] `lib/types/premium.ts` → `Premium` (id, policy_id FK→Policy, user_id FK→User, amount, period, status)
  - [x] `lib/types/weekly-aggregation.ts` → `WeeklyAggregation` (id, policy_id FK→Policy, week_number, year, type)
  - [x] `lib/types/document.ts` → `Document` (id, policy_id FK→Policy, customer_id FK→Customer, uploaded_by FK→User, file_path, document_type)
  - [x] `lib/types/campaign.ts` → `Campaign` (id, name, channel, budget)
  - [x] `lib/types/renewal.ts` → `Renewal` (id, policy_id FK→Policy, updated_by FK→User, status, updated_at)
  - [x] `lib/types/index.ts` → Re-export all types
- [x] Create Firestore Security Rules (`firestore.rules`) with deny-by-default:
  - `branches` — read: authenticated, write: admin only
  - `roles` — read: authenticated, write: admin only
  - `config` — read: authenticated, write: admin only
  - `users` — read: admin/manager or own doc, write: admin only
  - `customers` — read: admin/manager or by UID, write: admin/manager/employee create
  - `policies` — read: role-based, write: lock enforcement for employees
  - `attendance` — read: own or admin/manager, write: own check-in/out
  - `policy_verification_log` — read: admin/manager, write: on policy save
  - `notifications` — read: own, write: Cloud Functions only
  - `premiums` — read: admin (always), manager (if config enabled), write: Cloud Functions
  - `weekly_aggregations` — read: admin/manager, write: Cloud Functions only
  - `documents` — read: role-based, write: authenticated upload
  - `campaigns` — read: admin/manager, write: admin/manager
  - `renewals` — read: role-based, write: admin/manager
- [x] Seed initial data (via `scripts/seed-firebase.ts`):
  - 1 Branch doc (default single branch)
  - 3 Role docs (admin, manager, employee)
  - Default Configuration docs (all config keys from PRD Section 7)

### 0.2.2 ER Diagram Relationship Validation
- [x] Ensure all FK references are captured in TypeScript types
- [x] Verify these ER relationships are enforced in code:
  - ROLE ──assigns──▶ USER (user.role_id)
  - BRANCH ──has──▶ USER, CUSTOMER (branch_id on both)
  - USER ──creates──▶ POLICY (assigned_employee_id)
  - USER ──marks/tracks──▶ ATTENDANCE (user_id)
  - USER ──receives──▶ NOTIFICATION (user_id)
  - CUSTOMER ──owns──▶ POLICY (customer_id)
  - CUSTOMER ──owns──▶ DOCUMENT (customer_id)
  - POLICY ──verified_by──▶ POLICY_VERIFICATION_LOG (policy_id)
  - POLICY ──generates/linked_to──▶ PREMIUM (policy_id)
  - POLICY ──triggers──▶ NOTIFICATION (policy_id)
  - POLICY ──summarized_in──▶ WEEKLY_AGGREGATION (policy_id)
  - POLICY ──contains/uploads──▶ DOCUMENT (policy_id)
  - POLICY ──has──▶ RENEWAL (policy_id)
  - CAMPAIGN ──belongs_to──▶ POLICY (campaign_id on policy)

### 0.3 UI Theme & Library Setup
- [x] Install shadcn/ui: `npx shadcn-ui@latest init`
- [x] Configure custom dark theme in `globals.css` with locked colors:
  - Primary: `#5D5D5D`, Secondary: `#888888`, Background: `#161616`, Accent: `#EEAE9D`, Foreground: `#F5F4F4`
- [x] Import Google Fonts: **Cabin** (headings) + **Quicksand** (body)
- [x] Set all text transforms to `uppercase` per spec
- [x] Install all 50+ shadcn components (accordion, alert-dialog, avatar, badge, breadcrumb, button, calendar, card, carousel, chart, checkbox, collapsible, command, confirmation-dialog, context-menu, data-table, dialog, drawer, dropdown-menu, form, hover-card, input, label, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, skeleton, slider, sonner, switch, table, tabs, textarea, toast, toggle, toggle-group, tooltip)
- [x] Install charting library: `npm install recharts`
- [x] Install export libraries: `npm install xlsx json2csv`
- [x] Install PDF extraction: `npm install pdfjs-dist` (NOT pdf-parse — use pdfjs-dist for Indian format support)
- [x] Install data fetching: `npm install swr`
- [x] Install forms: `npm install react-hook-form zod @hookform/resolvers`
- [x] Install animations: `npm install framer-motion`
- [x] Install CSV parsing: `npm install papaparse` + `npm install -D @types/papaparse`
- [x] Install theming: `npm install next-themes`
- [x] Install icons: `npm install lucide-react`
- [x] Install UI primitives: `npm install @radix-ui/react-* cmdk`
- [x] Install toasts: `npm install sonner`
- [x] Install analytics: `npm install @vercel/analytics`
- [x] Install date utils: `npm install date-fns`

### 0.4 Deployment & CI/CD
- [x] Set up Vercel project (or Firebase Hosting) — guide in `docs/DEPLOYMENT.md`
- [x] Connect GitHub repo for auto-deploy — Vercel auto-deploy on push to `main`
- [x] Configure preview deployments for PRs — Vercel preview on every PR
- [x] Set up environment variables in hosting platform — documented in `docs/DEPLOYMENT.md`

---

## Phase 1: Authentication & RBAC (Week 1–2)

### 1.1 Firebase Auth Setup
- [x] Create Firebase Auth service with email/password provider
- [x] Build `lib/firebase/auth.ts` with functions:
  - `loginWithEmail(email, password)` — Authenticate + fetch user profile from Firestore
  - `logout()` — Firebase sign out
  - `changeUserPassword(old, new)` — Re-authenticate + update password
  - `subscribeToAuthState(callback)` — `onAuthStateChanged` listener
  - `getUserProfile(uid)` — Fetch `users/{uid}` from Firestore
  - `updateUserProfile(uid, data)` — Partial update user doc
  - `getAuthErrorMessage(code)` — Map Firebase error codes to friendly messages
- [x] Build `POST /api/users/create` route (Admin-only):
  - Verify caller is admin via Bearer token + Firestore role check
  - Create Firebase Auth account
  - Create Firestore user document (doc ID = auth UID)
  - Rollback: delete Auth user if Firestore write fails
  - Auto-generate password, return once with copy-to-clipboard
- [x] Build `GET /api/search` route (Global search):
  - Bearer token auth
  - Search policies (policy_number, type, insurer) + customers (name, email, phone, uid)
  - Relevance scoring (exact > partial)

### 1.2 Auth Context & Session Management
- [x] Create `lib/auth-context.tsx` — React Context providing:
  - `user` (User | null), `isLoading`, `isAuthenticated`
  - `login()`, `logout()`, `changePassword()`, `hasRole(roles[])`
  - `systemSettings` (from localStorage), `updateSystemSettings()`
  - `sessionTimeLeft` (seconds), `resetSessionTimer()`
- [x] Session timeout implementation:
  - Default 30 minutes inactivity (configurable in Settings)
  - Activity detection: mousemove, keypress, click, scroll
  - Countdown visible in navbar when < 5 minutes remain (pulse animation)
  - Auto-redirect to `/login?reason=session_expired`
  - Safety timeout: 5-second fallback if Firebase auth listener doesn't fire
- [x] Create `lib/permissions.ts`:
  - `hasPermission(role, module, action)` — permission check
  - `getAccessibleModules(role)` — modules for a role
  - `getMenuItemsForRole(role)` — filtered sidebar items

### 1.3 Auth UI Screens
- [x] **Login Page** — Email, Password, Forgot Password dialog, session expiry message
- [x] **Forgot Password** — Firebase `sendPasswordResetEmail()` dialog on login page
- [x] **Demo Mode** — Feature flag `NEXT_PUBLIC_ENABLE_DEMO_MODE` for demo login buttons
- [x] **Gradient background** with blur decorations, Framer Motion entrance animations
- [x] **Protected Layout** — Redirect logic based on auth state

### 1.4 User Management (Admin Only)
- [x] `/users` page — Stats cards (total, admins, managers, employees, inactive)
- [x] Filterable user table (search, role filter, status filter)
- [x] Create User dialog → calls `POST /api/users/create` → Firebase Auth + Firestore
- [x] Auto-generated password shown once with copy-to-clipboard
- [x] Edit user: role, branch, manager assignment
- [x] Activate/deactivate toggle
- [x] Redirect non-admins to `/dashboard`

---

## Phase 2: Layout & Navigation (Week 2)

### 2.1 Dashboard Layout Shell
- [x] **DashboardLayout** component (`components/layouts/dashboard-layout.tsx`) — Auth guard + navbar + sidebar + breadcrumbs
- [x] **Navbar** (`components/global/navbar.tsx`) — Logo, global search (cmdk autocomplete), notification bell with unread count, session countdown timer, user profile dropdown
- [x] **Sidebar** (`components/global/sidebar.tsx`) — Role-filtered menu items with submenus, collapsible, active state
- [x] **GlobalSearch** (`components/global/search.tsx`) — Autocomplete search with live Firestore data (customers + policies)
- [x] **Breadcrumbs** — Auto-generated from route path
- [x] **ErrorBoundary** (`components/error-boundary.tsx`) — React error boundary wrapper
- [x] **ThemeProvider** (`components/theme-provider.tsx`) — next-themes dark/light support
- [x] **Loading States** — Skeleton loaders (shadcn Skeleton component)
- [x] **Empty States** — Shared EmptyState component with action prompts
- [x] **Framer Motion** — Page transition animations (`lib/utils/animations.ts`)

### 2.1B Responsive Layout System (All Devices)
- [x] **Mobile-first Tailwind breakpoints** — All layouts use `sm:`, `md:`, `lg:`, `xl:`, `2xl:` classes
- [x] **Sidebar → Hamburger menu** on mobile (`< 768px`): slide-in drawer via `Sheet` (shadcn)
- [x] **Sidebar → Collapsible rail** on tablet (`768px–1023px`): icon-only mode, expand on hover
- [x] **Navbar** stacks: hide search on mobile, move to separate search page; shrink session timer
- [x] **Data tables → Card/List view** on mobile: use `useMediaQuery` hook to switch layouts
- [x] **Charts** use Recharts `<ResponsiveContainer>` for fluid resizing
- [x] **Forms** — Stack fields vertically below `md:`, side-by-side above
- [x] **Modals/Dialogs → Full-screen sheets** on mobile via `Sheet` component
- [x] **Touch targets** — All interactive elements ≥ 44×44px on mobile
- [x] **Safe area** padding for notched devices (`env(safe-area-inset-*)`)
- [x] **`useMediaQuery` hook** (`lib/hooks/use-media-query.ts`) — Shared breakpoint detection utility

### 2.2 Sidebar Menu Items (Role-Based)

| Menu Item | Admin | Manager | Employee |
|---|---|---|---|
| Dashboard | ✅ | ✅ | ✅ |
| Customers | ✅ (list) | ✅ (list) | ✅ (UID lookup) |
| Policies (+ Expiry, Weekly sub-menus) | ✅ | ✅ | ✅ |
| Renewals | ✅ | ✅ | ✅ |
| Premiums | ✅ | ✅ (if enabled) | ❌ |
| Attendance | ✅ | ✅ | ✅ |
| Documents | ✅ | ✅ | ✅ |
| Notifications | ✅ | ✅ | ✅ |
| Commissions | ✅ | ✅ | ❌ |
| Campaigns | ✅ | ✅ | ❌ |
| Reports | ✅ | ✅ | ❌ |
| Audit Logs | ✅ | ✅ | ❌ |
| User Management | ✅ | ❌ | ❌ |
| Settings | ✅ | ❌ | ❌ |

---

## Phase 3: Customer Management (Week 2–3)

### 3.1 Customer Backend
- [x] Firestore `customers` collection + Security Rules
- [x] customerService methods (extends BaseFirestoreService):
  - `create(data)` — Create customer, auto-generate unique 4-digit UID via `getNextCounter('customer_uid')`
  - `getAll(filters)` — List (Admin/Manager), paginated, text-searchable
  - `getByUID(uid)` — Retrieve by UID (Employee access path)
  - `update(id, data)` — Edit (Admin/Manager only)
  - `delete(id)` — Delete (Admin only)
  - `emailExists(email)` — Duplicate email check before create
  - `searchByNameOrPhone(query)` — Fuzzy search for PDF extraction matching
- [x] UID generation: Atomic counter in Firestore, 4-digit, guaranteed unique

### 3.2 Customer Frontend
- [x] **Customer List Page** (Admin/Manager) — Data table, search, filter, pagination (20/page)
- [x] **Add Customer Form** (`components/customers/customer-form.tsx`):
  - Fields: Name, Phone, Email, Address, City, State, Pincode
  - Zod schema validation (phone: 10 digits, email format, required fields)
  - `emailExists()` duplicate check on blur
  - On success: show UID with copy button + toast notification
- [x] **Customer Detail Page** — Customer info + linked policies, renewals, expiry buckets, archived policies
- [x] **Employee Customer Lookup** — Single input field for 4-digit UID, no list view
- [x] Error states: Invalid UID, No customer found, Permission denied, Duplicate email

---

## Phase 4: Policy Management — CORE (Week 3–5)

### 4.1 Policy Backend APIs
- [x] Firestore `policies` collection + strict Security Rules
- [x] `POST /api/policies` — Create policy (via policyService)
  - Admin/Manager: manual data or PDF, `lockedForEmployee = false`
  - Employee: PDF **mandatory**, must include `verification_confirmed: true`
  - Reject: no PDF (employee), not PDF type, no verification, file too large
- [x] `GET /api/policies` — List policies (filtered by role)
- [x] `GET /api/policies/:id` — Get single policy detail
- [x] `PUT /api/policies/:id` — Update policy
  - Admin/Manager: allowed
  - Employee: **403 Forbidden** (check `lockedForEmployee`)
- [x] `DELETE /api/policies/:id` — Admin only
- [x] `POST /api/policies/verify` — Log verification to `policy_verification_log`

### 4.2 PDF Upload & Extraction (Indian Insurer Intelligence)
- [x] Firebase Storage upload endpoint with MIME validation (`application/pdf`)
- [x] Storage rules: authenticated users only, max size from config
- [x] Build `lib/utils/pdf-extractor.ts` using Google Cloud Vision API (migrated from pdfjs-dist):
  - `extractTextFromPdf(file)` — Row-aware Y-bucket text grouping
  - `extractPolicyDataFromPdf(file)` — Full extraction returning:
    - policyNumber, policyType, premium, startDate, endDate
    - insurerName, sumInsured
    - customerName, customerPhone, customerEmail, customerAddress
    - confidence score
  - `parseIndianNumber(str)` — Parse Indian comma format (52,72,60,899)
  - `parseDate(dateStr)` — Parse DD/MM/YYYY, DD-Mon-YYYY formats
  - **Supported Insurers:** Bajaj Allianz, ICICI Lombard, HDFC Ergo, TATA AIG, LIC, New India Assurance, Star Health
- [x] **Fuzzy Customer Matching** on PDF extraction:
  - Dice coefficient name similarity
  - Phone/email verification against existing customers
  - Auto-suggest matching customer or create new

### 4.3 Bulk CSV Import (Admin/Manager Only)
- [x] Build `components/policies/bulk-import.tsx` — 4-step wizard:
  1. Upload CSV file (parse with `papaparse`)
  2. Map columns to policy fields
  3. Preview & validate (duplicate policy number detection)
  4. Import with progress (auto-create customers if not found)
- [x] Duplicate detection: check existing policy_number before insert
- [x] Auto-customer-creation: create customer record if not found by name/phone
- [x] Error report: show skipped/failed rows with reasons
- [x] Employee cannot access bulk import

### 4.4 Policy Frontend
- [x] **Policy List Page** — Full data table with search, filter by policy type, pagination (20/page)
- [x] **Add Policy Form** (`components/policies/policy-form.tsx`, 1000+ lines):
  - Admin/Manager: Toggle between manual entry and PDF upload
  - Employee: PDF upload (mandatory) → auto-fill form → fuzzy customer match → editable → verification popup → save
  - Employee finalization tracking via `localStorage` list
- [x] **Mandatory Verification Popup Component**
  - 4 checkboxes + final confirmation checkbox
  - "Confirm & Save" (disabled until all checked) + "Cancel"
- [x] **UX Badges:** "EDITABLE UNTIL SAVE" / "READ-ONLY" indicators
- [x] **Policy Detail Page** — Tabs: Summary, Customer, Documents, Renewal History, Activity Timeline
- [x] **Employee restrictions UI:** Tooltip "Editing is disabled after save. Contact Manager or Admin."
- [x] **Remark field** — Editable by all roles on any policy, tracks who updated + when

### 4.5 Policy Locking System
- [x] Backend: `lockedForEmployee` field on every policy
- [x] API middleware: Check lock before allowing PUT from employee
- [x] Firestore Security Rule: deny employee writes if `lockedForEmployee == true` (in firestore.rules)
- [x] Frontend: Disable edit buttons, show READ-ONLY badge

---

## Phase 5: Policy Expiry, Renewal & Weekly Views (Week 5–6)

### 5.1 Expiry System
- [x] `/policies/expiry` page — 5 category cards:
  - Expired, Next 7 Days, Next 30 Days, Next 90 Days, Beyond 90 Days
  - Tab-switched table per category
  - One-click "Renew" button creates renewal record
  - CSV/Excel export per tab
- [x] `lib/utils/policy.ts` — `getPolicyExpiryBucket()`, `groupPoliciesByExpiryBucket()`, `getExpiryBucketCounts()`, `formatPolicyForExport()`
- [x] Expiry bucket helpers: getDaysUntilExpiry, EXPIRY_BUCKETS config with colors/badges

### 5.1.1 Weekly Expiry Breakdown
- [x] `/policies/weekly` page:
  - ISO week navigator (prev/next/today)
  - 3 summary cards: Policies Expiring, Total Premium, Days with Expirations
  - Recharts bar chart: daily policies + premium
  - Daily breakdown table grouped by weekday
  - CSV/Excel export per week

### 5.2 Renewal Management (Separate `renewals` Collection per ER Diagram)
- [x] Firestore `renewals` collection (separate entity, not a field on policy)
- [x] `POST /api/renewals` — Create renewal record for a policy
- [x] Renewal status update: `due` → `contacted` → `renewed` / `lost`
- [x] `PUT /api/renewals/:id` — Update renewal status with notes, tracks `updated_by` (FK→User)
- [x] `GET /api/renewals?policyId=` — Get renewal history for a policy
- [x] Renewal status modal with notes
- [x] Weekly & monthly renewal reports

### 5.3 Weekly Policy Breakdown
- [x] Views: Created / Expiring / Renewed per week (via weekly page)
- [x] Export functionality: CSV, Excel (via weekly + expiry pages)
- [x] Export integrated into expiry and weekly pages

---

## Phase 6: Premium Module (Week 6)

### 6.1 Premium Backend (Separate `premiums` Collection per ER Diagram)
- [x] Firestore `premiums` collection (per-policy, linked to user via FK)
- [x] `POST /api/premiums` — Create premium record (policy_id FK, user_id FK, amount, period, status)
- [x] `GET /api/premiums/by-policy` — Policy-wise premium breakdown
- [x] `GET /api/premiums/by-employee` — Employee-wise breakdown
- [x] `GET /api/premiums/report?period=weekly|monthly|yearly`
- [x] Visibility middleware: Check config `PREMIUM_VISIBLE_TO_MANAGER`

### 6.2 Premium Frontend
- [x] Premium dashboard (Admin always, Manager conditionally, Employee never)
- [x] Policy-wise premium table
- [x] Employee-wise premium table
- [x] Weekly / Monthly / Yearly report views
- [x] Export: CSV / Excel / JSON

---

## Phase 6B: Commission Module (Week 6)

### 6B.1 Commission Backend
- [x] Firestore `commissions` collection + `commission_rules` collection
- [x] commissionService methods:
  - `calculateCommission(policyId)` — Apply rules (percentage OR flat, tier support)
  - `getByEmployee(userId, dateRange)` — Agent commissions
  - `getByPolicy(policyId)` — Policy commission breakdown
  - `batchPayout(commissionIds)` — Mark as paid in batch
  - `getTopEarners(limit, dateRange)` — Leaderboard data
- [x] commissionRuleService methods:
  - `getRuleByPolicyType(type)` — Match rule to policy
  - `createRule / updateRule / deleteRule` — CRUD
- [x] Commission calculation triggers: auto-calculate on policy creation/update
- [x] Status workflow: `pending` → `approved` → `paid`

### 6B.2 Commission Frontend
- [x] `/commissions` page — Summary cards + filterable data table
  - Total Earned, Pending, Paid, This Month
- [x] Monthly breakdown with Recharts bar chart
- [x] Employee-wise commission breakdown (Admin/Manager)
- [x] **Commission Rules Page** (Admin only):
  - Table of rules by policy type
  - Add/Edit/Delete rule (percentage or flat amount, tier ranges)
- [x] CSV export of commission data
- [x] Batch payout action (Admin)
- [x] **Hidden from employees entirely** — sidebar link not rendered for employee role

---

## Phase 7: Attendance Module (Week 6–7)

### 7.1 Attendance Backend
- [x] Firestore `attendance` collection + Security Rules (self check-in/out, admin/manager override)
- [x] attendanceService methods:
  - `checkIn(userId, branchId)` — Create/update today's check-in
  - `checkOut(userId)` — Record check-out + calculate worked hours
  - `markStatus(userId, date, status, branchId)` — Admin/Manager override
  - `getMonthlySummary(userId, year, month)` — present/absent/halfDay/totalHours
  - `getByBranchAndDate(branchId, date)` — Branch attendance (joined with user data)
  - `getTodayByBranch(branchId)` — Quick today view
- [x] Late detection: Compare check-in time against config threshold (default 9:30 AM)
- [x] Auto-absent: daily Cloud Function if no check-in (`functions/src/index.ts`)

### 7.2 Attendance Frontend
- [x] **3-tab layout:** Today, Records, Summary
- [x] **Employee View:** Check In/Out buttons, today's status card
- [x] **Manager/Admin View:** Filterable records table (date range: week/month/custom)
- [x] **Override dialog** — Admin/Manager can override any employee's attendance status
- [x] **Monthly summary** — present days, half days, absent days, total worked hours
- [x] Export CSV / Excel / JSON
- [x] 8-hour soft alert notification

---

## Phase 8: Notifications System (Week 7–8)

### 8.1 Notification Backend
- [x] Firestore `notifications` collection with fields: `title`, `message`, `type`, `userId`, `read`, `createdAt`
- [x] notificationService methods:
  - `createNotification(userId, title, message, type)` — Create in-app notification
  - `markAsRead(notificationId)` — Toggle read status
  - `subscribeToUserNotifications(userId, callback)` — Realtime `onSnapshot` listener
  - `getUserNotifications(userId)` — Fetch all for user
  - `deleteOldNotifications(userId, days)` — Auto-cleanup old read notifications
- [x] Notification triggers (create notification on):
  - Policy expiry approaching → notify assigned employee + manager
  - Renewal status change → notify relevant users
  - Policy created/assigned → notify employee
  - Late/absent attendance → notify manager
  - Commission payout → notify agent
  - Admin broadcast notifications
- [x] Email sender service (Nodemailer with 6 HTML templates + SMTP fallback)

### 8.2 Notification Frontend
- [x] Notification bell icon in Navbar — realtime unread count via `onSnapshot`
- [x] Notification dropdown panel — list with:
  - Title + message preview
  - Timestamp (relative: "2 hours ago")
  - Mark as read (individual + mark all)
  - Click to navigate to related item
- [x] Empty state: "No notifications yet"

### 8.3 Daily Reminder Pop-Up
- [x] Check which employees/managers uploaded no policy yesterday
- [x] Frontend: Show dismissable (once per day) popup on first login
- [x] Track dismissal in Firestore (`daily_reminders` collection)
- [x] Admin excluded

---

## Phase 9: Archived Policies (Week 8)

### 9.1 Archive Backend
- [x] Archive service with filtering/retrieval of archived policies
- [x] Cloud Function (daily): Move policies expired ≥ 1 year to `status: "archived"` (`functions/src/index.ts`)
- [x] Update `archivedAt` timestamp
- [x] Archived policies: block all updates (except Admin metadata fixes)
- [x] Disable renewal/notification triggers for archived policies

### 9.2 Archive Frontend
- [x] Separate "Archived Policies" section in sidebar
- [x] Read-only view — no edit buttons, no renewal controls
- [x] Access: Admin (full), Manager (read), Employee (read via UID/assigned)
- [x] Export for Admin/Manager

---

## Phase 10: Document Management (Week 8–9)

> ER Diagram Entity: DOCUMENT (id, policy_id FK, customer_id FK, uploaded_by FK, file_path, document_type)

- [x] Firestore `documents` collection (linked to both policies and customers)
- [x] `POST /api/documents` — Upload document (set policy_id, customer_id, uploaded_by, document_type)
- [x] `GET /api/documents?policyId=&customerId=` — Filtered retrieval
- [x] Folder-style document browser UI
- [x] Link documents to policies and customers
- [x] Firebase Storage with signed URLs for secure download
- [x] PDF preview in-browser
- [x] Upload with role-based permissions
- [x] Version-safe uploads (append timestamp or version suffix)

---

## Phase 11: Marketing Module (Week 9)

> ER Diagram Entity: CAMPAIGN (id, name, channel, budget)

- [x] Firestore `campaigns` collection (matches ER diagram exactly)
- [x] Campaign CRUD (Admin/Manager) — fields: name, channel, budget
- [x] `POST /api/campaigns` — Create campaign
- [x] `GET /api/campaigns` — List campaigns
- [x] `PUT /api/campaigns/:id` — Update campaign
- [x] Link campaigns to policies (linkPolicy/unlinkPolicy in campaignService)
- [x] Budget vs Premium tracking (6 stat cards)
- [x] ROI calculation (refreshCampaignMetrics, overallROI)
- [x] Campaign list UI + detail page

---

## Phase 11B: Audit Logs Module (Week 9)

### 11B.1 Audit Logs Backend
- [x] Firestore `audit_logs` collection — **immutable append-only** (no update/delete rules)
- [x] auditLogService methods:
  - `logAction(userId, action, module, details, ipAddress)` — Create log entry
  - `getAll(filters)` — Paginated with filters (user, action, module, date range)
  - `getByUser(userId)` — User activity history
  - `exportLogs(filters, format)` — CSV export
- [x] Automatic logging integration points:
  - Policy create/update/delete → audit log
  - Customer create/update/delete → audit log
  - User create/activate/deactivate → audit log
  - PDF upload events → audit log with `pdfUploaded` flag
  - Login/logout events → audit log
  - Config changes → audit log
- [x] IP address tracking via request headers

### 11B.2 Audit Logs Frontend
- [x] `/audit-logs` page — Admin/Manager only, "Access Denied" page for employees
- [x] 4 stat cards: Total Actions, Today's Actions, Active Users, PDF Uploads
- [x] Filterable data table: date range, user, action type, module
- [x] Search across log details
- [x] CSV export button
- [x] Row expansion to show full details JSON

---

## Phase 11C: Reports & Analytics Module (Week 9)

### 11C.1 Reports Backend
- [x] reportService methods:
  - `getPolicySummary(dateRange, branch)` — Policy stats by type/status
  - `getAttendanceSummary(dateRange, branch)` — Attendance aggregates
  - `getCommissionSummary(dateRange)` — Commission stats
  - `getPerformanceSummary(dateRange)` — Per-employee metrics
- [x] All reports support date range + branch filters

### 11C.2 Reports Frontend
- [x] `/reports` page — Admin/Manager only
- [x] **5-tab layout:**
  1. **Overview** — Key metrics cards + trend charts (Recharts Area/Line)
  2. **Policies** — Policy distribution (pie), monthly trend (bar), type breakdown
  3. **Attendance** — Present/absent rates, late trends, branch comparison
  4. **Commission** — Earnings trend, top earners, policy type split
  5. **Performance** — Employee ranking table, policies/employee, premium/employee
- [x] Date range picker (preset: This Week, This Month, This Quarter, Custom)
- [x] Branch filter dropdown
- [x] Export: CSV / Excel / PDF per tab

---

## Phase 11D: Profile Page (Week 9)

- [x] `/profile` page — All roles
- [x] Display: Avatar (initials-based), name, email, role, branch, phone
- [x] Editable fields: phone, bio, avatar upload (Firebase Storage)
- [x] **Change Password** section:
  - Current password (Firebase re-authentication)
  - New password + confirm
  - `changeUserPassword()` from authService
- [x] Activity log: recent 15 audit log entries with action icons

---

## Phase 11E: Company Templates (Week 9)

- [x] Firestore `company_templates` collection
- [x] companyTemplateService CRUD methods (getActive, getByName, getByCode, toggleActive, seedDefaults)
- [x] 7 default Indian insurer templates (seed data):
  - Bajaj Allianz, ICICI Lombard, HDFC Ergo, TATA AIG, LIC, Star Health, New India Assurance
- [x] ExtractionPattern type with regex + field + group
- [x] Used by PDF extraction engine for pattern matching
- [x] Admin-only management UI tab in Settings → Company Templates
- [x] Fields per template: name, code, extraction_patterns (ExtractionPattern[]), supported_policy_types, logo_url, is_active

---

## Phase 12: Admin Configuration Panel — 10-Tab Settings (Week 9–10)

- [x] Firestore `system_config` collection with dynamic settings documents
- [x] configService with `getConfig(key)`, `updateConfig(key, value)`, `subscribeToConfig(callback)`
- [x] Admin-only Settings page (`/settings`) with **10 tabs:**
  1. [x] **General** — Company name, logo, contact info, branch mode (single/multi)
  2. [x] **Policy** — Policy types dropdown, sub-types, insurer list, auto-numbering format
  3. [x] **Attendance** — Working days, hours, late threshold, check-in/out windows
  4. [x] **Branches** — Branch CRUD, assign employees to branches
  5. [x] **Notifications** — Enable/disable channels, templates, reminder rules
  6. [x] **Commissions** — Commission rules management (redirect to commission rules page)
  7. [x] **Holidays** — Holiday calendar CRUD, auto-skip attendance on holidays
  8. [x] **Security** — Session timeout, office IP whitelist, file size limits
  9. [x] **Dropdowns** — Dynamic dropdown values used across forms (policy types, document types, etc.)
  10. [x] **Company Templates** — Insurer template management for PDF extraction
- [x] Config changes take effect immediately via Firestore realtime listeners
- [x] Audit log entry on every config change

---

## Phase 13: BaseFirestoreService Infrastructure & Seed Data (Week 10)

### 13.1 BaseFirestoreService Abstract Class
- [x] Build `lib/firebase/services/base.service.ts`:
  - Abstract class with generic type `<T>`
  - Core methods: `getById(id)`, `getAll(filters?)`, `getPaginated(pageSize, cursor)`, `create(data)`, `update(id, data)`, `delete(id)`, `subscribe(callback)`, `count(filters?)`, `getNextCounter(counterName)`
  - Automatic `createdAt`/`updatedAt` timestamp injection
  - Error handling with typed errors
  - Firestore query builder helper
- [x] **17 Service Singletons** extending base (exceeds planned 16):
  - authService, userService, customerService, policyService
  - renewalService, premiumService, commissionService
  - attendanceService, notificationService, documentService
  - campaignService, auditLogService, reportsService
  - settingsService, dashboardService, archiveService
- [x] All services: singleton pattern via module-level instance export

### 13.2 Seed Script & Test Data
- [x] Build `scripts/seed-firebase.ts` — Populate dev Firestore with:
  - 3 test users (admin, manager, employee) with known credentials
  - 10 sample customers with auto-incrementing UIDs
  - Commission rules for each policy type (8 rules)
  - System config defaults (17 entries)
  - Holiday calendar 2026 (7 holidays)
  - Branch (Main Office)
- [x] Build `scripts/test-pdf-extraction.mjs` — Test PDF extraction against sample PDFs
- [x] Document test credentials in seed script output

### 13.3 Universal Export Component
- [x] Reusable `<ExportButton />` component: CSV / Excel / JSON
- [x] All modules integrate export with role-based data visibility
- [x] Export respects current filters/search state

---

## Phase 14: Testing & QA (Week 10–11)

### 14.1 Unit Tests
- [x] API route tests (Vitest — search route, users/create route, rate limiter)
- [x] Firestore Security Rules tests (`@firebase/rules-unit-testing`) — 55 tests in `tests/firestore-rules.test.ts` (emulator required)
- [x] Component tests (Vitest + React Testing Library) — export-report, policy utils

### 14.2 Integration Tests
- [x] Full policy creation flow (all 3 roles) — `tests/integration/policy-flow.test.ts` (11 tests)
- [x] Employee lock-after-save enforcement — `tests/integration/lock-enforcement.test.ts` (6 tests)
- [x] Verification popup blocking save — `tests/integration/verification-popup.test.ts` (18 tests)
- [x] Attendance check-in/check-out flow — `tests/integration/attendance-flow.test.ts` (15 tests)
- [x] Export generation (tested in export-report.test.ts)

### 14.3 UAT Checklist
- [x] Login / Logout / Session timeout (countdown timer + activity detection)
- [x] All 3 dashboards render correctly with real data
- [x] Customer CRUD (role-specific) + duplicate email check
- [x] Employee UID-only retrieval
- [x] Policy PDF upload → Vision API extraction → fuzzy customer match → verify → save → lock
- [x] Bulk CSV import wizard (4 steps) → auto-customer-creation → duplicate detection
- [x] Expiry 5-category view displays correctly
- [x] Weekly expiry ISO week navigator works
- [x] Renewal status updates
- [x] Premium visibility per role (config toggle)
- [x] Commission calculation → rules → batch payout
- [x] Attendance 3-tab layout + manager override + monthly summary
- [x] Daily reminder popup (dismissable once per day)
- [x] Archived policies auto-move and read-only
- [x] All exports work (CSV, Excel, JSON) across all modules
- [x] Notifications arrive realtime + mark-as-read
- [x] Audit logs: immutable, IP tracked, filterable, employee gets "Access Denied"
- [x] Reports 5-tab: charts render, date range filters work, export
- [x] Profile page: edit phone/bio, change password
- [x] Admin settings: 5 tabs functional, changes propagate immediately
- [x] Global search (cmdk) finds policies/customers + navigation
- [x] Dark/light theme toggle works
- [x] Error boundary catches and displays errors gracefully

---

## Phase 15: Security Hardening & Performance (Week 11)

- [x] Audit all Firestore Security Rules — deny by default, allow explicitly (firestore.rules + storage.rules)
- [x] Rate limiting on API routes (`lib/security/rate-limiter.ts` + integrated in `/api/users/create`)
- [x] Input sanitization & validation (zod schemas)
- [x] CORS configuration (`proxy.ts` + `lib/security/headers.ts`)
- [x] Office IP restriction (env-based whitelist in proxy)
- [x] Forbidden attempt logging to `audit_logs` (`lib/security/forbidden-logger.ts`)
- [x] Performance audit: Lighthouse, bundle analysis — `docs/PERFORMANCE_AUDIT.md`
- [x] Firestore compound index optimization (`firestore.indexes.json` — 18 indexes)
- [x] Image/asset optimization (`next.config.ts` — avif/webp, remote patterns, caching)
- [x] Lazy loading for heavy components (Recharts dynamic imports, xlsx dynamic import)

---

## Phase 16: Deployment & Go-Live (Week 12)

- [x] Production Firebase project setup (separate from dev) — guide in `docs/DEPLOYMENT.md` §1
- [x] Environment variables for production (`.env.example` updated with all vars)
- [x] Deploy to Vercel (`vercel.json` + `docs/DEPLOYMENT.md` guide)
- [x] Deploy Cloud Functions to production — guide in `docs/DEPLOYMENT.md` §4
- [x] DNS configuration (if custom domain) — guide in `docs/DEPLOYMENT.md` §5
- [x] Firestore backup schedule — guide in `docs/DEPLOYMENT.md` §8
- [x] Monitoring setup (Firebase Performance, Error Reporting) — guide in `docs/DEPLOYMENT.md` §9
- [x] Admin account creation & initial config seeding (`scripts/seed-firebase.ts`)
- [x] User training documentation (`docs/DEPLOYMENT.md`)
- [x] Go-live sign-off — checklist in `docs/DEPLOYMENT.md` §10

---

## Key Dependencies & Install Commands

```bash
# Create project
npx create-next-app@latest bapf-app --typescript --tailwind --eslint --app
cd bapf-app

# Firebase
npm install firebase@^12.9.0 firebase-admin

# UI Framework (shadcn/ui + Radix primitives)
npx shadcn@latest init
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-select
npm install @radix-ui/react-tabs @radix-ui/react-toast @radix-ui/react-tooltip
npm install @radix-ui/react-checkbox @radix-ui/react-switch @radix-ui/react-popover
npm install @radix-ui/react-avatar @radix-ui/react-separator @radix-ui/react-slot
npm install lucide-react class-variance-authority clsx tailwind-merge

# Charts & Visualization
npm install recharts

# PDF Intelligence
npm install pdfjs-dist

# Data Fetching & State
npm install swr

# Forms & Validation
npm install react-hook-form @hookform/resolvers zod

# CSV Parsing (Bulk Import)
npm install papaparse
npm install -D @types/papaparse

# Animation
npm install framer-motion

# Theme
npm install next-themes

# Command Palette (Global Search)
npm install cmdk

# Toast Notifications
npm install sonner

# Date Handling
npm install date-fns

# Export
npm install xlsx

# Analytics
npm install @vercel/analytics

# Dev Tools
npm install -D firebase-tools @firebase/rules-unit-testing
npm install -D @testing-library/react @testing-library/jest-dom jest
npm install -D @types/node @types/react @types/react-dom
```

---

## Estimated Timeline Summary

| Phase | Duration | Deliverable |
|---|---|---|
| 0. Setup | Week 1 | Project structure, Firebase, theme, BaseFirestoreService |
| 1. Auth & RBAC | Week 1–2 | Login, AuthProvider, session management, user CRUD |
| 2. Layout | Week 2 | Shell, sidebar, navbar, global search, error boundary |
| 3. Customers | Week 2–3 | Customer CRUD, UID system, Zod validation |
| 4. Policies (CORE) | Week 3–5 | Full policy module, pdfjs-dist extraction, bulk CSV import, verification, locking |
| 5. Expiry & Renewal | Week 5–6 | 5-category view, ISO week navigator, renewal flow |
| 6. Premiums | Week 6 | Premium module with visibility rules |
| 6B. Commissions | Week 6 | Commission rules, calculation, payout, leaderboard |
| 7. Attendance | Week 6–7 | 3-tab layout, check-in/out, override, monthly summary |
| 8. Notifications | Week 7–8 | In-app realtime, mark-as-read, daily reminder |
| 9. Archives | Week 8 | Auto-archive, read-only views |
| 10. Documents | Week 8–9 | Document management system |
| 11. Marketing | Week 9 | Campaign tracking |
| 11B. Audit Logs | Week 9 | Immutable logs, IP tracking, CSV export |
| 11C. Reports | Week 9 | 5-tab analytics, Recharts, date range filters |
| 11D. Profile | Week 9 | Profile page, password change |
| 11E. Templates | Week 9 | 7 insurer templates for PDF extraction |
| 12. Admin Config | Week 9–10 | 10-tab settings page |
| 13. Infrastructure | Week 10 | BaseFirestoreService, seed script, universal export |
| 14. Testing & QA | Week 10–11 | Unit, integration, UAT |
| 15. Security | Week 11 | Hardening, performance |
| 16. Go-Live | Week 12 | Production deployment |

**Total Estimated Duration: ~12 weeks (3 months) for a team of 2–3 developers**
