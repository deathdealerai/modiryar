#!/usr/bin/env python3
# =============================================================================
#  مدیریار — گذاشتن کلید امضا در Secretهای گیت‌هاب (بدون پنل، بدون فایل موقت)
#
#  چرا؟ GitHub Actions برای ساخت APK امضاشده به ۴ Secret نیاز دارد. این اسکریپت
#  کلید را روی رایانهٔ خودت می‌خواند، با کلید عمومی مخزن رمز می‌کند (libsodium
#  sealed box) و مستقیم در Secret ذخیره می‌کند — کلید هرگز در مخزن یا در تاریخچه
#  گیت نوشته نمی‌شود.
#
#  استفاده:
#     pip install pynacl                      # یک‌بار
#     python3 tools/set-signing-secrets.py --keystore modiryar-release.keystore
#
#  گزینه‌ها:
#     --keystore PATH     فایل .keystore (پیش‌فرض: keystore/modiryar-release.keystore)
#     --repo OWNER/NAME   پیش‌فرض: deathdealerai/modiryar
#     --token TOKEN       توکن گیت‌هاب؛ پیش‌فرض: متغیر محیطی GITHUB_TOKEN یا gh auth token
#     --alias NAME        پیش‌فرض: modiryar
#     --expected SHA256   اثر انگشت گواهی نسخهٔ منتشرشده (Variable برای دروازهٔ ایمنی)
#     --dry-run           فقط بررسی، چیزی ذخیره نکن
# =============================================================================
import argparse
import base64
import getpass
import json
import os
import subprocess
import sys
import urllib.request

API = 'https://api.github.com'


def token_from_gh():
    try:
        return subprocess.run(['gh', 'auth', 'token'], capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        return ''


def api(method, path, token, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method, headers={
        'Authorization': f'Bearer {token}',
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
    })
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:400]


def seal(public_key_b64: str, secret_value: str) -> str:
    try:
        from nacl import encoding, public
    except ImportError:
        print('  ✗ کتابخانهٔ pynacl نصب نیست. اجرا کن:  pip install pynacl', file=sys.stderr)
        sys.exit(2)
    pk = public.PublicKey(public_key_b64.encode(), encoding.Base64Encoder())
    box = public.SealedBox(pk)
    return base64.b64encode(box.encrypt(secret_value.encode())).decode()


def main() -> int:
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument('--keystore', default='keystore/modiryar-release.keystore')
    ap.add_argument('--repo', default='deathdealerai/modiryar')
    ap.add_argument('--token', default='')
    ap.add_argument('--alias', default='modiryar')
    ap.add_argument('--store-password', default='')
    ap.add_argument('--key-password', default='')
    ap.add_argument('--expected', default='')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()

    token = a.token or os.environ.get('GITHUB_TOKEN') or token_from_gh()
    if not token:
        print('  ✗ توکن گیت‌هاب پیدا نشد: --token بده یا GITHUB_TOKEN بگذار یا gh را لاگین کن', file=sys.stderr)
        return 2

    ks = a.keystore
    if not os.path.isfile(ks):
        print(f'  ✗ فایل کلید پیدا نشد: {ks}', file=sys.stderr)
        return 2

    store_pw = a.store_password or os.environ.get('KEYSTORE_PASSWORD') or getpass.getpass('رمز مخزن کلید: ')
    key_pw = a.key_password or os.environ.get('KEY_PASSWORD') or store_pw

    # بررسی درستی کلید پیش از هر کاری
    kt = 'keytool'
    chk = subprocess.run([kt, '-list', '-keystore', ks, '-storepass', store_pw, '-alias', a.alias],
                         capture_output=True, text=True)
    if chk.returncode != 0:
        print('  ✗ کلید با این رمز/alias باز نشد:', (chk.stderr or chk.stdout).strip()[:200], file=sys.stderr)
        print('     (اگر keytool نداری، JDK را نصب کن یا این بررسی را نادیده بگیر)', file=sys.stderr)
        return 2
    print(f'  ✓ کلید باز شد: {ks} · alias «{a.alias}»')

    b64 = base64.b64encode(open(ks, 'rb').read()).decode()

    code, pk = api('GET', f'/repos/{a.repo}/actions/secrets/public-key', token)
    if code != 200:
        print(f'  ✗ کلید عمومی مخزن خوانده نشد (HTTP {code}): {pk}', file=sys.stderr)
        print('     توکن باید مجوز «repo» روی همین مخزن داشته باشد.', file=sys.stderr)
        return 3

    items = [
        ('KEYSTORE_BASE64', b64, 'secret'),
        ('KEYSTORE_PASSWORD', store_pw, 'secret'),
        ('KEY_ALIAS', a.alias, 'secret'),
        ('KEY_PASSWORD', key_pw, 'secret'),
    ]
    for name, value, _ in items:
        if a.dry_run:
            print(f'  · {name}: {len(value)} کاراکتر (dry-run)')
            continue
        sealed = seal(pk['key'], value)
        code, res = api('PUT', f'/repos/{a.repo}/actions/secrets/{name}', token,
                        {'encrypted_value': sealed, 'key_id': pk['key_id']})
        if code in (201, 204):
            print(f'  ✓ Secret «{name}» ذخیره شد')
        else:
            print(f'  ✗ {name} ذخیره نشد (HTTP {code}): {res}', file=sys.stderr)
            return 4

    if a.expected:
        exp = a.expected.replace(' ', '')
        code, res = api('GET', f'/repos/{a.repo}/actions/variables/EXPECTED_CERT_SHA256', token)
        if code == 200:
            code, res = api('PATCH', f'/repos/{a.repo}/actions/variables/EXPECTED_CERT_SHA256', token, {'name': 'EXPECTED_CERT_SHA256', 'value': exp})
        else:
            code, res = api('POST', f'/repos/{a.repo}/actions/variables', token, {'name': 'EXPECTED_CERT_SHA256', 'value': exp})
        print(('  ✓' if code in (201, 204) else '  ✗') + f' Variable «EXPECTED_CERT_SHA256» {exp}')

    print('\nقدم بعدی: GitHub → Actions → «APK اندروید (بازار)» → Run workflow')
    return 0


if __name__ == '__main__':
    sys.exit(main())
