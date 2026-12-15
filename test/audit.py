#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ممیزی کامل مدیریار روی وب — همهٔ صفحه‌ها، همهٔ اندازه‌ها، هر دو تم، با دادهٔ نمونه.

اجرا:
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers python3 test/audit.py [BASE_URL]

خروجی:
    • گزارش متنی در ترمینال (خلاصه + فهرست ایرادها)
    • test/audit-report.md
    • اسکرین‌شات‌ها در /tmp/audit/
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4180"
SHOTS = Path("/tmp/audit")
SHOTS.mkdir(parents=True, exist_ok=True)
REPORT = Path(__file__).resolve().parent / "audit-report.md"

# ---- صفحه‌ها: (مسیر، نام، متنی که باید دیده شود) ----
ROUTES = [
    ("#/tab/0", "داشبورد", "ثبت حضور امروز"),
    ("#/tab/1", "امور آموزشی", "دانش‌آموزان"),
    ("#/tab/2", "برنامه ریزی", "برنامه"),
    ("#/tab/3", "امور مالی", "مالی"),
    ("#/tab/4", "تقویم", "تقویم"),
    ("#/Schedule", "برنامه کلاسی", "برنامه"),
    ("#/Meetings", "جلسات با اولیا", "جلسه"),
    ("#/Visits", "مراجعات", "مراجعات"),
    ("#/ClassVisit", "بازدید کلاس", "بازدید"),
    ("#/Councils", "شوراها", "شورا"),
    ("#/Councils/co1", "جزئیات شورا", "شورا"),
    ("#/Sida", "سیدا", "سیدا"),
    ("#/Sms", "پیامک", "پیامک"),
    ("#/Links", "پیوندها", "اینستاگرام معلمانه‌ها"),
    ("#/People", "دانش‌آموزان و پرسنل", "دانش‌آموز"),
    ("#/Documents", "اسناد بالادستی", "سند"),
    ("#/Exams", "امتحانات", "امتحان"),
    ("#/More", "همهٔ امکانات", "امکانات"),
    ("#/About", "درباره ما", "پدیدآورنده"),
    ("#/WeeklyReport", "گزارش هفتگی", "اعداد هفته"),
    ("#/Settings", "تنظیمات", "تنظیم"),
]

VIEWPORTS = [
    ("phone-tiny", 320, 568),
    ("phone-small", 360, 640),
    ("phone", 430, 940),
    ("tablet", 768, 1024),
    ("desktop", 1440, 900),
]

DISMISS = (
    "try{localStorage.setItem('modiryar.install.dismissed','1');"
    "localStorage.setItem('modiryar.update.dismissed.v1','1');"
    "localStorage.setItem('modiryar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
)

issues = []          # (severity, where, message)
checks = [0]


def ok(where, msg):
    checks[0] += 1


def bad(where, msg, severity="ایراد"):
    issues.append((severity, where, msg))
    print(f"  ❌ [{severity}] {where}: {msg}")


def collect(page, sink):
    page.on("console", lambda m: sink.append(("console", m.type, m.text)) if m.type == "error" else None)
    page.on("pageerror", lambda e: sink.append(("pageerror", "error", str(e))))
    page.on("requestfailed", lambda r: sink.append(("requestfailed", "warn", f"{r.url} — {r.failure}")))
    page.on("response", lambda r: sink.append(("http", "error", f"{r.status} {r.url}")) if r.status >= 400 else None)


