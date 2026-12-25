#!/usr/bin/env bash
# =============================================================================
#  مدیریار — انتشار یک‌مرحله‌ای (Build → Deploy → Verify → Poster/QR → APK)
#
#  استفاده:
#     bash deploy.sh                        # بیلد وب + انتشار روی Vercel + بررسی زنده
#     bash deploy.sh --domain modiryar.ir   # همان + بازتولید پوستر و QR با دامنهٔ نهایی
#     bash deploy.sh --apk                  # همان + ساخت APK با EAS (نیازمند EXPO_TOKEN)
#     bash deploy.sh --dry-run              # بیلد و بررسی محلی، بدون آپلود
#     bash deploy.sh --skip-typecheck       # رد کردن tsc
#     bash deploy.sh --no-poster            # بدون بازتولید پوستر
#
#  کلیدها (از محیط یا فایل .deploy.env در همین پوشه):
#     VERCEL_TOKEN     اجباری برای انتشار  (https://vercel.com/account/tokens)
#     VERCEL_PROJECT   پیش‌فرض: modiryar
#     PRODUCTION_DOMAIN  دامنهٔ نهایی مثل modiryar.ir (اختیاری)
#     EXPO_TOKEN       اجباری فقط برای --apk (https://expo.dev/settings/access-tokens)
#    PREVIEW_PORT      پورت سرور محلی dry-run (پیش‌فرض: 8099)
#
#  نمونهٔ .deploy.env:
#     VERCEL_TOKEN=xxxxxxxx
#     VERCEL_PROJECT=modiryar
#     PRODUCTION_DOMAIN=modiryar.ir
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

# ---------- رنگ‌ها و کمک‌تابع‌ها ------------------------------------------------
if [ -t 1 ]; then
  B=$'\033[1m'; DIM=$'\033[2m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; N=$'\033[0m'
else
  B=""; DIM=""; G=""; Y=""; R=""; C=""; N=""
fi
LOG=""
STEP=0
SRV_PID=""
emit() { printf '%s\n' "$*"; [ -z "$LOG" ] || printf '%s\n' "$*" >> "$LOG"; }
step() { STEP=$((STEP + 1)); emit "$(printf '\n%s[%d] %s%s' "$C$B" "$STEP" "$*" "$N")"; }
ok()   { emit "    $G✓$N $*"; }
warn() { emit "    $Y!$N $*"; }
die()  { emit "$R$B✗ $*$N"; exit 1; }
say()  { emit "    $*"; }

# ---------- آرگومان‌ها ---------------------------------------------------------
DOMAIN=""; DO_APK=0; SKIP_TYPECHECK=0; DRY=0; DO_POSTER=1
while [ $# -gt 0 ]; do
  case "$1" in
    --domain)         [ -n "${2:-}" ] || die "مقدار --domain داده نشد"; DOMAIN="$2"; shift 2 ;;
    --domain=*)       DOMAIN="${1#*=}"; [ -n "$DOMAIN" ] || die "مقدار --domain داده نشد"; shift ;;
    --apk)            DO_APK=1; shift ;;
    --skip-typecheck) SKIP_TYPECHECK=1; shift ;;
    --no-poster)      DO_POSTER=0; shift ;;
    --dry-run)        DRY=1; shift ;;
    -h|--help)        sed -n '2,24p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *)                die "آرگومان ناشناخته: $1  (با --help راهنما را ببین)" ;;
  esac
done

# ---------- بارگذاری کلیدها ----------------------------------------------------
if [ -f .deploy.env ]; then
  set -a; . ./.deploy.env; set +a
  echo "    ✓ کلیدها از .deploy.env خوانده شد"
fi
VERCEL_PROJECT="${VERCEL_PROJECT:-modiryar}"
DOMAIN="${DOMAIN:-${PRODUCTION_DOMAIN:-}}"
DOMAIN="${DOMAIN#*://}"; DOMAIN="${DOMAIN%%/*}"

LOG_DIR="$ROOT/logs"; mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/deploy-$(date +%Y%m%d-%H%M%S).log"
: > "$LOG"

APP_VERSION="$(node -p "require('./app.json').expo.version" 2>/dev/null || echo '?')"
emit "${B}مدیریار ${APP_VERSION} — انتشار${N} ${DIM}$(date '+%Y-%m-%d %H:%M')${N}"
say "پوشه: $ROOT"
say "پروژهٔ Vercel: $VERCEL_PROJECT · دامنه: ${DOMAIN:-—} · خشک: $DRY · APK: $DO_APK"
say "گزارش: $LOG"

if [ "$DRY" -eq 0 ] && [ -z "${VERCEL_TOKEN:-}" ]; then
  die "VERCEL_TOKEN تنظیم نشده. توکن بساز (vercel.com/account/tokens) و در .deploy.env بگذار."
