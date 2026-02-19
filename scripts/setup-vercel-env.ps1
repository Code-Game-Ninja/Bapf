# Setup Vercel Environment Variables
# ─────────────────────────────────────────────────────────────────────────────
# Run this script ONCE after installing Vercel CLI and logging in.
# It reads values from .env.local and adds them to all Vercel environments.
#
# Prerequisites:
#   npm i -g vercel
#   vercel login
#   vercel link   (link this project)
#
# Usage:
#   .\scripts\setup-vercel-env.ps1
#   .\scripts\setup-vercel-env.ps1 -DryRun   (print what would be added without adding)
#
# ─────────────────────────────────────────────────────────────────────────────

param(
    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$envFile = Join-Path $PSScriptRoot "..\\.env.local"
if (-not (Test-Path $envFile)) {
    Write-Error ".env.local not found at $envFile"
    exit 1
}

# Variables that must go to Vercel
# NOTE: Only server-side secrets go here.
# NEXT_PUBLIC_* vars are safe but should still be set so Vercel builds know them.
$REQUIRED_VARS = @(
    # Firebase Public (safe for browser)
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",

    # Firebase Admin (server-only — kept in Vercel encrypted store)
    "FIREBASE_ADMIN_PROJECT_ID",
    "FIREBASE_ADMIN_CLIENT_EMAIL",
    "FIREBASE_ADMIN_PRIVATE_KEY",

    # Google APIs
    "GOOGLE_VISION_API_KEY",

    # SMTP
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",

    # App
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES",

    # Sentry (optional but recommended)
    "NEXT_PUBLIC_SENTRY_DSN",
    "SENTRY_AUTH_TOKEN",
    "SENTRY_ORG",
    "SENTRY_PROJECT",

    # Security
    "OFFICE_IP_WHITELIST"
)

# Parse .env.local into a hashtable
$envValues = @{}
Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq "" -or $line.StartsWith("#")) { return }
    $idx = $line.IndexOf("=")
    if ($idx -lt 0) { return }
    $key   = $line.Substring(0, $idx).Trim()
    $value = $line.Substring($idx + 1).Trim()
    # Strip surrounding quotes if present
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or
        ($value.StartsWith("'") -and $value.EndsWith("'"))) {
        $value = $value.Substring(1, $value.Length - 2)
    }
    $envValues[$key] = $value
}

$envTargets = "production,preview,development"

$added   = 0
$skipped = 0
$missing = 0

foreach ($varName in $REQUIRED_VARS) {
    if (-not $envValues.ContainsKey($varName)) {
        Write-Warning "  MISSING in .env.local: $varName  (skipping)"
        $missing++
        continue
    }

    $value = $envValues[$varName]

    if ($DryRun) {
        $preview = if ($value.Length -gt 20) { $value.Substring(0, 20) + "..." } else { $value }
        Write-Host "  [DRY RUN] Would add: $varName = $preview" -ForegroundColor Cyan
        continue
    }

    Write-Host "  Adding: $varName" -NoNewline

    try {
        # Use vercel env add via stdin to handle multiline values (private key)
        $value | vercel env add $varName $envTargets --force 2>&1 | Out-Null
        Write-Host " ✓" -ForegroundColor Green
        $added++
    } catch {
        Write-Host " ✗ ($($_.Exception.Message))" -ForegroundColor Red
        $skipped++
    }
}

Write-Host ""
if ($DryRun) {
    Write-Host "Dry run complete. Re-run without -DryRun to apply." -ForegroundColor Yellow
} else {
    Write-Host "Done. Added: $added  |  Skipped: $skipped  |  Missing in .env.local: $missing" -ForegroundColor Cyan
    if ($added -gt 0) {
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor White
        Write-Host "  1. vercel deploy --prod   (trigger a new production build)" -ForegroundColor Gray
        Write-Host "  2. Monitor Sentry for errors after deploy"                  -ForegroundColor Gray
    }
}