def audit_route(page, path, name, marker, theme, vp, errors):
    url = f"{BASE}/{path}"
    page.goto(url, wait_until="networkidle")
    page.wait_for_timeout(1400)
    body = page.inner_text("body")
    tag = f"{name} [{vp}/{theme}]"

    if marker not in body:
        bad(tag, f"متن شاخص «{marker}» روی صفحه نیست")
    else:
        ok(tag, "marker")

    if len(body.strip()) < 40:
        bad(tag, "صفحه تقریباً خالی است")
    else:
        ok(tag, "content")

    # سرریز افقی (بزرگ‌تر از پنجره)
    overflow = page.evaluate(
        "() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})"
    )
    if overflow["doc"] > overflow["win"] + 2:
        bad(tag, f"سرریز افقی: scrollWidth={overflow['doc']} > width={overflow['win']}", "چیدمان")
    else:
        ok(tag, "overflow")

    # تصویر شکسته
    broken = page.evaluate(
        "() => Array.from(document.images).filter(i => i.complete && i.naturalWidth === 0).map(i => i.src)"
    )
    if broken:
        bad(tag, f"تصویر شکسته: {broken[:3]}")
    else:
        ok(tag, "images")

    # خطاهای کنسول/شبکه
    errs = [e for e in errors if e[1] in ("error",)]
    if errs:
        for kind, _lvl, txt in errs[:3]:
            bad(tag, f"{kind}: {txt[:160]}")

    if theme == "light" and vp == "phone":
        page.screenshot(path=str(SHOTS / f"{name.replace(' ', '-').replace('/', '-')}.png"))
    return body


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------- فاز ۱: کرال همهٔ صفحه‌ها ----------
        print("\n▶ فاز ۱ — کرال همهٔ صفحه‌ها در ۴ اندازه و دو تم")
        for vp_name, w, h in VIEWPORTS:
            for theme in ("light", "dark"):
                ctx = browser.new_context(
                    viewport={"width": w, "height": h},
                    device_scale_factor=2,
                    locale="fa-IR",
                    timezone_id="Asia/Tehran",
                    color_scheme="dark" if theme == "dark" else "light",
                )
                ctx.add_init_script(DISMISS)
                ctx.add_init_script(
                    f"try{{localStorage.setItem('modiryar.theme.v1', '\"{theme}\"');}}catch(e){{}}"
                )
                page = ctx.new_page()
                errors = []
                collect(page, errors)
                for path, name, marker in ROUTES:
                    errors.clear()
                    try:
                        audit_route(page, path, name, marker, theme, vp_name, errors)
                    except Exception as e:  # noqa: BLE001
                        bad(f"{name} [{vp_name}/{theme}]", f"استثنا: {e}")
                ctx.close()

        # ---------- فاز ۲: تعامل‌ها با دادهٔ نمونه ----------
        print("\n▶ فاز ۲ — تعامل‌های واقعی با دادهٔ نمونه")
        ctx = browser.new_context(viewport={"width": 430, "height": 940}, device_scale_factor=2,
                                 locale="fa-IR", timezone_id="Asia/Tehran")
        ctx.add_init_script(DISMISS)
        page = ctx.new_page()
        errors = []
        collect(page, errors)

        # ۲٫۱ جستجوی سراسری
        page.goto(f"{BASE}/#/tab/0", wait_until="networkidle")
        page.wait_for_timeout(1200)
        try:
            page.get_by_label("جست‌وجوی سراسری").first.click(force=True)
            page.wait_for_timeout(500)
            page.keyboard.type("رضایی")
            page.wait_for_timeout(900)
            txt = page.inner_text("body")
            if "علی رضایی" in txt or "رضایی" in txt:
                ok("جستجو", "نتیجه")
            else:
                bad("جستجوی سراسری", "برای «رضایی» نتیجه‌ای نشان نداد")
        except Exception as e:  # noqa: BLE001
            bad("جستجوی سراسری", f"باز نشد: {e}")

        # ۲٫۲ ثبت حضور و غیاب + پایداری پس از بازخوانی
        page.goto(f"{BASE}/#/tab/1", wait_until="networkidle")
        page.wait_for_timeout(1400)
        before = page.inner_text("body")
        try:
            # اولین دکمهٔ وضعیت «حاضر» را می‌زنیم
            btn = page.get_by_role("button", name="حاضر").last
            btn.click(force=True)
            page.wait_for_timeout(900)
            after = page.inner_text("body")
            if after != before:
                ok("حضور", "تغییر وضعیت")
            else:
                bad("حضور و غیاب", "با زدن «حاضر» چیزی روی صفحه تغییر نکرد")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(1600)
            after_reload = page.inner_text("body")
            if after_reload.strip() == after.strip():
                ok("حضور", "پایداری")
            else:
                bad("حضور و غیاب", "پس از بازخوانی صفحه وضعیت برنگشت (ذخیره نشد)")
        except Exception as e:  # noqa: BLE001
            bad("حضور و غیاب", f"تعامل ناموفق: {e}")

        # ۲٫۳ افزودن دانش‌آموز
        page.goto(f"{BASE}/#/People", wait_until="networkidle")
        page.wait_for_timeout(1400)
        try:
            page.get_by_label("افزودن").first.click(force=True)
            page.wait_for_timeout(800)
            ins = page.locator("input")
            ins.nth(0).fill("")
            ins.nth(0).type("آزمون ممیزی")
            if ins.count() > 2:
                ins.nth(2).fill("")
                ins.nth(2).type("09121234567")
            page.get_by_text("ذخیره", exact=True).first.click(force=True)
            page.wait_for_timeout(1200)
            if "آزمون ممیزی" in page.inner_text("body"):
                ok("دانش‌آموز", "افزودن")
            else:
                bad("دانش‌آموزان", "دانش‌آموز تازه در فهرست دیده نشد")
        except Exception as e:  # noqa: BLE001
            bad("دانش‌آموزان", f"افزودن ناموفق: {e}")

        # ۲٫۴ مالی: افزودن سند از مسیر واقعیِ کاربر
        page.goto(f"{BASE}/#/tab/3", wait_until="networkidle")
        page.wait_for_timeout(1600)
        money_before = page.inner_text("body")
        try:
            page.get_by_label("دریافت‌ها").first.click(force=True)
            page.wait_for_timeout(1300)
            page.get_by_text("خیّرین", exact=False).first.click(force=True)
            page.wait_for_timeout(1300)
            page.get_by_label("افزودن", exact=False).first.click(force=True)
            page.wait_for_timeout(1000)
            page.get_by_placeholder("تجهیز کلاس", exact=False).first.fill("")
            page.get_by_placeholder("تجهیز کلاس", exact=False).first.type("سند آزمون ممیزی")
            page.get_by_placeholder("۱٬۲۵۰٬۰۰۰", exact=False).first.fill("")
            page.get_by_placeholder("۱٬۲۵۰٬۰۰۰", exact=False).first.type("1230000")
            page.get_by_label("ثبت دریافتی").first.click(force=True)
            page.wait_for_timeout(1600)
            after = page.inner_text("body")
            if "سند آزمون ممیزی" in after and after != money_before:
                ok("مالی", "افزودن سند")
            else:
                bad("امور مالی", "سند تازه در فهرست دیده نشد")
        except Exception as e:  # noqa: BLE001
            bad("امور مالی", f"افزودن سند ناموفق: {e}")
        except Exception as e:  # noqa: BLE001
            bad("امور مالی", f"افزودن سند ناموفق: {e}")

        # ۲٫۵ شوراها: باز کردن یک شورا
        page.goto(f"{BASE}/#/Councils", wait_until="networkidle")
        page.wait_for_timeout(1300)
        try:
            page.get_by_text("شورای مدرسه").first.click(force=True)
            page.wait_for_timeout(1200)
            if "شورا" in page.inner_text("body"):
                ok("شورا", "باز شد")
            else:
                bad("شوراها", "صفحهٔ جزئیات شورا باز نشد")
        except Exception as e:  # noqa: BLE001
            bad("شوراها", f"باز نشد: {e}")

        # ۲٫۶ پیوندهای اجتماعی: کلیک باید پنجرهٔ تازه باز کند
        page.goto(f"{BASE}/#/Links", wait_until="networkidle")
        page.wait_for_timeout(1300)
        try:
            with page.context.expect_page(timeout=4000) as popup_info:
                page.get_by_text("اینستاگرام معلمانه‌ها").first.click(force=True)
            popup = popup_info.value
            url = popup.url
            popup.close()
            if "instagram.com" in url:
                ok("پیوند", url)
            else:
                bad("پیوندها", f"مقصد نادرست: {url}")
        except Exception:
            # ممکن است در همان تب باز شود؛ آدرس فعلی را بررسی می‌کنیم
            page.wait_for_timeout(1200)
            if "instagram.com" in page.url:
                ok("پیوند", page.url)
            else:
                bad("پیوندها", "با کلیک روی اینستاگرام، پنجره‌ای باز نشد")

        # ۲٫۷ تنظیمات: تغییر تم و اندازهٔ فونت
        page.goto(f"{BASE}/#/Settings", wait_until="networkidle")
        page.reload(wait_until="networkidle")   # بستن هر شیت بازِ گام قبل
        page.wait_for_timeout(1600)
        try:
            from PIL import Image
            import io as _io

            def lum(b):
                return sum(Image.open(_io.BytesIO(b)).convert("L").getdata()) / Image.open(_io.BytesIO(b)).size[0] / Image.open(_io.BytesIO(b)).size[1]

            shot1 = page.screenshot()
            # کلیک DOM تا نوار پایین/اسکرول مانع نشود
            chip = page.get_by_text("تیره", exact=True).first.locator("xpath=..")
            chip.evaluate("el => el.scrollIntoView({block: 'center'})")
            page.wait_for_timeout(300)
            chip.evaluate("el => el.click()")
            page.wait_for_timeout(1500)
            shot2 = page.screenshot()
            bg_before, bg_after = lum(shot1), lum(shot2)
            print(f"    · debug تم: lum={bg_before:.0f}→{bg_after:.0f}")
            if abs(bg_after - bg_before) > 8:
                ok("تنظیمات", "تم تیره")
            else:
                bad("تنظیمات", "با انتخاب تم تیره، پس‌زمینه تغییر نکرد")
        except Exception as e:  # noqa: BLE001
            bad("تنظیمات", f"تغییر تم ناموفق: {e}")

        # ۲٫۸ سیاست حریم خصوصی
        try:
            with page.context.expect_page(timeout=4000) as popup_info:
                page.get_by_text("سیاست حریم خصوصی").first.click(force=True)
            popup = popup_info.value
            url = popup.url
            popup.close()
            if "privacy.html" in url:
                ok("حریم خصوصی", url)
            else:
                bad("سیاست حریم خصوصی", f"مقصد نادرست: {url}")
        except Exception as e:  # noqa: BLE001
            bad("سیاست حریم خصوصی", f"باز نشد: {e}")

        ctx.close()

        # ---------- فاز ۳: حالت دادهٔ خالی (بعد از پاک‌کردن نمونه) ----------
        print("\n▶ فاز ۳ — حالت دادهٔ خالی")
        ctx = browser.new_context(viewport={"width": 430, "height": 940}, locale="fa-IR")
        ctx.add_init_script(DISMISS)
        page = ctx.new_page()
        errors = []
        collect(page, errors)
        # از مسیر تنظیمات داده‌های نمونه را پاک می‌کنیم
        page.goto(f"{BASE}/#/Settings", wait_until="networkidle")
        page.wait_for_timeout(1600)
        try:
            page.get_by_text("پاک کردن داده‌های نمونه").first.click(force=True)
            page.wait_for_timeout(700)
            page.get_by_text("پاک", exact=False).last.click(force=True)
            page.wait_for_timeout(1600)
            for path, name in [("#/People", "دانش‌آموزان"), ("#/Meetings", "جلسات"), ("#/tab/1", "امور آموزشی")]:
                page.goto(f"{BASE}/{path}", wait_until="networkidle")
                page.wait_for_timeout(1400)
                body = page.inner_text("body")
                if len(body.strip()) < 30:
                    bad(f"دادهٔ خالی — {name}", "صفحه خالی/سفید شد")
                else:
                    ok(f"دادهٔ خالی — {name}", "رندر")
            errs = [e for e in errors if e[1] == "error"]
            for kind, _l, txt in errs[:3]:
                bad("دادهٔ خالی", f"{kind}: {txt[:150]}")
        except Exception as e:  # noqa: BLE001
            bad("حالت دادهٔ خالی", f"اجرا نشد: {e}")

        # ---------- فاز ۴: آفلاین / PWA ----------
        print("\n▶ فاز ۴ — آفلاین (Service Worker)")
        page.goto(f"{BASE}/", wait_until="networkidle")
        page.wait_for_timeout(3000)
        has_sw = page.evaluate("() => !!navigator.serviceWorker.controller || navigator.serviceWorker.getRegistrations().then(r => r.length > 0)")
        try:
            sw = page.evaluate("async () => (await navigator.serviceWorker.getRegistrations()).length")
        except Exception:  # noqa: BLE001
            sw = 0
        if sw:
            ok("PWA", f"{sw} registration")
        else:
            bad("PWA", "سرویس‌ورکر ثبت نشد")
        ctx.set_offline(True)
        try:
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(2500)
            if len(page.inner_text("body").strip()) > 40:
                ok("آفلاین", "رندر شد")
            else:
                bad("آفلاین", "در حالت آفلاین صفحه خالی ماند")
        except Exception as e:  # noqa: BLE001
            bad("آفلاین", f"بازخوانی آفلاین ناموفق: {e}")
        ctx.set_offline(False)
        ctx.close()
        browser.close()

    # ---------- گزارش ----------
    total = checks[0] + len(issues)
    print("\n" + "=" * 60)
    print(f"سنجه‌ها: {total} · موفق: {checks[0]} · ایراد: {len(issues)}")
    if issues:
        print("\nفهرست ایرادها:")
        for sev, where, msg in issues:
            print(f"  • [{sev}] {where} — {msg}")
    lines = ["# گزارش ممیزی مدیریار (وب)", "", f"- سنجه‌ها: {total}", f"- موفق: {checks[0]}",
             f"- ایراد: {len(issues)}", ""]
    if issues:
        lines.append("## ایرادها")
        for sev, where, msg in issues:
            lines.append(f"- **[{sev}] {where}** — {msg}")
    else:
        lines.append("هیچ ایرادی پیدا نشد.")
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\nگزارش: {REPORT}")
    return 0 if not issues else 1


if __name__ == "__main__":
    sys.exit(main())
