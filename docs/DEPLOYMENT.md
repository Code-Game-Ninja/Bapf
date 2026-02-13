# 🚀 BPAF Insurance Portal — Deployment Guide

## Prerequisites

- Node.js 20+ (LTS)
- Firebase project (with Auth, Firestore, Storage enabled)
- Vercel account (recommended) or any Node.js hosting platform
- Google Cloud Vision API key (for PDF extraction)

---

## 1. Firebase Project Setup

### 1.1 Create Production Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (e.g., `bpaf-production`)
3. Enable:
   - **Authentication** → Email/Password provider
   - **Firestore Database** → Start in production mode
   - **Storage** → Start in production mode

### 1.2 Deploy Firestore Rules

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Set project
firebase use --add bpaf-production

# Deploy rules and indexes
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### 1.3 Create Service Account

1. Firebase Console → Project Settings → Service Accounts
2. Click **Generate New Private Key**
3. Save the JSON file securely
4. Extract `client_email` and `private_key` for env vars

---

## 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in all values:

```bash
cp .env.example .env.local
```

### Required Variables

| Variable | Description | Where to find |
|----------|-------------|---------------|
| `NEXT_PUBLIC_FIREBASE_*` | Firebase client config | Firebase Console → Project Settings → General → Web app |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Service account email | Service Account JSON → `client_email` |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service account private key | Service Account JSON → `private_key` (keep quotes!) |
| `GOOGLE_VISION_API_KEY` | Vision API key (server-side only) | Google Cloud Console → APIs → Credentials |
| `NEXT_PUBLIC_APP_URL` | Production URL | Your domain (e.g., `https://portal.bpaf.in`) |

### Optional Variables

| Variable | Description |
|----------|-------------|
| `SMTP_HOST/USER/PASS` | Email provider SMTP credentials |
| `OFFICE_IP_WHITELIST` | Comma-separated allowed IPs |

---

## 3. Deploy to Vercel

### 3.1 Connect Repository

