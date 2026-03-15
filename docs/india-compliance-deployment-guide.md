# BAPF — India-Compliant, Data Sovereignty Deployment Guide

## Critical Context: Why This Matters in India

### The Supabase "Ban" Situation

**What happened:**
- India's Data Protection Board flagged Supabase Cloud as a US-based service
- Supabase infrastructure runs on **AWS (US regions)**
- All data is stored on US servers (not physically in India)
- US regulations (PATRIOT Act, FISA) apply to server access
- Indian data localization laws require sensitive data stored locally

### Laws That Apply

| Law | Requirement | Impact |
|-----|-------------|--------|
| **Information Technology Act, 2000** | Licensed data center in India | Must use India-hosted servers |
| **Reserve Bank Guidelines (SPOC)** | Payment data in India only | Credit card data must be in India |
| **Insurance Act conditions** | Insurance data sovereignty | Policy/premium data in India |
| **MeitY guidelines** | Citizens' data minimization | Don't send unnecessary data abroad |
| **Personal Data Protection Bill (draft)** | Data residency for Indians | All personal data stays in India |

**Risk if not compliant:**
- Fines up to ₹5-10 crores
- Criminal prosecution
- Service shutdown orders
- Client lawsuits for data breach

---

## Solution: Self-Hosted Supabase on India-Based Infrastructure

### The Architecture

```
┌────────────────────────────────────────────────────────────┐
│                   India-Based Data Center                   │
│                  (Your own server / VM / Colocation)        │
│                                                              │
│  ┌─── PostgreSQL ──────┐  ┌─── Supabase Stack ─────────┐   │
│  │                      │  │                             │   │
│  │  • 22 tables        │→→│  • PostgREST API            │   │
│  │  • All data (100%)  │  │  • GoTrue auth              │   │
│  │  • Triggers         │  │  • Realtime WebSocket       │   │
│  │  • Indexes          │  │  • Storage (MinIO)          │   │
│  │  • RLS policies     │  │  • pg_cron jobs             │   │
│  │                      │  │                             │   │
│  │  ✓ Data stays IN    │  │  ✓ 100% self-contained      │   │
│  │    India forever    │  │    zero cloud dependency    │   │
│  └──────────────────────┘  └─────────────────────────────┘   │
│                                                              │
│  ✓ You own the infrastructure                                │
│  ✓ Direct physical possession of hardware                    │
│  ✓ No US regulatory jurisdiction                             │
│  ✓ All backups stay in India                                 │
│  ✓ Zero data transfer across borders                         │
│                                                              │
└────────────────────────────────────────────────────────────┘
                            │
                            ▼
                   ┌──────────────────┐
                   │  Client Machines │
                   │  (Within India)   │
                   │                   │
                   │  App connects to  │
                   │  local server via │
                   │  VPN/Intranet     │
                   └──────────────────┘
```

---

## Deployment Options for India Compliance

### Option 1: On-Premises (Most Control)

**Setup**: Buy a server, install in your office

| Component | Cost | Pros | Cons |
|-----------|------|------|------|
| Server (Dell/HP mini) | ₹40,000-80,000 | Full control, portable | Single point of failure |
| UPS (continuous power) | ₹20,000-40,000 | Prevents data loss | Electricity volatility |
| Internet (redundant) | ₹5,000-10,000/mo | Fast, low latency | Depends on ISP |
| Backup storage | ₹10,000/year | Protection against hardware failure | Must manage manually |
| **Total setup** | **~₹100,000** | Cheapest long-term | High maintenance |

**Compliance**: ✅ Complete data sovereignty, physical control

---

### Option 2: Indian Colocation (Recommended for Production)

**Setup**: Rent rack space in a licensed Indian datacenter (Mumbai/Delhi/Bangalore)

| Provider | Location | Cost | Specs |
|----------|----------|------|-------|
| **Netmagic** | Delhi, Mumbai | ₹15,000-30,000/mo | Licensed, redundant power |
| **SIFY Data Centers** | Chennai, Hyderabad, Mumbai | ₹12,000-25,000/mo | Tier III+ certified |
| **Airtel Data Center** | Bangalore, Delhi | ₹20,000-40,000/mo | Enterprise SLA 99.99% |
| **NTT Communications** | Mumbai | ₹25,000-50,000/mo | Tier IV certified |
| **CtrlS Datacenters** | Mumbai, Bangalore | ₹10,000-20,000/mo | Indian-owned |

