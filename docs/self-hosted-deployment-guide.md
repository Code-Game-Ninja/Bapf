# BAPF — Self-Hosted / Local Database Deployment Guide

## Table of Contents

1. [Current Architecture](#1-current-architecture)
2. [What Needs to Be Replaced](#2-what-needs-to-be-replaced)
3. [Deployment Options Comparison](#3-deployment-options-comparison)
4. [Option A: Self-Hosted Supabase (Recommended)](#4-option-a-self-hosted-supabase-recommended)
5. [Option B: Plain PostgreSQL + Custom Backend](#5-option-b-plain-postgresql--custom-backend)
6. [Option C: Supabase Local Dev Stack (Docker)](#6-option-c-supabase-local-dev-stack-docker)
7. [Database Migration Steps](#7-database-migration-steps)
8. [Storage Migration](#8-storage-migration)
9. [Authentication Migration](#9-authentication-migration)
10. [Realtime Migration](#10-realtime-migration)
11. [Scheduled Jobs (pg_cron) Migration](#11-scheduled-jobs-pg_cron-migration)
12. [Environment Variables](#12-environment-variables)
13. [Network & Security Considerations](#13-network--security-considerations)
14. [Cost Comparison](#14-cost-comparison)
15. [Recommended Path — Decision Flowchart](#15-recommended-path--decision-flowchart)

---

## 1. Current Architecture

BAPF currently runs on **Supabase Cloud** (project: `fxwvuglzmktivwpbvqxs`, region: `ap-northeast-1`).

```
┌──────────────────────────────────────────────────────┐
│                   Vercel (Frontend)                    │
│              Next.js 16.1.6 + Turbopack                │
│                                                        │
│  ┌─── Client (Browser) ────────────────────────────┐  │
│  │  supabase-js (anon key)                         │  │
│  │  • .from("table").select/insert/update/delete   │  │
│  │  • .auth.signInWithPassword / signOut            │  │
│  │  • .storage.from("bucket")                       │  │
│  │  • .channel("rt_global") — Realtime WebSocket    │  │
│  │  • .rpc("function_name")                         │  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
│  ┌─── API Routes (Server) ─────────────────────────┐  │
│  │  supabaseAdmin (service_role key)               │  │
│  │  • .auth.admin.createUser / deleteUser           │  │
│  │  • .from("audit_logs").insert(...)               │  │
│  │  • .rpc("increment_policy_counter")              │  │
│  └──────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────┐
│               Supabase Cloud (Backend)                │
│                                                        │
│  ┌── PostgREST ──┐  ┌── GoTrue ──┐  ┌── Storage ──┐  │
│  │ Auto-REST API  │  │   Auth     │  │   S3-based  │  │
│  │ from Postgres  │  │   JWT      │  │   file mgmt │  │
│  └───────────────┘  └────────────┘  └─────────────┘  │
│                                                        │
│  ┌── Realtime ───┐  ┌── pg_cron ─┐  ┌─── RLS ─────┐  │
│  │  WebSocket    │  │  Scheduled  │  │  Row-Level   │  │
│  │  Postgres     │  │  Jobs       │  │  Security    │  │
│  │  Changes      │  │  (6 jobs)   │  │  (22 tables) │  │
│  └───────────────┘  └────────────┘  └─────────────┘  │
│                                                        │
│  ┌───────── PostgreSQL 15+ ────────────────────────┐  │
│  │  22 tables, 15 SECURITY DEFINER functions       │  │
│  │  5 client-callable RPCs, triggers, indexes      │  │
│  └──────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

### Supabase Features Currently Used

| Feature | Usage | Replacement Difficulty |
|---------|-------|----------------------|
| **PostgreSQL Database** | 22 tables, triggers, functions | Easy — any PostgreSQL 15+ |
| **PostgREST API** | All CRUD via `supabase.from()` | Medium — PostgREST is open source |
| **GoTrue Auth** | Email/password login, session management | Medium — GoTrue is open source |
| **GoTrue Admin API** | `auth.admin.createUser/deleteUser/updateUser` | Medium — same GoTrue |
| **Storage** | 3 buckets (policy docs, documents, avatars) | Medium — replaceable with S3/MinIO |
| **Realtime** | WebSocket on 18 tables, postgres_changes | Hard — Supabase Realtime is open source but complex |
| **pg_cron** | 6 scheduled jobs | Easy — pg_cron extension works on any Postgres |
| **Row Level Security** | All 22 tables with role-based policies | Easy — native PostgreSQL feature |
| **RPC Functions** | 5 client RPCs + 15 SECURITY DEFINER functions | Easy — native PostgreSQL |

---

## 2. What Needs to Be Replaced

### Does NOT need replacement (works on any PostgreSQL):
- All 22 tables and their schemas
- All 15 SECURITY DEFINER functions
- All triggers (commission auto-create, policy cancellation, audit notify)
- All RLS policies (native Postgres feature)
- All indexes
- All RPC functions

### Needs replacement or self-hosting:
| Component | What it does | Self-host option |
|-----------|-------------|-----------------|
| **PostgREST** | REST API from database schema | Self-host [PostgREST](https://postgrest.org) (same binary Supabase uses) |
| **GoTrue** | Auth (JWT tokens, user management) | Self-host [GoTrue](https://github.com/supabase/gotrue) or [Supabase Auth](https://github.com/supabase/auth) |
| **Realtime** | WebSocket change notifications | Self-host [Supabase Realtime](https://github.com/supabase/realtime) |
| **Storage** | File upload/download with signed URLs | Self-host [Supabase Storage](https://github.com/supabase/storage-api) + MinIO/S3 |
| **pg_cron** | Scheduled database jobs | Install pg_cron extension (standard Postgres) |
| **Supabase JS Client** | Client library | Keeps working — just point at new URLs |

---

## 3. Deployment Options Comparison

| Criteria | Option A: Self-Hosted Supabase (Docker) | Option B: Plain PostgreSQL + Custom Backend | Option C: Supabase CLI (Docker) |
|----------|----------------------------------------|---------------------------------------------|--------------------------------|
| **Code changes needed** | Minimal (env vars only) | Major (rewrite all API calls) | Minimal (env vars only) |
| **Migration effort** | 1-2 days | 2-4 weeks | 1 day |
| **All features work** | Yes — identical stack | Partial — must rebuild auth, storage, realtime | Yes — identical stack |
| **Production ready** | Yes | Yes (but more work) | Dev/staging only |
| **Maintenance burden** | Medium (Docker + updates) | High (custom code) | Low (not for production) |
| **Offline capable** | Yes | Yes | Yes |
| **Cost** | Hardware + electricity only | Hardware + electricity only | Hardware only |
| **Recommended for** | Production self-hosting | Teams wanting zero vendor lock-in | Local development/testing |

---

## 4. Option A: Self-Hosted Supabase (Recommended)

This is the **fastest and easiest** path. Supabase is fully open source. You can run the entire stack on a local server or VM using Docker.

### Prerequisites

| Requirement | Minimum | Recommended |
|-------------|---------|-------------|
| **Server/VM** | 4 GB RAM, 2 CPU cores | 8 GB RAM, 4 CPU cores |
| **Disk** | 50 GB SSD | 100 GB+ SSD |
| **OS** | Ubuntu 22.04 / Debian 12 / Windows Server 2022 | Ubuntu 22.04 LTS |
| **Docker** | Docker 24+ & Docker Compose v2 | Latest stable |
| **Network** | LAN access to clients | Static IP or DNS |

### Step-by-Step Setup

#### 1. Clone the Supabase Docker repository

```bash
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
```

#### 2. Configure `.env`

Edit the `.env` file and set:

```env
# REQUIRED: Change these from defaults
POSTGRES_PASSWORD=your-super-secret-db-password
JWT_SECRET=your-super-secret-jwt-token-at-least-32-chars
ANON_KEY=<generated-anon-jwt>
SERVICE_ROLE_KEY=<generated-service-role-jwt>

# Generate JWT keys using:
# https://supabase.com/docs/guides/self-hosting/docker#generate-api-keys

# Site URL (your local network address)
SITE_URL=http://192.168.1.100:3000
API_EXTERNAL_URL=http://192.168.1.100:8000

# SMTP (for password reset emails — optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_SENDER_NAME=BAPF Insurance
```

#### 3. Start all services

```bash
docker compose up -d
```

This starts:
- **PostgreSQL** on port 5432
- **PostgREST** on port 3000 (REST API)
- **GoTrue** on port 9999 (Auth)
- **Realtime** on port 4000 (WebSocket)
- **Storage API** on port 5000
- **Meta** (admin API)
- **Kong** (API Gateway) on port **8000** (unified endpoint)
- **Studio** on port **8443** (Supabase Dashboard)

#### 4. Apply BAPF migrations

```bash
# Connect to the local Postgres and run all migrations in order
psql postgresql://postgres:your-password@localhost:5432/postgres \
  -f supabase/migrations/001_initial_schema.sql \
  -f supabase/migrations/002_customer_portal_users.sql \
  -f supabase/migrations/003_schema_fixes.sql \
  -f supabase/migrations/004_storage_buckets.sql \
  -f supabase/migrations/005_critical_fixes.sql \
  -f supabase/migrations/006_add_created_by_role.sql \
  -f supabase/migrations/007_production_fixes.sql \
  -f supabase/migrations/008_fix_jsonb_boolean_values.sql \
  -f supabase/migrations/009_fix_auth_user_role.sql \
  -f supabase/migrations/010_enable_realtime_settings.sql \
  -f supabase/migrations/011_enable_realtime_all_tables.sql
```

Or use the Supabase CLI:
```bash
npx supabase db push --db-url postgresql://postgres:your-password@localhost:5432/postgres
```

#### 5. Enable pg_cron extension

In the Supabase Studio dashboard (localhost:8443), go to **Database > Extensions** and enable `pg_cron`.

Or via SQL:
```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
```

#### 6. Create the initial admin user

Via Supabase Studio or SQL:
```sql
-- First create the auth user via the GoTrue API or Studio
-- Then insert into the users table:
INSERT INTO users (id, email, name, role, status)
VALUES ('<auth-user-id>', 'admin@bapf.com', 'Admin', 'admin', 'active');
```

#### 7. Seed default settings

Open the BAPF app and navigate to Settings — the app will auto-seed defaults. Or call:
```sql
-- Run the seed function from the app
SELECT * FROM system_config; -- verify settings exist
```

#### 8. Update BAPF `.env.local`

```env
# Point at your local Supabase instance
NEXT_PUBLIC_SUPABASE_URL=http://192.168.1.100:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-generated-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-generated-service-role-key>
SUPABASE_DB_PASSWORD=your-super-secret-db-password
```

#### 9. Build and run the BAPF app

```bash
cd /path/to/bapf
npm install
npm run build
npm start
```

**That's it.** The app works identically because the self-hosted Supabase stack is the exact same software.

### Architecture Diagram (Self-Hosted)

```
┌─────────── Client Machines (LAN) ──────────────┐
│                                                   │
│  Browser → http://192.168.1.100:3000 (Next.js)   │
│         → ws://192.168.1.100:8000 (Realtime)      │
│                                                   │
└───────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────── Server Machine ─────────────────────┐
│                                                  │
│  ┌── Next.js (BAPF) ──┐  ┌── Docker ──────────┐ │
│  │  Port 3000          │  │  Kong: 8000        │ │
│  │  API Routes         │  │  Postgres: 5432    │ │
│  │  SSR Pages          │  │  GoTrue: 9999      │ │
│  │                     │→→│  PostgREST: 3001   │ │
│  │                     │  │  Realtime: 4000    │ │
│  │                     │  │  Storage: 5000     │ │
│  │                     │  │  Studio: 8443      │ │
│  └─────────────────────┘  └────────────────────┘ │
│                                                  │
│  Local SSD: PostgreSQL data + uploaded files     │
│                                                  │
└──────────────────────────────────────────────────┘
```

---

## 5. Option B: Plain PostgreSQL + Custom Backend

> **Not recommended** unless the client specifically wants zero Supabase dependencies.

This requires replacing ALL Supabase services with custom code:

### What needs to be rewritten

| Current (Supabase) | Replacement | Effort |
|--------------------|-------------|--------|
| `supabase.from("table").select()` | Custom REST API or ORM (Prisma/Drizzle) | ~100 call sites across 30+ files |
| `supabase.auth.signInWithPassword()` | NextAuth.js or custom JWT auth | Rewrite auth-context.tsx, middleware, all API routes |
| `supabase.auth.admin.createUser()` | Custom user management API | Rewrite user API routes |
| `supabase.storage` | MinIO or local filesystem | Rewrite upload/download routes |
| `supabase.channel()` (Realtime) | Socket.io or custom WebSocket server | Rewrite use-realtime.ts, all hooks |
| PostgREST (auto-REST) | Manual API endpoints | Create ~50+ API routes |
| RLS policies | Application-level authorization | Middleware checks in every route |

### Estimated effort: **2-4 weeks** of full-time development

### Files that would need major changes:

```
lib/supabase/client.ts          → Replace with custom API client
lib/supabase/server.ts          → Replace with direct Postgres (pg/Prisma)
lib/supabase/middleware.ts       → Replace with NextAuth middleware
lib/context/auth-context.tsx     → Rewrite auth flow (~300 lines)
lib/hooks/use-supabase-query.ts  → Rewrite to use custom API (~450 lines)
lib/hooks/use-realtime.ts        → Replace with Socket.io
lib/hooks/use-settings.ts        → Rewrite all hooks
lib/services/*.ts (12 files)     → Rewrite all service layer (~2000 lines)
app/api/**/*.ts (15+ routes)     → Rewrite all server routes
```

---

## 6. Option C: Supabase Local Dev Stack (Docker)

The Supabase CLI provides a `supabase start` command that runs the entire stack locally. This is designed for **development** but can work for small deployments.

```bash
# Install Supabase CLI
npm install -g supabase

# Initialize (in BAPF project root)
supabase init

# Start local stack
supabase start

# Apply migrations
supabase db push
```

Output:
```
API URL: http://localhost:54321
GraphQL URL: http://localhost:54321/graphql/v1
DB URL: postgresql://postgres:postgres@localhost:54322/postgres
Studio URL: http://localhost:54323
Anon key: eyJ...
Service role key: eyJ...
```

**Pros**: One command, zero config, identical to cloud.
**Cons**: Not designed for production; resets on restart unless you persist volumes.

---

## 7. Database Migration Steps

### Exporting from Supabase Cloud

```bash
# Option 1: Use pg_dump (full database export)
pg_dump \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  --no-owner \
  --no-acl \
  --clean \
  --if-exists \
  > bapf_full_backup.sql

# Option 2: Data-only export (if migrations handle schema)
pg_dump \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  --data-only \
  --no-owner \
  --no-acl \
  > bapf_data_only.sql
```

### Importing to Local Database

```bash
# Run schema migrations first
for f in supabase/migrations/*.sql; do
  psql "postgresql://postgres:password@localhost:5432/postgres" -f "$f"
done

# Then import data
psql "postgresql://postgres:password@localhost:5432/postgres" < bapf_data_only.sql
```

### Auth Users Migration

Supabase stores auth users in the `auth.users` schema (separate from `public.users`). You need to export and import this:

```bash
# Export auth users
pg_dump \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  --schema=auth \
  --data-only \
  > auth_users_backup.sql

# Import to local Supabase
psql "postgresql://postgres:password@localhost:5432/postgres" < auth_users_backup.sql
```

---

## 8. Storage Migration

### Current Buckets

| Bucket | Files | Purpose |
|--------|-------|---------|
| `policy-documents` | Policy PDFs, images | Private (signed URLs) |
| `documents` | General documents | Private (signed URLs) |
| `avatars` | Profile pictures | Public |

### Migration Steps

```bash
# 1. List all files in each bucket using Supabase dashboard or API
# 2. Download all files
npx supabase storage cp -r sb://policy-documents ./backup/policy-documents
npx supabase storage cp -r sb://documents ./backup/documents
npx supabase storage cp -r sb://avatars ./backup/avatars

# 3. Upload to local Supabase storage
# (via Studio dashboard or API)
```

For **Option A** (self-hosted Supabase), storage works identically — just upload the files.

For **Option B** (plain PostgreSQL), you would need MinIO:

```bash
# Install MinIO
docker run -d \
  -p 9000:9000 -p 9001:9001 \
  -v /data/minio:/data \
  -e MINIO_ROOT_USER=admin \
  -e MINIO_ROOT_PASSWORD=password \
  minio/minio server /data --console-address :9001
```

---

## 9. Authentication Migration

### Current Auth Flow

```
Login → supabase.auth.signInWithPassword(email, password)
      → GoTrue validates credentials
      → Returns JWT (access_token + refresh_token)
      → JWT stored in httpOnly cookie (via @supabase/ssr)
      → Every API call includes JWT in Authorization header
      → PostgREST validates JWT and sets `request.jwt.claims`
      → RLS policies use auth.uid() and auth_user_role()
```

### For Self-Hosted Supabase (Option A)

**No code changes.** GoTrue runs in Docker and works identically. Just ensure the JWT_SECRET matches in your `.env`.

### For Plain PostgreSQL (Option B)

You would need to replace GoTrue with an alternative:

| Alternative | Effort | Notes |
|-------------|--------|-------|
| **NextAuth.js** | Medium | Most popular. Session-based or JWT. |
| **Lucia Auth** | Medium | Lightweight, good DX. |
| **Custom JWT** | High | Full control but most work. |

You would also need to rewrite RLS policies since `auth.uid()` wouldn't be available without GoTrue.

---

## 10. Realtime Migration

### Current Implementation

```
Browser → WebSocket to Supabase
        → Single "rt_global" channel
        → Listens to postgres_changes on 18 tables
        → Callbacks trigger SWR/state refetch
```

### For Self-Hosted Supabase (Option A)

**No code changes.** Realtime runs in Docker and works identically.

### For Plain PostgreSQL (Option B)

Alternatives:

| Alternative | Effort | How it works |
|-------------|--------|-------------|
| **Supabase Realtime (standalone)** | Low | Same binary, runs as Docker container. Connects to any PostgreSQL. |
| **Socket.io** | High | Custom WebSocket server. Must build table-change listeners using PostgreSQL LISTEN/NOTIFY. |
| **Ably / Pusher** | Medium | Third-party WebSocket service. |

---

## 11. Scheduled Jobs (pg_cron) Migration

### Current Jobs

| Job | Schedule | Does |
|-----|----------|------|
| Mark overdue premiums | Daily midnight IST | Sets premiums past due_date to "overdue" |
| Mark expired policies | Daily 00:05 IST | Sets policies past end_date to "expired" |
| Generate renewal reminders | Daily 08:00 IST | Creates renewal records + notifications |
| Auto-mark absent | Mon-Sat 19:00 IST | Auto-checkout + mark absent |
| Weekly aggregation | Sunday 23:30 IST | Branch-level performance stats |
| Monthly report | End of month | Monthly business report |

### For Self-Hosted Supabase (Option A)

**No changes needed.** pg_cron is included in the Supabase Docker PostgreSQL image. Jobs are created by the migrations.

### For Plain PostgreSQL (Option B)

Install pg_cron extension:
```bash
# On Ubuntu/Debian
sudo apt install postgresql-15-cron

# In postgresql.conf
shared_preload_libraries = 'pg_cron'
cron.database_name = 'postgres'

# Restart PostgreSQL
sudo systemctl restart postgresql
```

Alternative: Use system cron with psql:
```bash
# /etc/cron.d/bapf-jobs
30 18 * * * postgres psql -c "SELECT job_mark_overdue_premiums()" postgres
35 18 * * * postgres psql -c "SELECT job_mark_expired_policies()" postgres
30 2  * * * postgres psql -c "SELECT job_generate_renewal_reminders()" postgres
30 13 * * 1-6 postgres psql -c "SELECT job_auto_mark_absent()" postgres
```

---

## 12. Environment Variables

### Current (Supabase Cloud)
```env
NEXT_PUBLIC_SUPABASE_URL=https://fxwvuglzmktivwpbvqxs.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_DB_PASSWORD=...
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM_NAME=BAPF Insurance
SMTP_FROM_EMAIL=...
```

### Self-Hosted (Option A)
```env
# Only these 3 change — everything else stays the same
NEXT_PUBLIC_SUPABASE_URL=http://192.168.1.100:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-local-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-local-service-role-key>
SUPABASE_DB_PASSWORD=<your-local-db-password>

# SMTP stays same (or use local mailserver)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
```

---

## 13. Network & Security Considerations

### LAN-Only Deployment

```
┌─── Firewall Rules ────────────────────────────────────┐
│                                                        │
│  Port 3000 (Next.js)    → Open to LAN (192.168.1.0/24)│
│  Port 8000 (Supabase)   → Open to LAN                 │
│  Port 5432 (PostgreSQL)  → CLOSED to external          │
│  Port 8443 (Studio)      → Admin only                  │
│                                                        │
└────────────────────────────────────────────────────────┘
```

### SSL/HTTPS

For local deployment:
- **LAN only**: HTTP is acceptable if the network is trusted
- **Internet-facing**: Use Nginx reverse proxy + Let's Encrypt SSL certificates

```nginx
# Example Nginx config
server {
    listen 443 ssl;
    server_name bapf.yourcompany.com;

    ssl_certificate /etc/letsencrypt/live/bapf.yourcompany.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bapf.yourcompany.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    location /supabase/ {
        proxy_pass http://localhost:8000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### Backup Strategy

```bash
# Daily automated backup
pg_dump "postgresql://postgres:password@localhost:5432/postgres" \
  | gzip > /backups/bapf-$(date +%Y%m%d).sql.gz

# Keep last 30 days
find /backups -name "bapf-*.sql.gz" -mtime +30 -delete
```

---

## 14. Cost Comparison

| Item | Supabase Cloud (Free) | Supabase Cloud (Pro) | Self-Hosted |
|------|----------------------|---------------------|-------------|
| **Monthly cost** | $0 | $25/month | Hardware only |
| **Database** | 500 MB | 8 GB | Unlimited (local disk) |
| **Storage** | 1 GB | 100 GB | Unlimited (local disk) |
| **Bandwidth** | 2 GB | 250 GB | Unlimited (LAN) |
| **Realtime** | 200 connections | 500 connections | Unlimited |
| **Auth users** | 50,000 | Unlimited | Unlimited |
| **Uptime** | 99.9% SLA | 99.9% SLA | Depends on hardware |
| **Maintenance** | Zero | Zero | You manage |
| **Data control** | Supabase servers | Supabase servers | Your servers |

### Hardware Cost Estimate (One-Time)

| Component | Budget | Mid-Range |
|-----------|--------|-----------|
| Mini PC / NUC | $200-300 | $400-600 |
| 16-32 GB RAM | Included | Included |
| 500 GB SSD | Included | 1 TB NVMe |
| UPS (optional) | $50 | $100 |
| **Total** | **~$250-350** | **~$500-700** |

Or use an existing server/desktop:
- Any machine with 8+ GB RAM, SSD, and Docker support works
- A used Dell OptiPlex or HP EliteDesk ($100-150) is sufficient

---

## 15. Recommended Path — Decision Flowchart

```
                    ┌─────────────────────────┐
                    │  Client wants local DB?  │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Is internet available?  │
                    └───┬───────────────┬─────┘
                        │               │
                    YES │           NO  │
                        │               │
              ┌─────────▼─────┐  ┌──────▼──────────┐
              │ Do they want  │  │  Self-Hosted     │
              │ zero ongoing  │  │  Supabase        │
              │ cloud costs?  │  │  (Option A)      │
              └──┬─────────┬──┘  │  ─────────────   │
                 │         │     │  Best choice for  │
             YES │     NO  │     │  offline / LAN    │
                 │         │     └───────────────────┘
           ┌─────▼────┐  ┌▼──────────────┐
           │ Self-Host │  │ Keep Supabase │
           │ Supabase  │  │ Cloud (Pro)   │
           │ (Opt A)   │  │ $25/month     │
           └──────────┘  └───────────────┘
```

### Our Recommendation: **Option A — Self-Hosted Supabase (Docker)**

**Why:**
1. **Zero code changes** — only environment variables change
2. **1-2 day setup** — clone repo, run Docker, apply migrations
3. **Identical behavior** — same PostgREST, GoTrue, Realtime, Storage
4. **Full data control** — everything stored locally
5. **No vendor lock-in** — Supabase is fully open source (Apache 2.0)
6. **Easy migration back** — if they want cloud later, just change env vars back

### Quick Start Summary

```bash
# On the server
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
# Edit .env with passwords and JWT secrets
docker compose up -d

# Apply BAPF schema
psql postgresql://postgres:password@localhost:5432/postgres \
  -f /path/to/bapf/supabase/migrations/001_initial_schema.sql
# ... (repeat for 002-011)

# Export data from cloud
pg_dump --data-only --no-owner \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  > data.sql

# Import data locally
psql postgresql://postgres:password@localhost:5432/postgres < data.sql

# Update BAPF .env.local to point at local Supabase
# Build and run BAPF
npm run build && npm start
```

**Done. The entire BAPF application runs locally with zero code changes.**
