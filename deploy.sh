#!/bin/bash
set -e

cd /var/www/cita

echo "=== Pulling latest code ==="
git pull origin main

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
# Use ecosystem config to ensure BOTH cita-api and cita-bot restart
if pm2 list | grep -q "cita-api"; then
  pm2 restart ecosystem.config.cjs
else
  pm2 start ecosystem.config.cjs
fi

pm2 save

echo "=== Deploy complete ==="
pm2 list
