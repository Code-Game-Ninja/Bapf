# BAPF Deployment Guide for Ryzen 5 Gaming PC Converted to Server

## Hardware Assessment

Your client's specs:
```
CPU:    Ryzen 5 (which generation? 3600/5600/5800?)
GPU:    GTX 1080 Ti (gaming card - won't help, but ok)
Storage: 1 TB HDD (⚠️ BOTTLENECK - mechanical disk)
RAM:    ? GB (CRITICAL - what's the RAM amount?)
OS:     Ubuntu (✓ Good choice)
```

### ⚠️ Critical Issues with Current Setup

| Component | Assessment | Impact | Solution |
|-----------|-----------|--------|----------|
| **Ryzen 5 CPU** | ✓ Good | Handles 50-150 concurrent users | Monitor CPU usage |
| **GTX 1080 Ti** | ❌ Useless | Database doesn't use GPU | Disable in BIOS (save power) |
| **1 TB HDD** | ❌ CRITICAL BOTTLENECK | Database I/O will be SLOW | **Must upgrade to SSD** |
| **RAM (unknown)** | ? | PostgreSQL needs 8+ GB | Check and upgrade if needed |

---

## Minimum RAM Requirement

**What does your client have currently?**

```
RAM Requirements for BAPF:

If 4 GB   → Won't work (PostgreSQL needs 2GB min, OS needs 2GB)
If 8 GB   → Works but slow (tight on memory)
If 16 GB  → ✓ Good (ideal for this setup)
If 32 GB  → ✓ Excellent
```

**Check RAM:**
```bash
free -h
# or
dmidecode --type 17 | grep "Size"
```

---

## SSD Upgrade: MANDATORY

**1 TB HDD = database will be painfully slow. You MUST upgrade to SSD.**

### Option 1: Add NVMe SSD (Recommended)

```
Cost: ₹5,000-8,000
Type: NVMe M.2 SSD (Key M)

Options:
• Kingston KC3000 1TB → ₹6,000
• Samsung 970 EVO Plus 1TB → ₹7,500
• WD Blue SN580 1TB → ₹5,500

Installation:
1. Open PC case
2. Locate M.2 slot on motherboard (usually near top)
3. Insert SSD at 30° angle
4. Push down and screw (one screw)
5. Install Ubuntu on this SSD
6. Use old HDD for backups only
```

### Option 2: Add 2.5" SATA SSD

```
Cost: ₹3,500-5,000
Type: 2.5" SATA SSD

Options:
• WD Green 1TB → ₹4,000
• Samsung 870 EVO 1TB → ₹5,500
• Crucial MX500 1TB → ₹4,500

Installation:
1. Use 3.5" to 2.5" bracket (₹300)
2. Plug SATA + power cables
3. Install Ubuntu on this SSD
```

**COMPARISON:**

| SSD Type | Speed | Cost | Installation |
|----------|-------|------|--------------|
| **NVMe** | 3,500 MB/s | ₹6-8K | 2 mins |
| **SATA** | 550 MB/s | ₹3.5-5K | 5 mins |
| **HDD** | 150 MB/s | Already have | ❌ TOO SLOW for database |

**Recommendation: Buy NVMe SSD (₹6-7K). It's 23x faster than HDD.**

---

## Step-by-Step Deployment (With This Hardware)

### Phase 1: Hardware Preparation

```bash
# 1. Check current specs
cat /proc/cpuinfo | grep "model name"
# Should show: Ryzen 5 (e.g., Ryzen 5 5600X)

free -h
# Should show: >= 8 GB RAM

lsblk
# Current: sda (1TB HDD - slow)
# After: sda (NVMe SSD - fast) + sdb (old HDD for backup)

# 2. Physically install SSD (see above)

# 3. Reinstall Ubuntu 22.04 LTS on the new SSD
#    - Create bootable USB: https://ubuntu.com/download/desktop
#    - Boot from USB
#    - Install only on the new NVMe SSD
#    - Keep old HDD disconnected during install

# 4. After install, reconnect old HDD for backups
sudo fdisk -l  # Verify both disks appear
```

### Phase 2: System Optimization