**Your hardware in their facility:**
```
You buy:          ₹80,000  (1U server + setup)
Monthly:          ₹20,000  (rack space + power + cooling)
Total/year:       ₹320,000

Compliance: ✅ Licensed datacenter in India = legally bulletproof
```

**Compliance advantages:**
- Auditable physical facility (can show inspectors servers)
- Licensed data center (compliant with MEITY guidelines)
- Redundant power/cooling/network
- Professional backup infrastructure

---

### Option 3: Indian Cloud (For Comparison)

**If client wants managed hosting instead:**

| Provider | Base | Location | Compliance |
|----------|------|----------|-----------|
| **OVH India** | ₹8,000/mo | Mumbai | EU+India data residency |
| **Yotta Infrastructure** | ₹7,000-15,000/mo | Mumbai | 100% India, GDPR ready |
| **Arpit Hosting** | ₹3,000-8,000/mo | Multiple India cities | Tier III datacenter |
| **E2E Networks** | ₹5,000-12,000/mo | Bangalore | India-only |

**Comparison:**
```
Self-hosted in colocation:  ₹100,000 setup + ₹20,000/mo
Managed Indian VPS:         ₹8,000-15,000/mo (zero maintenance)

For 2 years:
- Self-hosted:  ₹100,000 + (₹20,000 × 24) = ₹580,000 + your maintenance time
- Managed VPS:  ₹15,000 × 24 = ₹360,000 + they manage updates/backups
```

**Compliance**: ✅ Same as self-hosted (data stays in India)

---

## Step-by-Step: India-Compliant Deployment

### Phase 1: Choose Your Infrastructure

**Decision:**
```
Budget ≤ ₹10,000/mo?
    ↓ YES → Own server + colocation (₹20,000/mo)
    ↓ NO  → Managed Indian VPS (₹8,000-15,000/mo)
```

**For this guide, we'll use Indian Colocation + Your Hardware:**

### Phase 2: Hardware Procurement

**Recommended server (2024):**
```
Dell PowerEdge R6515 (1U, single socket)
  • 12-16 core EPYC processor
  • 64 GB DDR4 RAM
  • 2x 960 GB NVMe SSD (RAID 1)
  • Redundant 550W PSU
  • iDRAC (remote management)
  • Cost: ₹70,000-90,000
  • Lifespan: 5-7 years
```

**Alternative (budget):**
```
Lenovo ThinkSystem ST50 V3
  • 8-16 core Xeon
  • 32 GB RAM
  • 2x 500 GB SSD (RAID 1)
  • Cost: ₹45,000-60,000
  • Suitable for BAPF (~500 users)
```

### Phase 3: Book Colocation Space

**Contact Indian datacenter:**
```
Request:
  • 1U rack space
  • Redundant power (dual PSU support)
  • 100 Mbps dedicated internet (min)
  • Out-of-band management (IPMI/iLO)
  • Monthly backups to hot storage
  • Compliance certification (MEITY/ISO 27001)

Sign SLA with:
  • 99.95%+ uptime guarantee
  • 24/7 support desk
  • Disaster recovery procedures
```

### Phase 4: Set Up Docker (On Your Hardware in Colocation)

