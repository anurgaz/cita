#!/bin/bash
set -e

cd /var/www/cita

echo "=== Fetching latest code ==="
git fetch origin
git reset --hard origin/main

echo "=== Backend: install + build + migrate ==="
cd backend
npm install
npx prisma generate
npm run build

# Baseline existing migrations if _prisma_migrations table is missing (one-time)
npx prisma migrate resolve --applied 20260119144941_init 2>/dev/null || true
npx prisma migrate resolve --applied 20260128_add_subscription_model 2>/dev/null || true
npx prisma migrate resolve --applied 20260130_add_reschedule_proposal 2>/dev/null || true

npm run migrate:deploy
cd ..

echo "=== Frontend: install + build ==="
npm install
npm run build

echo "=== Restarting PM2 processes (api + bot) ==="
# Stop all old processes first (cita-backend, cita-unified-bot, etc.)
pm2 delete all 2>/dev/null || true
# Start fresh from ecosystem config
pm2 start ecosystem.config.cjs

pm2 save

echo "=== Deploy complete ==="
pm2 list
