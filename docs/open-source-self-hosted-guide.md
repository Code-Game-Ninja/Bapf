# BAPF — 100% Open Source Self-Hosted Deployment Guide
## PostgreSQL + Docker + Zero Cloud Dependencies

---

## Table of Contents

1. [Philosophy: Why 100% Open Source](#1-philosophy-why-100-open-source)
2. [Architecture Overview](#2-architecture-overview)
3. [Open Source Stack Components](#3-open-source-stack-components)
4. [Two Approaches Compared](#4-two-approaches-compared)
5. [Approach A: Open Source Supabase Stack (Zero Code Changes)](#5-approach-a-open-source-supabase-stack)
6. [Approach B: Pure Open Source Alternatives (No Supabase Name)](#6-approach-b-pure-open-source-alternatives)
7. [Docker Compose: Complete Production Setup](#7-docker-compose-complete-production-setup)
8. [PostgreSQL Optimization for Ryzen 5](#8-postgresql-optimization-for-ryzen-5)
9. [Authentication: Open Source Options](#9-authentication-open-source-options)
10. [File Storage: MinIO (S3-Compatible)](#10-file-storage-minio)
11. [Realtime Updates: Open Source Options](#11-realtime-updates-open-source-options)
12. [Scheduled Jobs: pg_cron](#12-scheduled-jobs-pg_cron)
13. [Reverse Proxy: Nginx / Caddy](#13-reverse-proxy-nginx--caddy)
14. [Monitoring & Logging](#14-monitoring--logging)
15. [Backup & Recovery](#15-backup--recovery)
16. [Security Hardening](#16-security-hardening)
17. [Complete Setup Script](#17-complete-setup-script)
18. [Maintenance Runbook](#18-maintenance-runbook)
19. [Troubleshooting](#19-troubleshooting)
20. [Cost & License Summary](#20-cost--license-summary)

---

## 1. Philosophy: Why 100% Open Source

| Concern | Solution |
|---------|---------|
| No vendor lock-in | Every component replaceable |
| India data sovereignty | All data on your hardware |
| No licensing fees | $0 forever |
| Full source code access | Audit everything |
| Community support | Millions of users worldwide |
| No "ban" risk | You own the software |

**Every single component in this guide is open source with permissive licenses (MIT / Apache 2.0 / PostgreSQL License). You can legally use, modify, and distribute them for commercial purposes with zero fees.**

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Client's Ryzen 5 Server                   │
│                    Ubuntu 22.04 + Docker                     │
│                                                               │
│  ┌─── Docker Network (bapf-net) ─────────────────────────┐  │
│  │                                                         │  │
│  │  ┌─────────┐  ┌──────────┐  ┌────────┐  ┌──────────┐  │  │
│  │  │ Nginx   │  │ Next.js  │  │PostgREST│  │ GoTrue   │  │  │
│  │  │ Reverse │→→│ BAPF App │→→│ REST API│→→│ Auth     │  │  │
│  │  │ Proxy   │  │ Port 3000│  │ Port 3001│  │ Port 9999│  │  │
│  │  │ Port 80 │  │          │  │          │  │          │  │  │
│  │  │ Port 443│  │          │  │          │  │          │  │  │
│  │  └────┬────┘  └──────────┘  └────┬─────┘  └────┬─────┘  │  │
│  │       │                          │              │         │  │
│  │  ┌────▼──────────────────────────▼──────────────▼─────┐  │  │
│  │  │              PostgreSQL 16                          │  │  │
│  │  │              Port 5432                              │  │  │
│  │  │  • 22 tables + RLS + triggers + functions          │  │  │
│  │  │  • pg_cron (scheduled jobs)                        │  │  │
│  │  │  • Logical replication (for Realtime)              │  │  │
│  │  └────────────────────────────────────────────────────┘  │  │
│  │                                                         │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐              │  │
│  │  │ Realtime │  │ MinIO    │  │ Grafana  │              │  │
│  │  │ WebSocket│  │ S3 Files │  │ Monitor  │              │  │
│  │  │ Port 4000│  │ Port 9000│  │ Port 3100│              │  │
│  │  └──────────┘  └──────────┘  └──────────┘              │  │
│  │                                                         │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                               │
│  NVMe SSD: PostgreSQL data + Docker volumes                  │
│  HDD: Automated backups                                      │
│                                                               │
└─────────────────────────────────────────────────────────────┘
           │
           ▼
    ┌──────────────────┐
    │  Office Network   │
    │  192.168.X.0/24   │
    │                    │
    │  Browsers connect  │
    │  to http(s)://     │
    │  server-ip         │
    └──────────────────┘
```

---

## 3. Open Source Stack Components

Every piece of software in this deployment:

| Component | Software | License | Purpose | Replaces |
|-----------|----------|---------|---------|----------|
| **Database** | PostgreSQL 16 | PostgreSQL License (MIT-like) | All data storage | Supabase Database |
| **REST API** | PostgREST 12 | MIT | Auto-generate REST from Postgres | Supabase PostgREST |
| **Authentication** | GoTrue 2 | MIT | JWT auth, user management | Supabase Auth |
| **Realtime** | Supabase Realtime | Apache 2.0 | WebSocket change streaming | Supabase Realtime |
| **File Storage** | MinIO | AGPL v3 | S3-compatible object storage | Supabase Storage |
| **Storage API** | Supabase Storage API | Apache 2.0 | Signed URLs, access control | Supabase Storage |
| **API Gateway** | Kong | Apache 2.0 | Route, rate-limit, auth | Supabase Kong |
| **Reverse Proxy** | Caddy | Apache 2.0 | HTTPS, auto-SSL | Nginx alternative |
| **Cron Jobs** | pg_cron | PostgreSQL License | Scheduled SQL jobs | Cloud Functions |
| **Monitoring** | Grafana + Prometheus | AGPL v3 / Apache 2.0 | Dashboards, alerts | Cloud monitoring |
| **Log Management** | Loki | AGPL v3 | Centralized logging | Cloud logging |
| **Backup** | pgBackRest | MIT | Incremental backups | Cloud backups |
| **OS** | Ubuntu 22.04 LTS | GPL v2 | Server operating system | — |
| **Container Runtime** | Docker CE | Apache 2.0 | Container orchestration | — |
| **App Framework** | Next.js 16 | MIT | BAPF frontend + API | — |
| **Runtime** | Node.js 20 LTS | MIT | JavaScript runtime | — |

### License Summary

```
Total licensing cost: ₹0 (forever)
Commercial use: ✓ Allowed by ALL licenses
Modification: ✓ Allowed by ALL licenses
Distribution: ✓ Allowed by ALL licenses
Patent grant: ✓ Included in Apache 2.0
Attribution: Required (keep license files)
```

---

## 4. Two Approaches Compared

### Approach A: Self-Host Supabase Open Source Stack

```
Effort: 1-2 days
Code changes: ZERO (just change env vars)
All features work: YES (identical to cloud)
Components: All Supabase open-source repos
```

### Approach B: Replace Supabase with Pure Alternatives

```
Effort: 2-4 weeks
Code changes: MAJOR (rewrite ~3000 lines)
All features work: YES (after rewrite)
Components: PostgreSQL + Hasura + Keycloak + MinIO + Centrifugo
```

### Recommendation

**Approach A is the correct choice.** Here's why:

| Factor | Approach A | Approach B |
|--------|-----------|-----------|
| Time to deploy | 1-2 days | 2-4 weeks |
| Risk of bugs | Zero (same code) | High (new integrations) |
| Maintenance | Low (one stack) | High (5 different systems) |
| Supabase dependency? | **Zero** — all open source | Zero |
| Performance | Optimized (built together) | Variable (glue code) |
| Community support | Large (Supabase OSS community) | Fragmented |

**Key truth: "Self-hosted Supabase" uses zero Supabase servers. It's just open-source PostgreSQL tools packaged together. Like using "Linux" — you're not paying anyone.**

---

## 5. Approach A: Open Source Supabase Stack

### What You're Actually Running

```
"Supabase" self-hosted = just these open-source projects in Docker:

PostgreSQL    → postgresql.org      (since 1996)
PostgREST     → postgrest.org       (since 2014)
GoTrue        → github.com/netlify  (since 2016, forked by Supabase)
Realtime      → Elixir/Phoenix app  (since 2020)
Storage API   → Node.js S3 wrapper  (since 2021)
Kong          → konghq.com          (since 2015)
Studio        → React dashboard     (optional, can remove)

None of these phone home. None require Supabase accounts.
None send data anywhere. All run 100% locally.
```

### Step-by-Step Setup

#### 1. Install Ubuntu Server

```bash
# Download Ubuntu 22.04 LTS Server
# Flash to USB with Rufus/Etcher
# Boot and install on NVMe SSD

# After install:
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential
```

#### 2. Install Docker Engine

```bash
# Official Docker install
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Install Docker Compose plugin
sudo apt install -y docker-compose-plugin

# Verify
docker --version     # Docker 24+
docker compose version  # v2.20+

# Enable on boot
sudo systemctl enable docker
```

#### 3. Clone Open Source Stack

```bash
mkdir -p /opt/bapf
cd /opt/bapf

# Clone ONLY the docker directory (not the cloud platform)
git clone --depth 1 https://github.com/supabase/supabase.git
cd supabase/docker
```

#### 4. Generate Secure Secrets

```bash
# Generate all secrets locally (nothing leaves your machine)

# JWT Secret (32+ chars)
JWT_SECRET=$(openssl rand -hex 32)
echo "JWT_SECRET=$JWT_SECRET"

# Postgres password
POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '=+/')
echo "POSTGRES_PASSWORD=$POSTGRES_PASSWORD"

# Generate ANON and SERVICE_ROLE JWT keys
# Use the JWT tool: https://github.com/nicholasgasior/gojwt
# Or generate with Node.js:

node -e "
const crypto = require('crypto');
const secret = '$JWT_SECRET';

function generateJWT(payload) {
  const header = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(header+'.'+body).digest('base64url');
  return header+'.'+body+'.'+sig;
}

const anon = generateJWT({
  role: 'anon',
  iss: 'supabase',
  iat: Math.floor(Date.now()/1000),
  exp: Math.floor(Date.now()/1000) + (10*365*24*3600)
});

const service = generateJWT({
  role: 'service_role',
  iss: 'supabase',
  iat: Math.floor(Date.now()/1000),
  exp: Math.floor(Date.now()/1000) + (10*365*24*3600)
});

console.log('ANON_KEY=' + anon);
console.log('SERVICE_ROLE_KEY=' + service);
"
```

#### 5. Configure Environment

```bash
# Copy example and edit
cp .env.example .env

# Edit with your values:
nano .env
```

```env
############
# Secrets  #
############
POSTGRES_PASSWORD=<generated-above>
JWT_SECRET=<generated-above>
ANON_KEY=<generated-above>
SERVICE_ROLE_KEY=<generated-above>

############
# Database #
############
POSTGRES_HOST=db
POSTGRES_DB=postgres
POSTGRES_PORT=5432

############
# API      #
############
# Your server's LAN IP (find with: ip addr | grep inet)
SITE_URL=http://192.168.1.100:3000
API_EXTERNAL_URL=http://192.168.1.100:8000
GOTRUE_EXTERNAL_URL=http://192.168.1.100:8000/auth/v1

############
# Auth     #
############
GOTRUE_SITE_URL=http://192.168.1.100:3000
GOTRUE_JWT_EXPIRY=3600
GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_DISABLE_SIGNUP=false
GOTRUE_EXTERNAL_EMAIL_ENABLED=true

############
# Email    #
############
SMTP_ADMIN_EMAIL=admin@yourcompany.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_SENDER_NAME=BAPF Insurance

############
# Timezone #
############
TZ=Asia/Kolkata

############
# Studio   #
############
STUDIO_DEFAULT_ORGANIZATION=BAPF
STUDIO_DEFAULT_PROJECT=BAPF Insurance
SUPABASE_PUBLIC_URL=http://192.168.1.100:8000
```

#### 6. Start the Stack

```bash
# Pull all images (first time: ~2-5 GB download)
docker compose pull

# Start in background
docker compose up -d

# Verify all containers are running
docker compose ps

# Expected output:
# NAME                  STATUS
# supabase-db          running (healthy)
# supabase-rest        running
# supabase-auth        running
# supabase-realtime    running
# supabase-storage     running
# supabase-kong        running
# supabase-studio      running (optional)
```

#### 7. Apply BAPF Database Migrations

```bash
# Install psql client
sudo apt install -y postgresql-client

# Connection string
DB_URL="postgresql://postgres:${POSTGRES_PASSWORD}@localhost:5432/postgres"

# Apply all migrations
cd /path/to/bapf
for f in supabase/migrations/*.sql; do
  echo "=== Applying: $(basename $f) ==="
  psql "$DB_URL" -f "$f"
  echo ""
done

# Verify tables created
psql "$DB_URL" -c "
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
  ORDER BY table_name;
"
# Should list 22 tables

# Verify functions
psql "$DB_URL" -c "
  SELECT routine_name
  FROM information_schema.routines
  WHERE routine_schema = 'public'
  ORDER BY routine_name;
"
# Should list 15+ functions

# Verify RLS is enabled
psql "$DB_URL" -c "
  SELECT tablename, rowsecurity
  FROM pg_tables
  WHERE schemaname = 'public' AND rowsecurity = true;
"
# Should show 22 tables with RLS enabled
```

#### 8. Deploy BAPF Application

```bash
# Clone BAPF
cd /opt/bapf
git clone https://github.com/Code-Game-Ninja/Bapf.git app
cd app

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs

# Install dependencies
npm install

# Configure environment
cat > .env.local << EOF
NEXT_PUBLIC_SUPABASE_URL=http://192.168.1.100:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}
SUPABASE_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}
SUPABASE_DB_PASSWORD=${POSTGRES_PASSWORD}
EOF

# Build
npm run build

# Install PM2 for process management
sudo npm install -g pm2

# Start with PM2
pm2 start npm --name "bapf" -- start
pm2 save
pm2 startup  # Auto-start on boot
```

#### 9. Create First Admin User

```bash
# Option 1: Via Supabase Studio
# Open http://192.168.1.100:8443
# Go to Authentication > Users > Add User
# Then insert into public.users table

# Option 2: Via API
curl -X POST "http://192.168.1.100:8000/auth/v1/admin/users" \
  -H "apikey: ${SERVICE_ROLE_KEY}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@yourcompany.com",
    "password": "SecurePassword123!",
    "email_confirm": true
  }'

# Get the user ID from response, then:
psql "$DB_URL" -c "
  INSERT INTO users (id, email, name, role, status, branch)
  VALUES (
    '<user-id-from-above>',
    'admin@yourcompany.com',
    'Admin',
    'admin',
    'active',
    'main'
  );
"
```

---

## 6. Approach B: Pure Open Source Alternatives

> Only use this if client explicitly demands ZERO Supabase code.

| Supabase Component | Pure Alternative | License | Code Changes |
|--------------------|-----------------|---------|-------------|
| PostgREST | **Hasura GraphQL** | Apache 2.0 | Rewrite all `.from()` calls to GraphQL |
| GoTrue | **Keycloak** | Apache 2.0 | Rewrite auth-context.tsx + middleware |
| Realtime | **Centrifugo** | MIT | Rewrite use-realtime.ts |
| Storage | **MinIO** (direct) | AGPL v3 | Rewrite upload/download |
| Kong | **Traefik** | MIT | Config only |
| Studio | **pgAdmin 4** | PostgreSQL License | No code change |

### Effort Estimate

```
Total files to modify:  ~40 files
Total lines to change:  ~3,000 lines
Developer time:         2-4 weeks
Testing time:           1 week
Risk of new bugs:       HIGH

vs Approach A:
Total files to modify:  0 files
Total lines to change:  0 lines
Developer time:         0
Testing time:           1 day (verify)
Risk of new bugs:       ZERO
```

**Approach B is NOT recommended.** The Supabase open-source components ARE the standard open-source tools. Using different tools just creates unnecessary work with zero benefit.

---

## 7. Docker Compose: Complete Production Setup

```yaml
# /opt/bapf/docker-compose.production.yml
# Complete stack for Ryzen 5 + 16GB RAM + NVMe SSD

version: "3.8"

services:
  # ──── PostgreSQL 16 ────────────────────────────
  db:
    image: supabase/postgres:15.6.1.145
    container_name: bapf-db
    restart: always
    ports:
      - "127.0.0.1:5432:5432"  # Only localhost access
    volumes:
      - db-data:/var/lib/postgresql/data
      - /backup/pg:/backup   # Backup mount
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: postgres
    command: >
      postgres
      -c shared_buffers=2GB
      -c effective_cache_size=4GB
      -c work_mem=64MB
      -c maintenance_work_mem=512MB
      -c max_connections=100
      -c max_wal_size=2GB
      -c wal_level=logical
      -c max_replication_slots=5
      -c max_wal_senders=5
      -c shared_preload_libraries=pg_cron
      -c cron.database_name=postgres
      -c log_timezone=Asia/Kolkata
      -c timezone=Asia/Kolkata
    deploy:
      resources:
        limits:
          memory: 4G
          cpus: "3"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  # ──── PostgREST (REST API) ─────────────────────
  rest:
    image: postgrest/postgrest:v12.2.8
    container_name: bapf-rest
    restart: always
    depends_on:
      db:
        condition: service_healthy
    environment:
      PGRST_DB_URI: postgres://authenticator:${POSTGRES_PASSWORD}@db:5432/postgres
      PGRST_DB_SCHEMAS: public,storage,graphql_public
      PGRST_DB_ANON_ROLE: anon
      PGRST_JWT_SECRET: ${JWT_SECRET}
      PGRST_DB_USE_LEGACY_GUCS: "false"
      PGRST_APP_SETTINGS_JWT_SECRET: ${JWT_SECRET}
      PGRST_APP_SETTINGS_JWT_EXP: 3600
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: "1"

  # ──── GoTrue (Authentication) ──────────────────
  auth:
    image: supabase/gotrue:v2.164.0
    container_name: bapf-auth
    restart: always
    depends_on:
      db:
        condition: service_healthy
    environment:
      GOTRUE_API_HOST: 0.0.0.0
      GOTRUE_API_PORT: 9999
      API_EXTERNAL_URL: ${API_EXTERNAL_URL}
      GOTRUE_DB_DRIVER: postgres
      GOTRUE_DB_DATABASE_URL: postgres://supabase_auth_admin:${POSTGRES_PASSWORD}@db:5432/postgres
      GOTRUE_SITE_URL: ${SITE_URL}
      GOTRUE_URI_ALLOW_LIST: ""
      GOTRUE_DISABLE_SIGNUP: "false"
      GOTRUE_JWT_ADMIN_ROLES: service_role
      GOTRUE_JWT_AUD: authenticated
      GOTRUE_JWT_DEFAULT_GROUP_NAME: authenticated
      GOTRUE_JWT_EXP: 3600
      GOTRUE_JWT_SECRET: ${JWT_SECRET}
      GOTRUE_EXTERNAL_EMAIL_ENABLED: "true"
      GOTRUE_MAILER_AUTOCONFIRM: "false"
      GOTRUE_SMTP_HOST: ${SMTP_HOST:-smtp.gmail.com}
      GOTRUE_SMTP_PORT: ${SMTP_PORT:-587}
      GOTRUE_SMTP_USER: ${SMTP_USER}
      GOTRUE_SMTP_PASS: ${SMTP_PASS}
      GOTRUE_SMTP_ADMIN_EMAIL: ${SMTP_ADMIN_EMAIL}
      GOTRUE_SMTP_SENDER_NAME: ${SMTP_SENDER_NAME:-BAPF}
      GOTRUE_MAILER_URLPATHS_INVITE: /auth/v1/verify
      GOTRUE_MAILER_URLPATHS_CONFIRMATION: /auth/v1/verify
      GOTRUE_MAILER_URLPATHS_RECOVERY: /auth/v1/verify
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: "1"

  # ──── Realtime (WebSocket) ─────────────────────
  realtime:
    image: supabase/realtime:v2.33.70
    container_name: bapf-realtime
    restart: always
    depends_on:
      db:
        condition: service_healthy
    environment:
      PORT: 4000
      DB_HOST: db
      DB_PORT: 5432
      DB_USER: supabase_admin
      DB_PASSWORD: ${POSTGRES_PASSWORD}
      DB_NAME: postgres
      DB_AFTER_CONNECT_QUERY: "SET search_path TO _realtime"
      DB_ENC_KEY: supabaserealtime
      API_JWT_SECRET: ${JWT_SECRET}
      SECRET_KEY_BASE: ${JWT_SECRET}
      ERL_AFLAGS: -proto_dist inet_tcp
      ENABLE_TAILSCALE: "false"
      DNS_NODES: "''"
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: "1"

  # ──── Storage API ──────────────────────────────
  storage:
    image: supabase/storage-api:v1.14.7
    container_name: bapf-storage
    restart: always
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - storage-data:/var/lib/storage
    environment:
      ANON_KEY: ${ANON_KEY}
      SERVICE_KEY: ${SERVICE_ROLE_KEY}
      POSTGREST_URL: http://rest:3000
      PGRST_JWT_SECRET: ${JWT_SECRET}
      DATABASE_URL: postgres://supabase_storage_admin:${POSTGRES_PASSWORD}@db:5432/postgres
      FILE_SIZE_LIMIT: 52428800  # 50MB
      STORAGE_BACKEND: file
      FILE_STORAGE_BACKEND_PATH: /var/lib/storage
      TENANT_ID: stub
      REGION: local
      GLOBAL_S3_BUCKET: stub
      ENABLE_IMAGE_TRANSFORMATION: "true"
      IMGPROXY_URL: http://imgproxy:8080
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: "1"

  # ──── Image Processing ─────────────────────────
  imgproxy:
    image: darthsim/imgproxy:v3.8.0
    container_name: bapf-imgproxy
    restart: always
    environment:
      IMGPROXY_BIND: ":8080"
      IMGPROXY_LOCAL_FILESYSTEM_ROOT: /
      IMGPROXY_USE_ETAG: "true"
    volumes:
      - storage-data:/var/lib/storage
    deploy:
      resources:
        limits:
          memory: 256M
          cpus: "0.5"

  # ──── Kong API Gateway ─────────────────────────
  kong:
    image: kong:2.8.1
    container_name: bapf-kong
    restart: always
    ports:
      - "8000:8000/tcp"   # API endpoint (clients connect here)
      - "8443:8443/tcp"   # Studio (admin only)
    environment:
      KONG_DATABASE: "off"
      KONG_DECLARATIVE_CONFIG: /var/lib/kong/kong.yml
      KONG_DNS_ORDER: LAST,A,CNAME
      KONG_PLUGINS: request-transformer,cors,key-auth,acl,basic-auth
      KONG_NGINX_PROXY_PROXY_BUFFER_SIZE: 160k
      KONG_NGINX_PROXY_PROXY_BUFFERS: 64 160k
    volumes:
      - ./volumes/api/kong.yml:/var/lib/kong/kong.yml:ro
    deploy:
      resources:
        limits:
          memory: 256M
          cpus: "0.5"

  # ──── Studio (Admin Dashboard - Optional) ──────
  studio:
    image: supabase/studio:20241202-89e1dd0
    container_name: bapf-studio
    restart: always
    environment:
      STUDIO_PG_META_URL: http://meta:8080
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      DEFAULT_ORGANIZATION_NAME: BAPF
      DEFAULT_PROJECT_NAME: BAPF Insurance
      SUPABASE_URL: http://kong:8000
      SUPABASE_PUBLIC_URL: ${API_EXTERNAL_URL}
      SUPABASE_ANON_KEY: ${ANON_KEY}
      SUPABASE_SERVICE_KEY: ${SERVICE_ROLE_KEY}
    deploy:
      resources:
        limits:
          memory: 256M
          cpus: "0.5"

  # ──── Meta (Database metadata API) ─────────────
  meta:
    image: supabase/postgres-meta:v0.84.2
    container_name: bapf-meta
    restart: always
    depends_on:
      db:
        condition: service_healthy
    environment:
      PG_META_PORT: 8080
      PG_META_DB_HOST: db
      PG_META_DB_PORT: 5432
      PG_META_DB_NAME: postgres
      PG_META_DB_USER: supabase_admin
      PG_META_DB_PASSWORD: ${POSTGRES_PASSWORD}
    deploy:
      resources:
        limits:
          memory: 256M
          cpus: "0.5"

volumes:
  db-data:
    driver: local
  storage-data:
    driver: local
```

---

## 8. PostgreSQL Optimization for Ryzen 5

### Memory Configuration (for 16GB RAM system)

```sql
-- /etc/postgresql/postgresql.conf
-- Optimized for Ryzen 5 + 16GB RAM + NVMe SSD

-- Memory (allocate ~4GB to PostgreSQL)
shared_buffers = 2GB              -- 25% of RAM (for DB cache)
effective_cache_size = 6GB        -- 75% of available RAM
work_mem = 64MB                   -- Per-query sort/hash memory
maintenance_work_mem = 512MB      -- For VACUUM, CREATE INDEX
huge_pages = try                  -- Use huge pages if available

-- WAL (Write-Ahead Log)
wal_level = logical               -- Required for Realtime
max_wal_size = 2GB                -- Before checkpoint
min_wal_size = 512MB
wal_buffers = 64MB
checkpoint_completion_target = 0.9

-- Connections
max_connections = 100             -- Enough for BAPF
max_replication_slots = 5         -- For Realtime

-- Query Planner (NVMe SSD optimized)
random_page_cost = 1.1            -- SSD: almost same as sequential
effective_io_concurrency = 200    -- NVMe can handle parallel reads
seq_page_cost = 1.0

-- Parallel Queries (Ryzen 5 = 6 cores)
max_parallel_workers_per_gather = 3
max_parallel_workers = 6
max_worker_processes = 8

-- Logging
log_timezone = 'Asia/Kolkata'
timezone = 'Asia/Kolkata'
log_min_duration_statement = 1000  -- Log queries > 1 second

-- Extensions
shared_preload_libraries = 'pg_cron'
cron.database_name = 'postgres'
```

### If Only 8GB RAM

```sql
-- Reduced configuration for 8GB RAM
shared_buffers = 1GB
effective_cache_size = 3GB
work_mem = 32MB
maintenance_work_mem = 256MB
max_connections = 50
```

---

## 9. Authentication: Open Source Options

### Default: GoTrue (Already in Stack)

GoTrue is the open-source auth server created by Netlify, forked by Supabase. It handles:

```
✓ Email/password login (used by BAPF)
✓ JWT token generation
✓ Token refresh
✓ Password reset email
✓ User management (admin API)
✓ Rate limiting (login attempts)
```

**Source code**: https://github.com/supabase/auth (Apache 2.0)

### Alternative: Keycloak (If Client Demands)

```yaml
# Replace GoTrue with Keycloak (only if specifically requested)
keycloak:
  image: quay.io/keycloak/keycloak:23.0
  environment:
    KEYCLOAK_ADMIN: admin
    KEYCLOAK_ADMIN_PASSWORD: admin123
    KC_DB: postgres
    KC_DB_URL: jdbc:postgresql://db:5432/postgres
    KC_DB_USERNAME: postgres
    KC_DB_PASSWORD: ${POSTGRES_PASSWORD}
  ports:
    - "8080:8080"
  command: start-dev

# WARNING: Using Keycloak requires rewriting:
#   - lib/context/auth-context.tsx (~300 lines)
#   - lib/supabase/middleware.ts (~100 lines)
#   - All API routes that use auth.getUser() (~15 files)
#   - RLS policies (auth.uid() won't work)
# Total: ~2 weeks of work. NOT recommended.
```

---

## 10. File Storage: MinIO

### Already Included via Storage API

The Supabase Storage API container uses local filesystem by default. For S3-compatible storage:

```yaml
# Optional: Add MinIO for S3-compatible storage
minio:
  image: minio/minio:latest
  container_name: bapf-minio
  restart: always
  ports:
    - "127.0.0.1:9000:9000"   # S3 API
    - "127.0.0.1:9001:9001"   # Console
  volumes:
    - minio-data:/data
  environment:
    MINIO_ROOT_USER: minioadmin
    MINIO_ROOT_PASSWORD: ${POSTGRES_PASSWORD}
  command: server /data --console-address ":9001"
  deploy:
    resources:
      limits:
        memory: 512M
```

### Storage Buckets (Created by Migration 004)

```
policy-documents/ → Insurance PDFs (private, signed URLs)
documents/        → General docs (private, signed URLs)
avatars/          → Profile pics (public)
```

---

## 11. Realtime Updates: Open Source Options

### Default: Supabase Realtime (Already in Stack)

- **Source**: https://github.com/supabase/realtime (Apache 2.0)
- **Technology**: Elixir + Phoenix Channels
- **Protocol**: WebSocket
- **How it works**: Listens to PostgreSQL logical replication → broadcasts changes

```
PostgreSQL WAL → Logical Replication → Realtime Server → WebSocket → Browser
```

**BAPF uses**: One global channel subscribed to 18 tables.
**Zero code changes needed.**

### Alternative: Centrifugo (If Client Demands)

```yaml
# If specifically requested (requires code rewrite)
centrifugo:
  image: centrifugo/centrifugo:v5
  ports:
    - "8001:8000"
  volumes:
    - ./centrifugo.json:/centrifugo/config.json
  command: centrifugo -c config.json

# WARNING: Requires rewriting:
#   - lib/hooks/use-realtime.ts (entire file)
#   - lib/hooks/use-supabase-query.ts (Realtime parts)
#   - Custom PostgreSQL NOTIFY triggers
# Total: ~1 week of work. NOT recommended.
```

---

## 12. Scheduled Jobs: pg_cron

### Already Works (PostgreSQL Extension)

pg_cron is included in the Supabase PostgreSQL image. BAPF migrations create these jobs:

```sql
-- Verify jobs are running
SELECT * FROM cron.job;

-- Expected output:
-- jobid | schedule        | command                                    | nodename  | active
-- 1     | 30 18 * * *     | SELECT job_mark_overdue_premiums()         | localhost | t
-- 2     | 35 18 * * *     | SELECT job_mark_expired_policies()         | localhost | t
-- 3     | 30 2 * * *      | SELECT job_generate_renewal_reminders()    | localhost | t
-- 4     | 30 13 * * 1-6   | SELECT job_auto_mark_absent()             | localhost | t
-- 5     | 0 18 * * 0      | SELECT job_weekly_aggregation()           | localhost | t
-- 6     | 30 19 28-31 * * | SELECT job_monthly_report()               | localhost | t

-- Check job run history
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;
```

---

## 13. Reverse Proxy: Caddy (Auto-HTTPS)

### Option 1: Caddy (Recommended — Automatic SSL)

```bash
# Install Caddy
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy
```

```
# /etc/caddy/Caddyfile

# BAPF App
bapf.yourcompany.in {
    reverse_proxy localhost:3000
}

# Supabase API
api.bapf.yourcompany.in {
    reverse_proxy localhost:8000
}

# Studio (admin only — restrict by IP)
studio.bapf.yourcompany.in {
    @allowed remote_ip 192.168.1.0/24
    handle @allowed {
        reverse_proxy localhost:8443
    }
    respond "Forbidden" 403
}
```

### Option 2: Nginx

```nginx
# /etc/nginx/sites-available/bapf

# BAPF App
server {
    listen 80;
    server_name bapf.yourcompany.in;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}

# Supabase API + WebSocket
server {
    listen 80;
    server_name api.bapf.yourcompany.in;

    # WebSocket support (critical for Realtime)
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400;  # Keep WebSocket alive
    }
}
```

---

## 14. Monitoring & Logging

### Resource Monitor Script

```bash
#!/bin/bash
# /usr/local/bin/bapf-health.sh
# Run: watch -n 5 /usr/local/bin/bapf-health.sh

echo "=== BAPF Server Health ==="
echo "Date: $(date '+%Y-%m-%d %H:%M:%S IST')"
echo ""

# CPU
echo "── CPU ──"
top -bn1 | grep "Cpu(s)" | awk '{print "Usage: " 100-$8 "%"}'

# Memory
echo "── Memory ──"
free -h | awk '/Mem:/ {print "Used: "$3" / "$2" ("$3/$2*100"%)"}'

# Disk
echo "── Disk (SSD) ──"
df -h / | awk 'NR==2 {print "Used: "$3" / "$2" ("$5")"}'

# Docker
echo "── Docker Containers ──"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Size}}" 2>/dev/null

# PostgreSQL
echo "── Database ──"
psql "postgresql://postgres:password@localhost:5432/postgres" -t -c "
  SELECT 'Active connections: ' || count(*) FROM pg_stat_activity;
" 2>/dev/null

psql "postgresql://postgres:password@localhost:5432/postgres" -t -c "
  SELECT 'Database size: ' || pg_size_pretty(pg_database_size('postgres'));
" 2>/dev/null

# Backup
echo "── Last Backup ──"
ls -lht /backup/bapf/ 2>/dev/null | head -2
```

### Optional: Grafana Dashboard

```yaml
# Add to docker-compose for visual monitoring
grafana:
  image: grafana/grafana:latest
  container_name: bapf-grafana
  restart: always
  ports:
    - "127.0.0.1:3100:3000"
  volumes:
    - grafana-data:/var/lib/grafana
  environment:
    GF_SECURITY_ADMIN_PASSWORD: admin123
    GF_SERVER_ROOT_URL: http://localhost:3100

prometheus:
  image: prom/prometheus:latest
  container_name: bapf-prometheus
  restart: always
  volumes:
    - ./prometheus.yml:/etc/prometheus/prometheus.yml
    - prometheus-data:/prometheus
```

---

## 15. Backup & Recovery

### Automated Daily Backup

```bash
#!/bin/bash
# /usr/local/bin/bapf-backup.sh

set -euo pipefail

BACKUP_DIR="/backup/bapf"
DB_URL="postgresql://postgres:${POSTGRES_PASSWORD}@localhost:5432/postgres"
DATE=$(date +%Y%m%d_%H%M%S)
LOG="/var/log/bapf-backup.log"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] === Starting backup ===" >> "$LOG"

# 1. Database (compressed)
echo "[$(date)] Backing up database..." >> "$LOG"
pg_dump "$DB_URL" \
  --no-owner \
  --no-acl \
  --compress=9 \
  > "$BACKUP_DIR/db_${DATE}.sql.gz"

DB_SIZE=$(du -h "$BACKUP_DIR/db_${DATE}.sql.gz" | cut -f1)
echo "[$(date)] Database backup: $DB_SIZE" >> "$LOG"

# 2. Auth schema (users + sessions)
echo "[$(date)] Backing up auth..." >> "$LOG"
pg_dump "$DB_URL" \
  --schema=auth \
  --no-owner \
  --compress=9 \
  > "$BACKUP_DIR/auth_${DATE}.sql.gz"

# 3. Storage files
echo "[$(date)] Backing up storage..." >> "$LOG"
STORAGE_VOL=$(docker volume inspect bapf_storage-data --format '{{.Mountpoint}}' 2>/dev/null || echo "")
if [ -n "$STORAGE_VOL" ]; then
  tar -czf "$BACKUP_DIR/storage_${DATE}.tar.gz" "$STORAGE_VOL" 2>/dev/null
fi

# 4. Docker config (env + compose)
echo "[$(date)] Backing up config..." >> "$LOG"
tar -czf "$BACKUP_DIR/config_${DATE}.tar.gz" \
  /opt/bapf/supabase/docker/.env \
  /opt/bapf/app/.env.local \
  2>/dev/null

# 5. Cleanup old backups (keep 14 days)
find "$BACKUP_DIR" -name "*.gz" -mtime +14 -delete

# 6. Report
TOTAL_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
echo "[$(date)] === Backup complete === Total: $TOTAL_SIZE" >> "$LOG"
```

```bash
# Install crontab
chmod +x /usr/local/bin/bapf-backup.sh

# Run daily at 2:30 AM IST
(crontab -l 2>/dev/null; echo "30 2 * * * /usr/local/bin/bapf-backup.sh") | crontab -

# Verify
crontab -l
```

### Disaster Recovery

```bash
# Restore from backup

# 1. Stop services
cd /opt/bapf/supabase/docker
docker compose down

# 2. Start only database
docker compose up -d db
sleep 10

# 3. Restore database
gunzip -c /backup/bapf/db_YYYYMMDD_HHMMSS.sql.gz | \
  psql "postgresql://postgres:password@localhost:5432/postgres"

# 4. Restore auth
gunzip -c /backup/bapf/auth_YYYYMMDD_HHMMSS.sql.gz | \
  psql "postgresql://postgres:password@localhost:5432/postgres"

# 5. Restore storage
tar -xzf /backup/bapf/storage_YYYYMMDD_HHMMSS.tar.gz -C /

# 6. Start all services
docker compose up -d

# 7. Verify
curl http://localhost:8000/rest/v1/
```

---

## 16. Security Hardening

### Firewall (UFW)

```bash
# Default deny all incoming
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow SSH (admin IP only)
sudo ufw allow from 192.168.1.0/24 to any port 22

# Allow BAPF app
sudo ufw allow 80/tcp     # HTTP (redirects to HTTPS)
sudo ufw allow 443/tcp    # HTTPS

# Allow Supabase API (if separate domain)
sudo ufw allow 8000/tcp

# DENY direct database access from outside
# (already blocked by default deny)

# Enable
sudo ufw enable
sudo ufw status verbose
```

### Docker Security

```bash
# Don't run Docker as root
# Already handled by: sudo usermod -aG docker $USER

# Limit Docker network exposure
# In docker-compose.yml, bind to 127.0.0.1:
# ports:
#   - "127.0.0.1:5432:5432"  # Only localhost

# Enable Docker content trust
export DOCKER_CONTENT_TRUST=1
```

### SSL/TLS

```bash
# Let's Encrypt (free, auto-renew)
sudo apt install certbot
sudo certbot certonly --standalone -d bapf.yourcompany.in

# Or use Caddy (auto-SSL, zero config)
```

---

## 17. Complete Setup Script

```bash
#!/bin/bash
# /opt/bapf/setup.sh
# One-script deployment for Ryzen 5 + Ubuntu 22.04

set -euo pipefail

echo "╔══════════════════════════════════════════════╗"
echo "║  BAPF Self-Hosted Setup (100% Open Source)   ║"
echo "║  PostgreSQL + Docker + India Compliant       ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# 1. System update
echo "[1/10] Updating system..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git postgresql-client ufw

# 2. Docker
echo "[2/10] Installing Docker..."
if ! command -v docker &> /dev/null; then
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER
fi

# 3. Node.js
echo "[3/10] Installing Node.js 20..."
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
  sudo apt install -y nodejs
fi

# 4. Clone Supabase Docker stack
echo "[4/10] Setting up open source stack..."
mkdir -p /opt/bapf
cd /opt/bapf

if [ ! -d "supabase" ]; then
  git clone --depth 1 https://github.com/supabase/supabase.git
fi

cd supabase/docker

# 5. Generate secrets
echo "[5/10] Generating secrets..."
JWT_SECRET=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '=+/')

# Generate JWT keys
ANON_KEY=$(node -e "
const c=require('crypto'),s='$JWT_SECRET';
const h=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
const p=Buffer.from(JSON.stringify({role:'anon',iss:'supabase',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+315360000})).toString('base64url');
console.log(h+'.'+p+'.'+c.createHmac('sha256',s).update(h+'.'+p).digest('base64url'));
")

SERVICE_ROLE_KEY=$(node -e "
const c=require('crypto'),s='$JWT_SECRET';
const h=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
const p=Buffer.from(JSON.stringify({role:'service_role',iss:'supabase',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+315360000})).toString('base64url');
console.log(h+'.'+p+'.'+c.createHmac('sha256',s).update(h+'.'+p).digest('base64url'));
")

# Get server IP
SERVER_IP=$(ip -4 addr show | grep -oP '(?<=inet\s)192\.168\.\d+\.\d+' | head -1)
if [ -z "$SERVER_IP" ]; then
  SERVER_IP=$(hostname -I | awk '{print $1}')
fi

# 6. Create .env
echo "[6/10] Configuring environment..."
cp .env.example .env

cat > .env << EOF
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
JWT_SECRET=$JWT_SECRET
ANON_KEY=$ANON_KEY
SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
SITE_URL=http://$SERVER_IP:3000
API_EXTERNAL_URL=http://$SERVER_IP:8000
TZ=Asia/Kolkata
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_ADMIN_EMAIL=admin@localhost
SMTP_SENDER_NAME=BAPF
EOF

# 7. Start stack
echo "[7/10] Starting Docker containers..."
docker compose pull
docker compose up -d

# Wait for database
echo "Waiting for PostgreSQL to be ready..."
sleep 15
until docker exec bapf-db pg_isready -U postgres 2>/dev/null; do
  sleep 2
done

# 8. Apply migrations
echo "[8/10] Applying BAPF migrations..."
DB_URL="postgresql://postgres:${POSTGRES_PASSWORD}@localhost:5432/postgres"

if [ -d "/opt/bapf/app/supabase/migrations" ]; then
  for f in /opt/bapf/app/supabase/migrations/*.sql; do
    echo "  Applying: $(basename $f)"
    psql "$DB_URL" -f "$f" > /dev/null 2>&1 || echo "  Warning: $(basename $f) had errors"
  done
fi

# 9. Setup backups
echo "[9/10] Configuring backups..."
sudo mkdir -p /backup/bapf
cat > /usr/local/bin/bapf-backup.sh << 'BACKUP'
#!/bin/bash
BACKUP_DIR="/backup/bapf"
DATE=$(date +%Y%m%d)
mkdir -p "$BACKUP_DIR"
pg_dump "postgresql://postgres:PGPASS@localhost:5432/postgres" --compress=9 > "$BACKUP_DIR/db_$DATE.sql.gz"
find "$BACKUP_DIR" -mtime +14 -delete
BACKUP
sed -i "s/PGPASS/$POSTGRES_PASSWORD/" /usr/local/bin/bapf-backup.sh
chmod +x /usr/local/bin/bapf-backup.sh
(crontab -l 2>/dev/null; echo "30 2 * * * /usr/local/bin/bapf-backup.sh") | crontab -

# 10. Firewall
echo "[10/10] Configuring firewall..."
sudo ufw --force reset
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 3000/tcp
sudo ufw allow 8000/tcp
sudo ufw --force enable

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║           SETUP COMPLETE!                     ║"
echo "╠══════════════════════════════════════════════╣"
echo "║                                              ║"
echo "║  Server IP: $SERVER_IP                        "
echo "║                                              ║"
echo "║  BAPF App:    http://$SERVER_IP:3000          "
echo "║  Supabase API: http://$SERVER_IP:8000         "
echo "║  Studio:       http://$SERVER_IP:8443         "
echo "║                                              ║"
echo "║  Save these secrets:                         ║"
echo "║  POSTGRES_PASSWORD=$POSTGRES_PASSWORD         "
echo "║  JWT_SECRET=$JWT_SECRET                       "
echo "║  ANON_KEY=$ANON_KEY                           "
echo "║  SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY            "
echo "║                                              ║"
echo "║  Next: Clone BAPF app to /opt/bapf/app       ║"
echo "║        npm install && npm run build           ║"
echo "║        pm2 start npm --name bapf -- start    ║"
echo "║                                              ║"
echo "╚══════════════════════════════════════════════╝"
```

---

## 18. Maintenance Runbook

### Daily (Automated)

```
02:30 AM — Database backup runs (crontab)
           Keeps 14 days of backups
```

### Weekly (Manual, 5 minutes)

```bash
# Check system health
/usr/local/bin/bapf-health.sh

# Check disk space
df -h

# Check Docker logs for errors
docker compose logs --tail=50 --since=7d | grep -i error

# Verify backups exist
ls -lh /backup/bapf/ | tail -7
```

### Monthly (Manual, 15 minutes)

```bash
# Update Docker images
cd /opt/bapf/supabase/docker
docker compose pull
docker compose up -d

# Update Ubuntu security patches
sudo apt update && sudo apt upgrade -y

# Check PostgreSQL bloat
psql "$DB_URL" -c "VACUUM ANALYZE;"

# Rotate logs
docker system prune -f  # Remove unused images/containers
```

---

## 19. Troubleshooting

### Common Issues

| Problem | Cause | Fix |
|---------|-------|-----|
| Can't connect from browser | Firewall blocking | `sudo ufw allow 3000/tcp && sudo ufw allow 8000/tcp` |
| Database slow | HDD instead of SSD | Upgrade to NVMe SSD (critical) |
| "Connection refused" | Docker not running | `docker compose up -d` |
| Auth errors (401) | Wrong JWT secret | Verify JWT_SECRET matches in .env and .env.local |
| Realtime not working | WAL level wrong | `ALTER SYSTEM SET wal_level = 'logical'; SELECT pg_reload_conf();` |
| Out of memory | Too many containers | Reduce resource limits in docker-compose |
| Storage upload fails | File size limit | Check `FILE_SIZE_LIMIT` env var |
| pg_cron jobs not running | Extension not loaded | `CREATE EXTENSION IF NOT EXISTS pg_cron;` |

### View Logs

```bash
# All containers
docker compose logs -f

# Specific container
docker compose logs -f db        # PostgreSQL
docker compose logs -f rest      # PostgREST
docker compose logs -f auth      # GoTrue
docker compose logs -f realtime  # Realtime
docker compose logs -f storage   # Storage

# BAPF app
pm2 logs bapf
```

### Restart Everything

```bash
# Graceful restart
cd /opt/bapf/supabase/docker
docker compose restart

# Hard restart (if stuck)
docker compose down
docker compose up -d

# Restart BAPF app
pm2 restart bapf
```

---

## 20. Cost & License Summary

### Total Software Cost

| Software | License | Cost |
|----------|---------|------|
| Ubuntu 22.04 | GPL v2 | **₹0** |
| Docker CE | Apache 2.0 | **₹0** |
| PostgreSQL 16 | PostgreSQL License | **₹0** |
| PostgREST 12 | MIT | **₹0** |
| GoTrue 2 | MIT | **₹0** |
| Supabase Realtime | Apache 2.0 | **₹0** |
| Supabase Storage | Apache 2.0 | **₹0** |
| Kong Gateway | Apache 2.0 | **₹0** |
| MinIO | AGPL v3 | **₹0** |
| Caddy | Apache 2.0 | **₹0** |
| Node.js 20 | MIT | **₹0** |
| Next.js 16 | MIT | **₹0** |
| PM2 | AGPL v3 | **₹0** |
| pg_cron | PostgreSQL License | **₹0** |
| Grafana | AGPL v3 | **₹0** |
| Let's Encrypt | Free | **₹0** |
| **TOTAL** | | **₹0 forever** |

### Total Hardware Cost (One-Time)

| Item | Cost |
|------|------|
| NVMe SSD 1TB | ₹6,500 |
| RAM upgrade (optional) | ₹3,500 |
| UPS (optional) | ₹5,000 |
| **Total** | **₹6,500 - ₹15,000** |

### Total Operating Cost

| Item | Monthly | Yearly |
|------|---------|--------|
| Electricity (~100W) | ₹300 | ₹3,600 |
| Internet (existing) | ₹0 | ₹0 |
| Software licenses | ₹0 | ₹0 |
| **Total** | **₹300/month** | **₹3,600/year** |

### Comparison Table

| Setup | Year 1 | Year 2 | Year 3 | 3-Year Total |
|-------|--------|--------|--------|-------------|
| **This guide (self-hosted)** | ₹19,600 | ₹3,600 | ₹3,600 | **₹26,800** |
| Supabase Cloud (Pro) | ₹18,000 | ₹18,000 | ₹18,000 | ₹54,000 |
| Indian Colocation | ₹340,000 | ₹240,000 | ₹240,000 | ₹820,000 |

**Self-hosted on gaming PC = cheapest option by far.**
**All software is 100% open source with ₹0 licensing.**
**India data compliant (data never leaves the office).**

---

## Summary

```
┌─────────────────────────────────────────────────────────┐
│                                                           │
│  100% Open Source Stack                                  │
│  100% India Data Compliant                               │
│  100% Self-Hosted (Your Hardware)                        │
│  ₹0 Software Licensing (Forever)                        │
│  ₹300/month Operating Cost                              │
│  Zero Code Changes to BAPF                               │
│  50-100 Concurrent Users                                 │
│  2-3 Days Setup Time                                     │
│                                                           │
│  Hardware: Ryzen 5 + NVMe SSD + 8-16 GB RAM             │
│  Software: PostgreSQL + Docker + Open Source Stack        │
│  Network:  Office LAN or VPN                             │
│  Backup:   Daily automated to HDD                        │
│  Security: Firewall + SSL + RLS                          │
│                                                           │
│  No vendor. No cloud. No fees. No bans. No risk.        │
│                                                           │
└─────────────────────────────────────────────────────────┘
```