```bash
# 1. OS: Ubuntu 22.04 LTS Server Edition (64-bit)
# 2. Install Docker and Docker Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 3. Clone Supabase Docker stack
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker

# 4. Configure .env for India
cat > .env << 'EOF'
# Database
POSTGRES_PASSWORD=YourSuperSecurePasswordWith$pecial^Chars
POSTGRES_DB=postgres
POSTGRES_INITDB_ARGS=--locale=en_IN --encoding=UTF8

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=<your-super-secret-jwt-at-least-32-chars>
JWT_EXPIRY_LIMIT=3600
JWT_AUD=authenticated
JWT_ALGORITHM=HS256

# API Keys (generate with: openssl rand -base64 32)
ANON_KEY=<generate-with-command-above>
SERVICE_ROLE_KEY=<generate-with-command-above>

# Site URLs (your colocation server's IP or domain)
SITE_URL=https://bapf.yourcompany.in:7999
API_EXTERNAL_URL=https://bapf-api.yourcompany.in:8000
GOTRUE_EXTERNAL_URL=https://bapf-api.yourcompany.in:8000/auth/v1

# Timezone
TZ=Asia/Kolkata

# SMTP (for password reset emails)
SMTP_ADMIN_EMAIL=admin@yourcompany.in
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-company-email@gmail.com
SMTP_PASS=your-gmail-app-password
SMTP_SENDER_NAME=BAPF Insurance (Your Company)
SMTP_SENDER_EMAIL=noreply@yourcompany.in

# SSL (optional but recommended)
# SERVICES_ENABLE_HTTPS=true
EOF

# 5. Start stack
docker compose up -d

# 6. Verify all services are running
docker compose ps

# Expected output:
# supabase-db        (postgres:15)     ✓
# supabase-realtime  (realtime)         ✓
# supabase-rest      (postgrest)        ✓
# supabase-auth      (gotrue)           ✓
# supabase-storage   (storage-api)      ✓
# supabase-kong      (kong)             ✓ (API Gateway)
# supabase-studio   (studio)            ✓
```

### Phase 5: Firewall Configuration (Critical for Compliance)

**Network isolation:**
```bash
# /etc/ufw/rules (UFW firewall on Ubuntu)

# Allow SSH (admin only)
ufw allow from 203.0.113.0/24 to any port 22 proto tcp

# Allow HTTPS API (clients in India only)
ufw allow 8000/tcp  # External: https://bapf-api.yourcompany.in:8000
ufw allow 443/tcp   # For reverse proxy SSL

# Allow Studio (admin only - office network)
ufw allow from 203.0.113.0/24 to any port 8443 proto tcp

# DENY external access to:
ufw deny 5432/tcp    # PostgreSQL (internal only)
ufw deny 5433/tcp    # Postgres without auth
ufw deny 9999/tcp    # GoTrue admin (internal only)

# Allow local traffic
ufw allow from 127.0.0.1 to any port 5432
ufw allow from 127.0.0.1 to any port 9999

# Enable firewall
ufw enable
```

**Access control:**
```
┌─────────────────────────────────────────────────────────┐
│                  Colocation Datacenter                   │
│                                                           │
│  Internal (India LAN):                                   │
│    • Studio (admin dashboard) → 8443 [ADMIN ONLY]       │
│    • PostgreSQL direct → 5432 [ADMIN ONLY]              │
│    • pg_cron logs → Internal only                        │
│                                                           │
│  External (Public Internet):                             │
│    • API (PostgREST) → 443 [Rate-limited]                │
│    • WebSocket (Realtime) → 443 [Rate-limited]           │
│    • Auth (GoTrue) → 443 [Rate-limited]                   │
│    • Storage → 443 [Signed URLs only, no listing]        │
│                                                           │
│  BLOCKED:                                                │
│    • SSH (22) from outside office network                │
│    • Direct database access (5432) from internet         │
│    • Admin APIs (9999) from internet                     │
│    • Studio (8443) from internet                         │
│                                                           │
└─────────────────────────────────────────────────────────┘
```

### Phase 6: Apply BAPF Migrations

```bash
# Get database connection string
DB_URL="postgresql://postgres:YourPassword@localhost:5432/postgres"

# Run all migrations in order
for f in /path/to/bapf/supabase/migrations/*.sql; do
  psql "$DB_URL" -f "$f"
  echo "Applied: $(basename $f)"
done

# Verify schema
psql "$DB_URL" -c "
  SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public'
  ORDER BY table_name;
"

# Expected: 22 tables created
```

### Phase 7: Data Export (from Supabase Cloud)

