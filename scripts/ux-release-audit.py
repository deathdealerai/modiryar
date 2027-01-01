#!/usr/bin/env python3
"""1.3.13 release gates on actual web exports; no production accounts or school files.
python scripts/ux-release-audit.py --site path/to/export --variant candidate --out results [--groups font assets matrix flows]
The control variant targets the unmodified 1.3.12 web ZIP. Do not serve on a production origin.
"""

import argparse, base64, copy, hashlib, io, json, re, runpy, socket, threading, time
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parent
kit = runpy.run_path(str(root / "glass-audit.py"))
kv = runpy.run_path(str(root / "roster-audit.py"))
DATE = kv["DATE"]
DATA = kit["DATA"]
SCHOOL = "دبیرستان سپیدار"
RETRY = "تلاش دوباره"
DAY = "1405-09-18"
SEG = ["حضور و غیاب", "دانش‌آموزان", "پرسنل مدرسه", "برنامه کلاسی", "برنامه امتحانی"]
RX = re.compile(r"/Ionicons[^/]*\.ttf(?:\?|$)", re.I)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128
    hold_font = None
    feed_delay = 0
    offline = False


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.server.offline:
            try:
                self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            self.close_connection = True
            return
        if RX.search(self.path) and self.server.hold_font is not None:
            self.server.hold_font.wait(14)
        if self.path == "/version.json" and self.server.feed_delay:
            time.sleep(self.server.feed_delay)
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        if self.path == "/sw.js":
            self.send_header("Service-Worker-Allowed", "/")
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def lab(browser, theme="light", scale="normal", width=375, sw=False, js=True):
    c = browser.new_context(
        viewport={"width": width, "height": 812},
        locale="fa-IR",
        timezone_id="Asia/Tehran",
        device_scale_factor=1,
        has_touch=width < 700,
        color_scheme=theme,
        reduced_motion="reduce",
        java_script_enabled=js,
        service_workers="allow" if sw else "block",
    )
    p = c.new_page()
    p.set_default_timeout(6500)
    # Do not send generated names or diagnostic data outside localhost.
    c.route(re.compile(r"^https?://(?!127\.0\.0\.1:)"), lambda route: route.abort())
    if js:
        p.clock.set_fixed_time(DATE)
        p.goto(base + "/privacy.html")
        d = copy.deepcopy(DATA)
        d["modiryar.theme.v1"] = theme
        d["modiryar.fontScale.v1"] = scale
        p.evaluate(kit["SEED"], {"data": d, "mode": theme})
    return c, p


def txt(p, s):
    return p.get_by_text(s, exact=True).first


def label(p, s):
    return p.get_by_label(s, exact=True).first


def nav(p, route, marker):
    p.goto(base + "/#/" + route, wait_until="load")
    txt(p, marker).wait_for()


def read(p):
    return p.evaluate(kv["READ"], list(DATA))