```bash
# 1. Update system
sudo apt update && sudo apt upgrade -y

# 2. Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# 3. Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 4. Disable GPU (GTX 1080 Ti wastes power, not needed)
# Edit: /etc/default/grub
# Add: nogpu (if available) or disable in BIOS
# For this system, just disable in BIOS UEFI settings

# 5. Set swap (important for 8GB RAM systems)
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
sudo sh -c 'echo "/swapfile       none swap    sw      0 0" >> /etc/fstab'

# 6. Enable swap on boot
sudo swapon -a
free -h  # Verify swap is active
```

### Phase 3: Configure Old HDD for Backups

```bash
# Format old HDD for backups
# Find device name:
lsblk

# Assuming old HDD is /dev/sdb (1TB):
sudo mkfs.ext4 /dev/sdb1
sudo mkdir -p /backup
sudo mount /dev/sdb1 /backup
sudo chown $USER:$USER /backup

# Auto-mount on boot
echo "/dev/sdb1 /backup ext4 defaults,noatime 0 0" | sudo tee -a /etc/fstab

# Verify
df -h  # Should show /backup drive
```

### Phase 4: Deploy Self-Hosted Supabase

```bash
# 1. Clone Supabase Docker stack
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker

# 2. Create optimized .env for this hardware
cat > .env << 'EOF'
# Database (Optimize for Ryzen 5 + Limited RAM)
POSTGRES_PASSWORD=YourSecurePassword123!
POSTGRES_DB=postgres
POSTGRES_INITDB_ARGS=-c shared_buffers=1GB -c effective_cache_size=3GB -c work_mem=32MB

# JWT
JWT_SECRET=$(openssl rand -base64 32)
ANON_KEY=$(openssl rand -base64 32)
SERVICE_ROLE_KEY=$(openssl rand -base64 32)

# Site URLs (use local IP or domain)
# Find local IP: ip addr | grep "inet " | grep -v 127.0.0.1
SITE_URL=http://192.168.1.X:3000
API_EXTERNAL_URL=http://192.168.1.X:8000

# Timezone
TZ=Asia/Kolkata

# SMTP (for email notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_SENDER_NAME=BAPF

# Performance tuning for limited resources
POSTGRES_CONNECTION_POOL=25
POSTGRES_STATEMENT_TIMEOUT=30000
EOF

# 3. Optimize docker-compose.yml for limited resources
# Edit docker-compose.yml and set resource limits:
# - PostgreSQL: max 3GB RAM, 2 CPU cores
# - Services: max 512MB RAM each

# 4. Start services
docker compose up -d

# Monitor resource usage
docker stats

# Expected on Ryzen 5 + 1TB SSD:
# PostgreSQL: ~800 MB - 2GB
# PostgREST: ~100 MB
# GoTrue: ~100 MB
# Realtime: ~100 MB
# Storage: ~50 MB
# TOTAL: ~1.5 GB (comfortable on 8+ GB RAM)
```

### Phase 5: Apply BAPF Migrations

```bash
# Get database connection
DB_URL="postgresql://postgres:YourSecurePassword123@localhost:5432/postgres"

# Run all migrations
cd /path/to/bapf

for migration in supabase/migrations/*.sql; do
  echo "Applying: $(basename $migration)"
  psql "$DB_URL" -f "$migration" 2>&1 | head -5
  sleep 2  # Wait between migrations (limited resources)
done

# Verify
psql "$DB_URL" -c "SELECT COUNT(*) as tables FROM information_schema.tables WHERE table_schema='public';"
# Should return: 22 tables
```

### Phase 6: Deploy BAPF Application

```bash
# 1. Clone BAPF repo
git clone https://github.com/your-repo/bapf
cd bapf

# 2. Install dependencies
npm install --legacy-peer-deps  # Reduce memory during install

# 3. Configure .env.local
cat > .env.local << 'EOF'
NEXT_PUBLIC_SUPABASE_URL=http://192.168.1.X:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
SUPABASE_DB_PASSWORD=YourSecurePassword123
EOF

# 4. Build (WARNING: Building on limited RAM can be slow)
# On Ryzen 5 with 8GB: ~3-5 minutes
npm run build

# 5. Start
npm start
# Or: pm2 start npm --name bapf -- start

# App runs on http://192.168.1.X:3000
```

### Phase 7: Firewall & Network

