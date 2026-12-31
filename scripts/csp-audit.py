#!/usr/bin/env python3
"""
آزمون CSP سخت‌گیرانه روی build واقعی: هیچ تخلف CSP نباید رخ دهد و
قابلیت‌های حساس (ورود PDF/Excel، چاپ/PDF گزارش) باید کار کنند.

اجرا: python3 scripts/csp-audit.py http://127.0.0.1:4191
خروجی: /tmp/csp-audit.json
"""
import json
import sys

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4191").rstrip("/")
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
    "modiryar.v3.classes": [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم",
                             "students": [{"id": f"s{i}", "name": f"دانش‌آموز {i}"} for i in range(5)]}],
    "modiryar.v3.teachers": [], "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون"},
    "modiryar.tour.v1": {"done": True},
}
results = []


def rec(name, claim, ok, evidence):
    results.append({"test": name, "claim": claim, "ok": bool(ok), "evidence": str(evidence)})
    print(("✓ " if ok else "✗ ") + name + " — " + str(evidence)[:300])


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
        page = ctx.new_page()
        violations, errors = [], []
        page.on("console", lambda m: violations.append(m.text) if ("Content Security Policy" in m.text or "Refused to" in m.text) else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        page.evaluate(SEED, DATA)
        page.reload(wait_until="load")
        page.wait_for_timeout(1200)

        header = page.evaluate("""async () => {
          const r = await fetch(location.origin + '/index.html', { method: 'GET' });
          return r.headers.get('content-security-policy') || '';
        }""")
        rec("CSP هدر", "هدر CSP سخت‌گیرانه (بدون unsafe-eval) روی پاسخ هست",
            "script-src" in header and "unsafe-eval" not in header, header[:160])

        # ورود PDF واقعی زیر CSP
        try:
            page.goto(BASE + "/#/People", wait_until="load")
            page.wait_for_timeout(800)
            with page.expect_file_chooser(timeout=15000) as fc:
                page.get_by_label("وارد کردن اطلاعات", exact=True).first.click()
            fc.value.set_files("/home/user/modiryar/test/fixtures/real-8a.pdf")
            page.wait_for_timeout(3000)
            txt = page.evaluate("document.body.innerText")
            ok = "۳۱" in txt or "31" in txt
            rec("CSP + PDF", "پارس PDF با pdf.js زیر CSP سخت‌گیرانه کار می‌کند (۳۱ دانش‌آموز)", ok, "شناسایی ۳۱ نفر: " + str(ok))
        except Exception as e:
            rec("CSP + PDF", "پارس PDF زیر CSP", False, f"exception: {e}")

        # صدور گزارش هفتگی (window.open + document.write)
        try:
            page.goto(BASE + "/#/WeeklyReport", wait_until="load")
            page.wait_for_timeout(1200)
            btn = page.get_by_label("ارسال PDF گزارش", exact=True).first
            with ctx.expect_page(timeout=15000) as new_page:
                btn.click()
            pop = new_page.value
            pop.wait_for_timeout(1200)
            html_len = pop.evaluate("document.documentElement.innerHTML.length")
            has_body = pop.evaluate("document.body.innerText.length")
            rec("CSP + چاپ گزارش", "پنجرهٔ چاپ گزارش زیر CSP باز و پر می‌شود",
                html_len > 500 and has_body > 50, f"طول HTML={html_len} متن={has_body}")
        except Exception as e:
            rec("CSP + چاپ گزارش", "چاپ گزارش زیر CSP", False, f"exception: {e}")

        rec("تخلف CSP", "هیچ تخلف CSP در کنسول ثبت نشد", len(violations) == 0, violations[:3])
        rec("خطای اجرا", "هیچ استثنای اجرایی رخ نداد", len(errors) == 0, errors[:2])
        browser.close()

    with open("/tmp/csp-audit.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    bad = [r for r in results if not r["ok"]]
    print(f"\n=== {len(results) - len(bad)}/{len(results)} موفق ===")


if __name__ == "__main__":
    main()
