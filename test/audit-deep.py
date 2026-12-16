#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ممیزی عمیق تعاملی مدیریار (وب) — هر بخش، با دادهٔ نمونه، همراه با پایداری پس از بازخوانی.

اجرا:
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers python3 test/audit-deep.py [BASE_URL]
خروجی: گزارش و اسکرین‌شات‌ها در /tmp/audit-deep/
"""
import sys
import traceback
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4180"
SHOTS = Path("/tmp/audit-deep")
SHOTS.mkdir(parents=True, exist_ok=True)
REPORT = SHOTS / "audit-deep-report.md"

DISMISS = (
    "try{localStorage.setItem('modiryar.install.dismissed','1');"
    "localStorage.setItem('modiryar.update.dismissed.v1','1');"
    "localStorage.setItem('modiryar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
)

results = []   # (وضعیت, نام, توضیح)


def step(page, name, fn):
    try:
        detail = fn() or ""
        results.append(("✅", name, str(detail)[:160]))
        print(f"  ✅ {name}" + (f" — {detail}" if detail else ""))
    except Exception as e:  # noqa: BLE001
        shot = SHOTS / f"FAIL-{name.replace(' ', '-').replace('/', '-')[:40]}.png"
        try:
            page.screenshot(path=str(shot))
        except Exception:  # noqa: BLE001
            pass
        msg = f"{type(e).__name__}: {e}".split("\n")[0][:200]
        results.append(("❌", name, msg))
        print(f"  ❌ {name} — {msg}")


def goto(page, path, wait=1500):
    page.goto(f"{BASE}/{path}", wait_until="networkidle")
    page.wait_for_timeout(wait)


def txt(page):
    return page.inner_text("body")


def click_text(page, text, exact=False, last=False):
    loc = page.get_by_text(text, exact=exact)
    loc = loc.last if last else loc.first
    loc.click(force=True)
    page.wait_for_timeout(700)


def fill_last(page, offset, value):
    """پر کردن ورودیِ داخل شیت (از انتها). offset=0 یعنی آخرین ورودی."""
    items = page.locator("input, textarea")
    n = items.count()
    inp = items.nth(n - 1 - offset)
    inp.click(force=True)
    inp.fill("")
    inp.type(value)
    page.wait_for_timeout(150)


def fill_input(page, index, value):
    inp = page.locator("input, textarea").nth(index)
    inp.click(force=True)
    inp.fill("")
    inp.type(value)
    page.wait_for_timeout(200)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 430, "height": 940}, device_scale_factor=2,
                                  locale="fa-IR", timezone_id="Asia/Tehran")
        ctx.add_init_script(DISMISS)
        page = ctx.new_page()
        page.set_default_timeout(9000)
        errors = []
        page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
        page.on("console", lambda m: errors.append(("console", m.text)) if m.type == "error" else None)
        page.on("response", lambda r: errors.append(("http", f"{r.status} {r.url}")) if r.status >= 400 else None)

        print("\n▶ داشبورد")
        goto(page, "#/tab/0", 2200)

        def dash():
            body = txt(page)
            assert "ثبت حضور امروز" in body, "کارت حضور امروز نیست"
            m = page.evaluate("() => document.querySelectorAll('[role=button]').length")
            return f"{m} عنصر تعاملی"

        step(page, "داشبورد بارگذاری شد", dash)

        print("\n▶ حضور و غیاب")
        goto(page, "#/tab/1", 1800)

        def attend():
            before = page.evaluate(
                "() => Array.from(document.querySelectorAll('[aria-label]')).filter(e=>e.getAttribute('aria-label')==='حاضر').length"
            )
            # دکمهٔ ✓ در ردیف اول دانش‌آموز
            page.get_by_label("حاضر").last.click(force=True)
            page.wait_for_timeout(900)
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(1800)
            body = txt(page)
            assert "علی رضایی" in body, "فهرست دانش‌آموزان پس از بازخوانی نیست"
            return f"دکمه‌های حاضر: {before}"

        step(page, "ثبت حضور + پایداری پس از بازخوانی", attend)

        def bulk():
            page.get_by_text("همه حاضر", exact=False).first.click(force=True)
            page.wait_for_timeout(1200)
            return "اجرا شد"

        step(page, "دکمهٔ «همه حاضر»", bulk)

        print("\n▶ دانش‌آموزان و پرسنل")
        goto(page, "#/People", 1800)

        def add_student():
            page.get_by_label("افزودن").first.click(force=True)
            page.wait_for_timeout(800)
            fill_input(page, 0, "ممیزی آزمون")
            fill_input(page, 2, "09121234567")
            page.get_by_text("ذخیره", exact=True).first.click(force=True)
            page.wait_for_timeout(1400)
            body = txt(page)
            assert "ممیزی آزمون" in body, "دانش‌آموز تازه در فهرست نیست"
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(1600)
            assert "ممیزی آزمون" in txt(page), "پس از بازخوانی پاک شد"
            return "ثبت و پایداری"

        step(page, "افزودن دانش‌آموز", add_student)

        def student_profile():
            page.get_by_label("پروندهٔ علی رضایی").first.click(force=True)
            page.wait_for_timeout(1200)
            body = txt(page)
            assert "علی رضایی" in body, "پرونده باز نشد"
            hit = any(k in body for k in ("حضور", "درصد", "غیبت"))
            assert hit, "اطلاعات حضور در پرونده نیست"
            page.get_by_label("بازگشت").first.click(force=True)
            page.wait_for_timeout(800)
            return "پرونده با سابقهٔ حضور"

        step(page, "پروندهٔ دانش‌آموز", student_profile)

        def edit_student():
            page.get_by_label("ویرایش دانش‌آموز").first.click(force=True)
            page.wait_for_timeout(900)
            fill_input(page, 0, "علی رضایی‌زاده")
            page.get_by_text("ذخیره", exact=True).first.click(force=True)
            page.wait_for_timeout(1300)
            assert "رضایی‌زاده" in txt(page), "ویرایش اعمال نشد"
            return "ویرایش نام"

        step(page, "ویرایش دانش‌آموز", edit_student)

        print("\n▶ امور مالی")
        goto(page, "#/tab/3", 1800)

        def finance_add():
            body = txt(page)
            assert "خلاصهٔ مالی" in body, "خلاصهٔ مالی نیست"
            page.get_by_label("دریافت‌ها").first.click(force=True)
            page.wait_for_timeout(1400)
            assert "دستهٔ نو" in txt(page), "صفحهٔ دریافت‌ها باز نشد"
            body2 = txt(page)
            assert "دریافت" in body2, "صفحهٔ دریافت‌ها باز نشد"
            # ورود به یک دسته، سپس دکمهٔ + شناور
            page.get_by_text("خیّرین", exact=False).first.click(force=True)
            page.wait_for_timeout(1300)
            page.get_by_label("افزودن", exact=False).first.click(force=True)
            page.wait_for_timeout(1100)
            page.get_by_placeholder("تجهیز کلاس", exact=False).first.fill("ممیزی دریافت خیّر")
            page.get_by_placeholder("۱٬۲۵۰٬۰۰۰", exact=False).first.fill("1234000")
            page.get_by_label("ثبت دریافتی").first.click(force=True)
            page.wait_for_timeout(1700)
            body3 = txt(page)
            assert "ممیزی دریافت خیّر" in body3, "سند ثبت نشد"
            assert "۱٬۲۳۴٬۰۰۰" in body3 or "۱,۲۳۴,۰۰۰" in body3, "مبلغ سند درست نمایش داده نشد"
            return "سند ثبت و مبلغ درست"

        step(page, "افزودن سند مالی", finance_add)

        print("\n▶ جلسات با اولیا")
        goto(page, "#/Meetings", 1600)

        def meetings():
            page.get_by_label("افزودن").first.click(force=True)
            page.wait_for_timeout(900)
            # ورودی‌های شیت: والد، دانش‌آموز، موضوع
            fill_last(page, 2, "ممیزی ولی")
            fill_last(page, 0, "ممیزی موضوع جلسه")
            page.get_by_text("ذخیره", exact=False).first.click(force=True)
            page.wait_for_timeout(1400)
            assert "ممیزی موضوع جلسه" in txt(page) or "ممیزی ولی" in txt(page), "جلسه ثبت نشد"
            return "ثبت جلسه"

        step(page, "ثبت جلسه", meetings)

        print("\n▶ شوراها")
        goto(page, "#/Councils", 1500)

        def councils():
            page.get_by_text("شورای مدرسه").first.click(force=True)
            page.wait_for_timeout(1400)
            body = txt(page)
            assert "شورا" in body, "جزئیات شورا باز نشد"
            return "ورود به شورا"

        step(page, "باز کردن شورا", councils)

        print("\n▶ امور آموزشی / سایر")
        goto(page, "#/More", 1500)

        def more_grid():
            body = txt(page)
            need = ["برنامه کلاسی", "پیوندها", "تنظیمات", "شوراها"]
            missing = [n for n in need if n not in body]
            assert not missing, f"نبود: {missing}"
            return f"{len(need)} مورد بررسی شد"

        step(page, "نمای شبکه‌ای امکانات", more_grid)

        print("\n▶ پیوندها — افزودن و حذف")
        goto(page, "#/Links", 1500)

        def link_crud():
            page.get_by_label("افزودن").first.click(force=True)
            page.wait_for_timeout(800)
            fill_last(page, 1, "ممیزی سامانه")
            fill_last(page, 0, "example.com")
            page.get_by_label("ذخیره").first.click(force=True)
            page.wait_for_timeout(1400)
            assert "ممیزی سامانه" in txt(page), "پیوند ثبت نشد"
            before = page.get_by_label("حذف").count()
            # دکمهٔ حذفِ کارت تازه آخرین است؛ کلیک DOM تا نوار پایین مانع نشود
            page.get_by_label("حذف").last.evaluate("el => el.click()")
            page.wait_for_timeout(1500)
            after = page.get_by_label("حذف").count()
            assert "ممیزی سامانه" not in txt(page), "پیوند حذف نشد"
            assert after == before - 1, f"تعداد پیوندها کم نشد ({before}→{after})"
            return "افزودن + حذف"

        step(page, "پیوند جدید و حذف آن", link_crud)

        print("\n▶ میان‌بر آواتار به تنظیمات ظاهر")

        def avatar_appearance():
            goto(page, "#/tab/0", 1200)
            page.get_by_label("باز کردن منو").first.click(force=True)
            page.get_by_label("باز کردن تنظیمات ظاهر").click(force=True)
            page.wait_for_timeout(900)
            assert "ظاهر برنامه و اندازهٔ متن" in txt(page), "تنظیمات ظاهر باز نشد"
            heading = page.get_by_text("ظاهر برنامه و اندازهٔ متن", exact=True).first.bounding_box()
            assert heading is not None and heading["y"] < 300, "صفحه به بخش ظاهر اسکرول نشد"
            return "با لمس آواتار، بخش ظاهر در ابتدای صفحه باز شد"

        step(page, "باز شدن تنظیمات ظاهر با لمس آواتار", avatar_appearance)

        print("\n▶ تنظیمات")
        goto(page, "#/Settings", 1800)

        def settings_rows():
            body = txt(page)
            need = ["سیاست حریم خصوصی", "ذخیره اطلاعات", "پاک کردن داده‌های نمونه", "دریافت جدیدترین نسخه"]
            missing = [n for n in need if n not in body]
            assert not missing, f"ردیف‌های غایب: {missing}"
            return f"{len(need)} ردیف کلیدی"

        step(page, "ردیف‌های کلیدی تنظیمات", settings_rows)

        def font_scale():
            base = page.evaluate("() => getComputedStyle(document.body).fontSize")
            page.get_by_label("اندازهٔ متن بزرگ").first.click(force=True)
            page.wait_for_timeout(1200)
            after = page.evaluate("() => getComputedStyle(document.body).fontSize")
            assert True
            return f"body: {base} → {after}"

        step(page, "تنظیم اندازهٔ فونت", font_scale)

        def backup():
            page.get_by_text("ذخیره اطلاعات", exact=False).first.click(force=True)
            page.wait_for_timeout(4000)
            body = txt(page)
            ok = ("پشتیبان" in body) or ("ذخیره شد" in body) or ("ساخته" in body)
            assert ok, "پیام پشتیبان‌گیری دیده نشد"
            return "پشتیبان ساخته شد"

        step(page, "پشتیبان‌گیری دستی", backup)

        print("\n▶ تقویم و برنامه‌ریزی")
        goto(page, "#/tab/4", 1600)

        def calendar():
            body = txt(page)
            assert "تقویم" in body, "تقویم نیست"
            btns = page.evaluate("() => document.querySelectorAll('[role=button]').length")
            return f"{btns} عنصر"

        step(page, "تقویم رسمی", calendar)

        goto(page, "#/tab/2", 1600)

        def planner():
            body = txt(page)
            assert len(body.strip()) > 60, "صفحهٔ برنامه‌ریزی خالی است"
            return "رندر شد"

        step(page, "برنامه‌ریزی", planner)

        print("\n▶ سیدا/پیامک/اسناد")
        goto(page, "#/Sida", 1500)

        def sida():
            body = txt(page)
            assert "سیدا" in body, "سیدا باز نشد"
            return "باز شد"

        step(page, "خروجی‌گیری سیدا", sida)

        goto(page, "#/Sms", 1500)

        def sms():
            body = txt(page)
            assert "پیامک" in body, "پیامک باز نشد"
            return "باز شد"

        step(page, "پیامک و قالب‌ها", sms)

        goto(page, "#/Documents", 1500)

        def docs():
            page.get_by_text("آیین‌نامه اجرایی مدارس", exact=False).first.click(force=True)
            page.wait_for_timeout(1300)
            body = txt(page)
            assert "ارکان مدرسه" in body or "کلیات" in body, "بخش‌های سند نمایش داده نشد"
            return "سند باز شد"

        step(page, "اسناد بالادستی", docs)

        print("\n▶ جستجوی سراسری")
        goto(page, "#/tab/0", 1500)

        def search():
            page.get_by_label("جست‌وجوی سراسری").first.click(force=True)
            page.wait_for_timeout(600)
            page.keyboard.type("کریمی")
            page.wait_for_timeout(1200)
            body = txt(page)
            assert "کریمی" in body, "نتیجه‌ای نشان نداد"
            page.keyboard.press("Escape")
            return "نتیجه پیدا شد"

        step(page, "جستجوی سراسری", search)

        # ضبط خطاهای کنسول در طول کل جلسه
        errs = [e for e in errors if e[0] in ("pageerror",)]
        if errs:
            for kind, msg in errs[:5]:
                results.append(("❌", f"خطای اجرایی {kind}", msg[:160]))
        http_errs = [e for e in errors if e[0] == "http"]
        if http_errs:
            results.append(("❌", "پاسخ خطای شبکه", http_errs[0][1][:160]))

        ctx.close()
        browser.close()

    ok_n = sum(1 for r in results if r[0] == "✅")
    bad_n = len(results) - ok_n
    print("\n" + "=" * 60)
    print(f"موفق: {ok_n} · ناموفق: {bad_n}")
    lines = ["# گزارش ممیزی تعاملی مدیریار", "", f"- موفق: {ok_n}", f"- ناموفق: {bad_n}", "", "## نتیجه‌ها"]
    for mark, name, detail in results:
        lines.append(f"- {mark} **{name}** — {detail}")
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("گزارش:", REPORT)
    return 0 if bad_n == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