fi
if [ "$DO_APK" -eq 1 ] && [ "$DRY" -eq 0 ] && [ -z "${EXPO_TOKEN:-}" ]; then
  die "برای --apk باید EXPO_TOKEN بگذاری (expo.dev/settings/access-tokens)."
fi

# ---------- ۱) بررسی تایپ ------------------------------------------------------
step "بررسی تایپ (tsc --noEmit)"
if [ "$SKIP_TYPECHECK" -eq 1 ]; then
  warn "رد شد (--skip-typecheck)"
else
  npx --no-install tsc -p tsconfig.check.json --noEmit && ok "۰ خطای تایپ" || die "خطای تایپ — انتشار متوقف شد"
fi

# ---------- ۲) بیلد وب ---------------------------------------------------------
step "بیلد وب (expo export + inject-offline)"
rm -rf dist
npm run build:web
[ -f dist/index.html ] || die "dist/index.html ساخته نشد"
[ -f dist/sw.js ] && [ -f dist/manifest.webmanifest ] || die "manifest/sw.js در خروجی نیست"
ok "dist آماده است ($(du -sh dist | cut -f1))"

# ---------- ۳) آماده‌سازی پوشهٔ انتشار ----------------------------------------
step "آماده‌سازی پوشهٔ انتشار (site/)"
rm -rf site
mkdir -p site
cp -r dist/. site/
rm -rf site/.vercel   # .vercel قبلی پروژهٔ ناخواسته می‌سازد
ok "site/ با $(find site -type f | wc -l) فایل و vercel.json ایستا آماده شد"

# ---------- ۴) انتشار ----------------------------------------------------------
DEPLOY_URL=""
if [ "$DRY" -eq 1 ]; then
  warn "dry-run: از انتشار صرف‌نظر شد (پوشهٔ site/ آماده است)"
else
  step "انتشار روی Vercel (production)"
  VERCEL_BIN="$(command -v vercel || true)"
  if [ -z "$VERCEL_BIN" ]; then
    CLI_HOME="${HOME}/.local/share/modiryar-cli"
    VERCEL_BIN="$CLI_HOME/node_modules/.bin/vercel"
    if [ ! -x "$VERCEL_BIN" ]; then
      say "نصب CLI محلی (یک‌بار)…"
      mkdir -p "$CLI_HOME"
      npm install --prefix "$CLI_HOME" vercel --no-audit --no-fund --loglevel=error >/dev/null
    fi
  fi

  DEPLOY_LOG="$LOG_DIR/vercel-$(date +%Y%m%d-%H%M%S).log"
  set +e
  ( cd site && "$VERCEL_BIN" deploy --prod --yes --project "$VERCEL_PROJECT" --create-if-missing --token="$VERCEL_TOKEN" ) 2>&1 | tee "$DEPLOY_LOG"
  DEPLOY_RC="${PIPESTATUS[0]}"
  set -e
  [ "$DEPLOY_RC" -eq 0 ] || die "انتشار Vercel ناموفق بود (کد $DEPLOY_RC) — خروجی کامل در $DEPLOY_LOG"

  DEPLOY_URL="$(grep -Eo 'https://[a-zA-Z0-9._-]+\.vercel\.app' "$DEPLOY_LOG" | tail -1 || true)"
  [ -n "$DEPLOY_URL" ] || DEPLOY_URL="${DOMAIN:+https://$DOMAIN}"
  [ -n "$DEPLOY_URL" ] || die "نشانی استقرار از خروجی خوانده نشد — خروجی کامل در $DEPLOY_LOG"
  ok "منتشر شد: $DEPLOY_URL"
fi

# ---------- ۵) بررسی زنده ------------------------------------------------------
if [ "$DRY" -eq 1 ]; then
  step "بررسی زنده — اجرای سرور محلی برای سنجش site/"
  PREVIEW_PORT="${PREVIEW_PORT:-8099}"
  BASE="http://127.0.0.1:$PREVIEW_PORT"
  python3 scripts/preview_server.py --dir site --port "$PREVIEW_PORT" --host 127.0.0.1 </dev/null >/dev/null 2>&1 &
  SRV_PID=$!
  trap 'kill "${SRV_PID:-}" 2>/dev/null || true' EXIT
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    curl -s -o /dev/null -m 1 "$BASE/" && break
    sleep 0.5
  done
else
  step "بررسی زندهٔ انتشار"
  BASE="${DOMAIN:+https://$DOMAIN}"
  BASE="${BASE:-$DEPLOY_URL}"
fi
say "پایه: $BASE"

