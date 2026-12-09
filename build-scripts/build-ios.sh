#!/usr/bin/env bash
# ساخت نسخهٔ iOS با EAS — نیازمند حساب Apple Developer برای نصب روی دستگاه
set -e
PROFILE="${1:-production}"
npm install
npx eas-cli build -p ios --profile "$PROFILE" --non-interactive