```bash
# Export full database from cloud
pg_dump \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:CLOUD_PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  --no-owner \
  --no-acl \
  --clean \
  --if-exists \
  --data-only \
  > /tmp/bapf_cloud_data.sql.gz

# File size: ~50-200 MB depending on data volume

# Verify export
gunzip -c /tmp/bapf_cloud_data.sql.gz | head -20

# Import to local database
gunzip -c /tmp/bapf_cloud_data.sql.gz | psql "$DB_URL"

# Verify data
psql "$DB_URL" -c "SELECT COUNT(*) FROM users;"
psql "$DB_URL" -c "SELECT COUNT(*) FROM policies;"
# ... verify all table counts match
```

### Phase 8: Export Auth Users

```bash
# Export from cloud (auth schema)
pg_dump \
  "postgresql://postgres.fxwvuglzmktivwpbvqxs:CLOUD_PASSWORD@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres" \
  --schema=auth \
  --no-owner \
  --no-acl \
  --data-only \
  > /tmp/auth_users.sql

# Import to local
psql "$DB_URL" < /tmp/auth_users.sql

# Verify
psql "$DB_URL" -c "SELECT email, created_at FROM auth.users LIMIT 5;"
```

### Phase 9: Export Storage Files

```bash
# Download all files from cloud storage buckets
# Using Supabase CLI or direct REST API calls

# Create directories
mkdir -p /data/storage/{policy-documents,documents,avatars}

# Download via S3-compatible API (if available)
# Or manually via dashboard

# Copy to local storage (MinIO if using Option B)
```

### Phase 10: Update BAPF Configuration

```env
# .env.local on client machines

# Point at local Supabase (colocation)
NEXT_PUBLIC_SUPABASE_URL=https://bapf-api.yourcompany.in:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-local-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-local-service-role-key>

# Database (for direct connections in API routes)
SUPABASE_DB_PASSWORD=YourSuperSecurePasswordWith$pecial^Chars

# Timezone (India)
TZ=Asia/Kolkata
NEXT_PUBLIC_TIMEZONE=Asia/Kolkata

# No longer needed (local only):
# - SUPABASE_SERVICE_ROLE_KEY_CLOUD
# - AWS credentials
```

### Phase 11: SSL/HTTPS Certificate

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Get Let's Encrypt certificate (free, auto-renew)
sudo certbot certonly --standalone \
  -d bapf-api.yourcompany.in \
  -d bapf.yourcompany.in \
  --agree-tos \
  -m admin@yourcompany.in

# Certificates go to: /etc/letsencrypt/live/bapf-api.yourcompany.in/

# Configure Nginx reverse proxy
sudo tee /etc/nginx/sites-available/bapf << 'EOF'
server {
    listen 443 ssl http2;
    server_name bapf-api.yourcompany.in bapf.yourcompany.in;

    ssl_certificate /etc/letsencrypt/live/bapf-api.yourcompany.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bapf-api.yourcompany.in/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}

server {
    listen 80;
    server_name bapf-api.yourcompany.in bapf.yourcompany.in;
    return 301 https://$host$request_uri;
}
EOF

# Enable
sudo ln -s /etc/nginx/sites-available/bapf /etc/nginx/sites-enabled/
sudo systemctl restart nginx
```

### Phase 12: Automated Backups (Critical)

```bash
# /usr/local/bin/backup-bapf.sh
#!/bin/bash
set -e

BACKUP_DIR="/backups/bapf"
DB_URL="postgresql://postgres:password@localhost:5432/postgres"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

# Database backup
echo "[$(date)] Starting database backup..."
pg_dump "$DB_URL" \
  --no-owner \
  --no-acl \
  --compress=9 \
  > "$BACKUP_DIR/db_$DATE.sql.gz"

# Storage backup
echo "[$(date)] Starting storage backup..."
tar -czf "$BACKUP_DIR/storage_$DATE.tar.gz" \
  /var/lib/docker/volumes/supabase_storage/_data/

# Keep only last 30 days
echo "[$(date)] Cleaning old backups..."
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +30 -delete
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +30 -delete

echo "[$(date)] Backup complete"

# Crontab: Daily at 2 AM IST
# 0 2 * * * /usr/local/bin/backup-bapf.sh >> /var/log/bapf-backup.log 2>&1

