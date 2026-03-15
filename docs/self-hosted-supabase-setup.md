# Self-Hosted Supabase — Step-by-Step Setup Guide

> **For:** BAPF Insurance Broker backend
> **OS:** Windows 11 with Docker Desktop
> **Time:** ~20-30 minutes
> **Result:** Fully working BAPF app with local Supabase (PostgreSQL + Auth + Storage + Realtime)

---

## Prerequisites (You Already Have These)

| Tool | Your Version | Required |
|------|-------------|----------|
| Docker | 29.2.1 | 20+ |
| Docker Compose | v5.0.2 | v2+ |
| Node.js | 20.19.3 | 20+ |
| npm | 11.11.0 | 10+ |
| Git | 2.50.0 | 2+ |

---

## Step 1: Make Sure Docker Desktop is Running

Open Docker Desktop app. Wait until the whale icon in system tray shows "Docker Desktop is running".

Verify:
```bash
docker info
```

You should see `Server Version: ...` in the output. If you get an error, start Docker Desktop first.

---

## Step 2: Clone Supabase Docker Setup

```bash
cd /e/BAPF-WORK

# Clone only the docker folder (shallow clone to save time)
git clone --depth 1 https://github.com/supabase/supabase supabase-docker
cd supabase-docker/docker
```

---

## Step 3: Create Environment File

```bash
# Copy the example env file
cp .env.example .env
```

Now open `.env` in your editor and change these values:

### 3a. Generate Secure Secrets

Go to this URL to generate your JWT keys:
**https://supabase.com/docs/guides/self-hosting/docker#generate-api-keys**

Or generate manually:

```bash
# Generate a random JWT secret (at least 32 characters)
# Use this site: https://generate-secret.vercel.app/32
# Or just use a strong password like:
# your-super-secret-jwt-token-with-at-least-32-characters-long
```

### 3b. Edit These Values in `.env`

```env
############
# Secrets
############

# CHANGE THIS — PostgreSQL password
POSTGRES_PASSWORD=your-strong-password-here-123!

# CHANGE THIS — JWT secret (minimum 32 characters)
JWT_SECRET=your-super-secret-jwt-token-with-at-least-32-characters-long

# CHANGE THESE — Generate at https://supabase.com/docs/guides/self-hosting/docker#generate-api-keys
# Use the JWT_SECRET above when generating these keys
ANON_KEY=<paste-generated-anon-key-here>
SERVICE_ROLE_KEY=<paste-generated-service-role-key-here>

############
# Dashboard
############
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=admin123

############
# Ports (keep defaults or change if conflicting)
############
# API Gateway
KONG_HTTP_PORT=8000

# Supabase Studio Dashboard
STUDIO_PORT=3001

# PostgreSQL direct access
POSTGRES_PORT=5432
```

> **Important:** Save the `ANON_KEY`, `SERVICE_ROLE_KEY`, and `POSTGRES_PASSWORD` — you'll need them in Step 6.

---

## Step 4: Start Supabase

```bash
# Make sure you're in the docker directory
cd /e/BAPF-WORK/supabase-docker/docker

# Pull all images and start (first time takes 3-5 minutes, ~2-3 GB download)
docker compose pull
docker compose up -d
```

Wait for all containers to start. Check status:

```bash
docker compose ps
```

You should see all containers as "running" (about 10-12 containers):

```
supabase-db         running    0.0.0.0:5432->5432/tcp
supabase-kong       running    0.0.0.0:8000->8000/tcp
supabase-auth       running
supabase-rest       running
supabase-realtime   running
supabase-storage    running
supabase-studio     running    0.0.0.0:3001->3000/tcp
supabase-meta       running
supabase-inbucket   running
...
```

### Verify it's working:

| Service | URL | What to expect |
|---------|-----|----------------|
| **Supabase Studio** | http://localhost:3001 | Dashboard login page |
| **API Gateway** | http://localhost:8000 | JSON response |
| **Inbucket (Email)** | http://localhost:9000 | Email inbox UI |

Open **http://localhost:3001** in your browser → Login with the `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` from Step 3.

---

## Step 5: Run BAPF Database Migrations

Now set up your BAPF database tables, functions, triggers, and seed data.

### Option A: Via Supabase Studio (Easiest)

1. Open **http://localhost:3001**
2. Go to **SQL Editor** (left sidebar)
3. Open and paste the contents of each migration file one by one, in order:

