#!/usr/bin/env bash
# ساخت APK با EAS (ابری) — نیازمند EXPO_TOKEN یا eas login
set -e
PROFILE="${1:-preview}"
npm install
npx eas-cli build -p android --profile "$PROFILE" --non-interactive
