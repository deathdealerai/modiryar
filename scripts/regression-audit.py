#!/usr/bin/env python3
"""
آزمون رگرسیون برای سه ایراد رفع‌شده:
  ۱) دو زبانه: ذخیره در زبانهٔ دوم نباید دادهٔ زبانهٔ اول را پاک کند (ادغام امن)
  ۲) کلیک چندبارهٔ «ذخیره»: فقط یک رکورد
  ۳) نوار «نصب برنامه» نباید روی دکمهٔ شناور «+» بنشیند

اجرا: python3 scripts/regression-audit.py http://127.0.0.1:4190
خروجی: /tmp/regression-audit.json
"""
import json
import sys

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
  return true;
}
"""
BASE_DATA = {
    "modiryar.v3.classes": [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم", "students": [{"id": "s1", "name": "الف"}]}],
    "modiryar.v3.teachers": [],
    "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون"},
    "modiryar.tour.v1": {"done": True},
}
READ_JS = """async () => {
  const r = indexedDB.open('modiryar', 1);
  return await new Promise((res) => {
    r.onsuccess = () => {
      const tx = r.result.transaction('kv', 'readonly');
      const g = tx.objectStore('kv').get('modiryar.v3.classes');
      g.onsuccess = () => res(g.result || null);
      g.onerror = () => res(null);
    };
    r.onerror = () => res(null);
  });
}"""
results = []


def rec(name, claim, ok, evidence):
    results.append({"test": name, "claim": claim, "ok": bool(ok), "evidence": str(evidence)})
    print(("✓ " if ok else "✗ ") + name + " — " + str(evidence)[:300])


def names(page):
    raw = page.evaluate(READ_JS)
    if not raw:
        return []
    out = []
    for c in json.loads(raw):
        out.extend(s.get("name") for s in c.get("students", []))
    return out


def add_student(page, name):
    page.get_by_label("افزودن", exact=True).first.click()
    page.wait_for_timeout(300)
    page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill(name)
    page.get_by_label("ذخیره", exact=True).first.click()
    page.wait_for_timeout(1000)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])

        # ---------- ۱) دو زبانه ----------
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
        A = ctx.new_page()
        A.goto(BASE + "/#/tab/0", wait_until="load")
        A.wait_for_timeout(400)
        A.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        A.evaluate(SEED, BASE_DATA)
        A.reload(wait_until="load")
        A.wait_for_timeout(700)
        B = ctx.new_page()
        B.goto(BASE + "/#/People", wait_until="load")
        B.wait_for_timeout(800)
        A.goto(BASE + "/#/People", wait_until="load")
        A.wait_for_timeout(800)
        add_student(A, "از تب آ")
        n_after_A = names(A)
        add_student(B, "از تب ب")
        B.wait_for_timeout(600)
        n_final = names(B)
        A.reload(wait_until="load")
        A.wait_for_timeout(800)
        n_reload = names(A)
        ok = "از تب آ" in n_final and "از تب ب" in n_final and "از تب آ" in n_reload
        rec("R1 دو زبانه", "ذخیره در زبانهٔ دوم دادهٔ زبانهٔ اول را از بین نمی‌برد (ادغام غیرمخرب)",
            ok, f"پس از تب آ={n_after_A} · پس از تب ب={n_final} · پس از بازخوانی آ={n_reload}")
        ctx.close()

        # ---------- ۲) سه کلیک سریع روی ذخیره ----------
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
        page = ctx.new_page()
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        page.evaluate(SEED, BASE_DATA)
        page.reload(wait_until="load")
        page.wait_for_timeout(700)
        page.goto(BASE + "/#/People", wait_until="load")
        page.wait_for_timeout(800)
        page.get_by_label("افزودن", exact=True).first.click()
        page.wait_for_timeout(300)
        page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("آزمون سه کلیک")
        page.evaluate("() => { const b = document.querySelector('[aria-label=\"ذخیره\"]'); b.click(); b.click(); b.click(); }")
        page.wait_for_timeout(1200)
        got = [n for n in names(page) if n == "آزمون سه کلیک"]
        rec("R2 کلیک چندباره", "سه کلیک سریع روی «ذخیره» فقط یک رکورد می‌سازد", len(got) == 1, f"تعداد رکورد={len(got)}")
        ctx.close()

        # ---------- ۳) نوار نصب و دکمهٔ شناور ----------
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
        page = ctx.new_page()
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate(SEED, BASE_DATA)  # نوار نصب بسته نشود تا واقعاً نمایش داده شود
        page.reload(wait_until="load")
        page.wait_for_timeout(3600)  # نوار پس از ~۲٫۶ ثانیه می‌آید
        page.goto(BASE + "/#/People", wait_until="load")
        page.wait_for_timeout(3600)
        geom = page.evaluate("""() => {
          const fab = document.querySelector('[aria-label="افزودن"]');
          const banner = [...document.querySelectorAll('[aria-label="بستن"]')]
            .map(e => e.closest('div[class]')).filter(Boolean).pop();
          const f = fab.getBoundingClientRect();
          const b = banner ? banner.getBoundingClientRect() : null;
          const at = document.elementFromPoint(f.x + f.width / 2, f.y + f.height / 2);
          const reachable = !!at && (at === fab || fab.contains(at));
          return { fab: { y: Math.round(f.y), h: Math.round(f.height) },
                   bannerTop: b ? Math.round(b.y) : null, reachable };
        }""")
        ok = geom["bannerTop"] is not None and geom["reachable"] and geom["fab"]["y"] + geom["fab"]["h"] <= geom["bannerTop"]
        rec("R3 نوار نصب و FAB", "نوار نصب روی دکمهٔ «+» نمی‌نشیند و دکمه در دسترس می‌ماند",
            ok, f"مرز بالای نوار={geom['bannerTop']} محدودهٔ دکمه={geom['fab']} قابل کلیک={geom['reachable']}")
        # اثبات رفتاری: کلیک واقعی روی «+» پنجره را باز می‌کند
        try:
            page.get_by_label("افزودن", exact=True).first.click(timeout=4000)
            page.wait_for_timeout(500)
            opened = page.get_by_text("دانش‌آموز جدید").count() > 0
        except Exception as e:
            opened = False
        rec("R4 کلیک واقعی روی +", "با نمایش نوار نصب، کلیک روی «+» پنجرهٔ افزودن را باز می‌کند", opened,
            f"پنجرهٔ افزودن باز شد={opened}")
        ctx.close()
        browser.close()

    with open("/tmp/regression-audit.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    bad = [r for r in results if not r["ok"]]
    print(f"\n=== {len(results) - len(bad)}/{len(results)} موفق ===")


if __name__ == "__main__":
    main()