```
supabase/migrations/001_initial_schema.sql      ← Run this FIRST (main schema)
supabase/migrations/002_customer_portal_users.sql
supabase/migrations/003_schema_fixes.sql
supabase/migrations/004_storage_buckets.sql
supabase/migrations/005_critical_fixes.sql
supabase/migrations/006_add_created_by_role.sql
supabase/migrations/007_production_fixes.sql
supabase/migrations/008_fix_jsonb_boolean_values.sql
supabase/migrations/009_fix_auth_user_role.sql
supabase/migrations/010_enable_realtime_settings.sql
supabase/migrations/011_enable_realtime_all_tables.sql
```

4. Then run the seed data:
```
supabase/seed.sql
```

### Option B: Via psql Command Line

```bash
cd /e/BAPF-WORK/bapf

# Run each migration (replace YOUR_PASSWORD with POSTGRES_PASSWORD from Step 3)
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/001_initial_schema.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/002_customer_portal_users.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/003_schema_fixes.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/004_storage_buckets.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/005_critical_fixes.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/006_add_created_by_role.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/007_production_fixes.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/008_fix_jsonb_boolean_values.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/009_fix_auth_user_role.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/010_enable_realtime_settings.sql
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/migrations/011_enable_realtime_all_tables.sql

# Seed data
PGPASSWORD=your-strong-password-here-123! psql -h localhost -p 5432 -U postgres -d postgres -f supabase/seed.sql
```

### Option C: Via the db:push Script

```bash
cd /e/BAPF-WORK/bapf

# Set the DB password
export SUPABASE_DB_PASSWORD="your-strong-password-here-123!"
export NEXT_PUBLIC_SUPABASE_URL="http://localhost:8000"

npm run db:push
```

> **Note:** The db:push script only runs `001_initial_schema.sql` and `seed.sql`. You'll need to run migrations 002-011 separately via Option A or B.

---

## Step 6: Configure BAPF Application

### 6a. Create `.env.local` for BAPF

```bash
cd /e/BAPF-WORK/bapf
```

Create or edit `.env.local` with these values:

```env
# ===========================================
# Self-Hosted Supabase Configuration
# ===========================================

# Supabase API (Kong gateway)
NEXT_PUBLIC_SUPABASE_URL=http://localhost:8000

# Keys from Step 3 (MUST match what you put in Supabase .env)
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key-from-step-3>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key-from-step-3>

# App Configuration
NEXT_PUBLIC_APP_NAME=BP & AF Insurance Broker
NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES=30
NEXT_PUBLIC_APP_URL=http://localhost:3000

# SMTP — Use Inbucket (comes with Supabase Docker — catches all emails locally)
SMTP_HOST=localhost
SMTP_PORT=2500
SMTP_USER=test
SMTP_PASS=test
SMTP_FROM="BP & AF Insurance <noreply@bpaf.in>"

# Disable IP whitelist for local development
OFFICE_IP_WHITELIST=

# DB password (for db:push script)
SUPABASE_DB_PASSWORD=your-strong-password-here-123!
```

---

## Step 7: Create Auth Users (Seed Users)

The seed SQL creates user profiles in the `users` table, but Supabase Auth users need to be created separately.

### Via Supabase Studio:

1. Open **http://localhost:3001**
2. Go to **Authentication** → **Users** (left sidebar)
3. Click **Add User** → **Create New User**
4. Create these 4 users:

| Email | Password | Auto Confirm Email |
|-------|----------|--------------------|
| `admin@bpaf.com` | `Admin@123456` | Yes (check the box) |
| `manager@bpaf.com` | `Manager@123456` | Yes |
| `rahul@bpaf.com` | `Employee@123456` | Yes |
| `priya@bpaf.com` | `Employee@123456` | Yes |

> **Important:** After creating each user, copy their UUID from the Studio. You need to make sure the UUIDs in `auth.users` match the `id` column in `public.users`. If they don't match, update the `public.users` table with the correct UUIDs.

### Alternative: Via API Call

```bash
# Create admin user via Supabase Auth API
curl -X POST http://localhost:8000/auth/v1/admin/users \
  -H "Authorization: Bearer <YOUR_SERVICE_ROLE_KEY>" \
  -H "apikey: <YOUR_SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@bpaf.com",
    "password": "Admin@123456",
    "email_confirm": true,
    "user_metadata": { "name": "Admin User", "role": "admin" }
  }'
```

Repeat for other users. Then update `public.users.id` to match the returned Auth user UUIDs.

---

## Step 8: Install Dependencies & Start BAPF

```bash
cd /e/BAPF-WORK/bapf

# Install dependencies
npm install

# Start development server
npm run dev
```

Open **http://localhost:3000** in your browser.