def digest(d):
    return hashlib.sha256(
        json.dumps(d, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


def save(tag, res):
    (dest / (tag + ".json")).write_text(
        json.dumps(res, ensure_ascii=False, indent=2) + "\n"
    )
    print("PASS", tag, flush=True)


def font(br, srv):
    result = {}
    for mode in ("healthy", "failed", "delayed"):
        c, p = lab(br)
        before = digest(read(p))
        seen = []
        p.on("request", lambda q: seen.append(q.url) if RX.search(q.url) else None)
        if mode == "failed":
            c.route(RX, lambda q: q.abort("failed"))
        if mode == "delayed":
            srv.hold_font = threading.Event()
        try:
            start = time.monotonic()
            p.goto(base + "/#/tab/0", wait_until="domcontentloaded")
            field = txt(p, SCHOOL)
            btn = p.get_by_role("button", name=RETRY, exact=True)
            expected = field if mode == "healthy" else btn
            left = max(1, int(1000 * (8 - (time.monotonic() - start))))
            try:
                expected.wait_for(timeout=left)
                visible = True
            except Exception:
                visible = False
            t = round(time.monotonic() - start, 3)
            r = {
                "observed_s": t,
                "font_requested": bool(seen),
                "dashboard": field.is_visible(),
                "retry": btn.is_visible(),
                "font_mode": mode,
            }
            assert seen
            if mode == "healthy":
                assert visible and t < 8 and not r["retry"]
            elif candidate:
                assert visible and t < 8 and not r["dashboard"], r
                r["message"] = p.locator("body").inner_text().strip()
                assert not btn.locator("svg,img").count()
                session = c.new_cdp_session(p)
                (dest / ("font-" + mode + ".png")).write_bytes(
                    base64.b64decode(
                        session.send("Page.captureScreenshot", {"format": "png"})[
                            "data"
                        ]
                    )
                )
                session.detach()
                if mode == "failed":
                    c.unroute(RX)
                    btn.click()
                else:
                    srv.hold_font.set()
                field.wait_for(timeout=10000)
                r["recovered_by"] = (
                    "retry" if mode == "failed" else "late font, no reload"
                )
            else:
                assert not visible and not field.is_visible()
                if mode == "failed":
                    c.unroute(RX)
                    p.reload(wait_until="load")
                else:
                    srv.hold_font.set()
                field.wait_for(timeout=14000)
            r["fixture_after"] = digest(read(p))
            assert before == r["fixture_after"]
            result[mode] = r
        finally:
            if srv.hold_font:
                srv.hold_font.set()
                srv.hold_font = None
            c.close()
    save("font", result)


def boundary(br, srv):
    c, p = lab(br)
    before = digest(read(p))
    pat = re.compile(r"/About-[^/]+\.js")
    failed = []

    def fault(route):
        failed.append(route.request.url)
        route.abort("failed")

    c.route(pat, fault)
    p.goto(base + "/#/About")
    txt(p, "نمایش این صفحه ممکن نشد").wait_for()
    body = p.locator("body").inner_text()
    assert failed and "بازگشت به داشبورد" not in body and "Loading chunk" not in body
    p.get_by_role("button", name="نمایش جزئیات فنی").click()
    txt(p, "گزارش خطا روی این دستگاه ذخیره شد.").wait_for()
    report = p.evaluate(kv["READ"], ["modiryar.crashlog.v1"])["modiryar.crashlog.v1"]
    assert report and report[-1]["message"]
    assert report[-1]["message"][:90] in p.locator("body").inner_text()
    c.unroute(pat)
    p.get_by_role("button", name=RETRY, exact=True).click()
    txt(p, "راه‌های ارتباطی").wait_for()
    assert before == digest(read(p))
    c.close()
    save(
        "boundary",
        {
            "fault": "About lazy route chunk unavailable",
            "technical_details_hidden_then_revealed": True,
            "retry_returns_to": "About",
            "fake_dashboard_action": False,
            "unchanged_fixture": True,
        },
    )


def wait_paint(p):
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(100)


def matrix(br, srv):
    result = []
    for mode in ["light", "dark"]:
        for width in [375, 1280]:
            for scale in ["normal", "large"]:
                c, p = lab(br, mode, scale, width)
                m = {"theme": mode, "width": width, "font_scale": scale, "labels": {}}
                for route, marker, labels in [
                    ("tab/0", SCHOOL, [SCHOOL]),
                    ("People", "آوا نمونه", ["آوا نمونه", "بدون شماره"]),
                    ("tab/1", "آوا نمونه", ["حاضر"]),
                ]:
                    nav(p, route, marker)
                    wait_paint(p)
                    p.wait_for_timeout(450)
                    geo_doc = p.evaluate(
                        "[document.documentElement.lang,document.documentElement.dir,document.documentElement.scrollWidth-innerWidth]"
                    )
                    m.setdefault("document", {})[route] = geo_doc
                    assert geo_doc[:2] == ["fa", ""] and (
                        not candidate or geo_doc[2] <= 1
                    ), (route, mode, width, scale, geo_doc)
                    for name in labels:
                        e = txt(p, name)
                        e.scroll_into_view_if_needed()
                        info = e.evaluate(kit["STYLE"])
                        assert info, (route, name)
                        box = e.bounding_box()
                        assert e.evaluate(
                            """e=>{const b=e.getBoundingClientRect(),x=b.x+b.width*.5,y=b.y+b.height*.5,n=document.elementFromPoint(x,y);return !!n&&(e===n||n.contains(e)||e.contains(n))}"""
                        ), (route, name, box)
                        old = e.evaluate(
                            "e=>{const v=e.style.visibility;e.style.visibility='hidden';return v}"
                        )
                        try:
                            im = Image.open(
                                io.BytesIO(p.screenshot(animations="disabled"))
                            ).convert("RGB")
                        finally:
                            e.evaluate("(e,v)=>e.style.visibility=v", old)
                        lum = kit["lum"]
                        ink = lum(
                            [int(n) for n in re.findall(r"\d+", info["text"])[:3]]
                        )
                        rat = []
                        for u in [0.15, 0.5, 0.85]:
                            bg = lum(
                                im.getpixel(
                                    (
                                        int(box["x"] + box["width"] * u),
                                        int(box["y"] + box["height"] * 0.5),
                                    )
                                )
                            )
                            rat.append((max(ink, bg) + 0.05) / (min(ink, bg) + 0.05))
                        m["labels"][route + " " + name] = round(min(rat), 3)
                        assert not candidate or min(rat) >= 4.5, (m, name, rat)
                    if route == "tab/0":
                        assert (
                            label(p, "داشبورد").bounding_box()["x"]
                            > label(p, "تقویم").bounding_box()["x"]
                        )
                widths = []
                for name in SEG:
                    cell = label(p, name)
                    text = cell.get_by_text(name, exact=True)
                    geo = text.evaluate(
                        """e=>{const b=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const lines=[...range.getClientRects()].filter(x=>x.width>1);return {cut:e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2||lines.some(x=>x.left<b.left-1||x.right>b.right+1||x.bottom>b.bottom+2),lines:new Set(lines.map(x=>Math.round(x.top))).size,width:Math.round(b.width)}}"""
                    )
                    widths.append([name, geo])
                    if candidate:
                        assert not geo["cut"] and geo["lines"] <= 2, (m, name, geo)
                        cell.click()
                        expect(cell).to_have_attribute("aria-selected", "true")
                        indicator = p.get_by_test_id("segment-indicator")
                        b1 = cell.bounding_box()
                        b2 = indicator.bounding_box()
                        delta = abs(
                            b1["x"] + b1["width"] / 2 - b2["x"] - b2["width"] / 2
                        )
                        assert delta < 2, (name, delta)
                        geo["indicator_center_delta"] = round(delta, 2)
                if candidate:
                    p.get_by_placeholder("جستجوی درس، کلاس یا نوع آزمون").wait_for()
                    label(p, SEG[0]).click()
                    label(p, "روز قبل").click()
                    assert label(p, "رفتن به امروز").inner_text() != "امروز"
                    label(p, "روز بعد").click()
                    expect(label(p, "رفتن به امروز")).to_have_text("امروز")
                    assert label(p, "ثبت غیبت با صدا").is_visible()
                    m["exams_and_day_controls"] = True
                m["segments"] = widths
                if width == 375 and scale == "large":
                    p.screenshot(path=str(dest / ("education-" + mode + ".png")))
                result.append(m)
                c.close()
    save("matrix", result)


def flows(br, srv):
    c, p = lab(br)
    nav(p, "People", "آوا نمونه")
    btn = label(p, "افزودن")
    n = 0
    while n < 120 and not btn.evaluate("e=>e===document.activeElement"):
        p.keyboard.press("Tab")
        n += 1
    assert btn.evaluate("e=>e===document.activeElement")
    outline = btn.evaluate("e=>parseFloat(getComputedStyle(e).outlineWidth)")
    assert outline >= 2
    p.keyboard.press("Enter")
    dlg = p.get_by_role("dialog").last
    field = label(dlg, kv["NAME"])
    field.wait_for()
    p.wait_for_timeout(330)
    for _ in range(12):
        p.keyboard.press("Tab")
        assert p.evaluate(
            "!!document.activeElement?.closest('[role=dialog],[aria-modal=true]')"
        )
    p.keyboard.press("Escape")
    expect(p.get_by_role("dialog")).to_have_count(0)
    assert btn.evaluate("e=>e===document.activeElement"), "focus did not return"
    # Three numeral sets through real kit inputs. Preserve leading zeros, do not convert actual names or links.
    for i, (phone, nid) in enumerate(
        [
            ("۰۹۱۲۰۰۰۰۰۰۱", "۰۰۱۲۳۴۵۶۷۸"),
            ("٠٩١٢٠٠٠٠٠٠١", "٠٠١٢٣٤٥٦٧٨"),
            ("09120000001", "0012345678"),
        ]
    ):
        btn.click()
        dlg = p.get_by_role("dialog").last
        label(dlg, kv["NAME"]).fill("آزمون رقم " + str(i))
        label(dlg, "شماره تماس اولیا").fill(phone)
        label(dlg, "کد ملی (اختیاری)").fill(nid)
        label(dlg, "ذخیره").click()
        expect(p.get_by_role("dialog")).to_have_count(0)
    p.wait_for_timeout(600)
    p.reload()
    txt(p, "آوا نمونه").wait_for()
    rows = [
        s
        for s in read(p)["modiryar.v3.classes"][0]["students"]
        if s["name"].startswith("آزمون رقم")
    ]
    assert len(rows) == 3 and all(
        s["parentPhone"] == "09120000001" and s["nationalId"] == "0012345678"
        for s in rows
    )
    # Only synthetic documents; do not import/commit them, use the real file chooser and preview.
    with p.expect_file_chooser() as chooser:
        label(p, "وارد کردن اطلاعات").click()
    chooser.value.set_files(
        {
            "name": "empty.csv",
            "mimeType": "text/csv",
            "buffer": "\ufeffنام,نام خانوادگی\n".encode(),
        }
    )
    label(p, "انتخاب فایل دیگر").wait_for()
    with p.expect_file_chooser() as chooser:
        label(p, "انتخاب فایل دیگر").click()
    chooser.value.set_files(
        {
            "name": "ok.csv",
            "mimeType": "text/csv",
            "buffer": "\ufeffنام,نام خانوادگی\nآوا,آزمایشی\nرها,آزمایشی\n".encode(),
        }
    )
    msg = p.get_by_text("دانش‌آموز شناسایی شد", exact=False).first
    msg.wait_for()
    preview = msg.inner_text()
    assert "۲" in preview
    c.close()
    save(
        "forms",
        {
            "tabs_to_FAB": n,
            "outline_px": outline,
            "Enter_opens": True,
            "focus_trap_tabs": 12,
            "Escape_returns_to_FAB": True,
            "three_numeral_sets_persist_as_ASCII": True,
            "CSV_error_and_retry_preview": preview,
        },
    )
    # A slow background version request must not stop attendance. Observe actual abort on this same origin.
    srv.feed_delay = 8
    c, p = lab(br)
    events = {}
    p.on(
        "request",
        lambda q: (
            events.update(start=time.monotonic())
            if q.url.endswith("/version.json")
            else None
        ),
    )
    p.on(
        "requestfailed",
        lambda q: (
            events.update(aborted=time.monotonic())
            if q.url.endswith("/version.json")
            else None
        ),
    )
    nav(p, "tab/1", "آوا نمونه")
    p.wait_for_timeout(3300)
    label(p, "حاضر — رها نمونه").click()
    expect(txt(p, "حاضر").locator("../..").get_by_text("۲", exact=True)).to_be_visible()
    p.wait_for_timeout(6500)
    assert "aborted" in events and "start" in events
    assert read(p)["modiryar.v3.attendance"][DAY]["a"]["s1"] == "present"
    delay = round(events["aborted"] - events["start"], 2)
    assert 4 < delay < 8
    c.close()
    srv.feed_delay = 0
    c, p = lab(br, sw=True)
    nav(p, "tab/1", "آوا نمونه")
    p.evaluate("()=>navigator.serviceWorker.ready.then(()=>true)")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    srv.offline = True
    c.set_offline(True)
    label(p, "حاضر — رها نمونه").click()
    expect(txt(p, "حاضر").locator("../..").get_by_text("۲", exact=True)).to_be_visible()
    p.wait_for_timeout(650)
    res = p.reload()
    txt(p, "آوا نمونه").wait_for()
    assert (
        not p.evaluate("navigator.onLine")
        and res.from_service_worker
        and read(p)["modiryar.v3.attendance"][DAY]["a"]["s1"] == "present"
    )
    c.close()
    srv.offline = False
    save(
        "attendance",
        {
            "feed_response_delay_s": 8,
            "actual_abort_s": delay,
            "local_mark_during_delay": True,
            "warm_offline_mark_after_reload": "present",
            "served_by_SW": True,
        },
    )


def feedback(br, srv):
    c, p = lab(br)
    nav(p, "tab/1", "آوا نمونه")
    label(p, "حاضر — رها نمونه").click()
    expect(txt(p, "حاضر").locator("../..").get_by_text("۲", exact=True)).to_be_visible()
    assert not p.get_by_text(re.compile("کل .* ثبت شد")).count()
    label(p, "همه غایب").click()
    p.get_by_text(re.compile("غیبت کل .* ثبت شد")).wait_for()
    p.wait_for_timeout(650)
    assert set(read(p)["modiryar.v3.attendance"][DAY]["a"].values()) == {"absent"}
    nav(p, "People", "آوا نمونه")
    before = read(p)
    victim = before["modiryar.v3.classes"][0]["students"][0]["id"]
    label(p, "حذف دانش‌آموز").click()
    txt(p, "دانش‌آموز حذف شد").wait_for()
    p.wait_for_timeout(600)
    assert victim not in [
        q["id"] for q in read(p)["modiryar.v3.classes"][0]["students"]
    ]
    label(p, "بازگرداندن").click()
    p.wait_for_timeout(650)
    p.reload()
    txt(p, "آوا نمونه").wait_for()
    assert read(p)["modiryar.v3.classes"] == before["modiryar.v3.classes"]
    c.close()
    c, p = lab(br)
    nav(p, "tab/1", "آوا نمونه")
    p.evaluate(
        "()=>{window.SpeechRecognition=class {start(){window.__speech=this}stop(){this.onend?.()}}}"
    )
    label(p, "ثبت غیبت با صدا").click()
    dlg = p.get_by_role("dialog").last
    seen = {}
    for code, marker in [
        ("not-allowed", "اجازهٔ میکروفن داده نشد"),
        ("speech-timeout", "زمان انتظار سرویس گفتار تمام شد"),
        ("network", "ارتباط با سرویس گفتار برقرار نشد"),
        ("other", "تشخیص گفتار با خطا مواجه شد"),
        ("offline", "مرورگر آفلاین است"),
    ]:
        if code == "offline":
            c.set_offline(True)
        label(dlg, "شروع شنیدن نام").click()
        txt(dlg, "در انتظار شروع میکروفن · لغو").wait_for()
        p.evaluate("window.__speech.onstart()")
        txt(dlg, "در حال شنیدن (برای توقف بزنید)").wait_for()
        p.evaluate(
            "code=>{__speech.onerror({error:code});__speech.onend()}",
            "network" if code == "offline" else code,
        )
        seen[code] = dlg.get_by_text(re.compile(marker)).inner_text()
        assert not dlg.get_by_text(re.compile("چیزی شنیده نشد")).count()
        c.set_offline(False)
    c.close()
    save(
        "feedback",
        {
            "individual": "counter only",
            "bulk": "snackbar and all absent in storage",
            "delete_undo": "restored original ordered student records after reload",
            "speech_API_callbacks_simulated": seen,
            "actual_microphone": False,
        },
    )


def persistence(br, srv):
    c, p = lab(br)
    nav(p, "tab/1", "آوا نمونه")
    before = read(p)["modiryar.v3.attendance"]
    p.evaluate(
        """()=>{const key='modiryar.v3.attendance',put=IDBObjectStore.prototype.put,set=Storage.prototype.setItem;IDBObjectStore.prototype.put=function(v,k){if(k===key)throw Error('simulated unavailable storage');return put.apply(this,arguments)};Storage.prototype.setItem=function(k,v){if(k===key)throw Error('simulated unavailable storage');return set.apply(this,arguments)}}"""
    )
    label(p, "حاضر — رها نمونه").click()
    txt(p, "ذخیرهٔ اطلاعات روی دستگاه ناموفق بود.").wait_for()
    assert read(p)["modiryar.v3.attendance"] == before
    p.reload()
    txt(p, "آوا نمونه").wait_for()
    assert read(p)["modiryar.v3.attendance"] == before
    c.close()
    save(
        "persistence",
        {
            "injected_fault": "only attendance writes rejected by both browser backends",
            "generic_write_error_visible": True,
            "previous_durable_attendance_unchanged": True,
        },
    )


def content(br, srv):
    c, p = lab(br)
    nav(p, "tab/0", SCHOOL)
    label(p, "جست‌وجوی سراسری").click()
    p.get_by_role("textbox").first.fill("رها")
    row = label(p, "پرسنل: رها نمونه")
    result = row.inner_text()
    assert (
        ("دبیر" in result and "teacher" not in result)
        if candidate
        else "teacher" in result
    )
    c.close()
    c, p = lab(br)
    nav(p, "tab/0", SCHOOL)
    label(p, "باز کردن منو").click()
    txt(p, "درباره ما").click()
    txt(p, "راه‌های ارتباطی").wait_for()
    links = p.get_by_role("link")
    assert links.count() == 4
    p.evaluate(
        "()=>{window.__auditOpen=[];window.open=(url)=>{window.__auditOpen.push(url);return null}}"
    )
    names = links.evaluate_all("xs=>xs.map(x=>x.getAttribute('aria-label'))")
    for k in range(4):
        links.nth(k).click()
    urls = p.evaluate("window.__auditOpen")
    assert len(urls) == 4 and set(urlsplit(x).scheme for x in urls) == {
        "https",
        "mailto",
    }, (names, urls)
    line = txt(
        p,
        "«با احترام تقدیم می‌کنم به تمام مدیران پرتلاش و سخت‌کوش مدرسه، امید به اینکه باری از دوششان بردارد.»",
    ).evaluate(
        "e=>[parseFloat(getComputedStyle(e).fontSize),parseFloat(getComputedStyle(e).lineHeight)]"
    )
    nav(p, "Settings", "سیاست حریم خصوصی")
    txt(p, "سیاست حریم خصوصی").click()
    privacy = p.evaluate("window.__auditOpen.at(-1)")
    assert privacy.endswith("/privacy.html"), privacy
    response = p.goto(base + "/privacy.html")
    assert (
        response.status == 200
        and p.evaluate(
            "document.documentElement.lang==='fa' && document.documentElement.dir==='rtl'"
        )
        and p.locator("footer").count()
    )
    c.close()
    c, p = lab(br, js=False)
    p.goto(base + "/")
    msg = p.locator("noscript").last.inner_text()
    assert (
        ("جاوااسکریپت" in msg and not p.locator("#modiryar-boot").is_visible())
        if candidate
        else "JavaScript" in msg
    )
    c.close()
    save(
        "content",
        {
            "staff_result": result,
            "About_contact_button_handoffs": dict(zip(names, urls)),
            "email_sent": False,
            "Settings_سیاست حریم خصوصی": privacy,
            "privacy_local_HTTP": 200,
            "noscript": msg,
            "dedication_size_and_leading": line,
        },
    )


def assets(br, srv):
    chosen = "webp" if candidate else "png"
    r = {}
    for sw in [False, True]:
        c, p = lab(br, sw=sw)
        seen = []
        responses = []
        p.on("response", lambda response: responses.append(response))
        p.on("request", lambda q: seen.append(urlsplit(q.url).path))
        nav(p, "tab/0", SCHOOL)
        hero = p.locator('img[src*="hero-"]').first
        hero.wait_for(state="attached")
        p.wait_for_function(
            """()=>[...document.images].some(i=>i.src.includes('hero-')&&i.complete&&i.naturalWidth>0)"""
        )
        p.evaluate("document.fonts.ready")
        p.wait_for_timeout(700)
        if not sw:
            hs = [
                {"file": urlsplit(q.url).path, "bytes": len(q.body())}
                for q in responses
                if "hero-" in urlsplit(q.url).path
            ]
            assert len(hs) >= 1 and all(h["file"].endswith("." + chosen) for h in hs), (
                seen,
                hs,
            )
            r["cold_SW_disabled"] = {
                "measured_window": "dashboard + fonts ready + 700 ms",
                "HTTP_requests": len(seen),
                "request_paths": seen,
                "hero_resources": hs,
                "hero_loading_attribute": hero.get_attribute("loading"),
                "linked_preloads": p.locator("link[rel=preload][as=font]").count(),
            }
            assert (
                not candidate
                or r["cold_SW_disabled"]["hero_loading_attribute"] == "eager"
            )
        else:
            p.evaluate("()=>navigator.serviceWorker.ready.then(()=>true)")
            p.wait_for_function("!!navigator.serviceWorker.controller")
            cache = p.evaluate(
                """async()=>{const k=(await caches.keys()).find(k=>k.startsWith('modiryar-v'));const c=await caches.open(k);let entries=[];for(const q of await c.keys()){const path=new URL(q.url).pathname;if(!path.includes('hero-'))continue;entries.push({file:path,bytes:(await (await c.match(q)).arrayBuffer()).byteLength})}return {name:k,entries}}"""
            )
            assert len(cache["entries"]) == 14 and all(
                z["file"].endswith("." + chosen) for z in cache["entries"]
            )
            srv.offline = True
            c.set_offline(True)
            resp = p.reload()
            txt(p, SCHOOL).wait_for()
            p.wait_for_function(
                "[...document.images].some(i=>i.src.includes('hero-')&&i.complete&&i.naturalWidth>0)"
            )
            assert resp.from_service_worker and not p.evaluate("navigator.onLine")
            srv.offline = False
            r["warmed_cache"] = {
                "key": cache["name"],
                "hero_count": 14,
                "hero_response_body_bytes": sum(q["bytes"] for q in cache["entries"]),
                "offline_image_decoded": True,
                "entries": cache["entries"],
            }
        c.close()
    save("assets-runtime", r)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--variant", choices=["control", "candidate"], required=True)
    ap.add_argument(
        "--groups",
        nargs="*",
        choices=[
            "font",
            "boundary",
            "matrix",
            "flows",
            "assets",
            "content",
            "feedback",
            "persistence",
        ],
    )
    args = ap.parse_args()
    candidate = args.variant == "candidate"
    dest = args.out
    dest.mkdir(exist_ok=True, parents=True)
    v = json.loads((args.site / "version.json").read_text())
    assert (v["version"], v["versionCode"]) == (
        ("1.3.13", 10313) if candidate else ("1.3.12", 10312)
    )
    groups = args.groups or (
        [
            "assets",
            "font",
            "boundary",
            "matrix",
            "flows",
            "feedback",
            "persistence",
            "content",
        ]
        if candidate
        else ["assets", "font", "matrix", "content"]
    )
    with Server(
        ("127.0.0.1", 0), partial(Handler, directory=str(args.site.resolve()))
    ) as srv, sync_playwright() as pw:
        base = "http://127.0.0.1:" + str(srv.server_port)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        br = pw.chromium.launch(
            args=[
                "--no-sandbox",
                "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
            ]
        )
        print("Browser", br.version, "app", v["version"], flush=True)
        for g in groups:
            globals()[g](br, srv)
        br.close()
        srv.shutdown()
