#!/bin/bash
set -e

cd /var/www/cita

echo "=== Pulling latest code ==="
git pull origin main

echo "=== Backend: install + build + migrate ==="
cd backend
npm install --production=false
npx prisma generate
npm run build
npm run migrate:deploy
cd ..

echo "=== Frontend: install + build ==="
npm install --production=false
npm run build

echo "=== Restarting PM2 processes (api + bot) ==="
# Use ecosystem config to ensure BOTH cita-api and cita-bot restart
if pm2 list | grep -q "cita-api"; then
  pm2 restart ecosystem.config.js
else
  pm2 start ecosystem.config.js
fi

pm2 save

echo "=== Deploy complete ==="
pm2 list