Login with: `admin@bpaf.com` / `Admin@123456`

---

## Step 9: Verify Everything Works

### Checklist:

| # | Test | How to verify |
|---|------|---------------|
| 1 | **App loads** | Open http://localhost:3000 → login page appears |
| 2 | **Login works** | Login as admin@bpaf.com / Admin@123456 → dashboard loads |
| 3 | **Database connected** | Visit http://localhost:3000/api/health → `"status": "healthy"` |
| 4 | **Supabase Studio** | Open http://localhost:3001 → can browse tables |
| 5 | **Customers loaded** | Go to Dashboard → Customers → 10 seed customers visible |
| 6 | **Policies loaded** | Go to Dashboard → Policies → 15 seed policies visible |
| 7 | **Create a customer** | Add a new customer → appears in list |
| 8 | **Email works** | Send a test email → check http://localhost:9000 (Inbucket inbox) |
| 9 | **Realtime works** | Open 2 browser tabs → create a policy in one → appears in other |
| 10 | **File upload works** | Upload a PDF on policy creation → file saves to storage |

---

## Port Reference

| Port | Service | URL |
|------|---------|-----|
| **3000** | BAPF Next.js App | http://localhost:3000 |
| **8000** | Supabase API Gateway (Kong) | http://localhost:8000 |
| **3001** | Supabase Studio (Dashboard) | http://localhost:3001 |
| **5432** | PostgreSQL (direct) | `psql -h localhost -p 5432 -U postgres` |
| **9000** | Inbucket (Email UI) | http://localhost:9000 |
| **2500** | Inbucket (SMTP) | SMTP_HOST=localhost, SMTP_PORT=2500 |

---

## Daily Usage

### Start everything:
```bash
# 1. Start Supabase (if not running)
cd /e/BAPF-WORK/supabase-docker/docker
docker compose up -d

# 2. Start BAPF app
cd /e/BAPF-WORK/bapf
npm run dev
```

### Stop everything:
```bash
# Stop BAPF: Ctrl+C in the terminal running npm run dev

# Stop Supabase (data is preserved):
cd /e/BAPF-WORK/supabase-docker/docker
docker compose stop

# Or stop AND delete all data:
docker compose down -v
```

### View logs:
```bash
cd /e/BAPF-WORK/supabase-docker/docker

# All services
docker compose logs -f

# Specific service
docker compose logs -f supabase-db
docker compose logs -f supabase-auth
docker compose logs -f supabase-realtime
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `port 5432 already in use` | Stop local PostgreSQL: `net stop postgresql-x64-16` or change `POSTGRES_PORT` in `.env` |
| `port 3001 already in use` | Change `STUDIO_PORT` in Supabase `.env` |
| `docker compose up` fails | Run `docker compose pull` first to get latest images |
| Auth users don't match | Check that `auth.users.id` matches `public.users.id` in Studio |
| `NEXT_PUBLIC_SUPABASE_URL` error | Make sure Kong is running: `docker compose ps` |
| Realtime not working | Check `supabase-realtime` container: `docker compose logs supabase-realtime` |
| Slow on Windows | In Docker Desktop Settings → Resources → increase RAM to 4GB+ |
| Storage uploads fail | Check storage container: `docker compose logs supabase-storage` |
| pg_cron jobs not running | pg_cron is included in Supabase Docker PostgreSQL image by default |
| Email not received | Check Inbucket at http://localhost:9000 → emails land there |
| `connection refused` errors | Wait 30 seconds after `docker compose up` for all services to initialize |

---

## Folder Structure After Setup

```
E:\BAPF-WORK\
├── bapf\                    ← Your BAPF app (Next.js)
│   ├── .env.local           ← Points to localhost:8000
│   ├── app\
│   ├── lib\
│   ├── supabase\migrations\ ← SQL migrations
│   └── ...
│
├── supabase-docker\         ← Self-hosted Supabase
│   └── docker\
│       ├── .env             ← Supabase secrets & config
│       ├── docker-compose.yml
│       └── volumes\         ← Persistent data (auto-created)
│           ├── db\          ← PostgreSQL data
│           └── storage\     ← Uploaded files
│
├── bapf-customer-portal\    ← Customer portal (separate app)
└── BAPF-Home-Page\          ← Landing page
```

---

## Next Steps (Optional)

| Task | When |
|------|------|
| Add SSL (HTTPS) | When deploying to a server with a domain |
| Add Nginx reverse proxy | When exposing to the internet |
| Set up backups | Before going to production |
| Configure custom domain | When you have a domain name |
| Add Cloudflare | For DDoS protection in production |
