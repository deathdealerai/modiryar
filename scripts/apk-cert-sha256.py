#!/usr/bin/env python3
# =============================================================================
#  مدیریار — خواندن اثر انگشت SHA-256 گواهی امضای یک APK
#
#  چرا؟ پیش از بارگذاری در بازار باید مطمئن شویم APK با «همان کلیدی» امضا شده
#  که نسخهٔ منتشرشدهٔ قبلی با آن امضا شده است. اگر متفاوت باشد، بازار به‌روزرسانی
#  را رد می‌کند (و روی گوشی نصب‌شده هم نصب نمی‌شود).
#
#  استفاده:
#     python3 scripts/apk-cert-sha256.py dist-apk/modiryar-1.2.0-bazaar.apk
#     python3 scripts/apk-cert-sha256.py --expect 30:C9:00:... file.apk   # کد خروج ۳ اگر متفاوت بود
#
#  پشتیبانی: امضای APK Signature Scheme v2/v3 (بلوک APK Signing Block) و v1 (META-INF/*.RSA)
#  وابستگی: فقط کتابخانهٔ استاندارد پایتون + openssl برای حالت v1
# =============================================================================
import hashlib
import struct
import subprocess
import sys
import zipfile


def _fmt(der: bytes) -> str:
    h = hashlib.sha256(der).hexdigest().upper()
    return ':'.join(h[i:i + 2] for i in range(0, len(h), 2))


def _v2_cert(data: bytes):
    magic = b'APK Sig Block 42'
    eocd = data.rfind(b'PK\x05\x06')
    if eocd < 0:
        return None
    cd_off = struct.unpack('<I', data[eocd + 16:eocd + 20])[0]
    j = data.rfind(magic, 0, cd_off)
    if j < 0:
        return None
    block_size = struct.unpack('<Q', data[j - 8:j])[0]
    start = j + 16 - block_size - 8
    pairs = data[start + 8:j - 8]
    found = {}
    off = 0
    while off + 12 <= len(pairs):
        ln = struct.unpack('<Q', pairs[off:off + 8])[0]
        pid = struct.unpack('<I', pairs[off + 8:off + 12])[0]
        found[pid] = pairs[off + 12:off + 8 + ln]
        off += 8 + ln
    blob = found.get(0x7109871a) or found.get(0xf05368c0)  # v2 / v3
    if not blob:
        return None

    def u32(b, o):
        return struct.unpack('<I', b[o:o + 4])[0]

    o = 0
    signers_len = u32(blob, o); o += 4
    signers = blob[o:o + signers_len]
    s = 0
    signer_len = u32(signers, s); s += 4
    signer = signers[s:s + signer_len]
    k = 0
    signed_len = u32(signer, k); k += 4
    signed = signer[k:k + signed_len]
    m = 0
    digests_len = u32(signed, m); m += 4 + digests_len
    certs_len = u32(signed, m); m += 4
    certs = signed[m:m + certs_len]
    first_len = u32(certs, 0)
    return certs[4:4 + first_len]


def _v1_cert(path: str):
    try:
        with zipfile.ZipFile(path) as z:
            names = [n for n in z.namelist() if n.upper().startswith('META-INF/') and
                     n.upper().endswith(('.RSA', '.DSA', '.EC'))]
            if not names:
                return None
            raw = z.read(names[0])
    except Exception:
        return None
    try:
        pem = subprocess.run(['openssl', 'pkcs7', '-inform', 'DER', '-print_certs'],
                             input=raw, capture_output=True).stdout
        if not pem.strip():
            return None
        der = subprocess.run(['openssl', 'x509', '-outform', 'DER'], input=pem, capture_output=True).stdout
        return der or None
    except FileNotFoundError:
        return None


def main() -> int:
    args = sys.argv[1:]
    expect = None
    if '--expect' in args:
        i = args.index('--expect')
        expect = args[i + 1].replace(':', '').replace(' ', '').upper()
        del args[i:i + 2]
    if not args:
        print('استفاده: python3 scripts/apk-cert-sha256.py [--expect SHA256] فایل.apk', file=sys.stderr)
        return 2
    path = args[0]
    data = open(path, 'rb').read()
    der = _v2_cert(data) or _v1_cert(path)
    if not der:
        print(f'  ✗ امضایی در {path} پیدا نشد (APK امضانشده است؟)', file=sys.stderr)
        return 1
    sha = _fmt(der)
    print(sha)
    if expect:
        if sha.replace(':', '') == expect:
            print('  ✓ امضا با گواهی مورد انتظار یکی است')
            return 0
        print('  ✗ امضا با گواهی مورد انتظار یکی نیست — این APK را در بازار بارگذاری نکن', file=sys.stderr)
        return 3
    return 0


if __name__ == '__main__':
    sys.exit(main())
