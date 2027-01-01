#!/usr/bin/env python3
"""
آزمون واقعی مسیر «وارد کردن اطلاعات» با فایل‌های حقیقی (PDF/XLSX/CSV) و فایل مخرب.
هر آزمون با انتخاب واقعی فایل از پنجرهٔ مرورگر انجام می‌شود و نتیجه از DOM خوانده می‌شود.

اجرا: python3 scripts/import-audit.py http://127.0.0.1:4190
خروجی: /tmp/import-audit.json
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4190").rstrip("/")
SEED = """
async (p) => {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('modiryar', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  await new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    const st = tx.objectStore('kv');
    for (const k in p) st.put(JSON.stringify(p[k]), k);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  db.close();
}
"""
DATA = {
    "modiryar.v3.classes": [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم", "students": []}],
    "modiryar.v3.teachers": [], "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون"},
    "modiryar.tour.v1": {"done": True},
}
FILES = [
    ("PDF واقعی (۸‑الف، ۳۱ نفر)", "/home/user/modiryar/test/fixtures/real-8a.pdf", 31),
    ("PDF واقعی (۹‑ب، ۲۷ نفر)", "/home/user/modiryar/test/fixtures/real-9b.pdf", 27),
    # سند ارسالی کاربر (برگ نمرات انضباط، ۲۵ نفر) — گزارش باگ «در حال خواندن…» در ۱٫۳٫۹
    ("PDF کاربر (۷‑ب، ۲۵ نفر)", "/home/user/uploads/7b.pdf", 25),
    ("XLSX ۱۶۴ نفره", "/tmp/import-164.xlsx", 164),
    ("CSV ۱۶۴ نفره", "/tmp/import-164.csv", 164),
]
results = []


def rec(name, claim, ok, evidence):
    results.append({"test": name, "claim": claim, "ok": bool(ok), "evidence": str(evidence)})
    print(("✓ " if ok else "✗ ") + name + " — " + str(evidence)[:320])


def new_page(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/#/tab/0", wait_until="load")
    page.wait_for_timeout(400)
    page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
    page.evaluate(SEED, DATA)
    page.reload(wait_until="load")
    page.wait_for_timeout(700)
    page.goto(BASE + "/#/People", wait_until="load")
    page.wait_for_timeout(900)
    return ctx, page, errors


def pick_file(page, path):
    """انتخاب فایل از پنجرهٔ مرورگر و انتظار برای پیش‌نمایش شبکه"""
    page.evaluate("() => { window.__chooser = true; }")
    with page.expect_file_chooser(timeout=15000) as fc:
        page.get_by_label("وارد کردن اطلاعات", exact=True).first.click()
    fc.value.set_files(path)
    # پیش‌نمایش جدول (Sheet «وارد کردن اطلاعات») باز می‌شود
    page.wait_for_timeout(2500)
    return page.evaluate("""() => {
      const t = document.body.innerText;
      const m = t.match(/دانش‌آموز شناسایی‌شده|شناسایی‌شد[هه]?[^\\n]*/g);
      const rows = document.querySelectorAll('[data-row], tr').length;
      return { text: t.slice(0, 1200), rows, marker: m ? m.slice(0, 2) : null };
    }""")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        for label, path, expected in FILES:
            name = f"I:{label}"
            ctx, page, errors = new_page(browser)
            try:
                t0 = time.time()
                info = pick_file(page, path)
                ms = int((time.time() - t0) * 1000)
                text = info["text"]
                # شمارش دانش‌آموزان از متن پنجرهٔ پیش‌نمایش
                nums = [int(x) for x in __import__("re").findall(r"([۰-۹0-9]{1,4})\s*(?:دانش‌آموز|ردیف)", text)]
                got = max(nums) if nums else None
                ok = got == expected
                rec(name, f"ورود {expected} دانش‌آموز از فایل واقعی", ok,
                    f"شناسایی‌شده={got} (انتظار {expected}) · {ms}ms · خطای صفحه={len(errors)}")
            except Exception as e:
                rec(name, "ورود فایل", False, f"exception: {e}")
            ctx.close()

        # ---------- فایل مخرب ----------
        ctx, page, errors = new_page(browser)
        try:
            info = pick_file(page, "/tmp/import-hostile.xlsx")
            xss = page.evaluate("window.__xss")
            polluted = page.evaluate("() => ({ p: ({}).polluted, c: ({}).constructor.polluted })")
            imgs = page.evaluate("document.querySelectorAll('img[src=x]').length")
            rec("I:فایل مخرب", "HTML در سلول اجرا نمی‌شود و آلودگی prototype رخ نمی‌دهد",
                xss is None and polluted["p"] is None and polluted["c"] is None and imgs == 0,
                f"xss={xss} prototype={polluted} img[src=x]={imgs} pageerror={len(errors)}")
        except Exception as e:
            rec("I:فایل مخرب", "ایمنی فایل مخرب", False, f"exception: {e}")
        ctx.close()

        # ---------- فایل نامعتبر ----------
        ctx, page, errors = new_page(browser)
        try:
            with open("/tmp/not-a-sheet.xlsx", "wb") as f:
                f.write(b"this is not a zip file" * 10)
            info = pick_file(page, "/tmp/not-a-sheet.xlsx")
            crash = len(errors) > 0
            msg = "خوانده نشد" in info["text"] or "نامعتبر" in info["text"] or "خطا" in info["text"]
            rec("I:فایل نامعتبر", "فایل خراب باعث کرش نمی‌شود و پیام روشن می‌دهد",
                (not crash) and msg, f"pageerror={errors[:1]} پیام خطا دیده شد={msg}")
        except Exception as e:
            rec("I:فایل نامعتبر", "مدیریت فایل خراب", False, f"exception: {e}")
        ctx.close()
        browser.close()

    with open("/tmp/import-audit.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    bad = [r for r in results if not r["ok"]]
    print(f"\n=== {len(results) - len(bad)}/{len(results)} موفق ===")


if __name__ == "__main__":
    main()