```bash
# Open firewall ports
sudo ufw enable
sudo ufw allow 3000/tcp   # BAPF app
sudo ufw allow 8000/tcp   # Supabase API
sudo ufw allow 22/tcp     # SSH (admin)

# Test connectivity from client machine
curl http://192.168.1.X:3000
# Should return HTML page
```

---

## Performance Expectations with This Hardware

### Ryzen 5 + SSD + 8-16GB RAM

| Metric | Value |
|--------|-------|
| **Concurrent users** | 50-100 (comfortable) |
| **API response time** | 50-150 ms |
| **Database queries/sec** | 100-200 |
| **Storage capacity** | ~500K policies (with 1TB SSD) |
| **Daily backups** | 2-5 minutes |

### Bottlenecks

| Bottleneck | Impact | Fix |
|-----------|--------|-----|
| **Limited CPU cores** (Ryzen 5 = 6 cores) | Can't run many concurrent requests | Scale down concurrent users or upgrade CPU |
| **HDD I/O** (if you keep it) | Database queries will be slow (100-500ms) | ✅ **Replace with NVMe SSD** |
| **Limited RAM** (8GB total) | Swap to disk = even slower | Upgrade to 16 GB RAM |
| **Shared bandwidth** (if on WiFi) | Network lag | Connect with Ethernet cable |

---

## What to Buy (Total: ₹6-8K)

```
ESSENTIAL:
✓ 1x NVMe SSD 1TB          ₹6,000-7,500  (MUST HAVE)
✓ Thermal paste (for SSD)   ₹200

OPTIONAL (Recommended):
• Additional 16GB RAM       ₹3,000-4,500
• Ethernet cable (5m)       ₹300
• UPS 1500VA               ₹5,000

TOTAL MINIMUM: ₹6,500
TOTAL RECOMMENDED: ₹15,000
```

---

## Monitoring & Maintenance

### Check System Health

```bash
# Daily checks
df -h              # Disk usage
free -h            # Memory usage
docker stats       # Container resource usage
top -b -n 1        # CPU usage

# Database health
psql "postgresql://postgres:password@localhost:5432/postgres" \
  -c "SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) FROM pg_tables WHERE schemaname='public' ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC LIMIT 10;"

# Backup status
ls -lh /backup/ | tail -5
```

### Automated Backup Script

```bash
# /usr/local/bin/bapf-backup.sh
#!/bin/bash

BACKUP_DIR="/backup/bapf"
DB_URL="postgresql://postgres:password@localhost:5432/postgres"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

# Database
pg_dump "$DB_URL" --no-owner --compress=9 > "$BACKUP_DIR/db_$DATE.sql.gz"

# Keep 7 days
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +7 -delete

echo "[$(date)] Backup complete: $(du -h $BACKUP_DIR/db_$DATE.sql.gz | cut -f1)"

# Crontab: Daily at 2 AM
# 0 2 * * * /usr/local/bin/bapf-backup.sh >> /var/log/bapf-backup.log 2>&1
```

---

## Cost Breakdown

### One-Time (Startup)

| Item | Cost (INR) |
|------|-----------|
| NVMe SSD 1TB | 6,500 |
| RAM upgrade (16GB, optional) | 3,500 |
| UPS 1500VA (optional) | 5,000 |
| Ethernet cable | 300 |
| **Total** | **₹10,300-16,300** |

### Monthly (Operating)

| Item | Cost |
|------|------|
| Electricity (~100W continuous) | 200-300 |
| Internet (assumed already have) | 0 |
| Software maintenance (self) | 0 |
| **Total** | **₹200-300/month** |

### Comparison

| Option | Setup | Monthly | Year 1 |
|--------|-------|---------|--------|
| **Gaming PC + SSD** | ₹10K | ₹300 | ₹13,600 |
| **Colocation (servers)** | 0 | ₹20,000 | ₹240,000 |
| **Supabase Cloud (Pro)** | 0 | ₹1,500 | ₹18,000 |

**Cheapest: Gaming PC conversion (₹13.6K/year)**

---

## Risks & Limitations