1. Push code to GitHub/GitLab
2. Go to [vercel.com](https://vercel.com) → Import Project
3. Select your repository

### 3.2 Configure Vercel

- **Framework Preset**: Next.js
- **Build Command**: `npm run build`
- **Output Directory**: `.next`
- **Node.js Version**: 20.x

### 3.3 Set Environment Variables

In Vercel dashboard → Settings → Environment Variables, add all variables from `.env.example`.

> ⚠️ For `FIREBASE_ADMIN_PRIVATE_KEY`, paste the entire key including `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----`. Replace literal `\n` with actual newlines.

### 3.4 Deploy

```bash
# Using Vercel CLI
npm i -g vercel
vercel --prod
```

Or push to `main` branch for automatic deployment.

### 3.5 Preview Deployments

Vercel automatically creates preview deployments for pull requests:
- Each PR gets a unique `*.vercel.app` URL
- Preview deployments use **Preview** environment variables
- Set separate Firebase preview config if desired
- Merge to `main` triggers production deploy

---

## 4. Deploy Cloud Functions

### 4.1 Prerequisites

```bash
# Install Firebase CLI globally
npm install -g firebase-tools

# Login & select project
firebase login
firebase use bpaf-production
```

### 4.2 Build & Deploy Functions

```bash
# Build the TypeScript functions
cd functions
npm install
npm run build

# Deploy all functions
firebase deploy --only functions

# Deploy specific function
firebase deploy --only functions:autoMarkAbsent
firebase deploy --only functions:autoArchiveExpiredPolicies
```

### 4.3 Cloud Functions Reference

| Function | Schedule | Description |
|----------|----------|-------------|
| `autoMarkAbsent` | Daily 23:30 IST (Mon-Fri) | Marks users without check-in as absent |
| `autoArchiveExpiredPolicies` | Daily 02:00 IST | Archives policies expired > 30 days |

### 4.4 Verify Deployment

```bash
# Check deployed functions
firebase functions:list

# View function logs
firebase functions:log --only autoMarkAbsent
firebase functions:log --only autoArchiveExpiredPolicies
```

---

## 5. DNS Configuration

### 5.1 Custom Domain on Vercel

1. **Vercel Dashboard** → Your Project → Settings → Domains
2. Click **Add Domain** → Enter `portal.bpaf.in` (or your domain)
3. Vercel provides DNS records to add:

| Type | Name | Value |
|------|------|-------|
| CNAME | portal | cname.vercel-dns.com |
| A | @ | 76.76.21.21 |

4. Add records in your DNS provider (GoDaddy, Cloudflare, etc.)
5. Vercel auto-provisions SSL certificate (Let's Encrypt)
6. Wait 5-15 minutes for DNS propagation

### 5.2 Verify

```bash
# Check DNS propagation
nslookup portal.bpaf.in
curl -I https://portal.bpaf.in
```

---

## 6. Seed Initial Data

After deployment, seed the production Firestore:

```bash
# Set production env vars
export FIREBASE_ADMIN_CLIENT_EMAIL="your-prod-email"
export FIREBASE_ADMIN_PRIVATE_KEY="your-prod-key"

# Run seed
npm run seed
```

This creates:
- 3 test users (admin, manager, employee)
- 10 sample customers
- 8 commission rules
- 17 system config entries
- 7 holidays for 2026

### Test Credentials (from seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@bpaf.in | *(set via SEED_ADMIN_PASSWORD env var)* |
| Manager | manager@bpaf.in | *(set via SEED_MANAGER_PASSWORD env var)* |
| Employee | employee@bpaf.in | *(set via SEED_EMPLOYEE_PASSWORD env var)* |

> ⚠️ Set passwords via environment variables. Change them immediately after first login in production!

---

## 7. Post-Deployment Checklist

- [ ] Verify login works with all 3 roles
- [ ] Verify Firestore rules are active (test unauthorized access)
- [ ] Verify PDF upload → Vision API extraction works
- [ ] Verify email sending (if SMTP configured)
- [ ] Change default test passwords
- [ ] Set `OFFICE_IP_WHITELIST` if office IP restriction needed
- [ ] Enable Firebase Security Rules monitoring
- [ ] Set up Firestore automatic backups (Firebase Console → Firestore → Backups)
- [ ] Set up Google Cloud Monitoring alerts
- [ ] Configure custom domain (Vercel → Domains)

---

## 8. Firestore Backup Schedule

### 8.1 Enable Automatic Backups

1. **Firebase Console** → Firestore → Backups
2. Enable daily backups with 14-day retention
3. Select a GCS bucket (auto-created or custom)

### 8.2 Manual Backup via CLI

```bash
# Export entire Firestore to GCS
gcloud firestore export gs://bpaf-backups/$(date +%Y%m%d)

# Export specific collections
gcloud firestore export gs://bpaf-backups/$(date +%Y%m%d) \
  --collection-ids=users,customers,policies,premiums,commissions

# Import a backup
gcloud firestore import gs://bpaf-backups/20260212
```

### 8.3 Recommended Schedule

| Frequency | What | Retention |
|-----------|------|-----------|
| Daily | Full Firestore export | 14 days |
| Weekly | Users + Policies + Premiums | 90 days |
| Before deploy | Full snapshot | Until next deploy |

---

## 9. Monitoring & Alerting

### 9.1 Firebase Console Monitoring

- **Authentication** → Monitor active users, sign-in providers
- **Firestore** → Usage dashboard, read/write ops, index performance
- **Storage** → Storage usage and bandwidth
- **Cloud Functions** → Invocations, errors, execution time

### 9.2 Vercel Monitoring

- **Deployments** → Build logs, preview deployments
- **Analytics** → Page views, Web Vitals (LCP, FID, CLS)
- **Logs** → Runtime errors, API route logs, Edge Function logs
- **Speed Insights** → Real-user performance metrics

### 9.3 Google Cloud Monitoring

```bash
# Enable Cloud Monitoring API
gcloud services enable monitoring.googleapis.com

# Create alert policy for Cloud Function errors
gcloud alpha monitoring policies create \
  --display-name="Cloud Function Errors" \
  --condition-filter='resource.type="cloud_function" AND metric.type="cloudfunctions.googleapis.com/function/execution_count" AND metric.labels.status!="ok"' \
  --notification-channels=YOUR_CHANNEL_ID
```

### 9.4 Recommended Alerts

| Alert | Trigger | Action |
|-------|---------|--------|
| Function errors | > 5 errors/hour | Email admin |
| Firestore reads | > 50K/day | Review queries |
| Storage bandwidth | > 1 GB/day | Check file sizes |
| Auth failures | > 20/hour | Check for brute force |
| API 5xx errors | Any | Investigate immediately |

---

## 10. Go-Live Checklist

- [ ] Production Firebase project created and configured
- [ ] Firestore security rules deployed and tested
- [ ] Cloud Functions deployed (autoMarkAbsent + autoArchiveExpiredPolicies)
- [ ] All environment variables set in Vercel
- [ ] Custom domain configured with SSL
- [ ] Seed data loaded (or production data migrated)
- [ ] Default passwords changed
- [ ] Email sending verified (SMTP)
- [ ] PDF extraction verified (Vision API)
- [ ] IP whitelist configured (if needed)
- [ ] Firestore daily backups enabled
- [ ] Monitoring alerts configured
- [ ] All 3 roles tested (admin, manager, employee)
- [ ] Rate limiting verified
- [ ] CORS & security headers verified
- [ ] Team notified / training completed

---

## 11. Architecture Summary

```
Next.js 16.1.6 (App Router + Turbopack)
├── Frontend (React 19 + TypeScript 5 + Tailwind 4)
│   ├── 29 routes (13 static, 16 dynamic)
│   ├── shadcn/ui components (26+)
│   └── Recharts for analytics
├── Backend
│   ├── 1 API route (/api/users/create)
│   ├── Proxy (security headers, CORS, IP restriction)
│   └── Firebase Admin SDK (server-side)
├── Database: Firestore (16+ collections)
├── Storage: Firebase Storage (documents, avatars)
├── Auth: Firebase Auth (Email/Password)
├── PDF: Google Cloud Vision API
└── Email: Nodemailer (SMTP)
```

### Key Services (19)
auth, user, customer, policy, renewal, premium, commission,
attendance, notification, notification-triggers, document,
campaign, audit-log, reports, settings, dashboard, archive,
company-template, email

---

## 12. Troubleshooting

| Issue | Solution |
|-------|----------|
| `INVALID_CREDENTIAL` error | Check `FIREBASE_ADMIN_PRIVATE_KEY` — must include header/footer, `\n` replaced with actual newlines |
| PDF extraction fails | Verify `GOOGLE_VISION_API_KEY` and Vision API is enabled in GCP |
| Emails not sending | Check SMTP credentials; service falls back to console logging if unconfigured |
| Rate limit 429 errors | API routes have 5 req/min limit; adjust in `rate-limiter.ts` |
| Build fails on Vercel | Ensure Node.js 20+, check env vars are set |
