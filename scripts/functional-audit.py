#!/usr/bin/env python3
"""
ممیزی کارکردی — آزمون واقعی جریان‌های کاربر روی build وب.
هر آزمون در «زمینهٔ تازهٔ مرورگر» اجرا می‌شود تا IndexedDB/localStorage
آزمون قبلی روی آن اثر نگذارد. هر ادعا با شاهد واقعی (DOM/ذخیره‌سازی) سنجیده می‌شود.

اجرا:  python3 scripts/functional-audit.py http://127.0.0.1:4190
خروجی: /tmp/functional-audit.json
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4190").rstrip("/")
OUT = "/tmp/functional-audit.json"
results = []


def rec(name, claim, ok, evidence):
    results.append({"test": name, "claim": claim, "ok": bool(ok), "evidence": str(evidence)})
    print(("✓ " if ok else "✗ ") + name + " — " + str(evidence)[:300])


def seed_classes(n=3):
    return [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم",
             "students": [{"id": f"s{i}", "name": f"دانش‌آموز{i}"} for i in range(n)]}]


SEED_JS = """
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


def new_page(browser, classes):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    payload = {
        "modiryar.v3.classes": classes,
        "modiryar.v3.teachers": [{"id": "t1", "name": "معلم نمونه", "subject": "ریاضی", "role": "teacher"}],
        "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون", "managerName": "مدیر آزمون"},
        "modiryar.tour.v1": {"done": True},
        "modiryar.install.dismissed": "1",
    }
    page.goto(BASE + "/#/tab/0", wait_until="load")
    page.wait_for_timeout(400)
    page.evaluate(SEED_JS, payload)
    page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
    page.reload(wait_until="load")
    page.wait_for_timeout(700)
    return ctx, page, errors


def open_people(page):
    page.goto(BASE + "/#/People", wait_until="load")
    page.wait_for_timeout(900)


def students(page):
    raw = page.evaluate("""async () => {
      const ls = localStorage.getItem('modiryar.v3.classes');
      const idb = await new Promise((res) => {
        const r = indexedDB.open('modiryar', 1);
        r.onsuccess = () => {
          try {
            const tx = r.result.transaction('kv', 'readonly');
            const g = tx.objectStore('kv').get('modiryar.v3.classes');
            g.onsuccess = () => res(g.result === undefined ? null : g.result);
            g.onerror = () => res(null);
          } catch (e) { res(null); }
        };
        r.onerror = () => res(null);
      });
      return idb !== null ? idb : ls;
    }""")
    if not raw:
        return []
    out = []
    for c in json.loads(raw):
        out.extend(c.get("students", []))
    return out


