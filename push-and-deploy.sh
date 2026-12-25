#!/usr/bin/env bash
# =============================================================================
#  مدیریار — انتشار روی GitHub + Vercel با یک فرمان
#
#  استفاده:
#     bash push-and-deploy.sh                   # push به GitHub + انتشار روی Vercel
#     bash push-and-deploy.sh --vercel-only     # فقط انتشار روی Vercel
#     bash push-and-deploy.sh --github-only     # فقط push به GitHub
#     bash push-and-deploy.sh --dry-run         # فقط بررسی و چاپ کارها، بدون تغییر
#
#  کلیدها از .deploy.env خوانده می‌شوند:
#     GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH
#     VERCEL_TOKEN, VERCEL_PROJECT, PRODUCTION_DOMAIN
# =============================================================================
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
[ -f .deploy.env ] && { set -a; . ./.deploy.env; set +a; }

die() { echo "✗ $*" >&2; exit 1; }

DRY=0; DO_GH=1; DO_VC=1
for a in "$@"; do
  case "$a" in
    --vercel-only) DO_GH=0 ;;
    --github-only) DO_VC=0 ;;
    --dry-run)     DRY=1 ;;
    -h|--help)     sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *)             die "آرگومان ناشناخته: $a" ;;
  esac
done

APP_VERSION="$(node -p "require('./app.json').expo.version" 2>/dev/null || echo '?')"
MSG="${MSG:-مدیریار ${APP_VERSION} — به‌روزرسانی}"
VERCEL_PROJECT="${VERCEL_PROJECT:-modiryar}"
if [ "$DRY" -eq 1 ]; then echo "== حالت آزمایشی (dry-run): هیچ چیزی فرستاده یا تغییر داده نمی‌شود =="; fi

# ---------- GitHub -----------------------------------------------------------
if [ "$DO_GH" = 1 ]; then
  echo "== GitHub =="
  BRANCH="${GITHUB_BRANCH:-main}"
  if [ "$DRY" -eq 1 ]; then
    echo "  [dry-run] مخزن: ${GITHUB_REPO:-<GITHUB_REPO>} · شاخه: $BRANCH · پیام: $MSG"
    echo "  [dry-run] git add -A → git commit (اگر تغییری باشد) → git push origin $BRANCH"
  else
    [ -n "${GITHUB_TOKEN:-}" ] || die "GITHUB_TOKEN تنظیم نشده."
    [ -n "${GITHUB_REPO:-}" ] || die "GITHUB_REPO تنظیم نشده (مثل user/repo)."
    CODE=$(curl -s -o /tmp/gh_user.json -w '%{http_code}' -H "Authorization: token ${GITHUB_TOKEN}" https://api.github.com/user)
    if [ "$CODE" != "200" ]; then die "توکن GitHub نامعتبر است (HTTP $CODE)"; fi
    LOGIN=$(python3 -c "import json;print(json.load(open('/tmp/gh_user.json'))['login'])")
    echo "  کاربر: $LOGIN · مخزن: ${GITHUB_REPO}"

    # ساخت مخزن اگر نبود
    CODE=$(curl -s -o /tmp/gh_repo.json -w '%{http_code}' -H "Authorization: token ${GITHUB_TOKEN}" "https://api.github.com/repos/${GITHUB_REPO}")
    if [ "$CODE" = "404" ]; then
      NAME="${GITHUB_REPO#*/}"
      curl -s -o /tmp/gh_new.json -H "Authorization: token ${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" \
        -d "{\"name\":\"${NAME}\",\"private\":false,\"description\":\"مدیریار — دستیار مدیر مدرسه\"}" \
        https://api.github.com/user/repos >/dev/null
      echo "  مخزن ساخته شد: ${GITHUB_REPO}"
      sleep 2
    fi

    git remote remove origin 2>/dev/null || true
    git remote add origin "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPO}.git"
    git add -A
    git diff --cached --quiet || git commit -m "$MSG"
    git branch -M "$BRANCH"
    git push -u origin "$BRANCH" --force-with-lease
    echo "  ✓ push انجام شد"
    git remote set-url origin "https://github.com/${GITHUB_REPO}.git"   # توکن در config نماند
  fi
fi

# ---------- Vercel -----------------------------------------------------------
if [ "$DO_VC" = 1 ]; then
  echo "== Vercel =="
  # همیشه نسخهٔ تازهٔ dist را به site می‌دهیم (site کهنه باعث انتشار نسخهٔ قدیمی می‌شد)
  if [ ! -f dist/version.json ]; then
    die "dist/version.json پیدا نشد؛ اول «npm run build:web» را اجرا کن."
  fi
  DIST_VERSION="$(python3 -c "import json;print(json.load(open('dist/version.json'))['version'])")"

  # انتخاب CLI: نصب‌شده در سیستم، بعد CLI محلی، بعد npx
  VERCEL_BIN="$(command -v vercel || true)"
  if [ -z "$VERCEL_BIN" ] && [ -x "${HOME}/.local/share/modiryar-cli/node_modules/.bin/vercel" ]; then
    VERCEL_BIN="${HOME}/.local/share/modiryar-cli/node_modules/.bin/vercel"
  fi
  if [ -n "$VERCEL_BIN" ]; then
    VC_CMD=("$VERCEL_BIN" deploy site --prod --yes --project "$VERCEL_PROJECT" --create-if-missing --token="${VERCEL_TOKEN:-}")
  else
    VC_CMD=(npx --yes vercel@latest deploy site --prod --yes --project "$VERCEL_PROJECT" --create-if-missing --token="${VERCEL_TOKEN:-}")
  fi

  if [ "$DRY" -eq 1 ]; then
    echo "  [dry-run] پروژه: $VERCEL_PROJECT · نسخهٔ dist: $DIST_VERSION"
    echo "  [dry-run] dist → site کپی می‌شد"
    # توکن هرگز چاپ نمی‌شود
    echo "  [dry-run] $(basename "${VC_CMD[0]}") deploy site --prod --yes --project $VERCEL_PROJECT --create-if-missing --token=***"
  else
    [ -n "${VERCEL_TOKEN:-}" ] || die "VERCEL_TOKEN تنظیم نشده."
    CODE=$(curl -s -o /tmp/vc_user.json -w '%{http_code}' -H "Authorization: Bearer ${VERCEL_TOKEN}" https://api.vercel.com/v2/user)
    if [ "$CODE" != "200" ]; then die "توکن Vercel نامعتبر است (HTTP $CODE)"; fi
    echo "  پروژه: ${VERCEL_PROJECT}"

    rm -rf site && cp -a dist site
    echo "  همگام‌سازی dist → site (نسخهٔ $DIST_VERSION)"

    VC_LOG="/tmp/vercel-deploy-$(date +%Y%m%d-%H%M%S).log"
    set +e
    "${VC_CMD[@]}" > "$VC_LOG" 2>&1
    VC_RC=$?
    set -e
    tail -8 "$VC_LOG"
    [ "$VC_RC" -eq 0 ] || die "انتشار Vercel ناموفق بود (کد $VC_RC) — خروجی کامل: $VC_LOG"
    echo "  ✓ منتشر شد"
  fi
fi

echo "== پایان =="
