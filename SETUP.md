# BP & AF Insurance Portal — Complete Setup & Testing Guide

> **Version:** March 2026 | Stack: Next.js 16 · React 19 · Supabase · TypeScript 5

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Create Supabase Project](#2-create-supabase-project)
3. [Enable Required Extensions](#3-enable-required-extensions)
4. [Run the Database Migration](#4-run-the-database-migration)
5. [Create Storage Buckets](#5-create-storage-buckets)
6. [Seed the Database (Users + Test Data)](#6-seed-the-database-users--test-data)
7. [Configure Environment Variables](#7-configure-environment-variables)
8. [Run the App Locally](#8-run-the-app-locally)
9. [Test Credentials](#9-test-credentials)
10. [Manual Testing Checklist](#10-manual-testing-checklist)
11. [Deploy to Vercel](#11-deploy-to-vercel)
12. [Add Real Users (Production)](#12-add-real-users-production)
13. [Common Issues & Fixes](#13-common-issues--fixes)
14. [How to Reset Everything](#14-how-to-reset-everything)

---

## 1. Prerequisites

Install these before starting:

| Tool | Version | Download |
|---|---|---|
| Node.js | v20 or higher | https://nodejs.org |
| Git | any | https://git-scm.com |
| VSCode | any | https://code.visualstudio.com |

You also need accounts at:
- **Supabase** — https://supabase.com (free tier is fine)
- **Vercel** — https://vercel.com (for deployment, free tier is fine)

---

## 2. Create Supabase Project

1. Go to **https://supabase.com** → **New Project**
2. Fill in:
   - **Project name:** `bpaf-insurance` (or anything you like)
   - **Database password:** Generate a strong one — **save it**, you'll need it
   - **Region:** Choose the one closest to your users (e.g., `ap-south-1` for India)
3. Click **Create new project** — wait ~2 minutes for provisioning

4. Once ready, go to **Project Settings → API** and copy these 3 values — you'll need them in Step 7:

   ```
   Project URL          → NEXT_PUBLIC_SUPABASE_URL
   anon public key      → NEXT_PUBLIC_SUPABASE_ANON_KEY
   service_role secret  → SUPABASE_SERVICE_ROLE_KEY  (keep this SECRET — never commit it)
   ```

---

## 3. Enable Required Extensions

The app needs two PostgreSQL extensions. Both are available free in Supabase.

1. In the Supabase Dashboard go to **Database → Extensions**
2. Search for and enable each one:

   | Extension | Why it's needed |
   |---|---|
   | `uuid-ossp` | Generates `uuid_generate_v4()` for all primary keys |
   | `pg_cron` | Runs the 6 scheduled jobs (overdue premiums, expiry checks, renewals, attendance, reports) |

   > **Note:** If you don't see `pg_cron` in the Extensions list, go to **SQL Editor** and run:
   > ```sql
   > CREATE EXTENSION IF NOT EXISTS pg_cron;
   > ```

---

## 4. Run the Database Migration

This creates all 24 tables, indexes, RLS policies, triggers, and scheduled jobs.

1. In Supabase Dashboard go to **SQL Editor → New query**
2. Click the folder icon → **Open file** → select:
   ```
   supabase/migrations/001_initial_schema.sql
   ```
   Or copy-paste the entire file content into the editor.

3. Click **Run** (or press `Ctrl+Enter`)

4. You should see output like:
   ```
   Success. No rows returned.
   ```

5. **Verify** the tables were created — go to **Database → Tables** and confirm you see:
   `users`, `branches`, `customers`, `policies`, `premiums`, `commissions`, `renewals`, `attendance`, `notifications`, `audit_logs`, etc. (24 tables total)

> **If you get an error like "type already exists"** — the migration was already run. Skip to Step 5.
>
> **If you get "pg_cron not found"** — enable the extension first (Step 3) then re-run.

---

## 5. Create Storage Buckets

The app uses 4 storage buckets for file uploads.

1. In Supabase Dashboard go to **Storage → New bucket** and create each one:

   | Bucket name | Public? | Purpose |
   |---|---|---|
   | `policy-documents` | ❌ Private | PDF uploads for insurance policies |
   | `documents` | ❌ Private | General customer/policy documents |
   | `avatars` | ✅ Public | User profile pictures |
   | `company-logos` | ✅ Public | Insurer company logos |

2. For **private buckets** (`policy-documents`, `documents`), the app uses signed URLs — no extra config needed.

3. For **public buckets** (`avatars`, `company-logos`), after creating them:
   - Click on the bucket → **Policies** → **Add policy**
   - Template: **"Give users access to only their own top-level folder named as uid"** → or simply allow `SELECT` for `authenticated` role

---

## 6. Seed the Database (Users + Test Data)

This creates 3 login users, a branch, commission rules for all policy types, 5 customers, 5 policies, premiums, renewals, attendance records, and notifications.

1. In Supabase Dashboard go to **SQL Editor → New query**
2. Open or paste the content of:
   ```
   supabase/seed.sql
   ```
3. Click **Run**

4. In the **Messages** panel at the bottom you should see:
   ```
   SEED COMPLETE
     Users:            3
     Customers:        5
     Policies:         5
     Premiums:         5
     Commissions:      3  (auto via trigger)
     Commission Rules: 14
   Login credentials:
     admin@bpaf.com    / Admin@123456   (role: admin)
     manager@bpaf.com  / Manager@123456 (role: manager)
     employee@bpaf.com / Employee@123456 (role: employee)
   ```

> **Commissions are created automatically** by the PostgreSQL trigger (`trg_policy_after_insert`) the moment policies are inserted — you don't need to create them manually.

---

## 7. Configure Environment Variables

1. In your project folder, copy the example file:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Open `.env.local` and fill in the Supabase values from Step 2:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxxxxxxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

3. Set the optional but recommended variables:

   ```env
   NEXT_PUBLIC_APP_NAME=BP & AF Insurance Broker
   NEXT_PUBLIC_APP_URL=http://localhost:3000

   # For email (skip for now if you don't have SMTP yet)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   SMTP_FROM="BP & AF <noreply@bpaf.in>"

   # Set these so the DemoCredentialsPicker shows passwords on the login page
   NEXT_PUBLIC_DEMO_ADMIN_PASSWORD=Admin@123456
   NEXT_PUBLIC_DEMO_MANAGER_PASSWORD=Manager@123456
   NEXT_PUBLIC_DEMO_EMPLOYEE_PASSWORD=Employee@123456

   # E2E testing
   E2E_EMAIL=admin@bpaf.com
   E2E_PASSWORD=Admin@123456
   ```

4. **Never commit `.env.local`** — it is already in `.gitignore`.

---

## 8. Run the App Locally

```powershell
# Install dependencies (first time only)
npm install

# Start the development server
npm run dev
```

Open **http://localhost:3000** in your browser.

You should see the login page. Use any of the test credentials from Step 9.

### Other useful commands

```powershell
# Type-check without building
npx tsc --noEmit

# Run all unit/integration tests
npm test

# Run tests with live output
npm test -- --reporter=verbose

# Build for production locally
npm run build

# Check bundle size
# Bash / macOS / Linux:
ANALYZE=true npm run build

# PowerShell (Windows):
$env:ANALYZE="true"; npm run build

# Cross-platform (any OS — requires cross-env):
npx cross-env ANALYZE=true npm run build
```

---

## 9. Test Credentials

| Role | Email | Password | What you can do |
|---|---|---|---|
| **Admin** | `admin@bpaf.com` | `Admin@123456` | Everything — users, settings, approve commissions, view all reports |
| **Manager** | `manager@bpaf.com` | `Manager@123456` | Create/edit policies, customers, mark attendance, view reports |
| **Employee** | `employee@bpaf.com` | `Employee@123456` | View own policies, check in/out attendance, view own commissions |

---

## 10. Manual Testing Checklist

Work through these in order — each one tests a different part of the system.

### Authentication
- [ ] Log in as **Admin** → confirm dashboard loads with stat cards
- [ ] Log out → confirm redirect to login page
- [ ] Log in as **Manager** → confirm Settings link hidden (admin-only)
- [ ] Log in as **Employee** → confirm Users and Commissions 'approve' button hidden

### Dashboard
- [ ] Stat cards show numbers (Customers, Policies, Premiums, Commissions)
- [ ] Recent Activity feed shows audit log entries
- [ ] Overdue Alerts shows the overdue `FIRE-2025-0001` premium
- [ ] Quick Actions bar buttons navigate correctly

### Customers
- [ ] List shows 5 seeded customers
- [ ] Search by name filters correctly
- [ ] Open **Arjun Mehta** → see linked policy `MOTOR-2026-0001`
- [ ] Create a new customer → confirm `C-0006` UID auto-assigned
- [ ] Edit a customer's phone number → confirm it saves

### Policies
- [ ] List shows 5 seeded policies with correct status badges
- [ ] Filter by **Active** → shows 4 policies
- [ ] Filter by **Expired** → shows 1 policy (MOTOR-2025-0001)
- [ ] Open `MOTOR-2026-0001` → see premium, commission, customer details
- [ ] Create a new **Health** policy for any customer → confirm commission auto-created
- [ ] Lock a policy as Admin → confirm Employee cannot edit it

### Premiums
- [ ] List shows overdue + pending + collected premiums
- [ ] Mark the pending `LIFE-2026-0001` premium as **Collected** → status updates
- [ ] Overdue `FIRE-2025-0001` premium shows in Overdue Alerts widget

### Commissions
- [ ] List shows commissions auto-created for the 3 active policies
- [ ] As Admin → **Approve** a commission → status changes to `approved`
- [ ] As Admin → **Mark as Paid** → status changes to `paid`

### Renewals
- [ ] `FIRE-2025-0001` shows as **Due** (expiring ~30 days)
- [ ] Open the renewal → change status to **Contacted**
- [ ] `MOTOR-2025-0001` shows as **Lost**

### Attendance
- [ ] Today's attendance shows all 3 users checked in (seeded)
- [ ] Employee **Rahul Verma** shows `late` badge for today
- [ ] As Employee → Submit an early checkout request
- [ ] As Manager → Approve the early checkout request
- [ ] Admin view shows full calendar / monthly overview

### Documents
- [ ] Upload a PDF to a policy → confirm it appears in the Documents list
- [ ] View the uploaded PDF (signed URL should open in a new tab)
- [ ] Delete the document → confirm it disappears

### Notifications
- [ ] Bell icon shows badge count (5 seeded notifications)
- [ ] Click a notification → marks it as read, badge decreases
- [ ] Mark all as read → badge disappears
- [ ] Supabase Realtime: open two browser tabs, create a policy in tab 1, confirm notification appears in tab 2

### Users (Admin only)
- [ ] User list shows 3 seeded users
- [ ] Create a new user (Employee role) → email arrives if SMTP is configured
- [ ] Deactivate a user → they can no longer log in

### Settings (Admin only)
- [ ] Change **Renewal Reminder Days** from 30 to 45 → save
- [ ] Verify `system_config` table in Supabase → `renewal_reminder_days = 45`

### Reports
- [ ] Run a policy report for the current month
- [ ] Export to CSV → file downloads
- [ ] Export to PDF → PDF generates and downloads

### Audit Logs
- [ ] As Admin → view audit logs
- [ ] Logs show all actions done during testing
- [ ] Filter by module "policy" → only policy logs shown

---

## 11. Deploy to Vercel

### First deployment

1. Push your code to GitHub:
   ```powershell
   git add .
   git commit -m "feat: complete Supabase migration"
   git push origin feature/new-features
   ```

2. Go to **https://vercel.com** → **Import project** → Import from GitHub → select `Code-Game-Ninja/Bapf`

3. In **Environment Variables**, add all variables from your `.env.local` (except dev-only ones):
   ```
   NEXT_PUBLIC_SUPABASE_URL
   NEXT_PUBLIC_SUPABASE_ANON_KEY
   SUPABASE_SERVICE_ROLE_KEY
   NEXT_PUBLIC_APP_URL        → set to your Vercel URL (e.g. https://bpaf.vercel.app)
   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
   ```

4. Framework preset should auto-detect **Next.js** → click **Deploy**

5. After deploy, go to **Supabase → Authentication → URL Configuration** and add your Vercel URL to:
   - **Site URL:** `https://bpaf.vercel.app`
   - **Redirect URLs:** `https://bpaf.vercel.app/**`

### Subsequent deployments

Vercel auto-deploys every time you push to `main`. To merge:

```powershell
git checkout main
git merge feature/new-features
git push origin main
```

---

## 12. Add Real Users (Production)

There are two ways to add real staff users after the seed:

### Option A — Through the App (Recommended)
1. Log in as **Admin**
2. Go to **Dashboard → Users → Add User**
3. Fill in name, email, role, branch
4. The app calls `/api/users` which uses `supabase.auth.admin.createUser()` to create the auth account + profile row
5. An invitation email is sent (requires SMTP to be configured)

### Option B — Supabase Dashboard
1. Go to **Supabase → Authentication → Users → Invite user**
2. Enter the email → click **Send invitation**
3. After they accept and set their password, go to **SQL Editor** and run:
   ```sql
   INSERT INTO public.users (id, name, email, role, status, branch_id)
   VALUES (
     '<uuid from auth.users table>',
     'Full Name',
     'user@company.com',
     'employee',   -- or 'manager' or 'admin'
     'active',
     '<branch uuid>'
   );
   ```

### Change a user's role
```sql
UPDATE public.users
SET role = 'manager'
WHERE email = 'user@company.com';
```

### Deactivate a user
```sql
UPDATE public.users SET status = 'inactive' WHERE email = 'user@company.com';
```

---

## 13. Common Issues & Fixes

### "Invalid API key" on login
→ Check `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` — make sure there are no extra spaces.

### "new row violates row-level security policy"
→ You're trying to insert data as a non-admin user where a policy blocks it. Either:
- Use the **admin** account for the action, or
- In Supabase SQL Editor, temporarily disable RLS for testing: `ALTER TABLE tablename DISABLE ROW LEVEL SECURITY;` (re-enable after: `ENABLE ROW LEVEL SECURITY`)

> ⚠️ **CRITICAL SECURITY WARNING:** Never disable RLS on a production database. Disabling RLS removes all row-level access controls, exposing every row to every authenticated user. Only use this for local development or isolated test databases. Always re-enable RLS immediately after debugging.

### Commission not auto-created when adding a policy
→ Check that a matching `commission_rules` row exists for the policy type. The trigger only creates a commission if a rule matches. Run:
```sql
SELECT * FROM commission_rules WHERE policy_type = 'motor' AND is_active = true;
```

### Storage upload returns 403
→ Bucket doesn't exist yet — go to **Supabase → Storage** and create it (Step 5), or check the bucket name in `/api/upload/route.ts`.

### `pg_cron` jobs not running
→ Confirm `pg_cron` extension is enabled (Step 3). Then verify jobs are registered:
```sql
SELECT jobname, schedule, command FROM cron.job;
```
You should see 6 jobs: `mark-overdue-premiums`, `mark-expired-policies`, `generate-renewal-reminders`, `auto-mark-absent`, `weekly-aggregation`, `monthly-report`.

### "relation auth.users does not exist" when running seed
→ Supabase's `auth` schema may require service-role. Make sure you're running the SQL in the **SQL Editor** (not a direct DB connection). The SQL Editor always runs as superuser.

### TypeScript errors after pulling latest code
```powershell
npx tsc --noEmit
```
If errors are in `lib/supabase/database.types.ts`, the schema may have changed. Compare with the migration SQL and update the types file accordingly.

---

## 14. How to Reset Everything

### Wipe seed data only (keep schema)
```sql
-- Run in Supabase SQL Editor in this order (respects FK constraints)
TRUNCATE audit_logs, notifications, attendance, early_checkout_requests,
         daily_reminders, policy_verification_logs, documents,
         commissions, premiums, renewals, policies, customers,
         campaigns, commission_rules, branches
RESTART IDENTITY CASCADE;

-- Also wipe auth users
DELETE FROM auth.users WHERE email IN (
  'admin@bpaf.com', 'manager@bpaf.com', 'employee@bpaf.com'
);
DELETE FROM public.users;

-- Reset customer counter
UPDATE counters SET count = 0 WHERE id = 'customers';
```
Then re-run `supabase/seed.sql`.

### Wipe everything and start fresh
1. In Supabase → **Project Settings → General → Delete project** — or —
2. Create a new project and start from Step 2.

### Re-run migration on an existing project (idempotent)
The migration script uses `IF NOT EXISTS` and `ON CONFLICT DO NOTHING` patterns, so you can generally re-run it safely. For enum types specifically, wrap in a check:
```sql
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('admin', 'manager', 'employee');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
```

---

## Quick Reference

```
supabase/
  migrations/
    001_initial_schema.sql   ← Run FIRST — creates all tables, indexes, RLS, triggers, cron jobs
  seed.sql                   ← Run SECOND — inserts 3 users + sample data

.env.example                 ← Template — copy to .env.local and fill in

Key URLs (local):
  App:         http://localhost:3000
  Login:       http://localhost:3000/login
  Dashboard:   http://localhost:3000/dashboard

Key URLs (Supabase project):
  SQL Editor:  https://supabase.com/dashboard/project/<id>/sql
  Auth Users:  https://supabase.com/dashboard/project/<id>/auth/users
  Storage:     https://supabase.com/dashboard/project/<id>/storage/buckets
  Table Editor:https://supabase.com/dashboard/project/<id>/editor
  Extensions:  https://supabase.com/dashboard/project/<id>/database/extensions
```