| Risk | Severity | Mitigation |
|------|----------|-----------|
| **24/7 power needed** | HIGH | Use UPS to avoid data corruption on sudden shutdowns |
| **Single point of failure** | HIGH | Daily automated backups to second drive |
| **Overheating in summer** | MEDIUM | Keep room cool, check temps weekly |
| **No redundancy** | HIGH | Manual failover needed if hardware fails |
| **Limited concurrent users** | MEDIUM | 50-100 max; scale up if needed |
| **Internet dependency** | HIGH | Use WiFi extender or Ethernet for stability |

---

## Setup Timeline

```
Day 1:
  ✓ Buy SSD (₹6-7K)
  ✓ Install physically (30 mins)
  ✓ Install Ubuntu on SSD

Day 2:
  ✓ Docker + Docker Compose setup (1 hour)
  ✓ Deploy Supabase stack (30 mins)
  ✓ Apply BAPF migrations (2 hours)

Day 3:
  ✓ Build & deploy BAPF app (2-3 hours, depends on RAM)
  ✓ Test all features
  ✓ Setup backups
  ✓ Go live!

**Total: 2-3 days, hands-on**
```

---

## Quick Start Script (Run Everything)

```bash
#!/bin/bash
set -e

echo "🚀 BAPF Self-Hosted Setup for Gaming PC"
echo "=========================================="

# Check prerequisites
echo "✓ Checking system..."
free -h
df -h | grep -E "sda|nvme"

# 1. Install Docker
echo "✓ Installing Docker..."
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. Clone Supabase
echo "✓ Cloning Supabase..."
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker

# 3. Generate secrets
echo "✓ Generating secrets..."
JWT_SECRET=$(openssl rand -base64 32)
ANON_KEY=$(openssl rand -base64 32)
SERVICE_ROLE_KEY=$(openssl rand -base64 32)

# 4. Create .env
echo "✓ Creating .env..."
cat > .env << EOF
POSTGRES_PASSWORD=BAPF_Secure_$(date +%s)
JWT_SECRET=$JWT_SECRET
ANON_KEY=$ANON_KEY
SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
TZ=Asia/Kolkata
EOF

# 5. Start
echo "✓ Starting Supabase..."
docker compose up -d

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Apply BAPF migrations: psql postgresql://postgres:PASSWORD@localhost:5432/postgres -f migration.sql"
echo "2. Deploy BAPF app"
echo "3. Access at http://192.168.1.X:3000"
echo ""
echo "Your secrets (save these!):"
echo "ANON_KEY=$ANON_KEY"
echo "SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY"
```

---

## Recommendation: Buy This Now

```
MANDATORY (Do not skip):
┌─────────────────────────────────────────┐
│ 1x Kingston NVMe M.2 SSD 1TB            │
│ Cost: ₹6,500                            │
│ Impact: 23x performance improvement     │
│ Installation: 2 minutes                 │
└─────────────────────────────────────────┘

STRONGLY RECOMMENDED (Adds comfort):
┌─────────────────────────────────────────┐
│ 1x 16GB RAM upgrade                     │
│ Cost: ₹3,500                            │
│ Impact: Eliminates swap slowdown        │
│ Installation: 5 minutes                 │
│                                         │
│ 1x APC UPS 1500VA                       │
│ Cost: ₹5,000                            │
│ Impact: Protects against power failures │
│ Installation: Plug & play               │
└─────────────────────────────────────────┘

TOTAL SPEND: ₹15,000
BENEFIT: Production-ready server for ₹13.6K/year vs ₹240K/year colocation
```

---

## Final Checklist Before Go-Live

- [ ] NVMe SSD installed and Ubuntu running on it
- [ ] Old HDD mounted in /backup directory
- [ ] Free disk space > 50% on SSD
- [ ] RAM upgrade done (if possible)
- [ ] Docker & Docker Compose installed
- [ ] Supabase stack running (docker compose up -d)
- [ ] All BAPF migrations applied successfully
- [ ] BAPF app deployed and accessible
- [ ] Backup script scheduled in crontab
- [ ] UPS installed and tested
- [ ] Internet connection stable
- [ ] Firewall rules configured
- [ ] System monitor running (top, docker stats)
- [ ] Tested login with sample user
- [ ] Tested data entry, realtime updates
- [ ] Tested file upload/download

✅ **Ready to go live!**
