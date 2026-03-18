#!/bin/bash
set -e

APP_DIR="/opt/apps/Bapf"
BRANCH="main"

cd "$APP_DIR"

echo "==> Fetch latest"
git fetch origin
git reset --hard "origin/$BRANCH"

echo "==> Install dependencies"
npm install

echo "==> Build"
rm -rf .next
npm run build

echo "==> Restart PM2"
if pm2 describe bapf >/dev/null 2>&1; then
  pm2 restart bapf --update-env
else
  pm2 start npm --name "bapf" -- start
fi

pm2 save

echo "==> Deployment completed"