FAIL=0
check() { # $1=path
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' -m 25 "$BASE$1" || true)"
  code="${code:-000}"
  if [ "$code" = "200" ]; then ok "$1 → 200"; else warn "$1 → $code"; FAIL=$((FAIL+1)); fi
}
for p in / /manifest.webmanifest /sw.js /icons/v4/icon-192.png /icons/v4/icon-512.png \
         /icons/v4/maskable-512.png /icons/v4/apple-touch-icon.png; do check "$p"; done

# ---------- اندازه‌گیری حاشیهٔ آیکون --------------------------------------------
step "سنجش حاشیهٔ آیکون (باید ۰٪ باشد)"
INSET_TARGET="$BASE/icons/v4/maskable-512.png"
[ "$DRY" -eq 0 ] || INSET_TARGET="site/icons/v4/maskable-512.png"
INSET_RC=0
if ! python3 -c 'import PIL' >/dev/null 2>&1; then
  warn "کتابخانهٔ PIL نصب نیست — سنجش حاشیه رد شد (pip install pillow)"
  INSET_RC=99
else
  python3 - "$INSET_TARGET" <<'PY' || INSET_RC=$?
import io, sys, urllib.request
from PIL import Image
src = sys.argv[1]
data = open(src, 'rb').read() if not src.startswith('http') else urllib.request.urlopen(src, timeout=30).read()
im = Image.open(io.BytesIO(data)).convert('RGBA')
w, h = im.size
px = im.load()
def blank_row(y): return all(px[x, y][3] < 12 for x in range(0, w, max(1, w // 256)))
def blank_col(x): return all(px[x, y][3] < 12 for y in range(0, h, max(1, h // 256)))
top = next((y for y in range(h) if not blank_row(y)), h)
bot = next((y for y in range(h) if not blank_row(h - 1 - y)), h)
left = next((x for x in range(w) if not blank_col(x)), w)
right = next((x for x in range(w) if not blank_col(w - 1 - x)), w)
pct = lambda v, s: round(100.0 * v / s, 2)
vals = (pct(top, h), pct(right, w), pct(bot, h), pct(left, w))
print(f"    اندازه {w}×{h} · حاشیه (بالا,راست,پایین,چپ) = {vals}%")
worst = max(vals)
print("    ✓ هیچ پیکسل خالی‌ای دور آیکون نیست" if worst < 0.5 else f"    ! حاشیهٔ {worst}% دیده می‌شود")
sys.exit(0 if worst < 0.5 else 3)
PY
fi
case "$INSET_RC" in
  0|99) ;;
  *) warn "سنجش حاشیه هشدار داد (کد $INSET_RC)"; FAIL=$((FAIL+1)) ;;
esac

# ---------- ۶) پوستر و QR با دامنهٔ نهایی -------------------------------------
if [ "$DO_POSTER" -eq 1 ] && [ "$DRY" -eq 0 ]; then
  if [ -z "$DOMAIN" ]; then
    warn "دامنه تعیین نشده (--domain) — پوستر/QR بازتولید نشد"
  elif [ -f "$ROOT/poster/render_variants.py" ]; then
    step "بازتولید پوستر/استوری/PDF و QR با دامنهٔ https://$DOMAIN/"
    ( cd "$ROOT/poster" && PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/playwright/browsers}" \
        python3 render_variants.py "https://$DOMAIN/" )
    ok "پوسترها با QR دامنهٔ نهایی بازتولید شدند ($ROOT/poster)"
  else
    warn "poster/render_variants.py در مخزن نیست — پرش"
  fi
fi

# ---------- ۷) APK -------------------------------------------------------------
if [ "$DO_APK" -eq 1 ]; then
  if [ "$DRY" -eq 1 ]; then
    warn "dry-run: ساخت APK رد شد (هیچ بیلدی روی EAS صف نشد)"
  else
    step "ساخت APK با EAS"
    bash scripts/apk.sh
  fi
fi

# ---------- خلاصه --------------------------------------------------------------
emit ""
emit "${B}══ خلاصه ══${N}"
say "بیلد:        ok"
say "انتشار:      ${DEPLOY_URL:-dry-run}"
say "پایهٔ بررسی: $BASE"
say "خطاهای بررسی: $FAIL"
say "گزارش:       $LOG"
case "$INSET_RC" in
  0)  say "سنجش آیکون:  انجام شد" ;;
  99) say "سنجش آیکون:  رد شد (PIL نصب نیست)" ;;
  *)  say "سنجش آیکون:  هشدار (کد $INSET_RC)" ;;
esac
if [ "$FAIL" -eq 0 ]; then
  emit "    ${G}${B}همه‌چیز سبز است ✅${N}"
else
  emit "    ${Y}${B}${FAIL} مورد نیاز به بررسی دارد${N}"
fi
emit ""
emit "${DIM}قدم بعد:${N} دامنه را وصل کن: bash scripts/setup-domain.sh ${DOMAIN:-<domain>}"
exit 0
