#!/usr/bin/env bash
# ============================================================
# BAPF — One-Command Local Startup
# Starts self-hosted Supabase (Docker) + Next.js dev server
# Usage: npm run dev:local
# ============================================================

set -e

SUPABASE_DIR="$(cd "$(dirname "$0")/../supabase-docker/docker" 2>/dev/null && pwd)" \
  || SUPABASE_DIR="$(cd "$(dirname "$0")/../../supabase-docker/docker" 2>/dev/null && pwd)" \
  || true

# Try common locations
if [ ! -d "$SUPABASE_DIR" ]; then
  SUPABASE_DIR="/e/BAPF-WORK/supabase-docker/docker"
fi
if [ ! -d "$SUPABASE_DIR" ]; then
  SUPABASE_DIR="$(dirname "$0")/../supabase-docker/docker"
fi

echo ""
echo "=========================================="
echo "  BAPF Local Development — Starting..."
echo "=========================================="
echo ""

# ---- Step 1: Check Docker is running ----
if ! docker info > /dev/null 2>&1; then
  echo "[ERROR] Docker is not running!"
  echo "  Start Docker Desktop and try again."
  exit 1
fi
echo "[OK] Docker is running"

# ---- Step 2: Start Supabase containers ----
if [ ! -d "$SUPABASE_DIR" ]; then
  echo "[ERROR] Supabase Docker not found at: $SUPABASE_DIR"
  echo "  Run the setup first: see docs/self-hosted-supabase-setup.md"
  exit 1
fi

# Check if containers are already running
RUNNING=$(docker ps --filter "name=supabase-db" --format "{{.Status}}" 2>/dev/null)
if echo "$RUNNING" | grep -q "Up"; then
  echo "[OK] Supabase containers already running"
else
  echo "[...] Starting Supabase Docker containers..."
  (cd "$SUPABASE_DIR" && docker compose up -d) 2>&1 | tail -3
  echo "[...] Waiting for database to be healthy..."

  # Wait for PostgreSQL to be ready (max 60 seconds)
  for i in $(seq 1 30); do
    STATUS=$(docker inspect --format='{{.State.Health.Status}}' supabase-db 2>/dev/null || echo "missing")
    if [ "$STATUS" = "healthy" ]; then
      break
    fi
    sleep 2
  done

  # Wait for Kong (API gateway) to be ready
  for i in $(seq 1 20); do
    STATUS=$(docker inspect --format='{{.State.Health.Status}}' supabase-kong 2>/dev/null || echo "missing")
    if [ "$STATUS" = "healthy" ]; then
      break
    fi
    sleep 2
  done

  echo "[OK] Supabase containers started"
fi

# ---- Step 3: Quick health check ----
echo "[...] Verifying Supabase API..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/rest/v1/ \
  -H "apikey: ${NEXT_PUBLIC_SUPABASE_ANON_KEY:-dummy}" 2>/dev/null || echo "000")

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "401" ]; then
  echo "[OK] Supabase API responding on http://localhost:8000"
else
  echo "[WARN] Supabase API not ready yet (HTTP $HTTP_CODE), but starting app anyway..."
fi

# ---- Step 4: Print access info ----
echo ""
echo "=========================================="
echo "  Services:"
echo "    App:     http://localhost:3000"
echo "    API:     http://localhost:8000"
echo "    Studio:  http://localhost:3001"
echo "    DB:      localhost:5432"
echo ""
echo "  Login:  admin@bpaf.com / Admin@123456"
echo "=========================================="
echo ""

# ---- Step 5: Start Next.js dev server ----
echo "[...] Starting Next.js dev server..."
echo ""
exec cross-env NODE_OPTIONS=--max-old-space-size=8192 next dev
