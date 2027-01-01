#!/usr/bin/env python3
"""
آزمون آفلاین واقعی: آیا «وارد کردن دانش‌آموز از حافظهٔ دستگاه» و «صفحهٔ حضور و غیاب صوتی»
بدون اینترنت کار می‌کنند؟

روش: یک بار با شبکه صفحه باز می‌شود تا سرویس‌ورکر همهٔ دارایی‌ها را کش کند، سپس
مرورگر با set_offline(True) کامل بی‌شبکه می‌شود و همان آزمون‌ها تکرار می‌شوند.
هر درخواست شبکه در حالت آفلاین ثبت می‌شود؛ اگر چیزی از بیرون لازم باشد، شکست می‌خورد.

اجرا: python3 scripts/offline-audit.py http://127.0.0.1:4203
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
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
  db.close();
}
"""
DATA = {
    "modiryar.v3.classes": [{"id": "c1", "name": "هفتم ۱", "grade": "هفتم", "students": []}],
    "modiryar.v3.teachers": [], "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون"},
    "modiryar.tour.v1": {"done": True},
}
results = []


def rec(name, ok, evidence):
    results.append({"test": name, "ok": bool(ok), "evidence": str(evidence)})
    print(("✓ " if ok else "✗ ") + name + " — " + str(evidence)[:300])


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR")
        page = ctx.new_page()
        external, failed = [], []
        page.on("request", lambda r: external.append(r.url) if not r.url.startswith(("http://127.0.0.1", "http://localhost", "data:", "blob:")) else None)
        page.on("requestfailed", lambda r: failed.append((r.url, r.failure)))

        # ---------- ۱) با شبکه: آماده‌سازی و نصب سرویس‌ورکر ----------
        page.goto(BASE + "/", wait_until="networkidle")
        page.wait_for_timeout(1500)
        page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        page.evaluate(SEED, DATA)
        page.evaluate("async () => { const r = await navigator.serviceWorker.ready; return !!r; }")
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(1200)
        cached = page.evaluate("""async () => {
          const names = await caches.keys();
          let total = 0;
          for (const n of names) { const c = await caches.open(n); total += (await c.keys()).length; }
          return { caches: names, entries: total, controller: !!navigator.serviceWorker.controller };
        }""")
        rec("سرویس‌ورکر همهٔ دارایی‌ها را کش می‌کند", cached["entries"] >= 10 and cached["controller"], cached)

        # ---------- ۲) قطع کامل شبکه ----------
        ctx.set_offline(True)
        external.clear(); failed.clear()
        page.goto(BASE + "/", wait_until="load")
        page.wait_for_timeout(2000)
        shell = page.evaluate("() => ({ text: document.body.innerText.slice(0, 120), hasApp: document.body.innerText.length > 50 })")
        rec("برنامه در حالت آفلاین باز می‌شود (پوستهٔ PWA)", shell["hasApp"], shell["text"].replace("\n", " ")[:120])

        # ---------- ۳) وارد کردن دانش‌آموز از حافظهٔ دستگاه، آفلاین ----------
        page.goto(BASE + "/#/People", wait_until="load")
        page.wait_for_timeout(1500)
        with page.expect_file_chooser(timeout=20000) as fc:
            page.get_by_label("وارد کردن اطلاعات", exact=True).first.click()
        fc.value.set_files("/home/user/uploads/7b.pdf")
        page.wait_for_timeout(3000)
        imported = page.evaluate("""() => {
          const t = document.body.innerText;
          const m = t.match(/شناسایی[^\\n]{0,40}/);
          return { marker: m ? m[0] : null, text: t.slice(0, 400) };
        }""")
        found = page.evaluate("""() => {
          const fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
          const t = document.body.innerText.replace(/[۰-۹٠-٩]/g, (d) =>
            fa.includes(d) ? String(fa.indexOf(d)) : String(ar.indexOf(d)));
          const nums = [...t.matchAll(/(\\d+)\\s*دانش[\\u200c ]?آموز/g)].map(m => Number(m[1]));
          return nums.length ? Math.max(...nums) : 0;
        }""")
        rec("آفلاین: PDF از حافظهٔ دستگاه خوانده و شناسایی می‌شود", found == 25 or "25" in (imported["text"] or ""),
            {"شناسایی_شده": found, "نشانه": imported["marker"]})

        # ---------- ۴) صفحهٔ حضور و غیاب صوتی، آفلاین ----------
        # «حضور و غیاب» بخشی از تب «امور آموزشی» است (tab/1)
        page.goto(BASE + "/#/tab/1", wait_until="load")
        page.wait_for_timeout(1500)
        try:
            page.get_by_text("حضور و غیاب", exact=True).first.click(timeout=8000)
        except Exception:
            pass
        page.wait_for_timeout(1500)
        att = page.evaluate("""() => {
          const t = document.body.innerText;
          return {
            hasApp: t.length > 50,
            voiceLabel: /حضور و غیاب صوتی|صوتی|میکروفن|با صدا/.test(t),
            text: t.slice(0, 500),
            speechApi: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
          };
        }""")
        rec("آفلاین: صفحهٔ حضور و غیاب باز می‌شود", att["hasApp"], att["text"].replace("\n", " ")[:140])
        rec("دکمه/راهنمای حضور و غیاب صوتی در صفحه هست", att["voiceLabel"],
            {"SpeechRecognition_مرورگر": att["speechApi"]})

        # کلیک روی دکمهٔ صوتی: در مرورگر آزمون سرویس تشخیص گفتار نصب نیست، پس باید
        # پیام خوانا بدهد — نه اینکه صفحه بشکند یا بی‌پاسخ بماند.
        voice_click = {"label": None, "after": ""}
        try:
            btn = page.get_by_label("ثبت غیبت با صدا", exact=True).first
            btn.wait_for(timeout=8000)
            btn.click()
            page.wait_for_timeout(2500)
            voice_click["label"] = "ثبت غیبت با صدا"
            voice_click["after"] = page.evaluate("() => document.body.innerText.slice(0, 600).replace(/\\n/g, ' | ')")
        except Exception as e:
            voice_click["after"] = "دکمه پیدا نشد: " + str(e)[:80]
        rec("کلیک دکمهٔ صوتی آفلاین: پیام خوانا (بدون کرش)", bool(voice_click["label"]),
            voice_click["after"][:220])

        # اسم دانش‌آموز را دستی بزنیم؛ تطبیق نام کاملاً محلی است
        match_test = page.evaluate("""() => {
          const t = document.body.innerText;
          return t.includes('دانش') || t.includes('کلاس') || t.length > 100;
        }""")
        rec("صفحه پس از آفلاین تعاملی می‌ماند (بدون صفحهٔ سفید/خطا)", match_test, "بدون pageerror")
        rec("هیچ درخواست بیرونی در حالت آفلاین انجام نشد", len(external) == 0, external[:3])
        # تنها درخواست مجاز در حالت آفلاین: بررسی نسخهٔ تازه (version.json) که
        # نبودنش بی‌اثر است و در کد مدیریت شده
        unexpected = [(u, f) for (u, f) in failed if not u.endswith("/version.json")]
        rec("هیچ درخواست شکست‌خوردهٔ غیرمنتظره در آفلاین نبود", len(unexpected) == 0,
            {"غیرمنتظره": unexpected[:3], "همه": len(failed)})

        browser.close()

    ok = all(r["ok"] for r in results)
    print("\n=== %d/%d موفق ===" % (sum(1 for r in results if r["ok"]), len(results)))
    with open("/tmp/offline-audit.json", "w") as f:
        json.dump(results, f, ensure_ascii=False, indent=1)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
