#!/usr/bin/env bash
# ساخت نسخهٔ وب (PWA آفلاین) — خروجی در dist/
set -e
npm install
npx tsc --noEmit
npm run build:web
echo "✅ آماده است: dist/  (برای تست: npx serve dist)"
