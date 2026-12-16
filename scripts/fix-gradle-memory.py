#!/usr/bin/env python3
"""
مدیریار — تنظیم حافظهٔ Gradle برای بیلدِ قابل‌اتکا.

چرا: `expo prebuild` هر بار android/gradle.properties را از قالب خودش می‌سازد و
مقدار پیش‌فرض `-XX:MaxMetaspaceSize=512m` برای پروژهٔ React Native با معماری
جدید (Fabric/TurboModules) و کتابخانه‌های زیاد **کم** است. نتیجه‌اش خطای
`java.lang.OutOfMemoryError: Metaspace` در رشته‌های `RMI TCP Connection(idle)`
و شکست/توقف بیلد است.

این اسکریپت همان فایل را بعد از prebuild بازنویسی می‌کند:
  • سقف Metaspace از ۵۱۲M به ۱۵۳۶M
  • heap از ۲G به ۴G
  • parallel و daemon خاموش (کم‌مصرف‌تر و پایدارتر روی runner)
  • حافظهٔ Kotlin daemon هم صریح تنظیم می‌شود

اجرا: python3 scripts/fix-gradle-memory.py [مسیر gradle.properties]
"""
import os
import sys

DEFAULT = os.path.join('android', 'gradle.properties')

WANTED = {
    'org.gradle.jvmargs': '-Xmx4096m -XX:MaxMetaspaceSize=1536m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8',
    'org.gradle.parallel': 'false',
    'org.gradle.daemon': 'false',
    'org.gradle.workers.max': '2',
    'org.gradle.caching': 'true',
    'kotlin.daemon.jvmargs': '-Xmx2048m -XX:MaxMetaspaceSize=768m',
}


def patch(path: str) -> None:
    if not os.path.isfile(path):
        print(f'✗ پیدا نشد: {path}')
        sys.exit(1)

    with open(path, encoding='utf-8') as f:
        lines = f.read().splitlines()

    seen = set()
    out = []
    for line in lines:
        stripped = line.strip()
        if stripped and not stripped.startswith('#') and '=' in stripped:
            key = stripped.split('=', 1)[0].strip()
            if key in WANTED:
                if key in seen:      # تکراری‌ها را دور بریز
                    continue
                seen.add(key)
                out.append(f'{key}={WANTED[key]}')
                continue
        out.append(line)

    missing = [k for k in WANTED if k not in seen]
    if missing:
        out.append('')
        out.append('# --- تنظیم حافظه برای بیلد پایدار (scripts/fix-gradle-memory.py) ---')
        for k in missing:
            out.append(f'{k}={WANTED[k]}')

    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')

    print(f'✓ حافظهٔ Gradle تنظیم شد: {path}')
    for k in WANTED:
        print(f'   {k}={WANTED[k]}')


if __name__ == '__main__':
    patch(sys.argv[1] if len(sys.argv) > 1 else DEFAULT)