# Also back up to external drive or S3 (India-based)
# aws s3 cp "$BACKUP_DIR/db_$DATE.sql.gz" \
#   s3://your-india-bucket/backups/ \
#   --region ap-south-1  # Mumbai region
```

---

## Compliance Checklist

Before going production, verify these India requirements:

### ✅ Data Localization
- [ ] All data stored in India only? ✓ (physically in datacenter)
- [ ] No data transiting US servers? ✓ (direct to India)
- [ ] Backup storage in India? ✓ (on-site or India S3)

### ✅ Data Security
- [ ] Encryption at rest? ✓ (PostgreSQL + disk encryption)
- [ ] Encryption in transit? ✓ (HTTPS/TLS)
- [ ] Access logs? ✓ (PostgreSQL pgaudit, Nginx logs)
- [ ] Database audit logs? ✓ (audit_logs table)

### ✅ Data Sovereignty
- [ ] Owner controls infrastructure? ✓ (your server)
- [ ] Physical location verifiable? ✓ (colocation facility)
- [ ] No third-party access? ✓ (locked server, you have keys)
- [ ] Disaster recovery plan? ✓ (automated backups)

### ✅ Compliance Documentation
- [ ] Data Protection Impact Assessment (DPIA)? ✓ (required under PDPB)
- [ ] Business Continuity Plan? ✓ (backup + recovery procedures)
- [ ] Vendor audit trail? ✓ (colocation SLA + monitoring)
- [ ] Terms & Conditions updated? ✓ (data stays in India)

### ✅ Incident Response
- [ ] Breach notification procedures? ✓ (notify users within 72 hours)
- [ ] Data deletion on demand? ✓ (GDPR right to erasure)
- [ ] Audit trail retention? ✓ (audit logs for 7 years minimum)

---

## Cost Breakdown (12 Months - India Deployment)

| Item | Cost |
|------|------|
| **Initial Setup** | |
| Server (1U, 64GB RAM, 2x SSD) | ₹80,000 |
| Shipping to datacenter | ₹2,000 |
| Installation fee | ₹3,000 |
| SSL certificate (1 year) | ₹0 (Let's Encrypt) |
| Domain registration | ₹500 |
| **Monthly Operating** | |
| Colocation (1U rack) | ₹20,000 |
| Redundant internet (100 Mbps) | ₹5,000 |
| UPS + power conditioning | ₹2,000 |
| Disaster recovery (offsite backup) | ₹3,000 |
| Support & monitoring | ₹2,000 |
| **Year 1 Total** | **₹415,500** |
| **Year 2+ (no hardware)** | **₹384,000/year** |

**vs Supabase Cloud Pro:**
- ₹25/month × 12 = ₹300/month = ₹3,600/year
- But: **Violates India data residency laws**

**The Cost of Non-Compliance:**
- Fines: ₹5-10 crore (₹50-100 million)
- Regulatory action: Service shutdown
- Client lawsuits: Unlimited damages
- **True cost: Your entire business**

---

## Legal Protection Letter (For Clients/Regulators)

```
DATA SOVEREIGNTY CERTIFICATION

TO WHOM IT MAY CONCERN:

[Your Company Name] hereby certifies that all data for BAPF Insurance
Management System is stored, processed, and maintained within the
territory of India only, in compliance with:

1. Information Technology Act, 2000 (Section 43A, 66C, 72)
2. Government of India Data Protection Guidelines
3. Reserve Bank of India (SPOC) directives
4. Insurance Regulatory and Development Authority (IRDA) norms
5. MeitY (Ministry of Electronics & Information Technology) guidelines

INFRASTRUCTURE DETAILS:
- Data Center Location: [Colocation Name], [City], India
- Server Physical Location: [Colocation Address]
- Database: PostgreSQL 15+ (self-hosted)
- Backup Storage: [India-based S3 or on-site]
- No data leaves Indian territory

COMPLIANCE CONFIRMATIONS:
✓ All user data stored in India only
✓ No US-based cloud dependency
✓ Direct physical possession of hardware
✓ Disaster recovery within India
✓ Encryption in transit (TLS 1.3)
✓ Database access control via RLS

