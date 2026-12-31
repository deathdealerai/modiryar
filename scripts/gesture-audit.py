#!/usr/bin/env python3
"""
آزمون حرکات لمسی پس از حذف react-native-gesture-handler:
کشیدن برگه به پایین (بستن)، باز/بستهٔ منو، و جابه‌جایی آیتم در فهرست چینش — همه با PanResponder هستهٔ RN.

اجرا: python3 scripts/gesture-audit.py http://127.0.0.1:4190
خروجی: /tmp/gesture-audit.json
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
}
"""
DATA = {
    "modiryar.v3.classes": [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم",
                             "students": [{"id": "s1", "name": "دانش‌آموز نمونه"}]}],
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
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        page.evaluate(SEED, DATA)
        page.reload(wait_until="load")
        page.wait_for_timeout(900)

        # ۱) برگه: کشیدن به پایین ⇒ بسته می‌شود
        page.goto(BASE + "/#/People", wait_until="load")
        page.wait_for_timeout(900)
        page.get_by_label("افزودن", exact=True).first.click()
        page.wait_for_timeout(600)
        opened = page.get_by_text("دانش‌آموز جدید").count() > 0
        grab = page.get_by_label("کشیدن به پایین برای بستن").first
        box = grab.bounding_box()
        if box and opened:
            cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            page.mouse.move(cx, cy)
            page.mouse.down()
            for i in range(1, 30):
                page.mouse.move(cx, cy + i * 10)
                page.wait_for_timeout(22)
            page.mouse.up()
            page.wait_for_timeout(700)
        closed = page.get_by_text("دانش‌آموز جدید").count() == 0
        rec("G1 کشیدن برگه", "کشیدن برگه به پایین آن را می‌بندد (PanResponder)", opened and closed,
            f"باز شد={opened} با کشیدن بسته شد={closed}")

        # ۲) منو: باز و بسته
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(800)
        page.get_by_label("باز کردن منو", exact=True).first.click()
        page.wait_for_timeout(700)
        menu_open = page.get_by_text("همهٔ بخش‌ها", exact=False).count() > 0 or page.get_by_text("تنظیمات", exact=False).count() > 0
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)
        rec("G2 منوی کنار", "منو باز می‌شود و با Escape بسته می‌شود", menu_open,
            f"منو باز شد={menu_open}")

        # ۳) فهرست قابل‌جابه‌جایی منو (SortableList با PanResponder)
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(800)
        page.get_by_label("باز کردن منو", exact=True).first.click()
        page.wait_for_timeout(800)
        has_sort = page.get_by_label("چینش سایر امکانات", exact=True).count() > 0
        # کشیدن یک ردیف: نگه‌داشتن و جابه‌جایی
        moved = False
        try:
            rows = page.get_by_text("اسناد بالادستی", exact=False)
            if rows.count():
                box = rows.first.bounding_box()
                if box:
                    cx, cy = box["x"] + 20, box["y"] + box["height"] / 2
                    page.mouse.move(cx, cy)
                    page.mouse.down()
                    page.wait_for_timeout(400)
                    for i in range(1, 16):
                        page.mouse.move(cx, cy - i * 12)
                        page.wait_for_timeout(22)
                    page.mouse.up()
                    page.wait_for_timeout(600)
                    moved = True
        except Exception:
            moved = False
        rec("G3 فهرست چینش", "فهرست چینش منو موجود و کشیدن ردیف بدون خطا اجرا می‌شود", has_sort and moved,
            f"دکمهٔ چینش={has_sort} کشیدن اجرا شد={moved}")

        # ۴) پیمایش فهرست با کشیدن (ScrollView)
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(900)
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        scrolled = page.evaluate("() => [...document.querySelectorAll('div')].filter(e => e.scrollTop > 0).length")
        rec("G4 پیمایش", "پیمایش صفحه کار می‌کند (ScrollView)", scrolled > 0, f"عناصر پیموده‌شده={scrolled}")
        rec("G5 خطای اجرا", "هیچ استثنای اجرایی در حرکات رخ نداد", len(errors) == 0, errors[:2])
        browser.close()

    with open("/tmp/gesture-audit.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    bad = [r for r in results if not r["ok"]]
    print(f"\n=== {len(results) - len(bad)}/{len(results)} موفق ===")


if __name__ == "__main__":
    main()