def click_label(page, label, timeout=5000):
    page.get_by_label(label, exact=True).first.click(timeout=timeout)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])

        # ---------- T1: اعتبارسنجی نام خالی ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            before = len(students(page))
            click_label(page, "ذخیره")
            page.wait_for_timeout(600)
            shown = page.get_by_text("نام و نام خانوادگی را وارد کنید.").count() > 0
            sheet_open = page.get_by_text("دانش‌آموز جدید").count() > 0
            after = len(students(page))
            rec("T1 نام خالی", "فرم با نام خالی ذخیره نمی‌شود، خطا نشان می‌دهد و پنجره بسته نمی‌شود",
                shown and after == before and sheet_open,
                f"خطا={shown} پنجره باز مانده={sheet_open} تغییر تعداد={after - before}")
        except Exception as e:
            rec("T1 نام خالی", "اعتبارسنجی نام خالی", False, f"exception: {e}")
        ctx.close()

        # ---------- T2: نام کوتاه / تلفن نامعتبر ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("اب")
            page.get_by_label("شماره تماس اولیا", exact=True).first.fill("0912000")
            click_label(page, "ذخیره")
            page.wait_for_timeout(500)
            e1 = page.get_by_text("دست‌کم ۳ حرف").count() > 0
            e2 = page.get_by_text("۱۱ رقم").count() > 0
            rec("T2 ورودی نامعتبر", "نام ۲ حرفی و همراه ۷ رقمی هر دو رد می‌شوند",
                e1 and e2, f"خطای نام کوتاه={e1} خطای تلفن={e2}")
        except Exception as e:
            rec("T2 ورودی نامعتبر", "رد ورودی نامعتبر", False, f"exception: {e}")
        ctx.close()

        # ---------- T3: کلیک چندبارهٔ سریع روی ذخیره ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("آزمون دو کلیک")
            before = len(students(page))
            page.evaluate("""() => {
              const btn = document.querySelector('[aria-label="ذخیره"]');
              if (btn) { btn.click(); btn.click(); btn.click(); }
              return !!btn;
            }""")
            page.wait_for_timeout(1200)
            after = len(students(page))
            rec("T3 کلیک چندبارهٔ ذخیره", "سه کلیک سریع روی «ذخیره» فقط یک دانش‌آموز می‌سازد",
                after - before == 1, f"تعداد افزوده={after - before}")
        except Exception as e:
            rec("T3 کلیک چندبارهٔ ذخیره", "کلیک چندباره یک رکورد", False, f"exception: {e}")
        ctx.close()

        # ---------- T4: تزریق HTML در نام (XSS) ----------
        ctx, page, errs = new_page(browser, [{
            "id": "c1", "name": "هفتم ۱", "grade": "هفتم",
            "students": [{"id": "s1", "name": '<img src=x onerror="window.__xss=1">'},
                         {"id": "s2", "name": "دانش‌آموز سالم"}]}])
        try:
            open_people(page)
            xss = page.evaluate("window.__xss === 1")
            imgs = page.evaluate("document.querySelectorAll('img').length")
            literal = page.evaluate("document.body.innerText.includes('<img src=x')")
            rec("T4 تزریق HTML در نام", "نام حاوی تگ به‌صورت متن نشان داده می‌شود و اجرا نمی‌شود",
                (not xss) and imgs == 0 and literal, f"اجرا={xss} img={imgs} متن خام={literal}")
        except Exception as e:
            rec("T4 تزریق HTML در نام", "عدم اجرای تگ", False, f"exception: {e}")
        ctx.close()

        # ---------- T5: نام ۴۰۰ حرفی → سرریز افقی ----------
        ctx, page, errs = new_page(browser, [{
            "id": "c1", "name": "هفتم ۱", "grade": "هفتم",
            "students": [{"id": "s1", "name": "م" * 400}]}])
        try:
            open_people(page)
            ov = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            rec("T5 نام ۴۰۰ حرفی", "نام بسیار بلند اسکرول افقی نمی‌سازد", ov <= 1, f"سرریز={ov}px")
        except Exception as e:
            rec("T5 نام ۴۰۰ حرفی", "بدون سرریز", False, f"exception: {e}")
        ctx.close()

        # ---------- T6: دادهٔ حجیم (۲۰۰۰ دانش‌آموز) ----------
        ctx, page, errs = new_page(browser, [{
            "id": "c1", "name": "کلاس پرجمعیت", "grade": "هفتم",
            "students": [{"id": f"s{i}", "name": f"دانش‌آموز شماره {i}"} for i in range(2000)]}])
        try:
            t0 = time.time()
            open_people(page)
            page.get_by_text("دانش‌آموز شماره 0", exact=False).first.wait_for(timeout=20000)
            ms = int((time.time() - t0) * 1000)
            nodes = page.evaluate("document.querySelectorAll('*').length")
            rec("T6 دادهٔ حجیم ۲۰۰۰", "فهرست ۲۰۰۰ نفره در کمتر از ۶ ثانیه باز می‌شود (پنجره‌سازی FlatList)",
                ms < 6000, f"زمان={ms}ms گره‌های DOM={nodes}")
        except Exception as e:
            rec("T6 دادهٔ حجیم ۲۰۰۰", "باز شدن فهرست بزرگ", False, f"exception: {e}")
        ctx.close()

        # ---------- T7: پر بودن localStorage در کنار IndexedDB ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("آزمون حافظهٔ پر")
            click_label(page, "ذخیره")
            page.wait_for_timeout(1000)
            filled = page.evaluate("""() => {
              let i = 0, chunk = 'x'.repeat(256 * 1024);
              try { for (; i < 40; i++) localStorage.setItem('fill.' + i, chunk); } catch (e) { return i; }
              return i;
            }""")
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("آزمون پس از پر شدن")
            click_label(page, "ذخیره")
            page.wait_for_timeout(1200)
            banner = page.get_by_label("هشدار ذخیره‌سازی").count() > 0
            page.reload(wait_until="load")
            page.wait_for_timeout(1000)
            kept = len(students(page))
            rec("T7 حافظهٔ localStorage پر", "با پر بودن localStorage (IndexedDB سالم) دانش‌آموزان تازه ذخیره و پس از reload حفظ می‌شوند",
                kept == 5, f"دانش‌آموزان پس از reload={kept} (انتظار ۵) هشدار خطا={banner} بلوک‌های پر={filled}")
        except Exception as e:
            rec("T7 حافظهٔ localStorage پر", "حفظ داده با پر بودن localStorage", False, f"exception: {e}")
        ctx.close()

        # ---------- T8: پایداری داده پس از reload و خروج/ورود مجدد ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("دانش‌آموز ماندگار")
            click_label(page, "ذخیره")
            page.wait_for_timeout(800)
            n1 = len(students(page))
            page.reload(wait_until="load")
            page.wait_for_timeout(900)
            n2 = len(students(page))
            visible = page.get_by_text("دانش‌آموز ماندگار", exact=False).count() > 0
            rec("T8 ماندگاری", "دانش‌آموز تازه پس از reload در داده و در فهرست هست",
                n1 == 4 and n2 == 4 and visible, f"قبل={n1} بعد={n2} در فهرست={visible}")
        except Exception as e:
            rec("T8 ماندگاری", "ماندگاری پس از reload", False, f"exception: {e}")
        ctx.close()

        # ---------- T9: دو دانش‌آموز با نام یکسان (تکرار) ----------
        ctx, page, errs = new_page(browser, [{
            "id": "c1", "name": "هفتم ۱", "grade": "هفتم",
            "students": [{"id": "s1", "name": "علی احمدی", "fatherName": "حسن"}]}])
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("علی احمدی")
            page.get_by_label("نام پدر", exact=True).first.fill("حسن")
            click_label(page, "ذخیره")
            page.wait_for_timeout(800)
            n = len(students(page))
            warn = page.get_by_text("تکراری", exact=False).count() > 0
            rec("T9 نام تکراری", "افزودن دانش‌آموز کاملاً تکراری (نام+نام پدر) جلوی کاربر را می‌گیرد یا هشدار می‌دهد",
                n == 1 or warn, f"تعداد پس از افزودن={n} (انتظار ۱ یا هشدار) هشدار تکراری={warn}")
        except Exception as e:
            rec("T9 نام تکراری", "کنترل تکرار", False, f"exception: {e}")
        ctx.close()

        # ---------- T10: وقفهٔ شبکه در حین کار (آفلاین) ----------
        ctx, page, errs = new_page(browser, seed_classes())
        try:
            open_people(page)
            click_label(page, "افزودن")
            page.wait_for_timeout(400)
            page.get_by_label("نام و نام خانوادگی (الزامی)", exact=True).first.fill("دانش‌آموز آفلاین")
            ctx.set_offline(True)
            click_label(page, "ذخیره")
            page.wait_for_timeout(900)
            n = len(students(page))
            ctx.set_offline(False)
            rec("T10 ذخیره در حالت آفلاین", "قطع اینترنت مانع ذخیرهٔ محلی نمی‌شود", n == 4, f"تعداد={n} (انتظار ۴)")
        except Exception as e:
            rec("T10 ذخیره در حالت آفلاین", "ذخیره در آفلاین", False, f"exception: {e}")
        ctx.close()

        browser.close()

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    bad = [r for r in results if not r["ok"]]
    print(f"\n=== {len(results) - len(bad)}/{len(results)} موفق ===")
    for r in bad:
        print("✗", r["test"], "→", r["evidence"])
    sys.exit(0)


if __name__ == "__main__":
    main()