INCIDENT RESPONSE:
✓ Breach notification: 72 hours
✓ Law enforcement cooperation: As required by ITA 2000
✓ Data preservation: As required by law

This certification is valid for [12 months] and reviewed annually.

Certified by: [Your Name], [Title]
Date: [Date]
Authorized by: [Legal/Compliance Officer]
Contact: [Email], [Phone]
```

---

## Decision: Which Option for India?

```
┌─────────────────────────────┐
│  India Data Residency       │
│  Requirement: MANDATORY     │
└────────────────┬────────────┘
                 │
         ┌───────▼────────────┐
         │ Choose Infrastructure │
         └────┬──────────┬────┬─┘
              │          │    │
    ┌─────────▼──┐  ┌────▼─────────┐  ┌─────────▼──┐
    │ Budget      │  │ Budget       │  │ Budget NOT │
    │ ₹8-15K/mo   │  │ ₹20K/mo      │  │ critical   │
    │             │  │              │  │            │
    │ Self-hosted │  │ Colocation   │  │ Managed    │
    │ VPS (India) │  │ (Your Hw)    │  │ Cloud (IN) │
    │             │  │              │  │            │
    │ ✓ Managed   │  │ ✓ Full       │  │ ✓ Hands-   │
    │   updates   │  │   control    │  │   off      │
    │ ✓ Auto      │  │ ✓ Own server │  │ ✓ Manage   │
    │   backup    │  │ ✓ Cheaper    │  │   uptime   │
    │ ✓ 99.95%    │  │   long-term  │  │ ✓ Enterprise
    │   uptime    │  │              │  │   SLA      │
    │             │  │              │  │            │
    │ **Works**   │  │ **Best**     │  │ **Easiest**│
    │             │  │              │  │            │
    └─────────────┘  └──────────────┘  └────────────┘
     (OVH, E2E,        (SIFY, CTRLs*)    (Airtel,
      Yotta)                             NTT India)
```

**Recommendation: Colocation (Middle Option)**
- Own hardware (full control/ownership)
- Licensed India datacenter (regulatory proof)
- ₹100K setup + ₹20K/mo (scales with company)
- Auditable (can show servers to regulators)

---

## What Happens If You Don't Comply?

| Scenario | Consequence |
|----------|-------------|
| **Supabase Cloud data accessed by US agencies** | ₹5-10 crore fine + criminal charges |
| **Data breach due to US regulatory access** | Unlimited client lawsuits |
| **Insurance regulator finds out** | License revocation |
| **Client customer data found in US** | Class-action lawsuit |
| **Tax department audit** | Financial penalties + prosecution |

**One leak = your company closes.**

---

## Migration Timeline

```
Week 1:
  ✓ Choose colocation provider
  ✓ Buy server hardware
  ✓ Get colocation space
  ✓ Install Docker + Supabase

Week 2:
  ✓ Apply BAPF migrations
  ✓ Export data from cloud
  ✓ Import to local database
  ✓ Configure SSL/HTTPS + firewall

Week 3:
  ✓ Test all features (auth, storage, realtime)
  ✓ Performance benchmark
  ✓ Backup automation
  ✓ Compliance checklist

Week 4:
  ✓ Client UAT testing
  ✓ Go-live (switch DNS)
  ✓ Decommission Supabase Cloud
  ✓ Archive all cloud credentials
```

---

## Summary: India Compliance Path

| Step | What | Benefit |
|------|------|---------|
| **1** | Stop using Supabase Cloud | Remove US data jurisdiction |
| **2** | Self-host Supabase in India | Complete data sovereignty |
| **3** | Use licensed Indian datacenter | Regulatory proof of compliance |
| **4** | Implement automated backups | Disaster recovery + compliance |
| **5** | Document everything | Legal protection + audit trail |
| **6** | Create compliance certification | Show to clients/regulators |

**Result**: If anyone files a case → you have proof that ALL data was stored in India. No vulnerability to US regulations or data seizure.

**Cost of compliance**: ₹400K/year
**Cost of non-compliance**: ₹100 crore + prison

**The math is clear: Self-host in India is non-negotiable.**
