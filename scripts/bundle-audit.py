#!/usr/bin/env python3
"""
ممیزی حجم/سرعت و چیدمان چند-اندازه.
سنجه‌ها: بایت‌های منتقل‌شده در بار اول، بارگذاری یا عدم بارگذاری چانک‌های سنگین
(xlsx/pdf) در صفحهٔ اول، FCP/LCP، و سرریز افقی در ۴ اندازهٔ صفحه.

اجرا: python3 scripts/bundle-audit.py http://127.0.0.1:4190
خروجی: /tmp/bundle-audit.json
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
                             "students": [{"id": f"s{i}", "name": f"دانش‌آموز {i}"} for i in range(30)]}],
    "modiryar.v3.teachers": [], "modiryar.v3.profile": {"schoolName": "مدرسهٔ آزمون"},
    "modiryar.tour.v1": {"done": True},
}
VIEWPORTS = [(320, 568, "موبایل کوچک"), (390, 844, "iPhone"), (768, 1024, "تبلت"), (1280, 800, "دسکتاپ")]
ROUTES = ["#/tab/0", "#/tab/1", "#/tab/2", "#/tab/3", "#/tab/4", "#/People", "#/Settings", "#/WeeklyReport", "#/Exams", "#/Schedule"]
out = {}


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        # ── بار اول: بایت‌ها و سنجه‌های سرعت ────────────────────────────
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR", service_workers="block")
        page = ctx.new_page()
        page.goto(BASE + "/#/tab/0", wait_until="load")
        page.wait_for_timeout(400)
        page.evaluate("() => localStorage.setItem('modiryar.install.dismissed', '1')")
        page.evaluate(SEED, DATA)
        page.reload(wait_until="load")
        page.wait_for_timeout(2500)
        stats = page.evaluate("""() => {
          const res = performance.getEntriesByType('resource');
          const byType = {};
          let total = 0, heavy = [];
          for (const r of res) {
            const t = r.initiatorType || 'other';
            byType[t] = (byType[t] || 0) + (r.transferSize || r.encodedBodySize || 0);
            total += (r.transferSize || r.encodedBodySize || 0);
            if (/xlsx|pdfx/.test(r.name)) heavy.push({ name: r.name.split('/').pop(), bytes: r.encodedBodySize || 0 });
          }
          const paint = {};
          for (const e of performance.getEntriesByType('paint')) paint[e.name] = Math.round(e.startTime);
          const nav = performance.getEntriesByType('navigation')[0] || {};
          return { totalKB: Math.round(total / 1024), byTypeKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])),
                   heavyChunks: heavy, paint, domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0),
                   loadEvent: Math.round(nav.loadEventEnd || 0), requests: res.length };
        }""")
        out["first_load"] = stats
        # ── چیدمان چند-اندازه ─────────────────────────────────────────
        layout = {}
        for w, h, label in VIEWPORTS:
            page.set_viewport_size({"width": w, "height": h})
            row = {}
            for route in ROUTES:
                page.goto(BASE + "/" + route, wait_until="load")
                page.wait_for_timeout(450)
                m = page.evaluate("""() => ({
                  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                  text: document.body.innerText.length,
                  smallTargets: [...document.querySelectorAll('[role=button],button')].filter(e => {
                    const r = e.getBoundingClientRect();
                    return r.width > 0 && (r.width < 44 || r.height < 44);
                  }).length,
                  buttons: [...document.querySelectorAll('[role=button],button')].length,
                })""")
                row[route] = m
            layout[f"{w}x{h} {label}"] = row
        out["layout"] = layout
        browser.close()

    with open("/tmp/bundle-audit.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    fl = out["first_load"]
    print(f"بار اول: {fl['totalKB']}KB در {fl['requests']} درخواست · FCP={fl['paint'].get('first-contentful-paint')}ms · DCL={fl['domContentLoaded']}ms · load={fl['loadEvent']}ms")
    print("چانک‌های سنگین در بار اول:", fl["heavyChunks"] or "هیچ (بارگذاری تنبل)")
    print("تفکیک:", fl["byTypeKB"])
    worst = []
    for vp, routes in out["layout"].items():
        for r, m in routes.items():
            if m["overflow"] > 1:
                worst.append((vp, r, m["overflow"]))
    print("سرریز افقی:", worst or "هیچ")
    tot_small = sum(m["smallTargets"] for routes in out["layout"].values() for m in routes.values())
    tot_btn = sum(m["buttons"] for routes in out["layout"].values() for m in routes.values())
    print(f"اهداف لمسی زیر ۴۴px: {tot_small} از {tot_btn}")


if __name__ == "__main__":
    main()
