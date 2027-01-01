#!/usr/bin/env python3
"""Playwright/Chromium user flows on two isolated local production web exports. Fictional data only.
python run_roster.py --variant control|candidate --site DIR --out DIR [--case GLOB ...]
Each case gets fresh storage. Aside from inserting the initial fixture, IDB is strictly read-only.
"""

import argparse, copy, fnmatch, hashlib, json, re, socket, sys, threading, time, traceback
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

PREFIX = "modiryar.v3."
CL = PREFIX + "classes"
AUD = "modiryar.audit.v1"
DATE = "2026-12-09T09:15:00+03:30"
FIRST = "ساخت اولین کلاس"
ADD = "افزودن اولین دانش‌آموز"
NAME = "نام و نام خانوادگی (الزامی)"
CNAME = "نام کلاس (الزامی)"
NEW = "نیلوفر سنجش"
DAD = "سپهر نمونه"
EXIST = "باران نمونه"
A = "هفتم الف"
B = "هفتم ب"
NEWCLASS = "هفتم آزمون"
CLE = "پاک کردن فیلتر"
NOABS = "غیبتی برای پیگیری نیست"
ERR = "دانش‌آموز ثبت نشد. ابتدا یک کلاس بسازید؛ نام واردشده باقی می‌ماند."
FMT = dict(ensure_ascii=False, indent=2)


def stable(x):
    return json.dumps(
        x, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()


def digest(x):
    return hashlib.sha256(stable(x)).hexdigest()


def fixture(n, mode, scale):
    a = {"id": "a", "name": A, "grade": "هفتم", "students": []}
    b = {"id": "b", "name": B, "grade": "هفتم", "students": []}
    if n == 2:
        a["students"] = [
            {
                "id": "old-a1",
                "name": EXIST,
                "fatherName": "سام نمونه",
                "isRep": True,
                "notes": [
                    {
                        "id": "n-old",
                        "date": "1405-09-16",
                        "text": "یادداشت ساختگیِ پیش از آزمون",
                    }
                ],
            }
        ]
    return {
        CL: [a, b][:n],
        PREFIX
        + "attendance": (
            {
                "1405-09-17": {"a": {"old-a1": "absent"}},
                "1405-09-18": {"a": {"old-a1": "present"}},
            }
            if n == 2
            else {}
        ),
        PREFIX
        + "teachers": [
            {"id": "t1", "name": "دبیر آزمایشی", "subject": "ریاضی", "role": "teacher"}
        ],
        PREFIX + "profile": {"school": "دبیرستان سپیدار", "manager": "مدیر نمونه"},
        PREFIX
        + "finance": [
            {
                "id": "f-old",
                "kind": "expense",
                "amount": 100,
                "title": "دفتر نمونه",
                "dateKey": "1405-09-16",
            }
        ],
        AUD: [
            {
                "id": "log-old",
                "action": "sample.marker",
                "ts": 1,
                "role": "owner",
                "userName": "مدیر نمونه",
                "userId": "u-owner",
                "detail": "پیش از آزمون",
            }
        ],
        "modiryar.theme.v1": mode,
        "modiryar.fontScale.v1": scale,
        "modiryar.tour.v1": {"done": True},
    }


SEED = """async data=>{const db=await new Promise((ok,bad)=>{let r=indexedDB.open('modiryar',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});await new Promise((ok,bad)=>{let tx=db.transaction('kv','readwrite');for(let [k,v] of Object.entries(data))tx.objectStore('kv').put(JSON.stringify(v),k);tx.oncomplete=ok;tx.onerror=()=>bad(tx.error)});db.close();localStorage.setItem('modiryar.install.dismissed','1')}"""
READ = """async keys=>{let db=await new Promise((ok,bad)=>{let r=indexedDB.open('modiryar');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});let tx=db.transaction('kv','readonly');let pairs=await Promise.all(keys.map(k=>new Promise((ok,bad)=>{let r=tx.objectStore('kv').get(k);r.onsuccess=()=>ok([k,r.result==null?null:JSON.parse(r.result)]);r.onerror=()=>bad(r.error)})));db.close();return Object.fromEntries(pairs)}"""


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128
    drop = False
    responses = 0
    blocked = 0


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.server.drop:
            self.server.blocked += 1
            try:
                self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            self.close_connection = True
            return
        try:
            super().do_GET()
        except (ConnectionResetError, BrokenPipeError):
            pass

    def send_response(self, code, message=None):
        if 200 <= code < 400:
            self.server.responses += 1
        super().send_response(code, message)

    def end_headers(self):
        if self.path == "/sw.js":
            self.send_header("Service-Worker-Allowed", "/")
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class Run:
    def __init__(
        self,
        br,
        server,
        args,
        case,
        n,
        screen,
        theme="light",
        scale="normal",
        width=375,
        offline=False,
    ):
        self.srv = server
        self.o = Path(args.out)
        self.site = Path(args.site)
        self.proto = args.variant != "control"
        self.id = case
        self.screen = screen
        self.base = "http://127.0.0.1:" + str(server.server_port)
        self.case = case
        self.err = []
        self.payload = fixture(n, theme, scale)
        self.keys = list(self.payload)
        self.r = {
            "case": case,
            "variant": args.variant,
            "entry": screen,
            "initial_class_count": n,
            "viewport": [width, 812],
            "theme": theme,
            "font_scale": scale,
            "fixture_sha256": digest(self.payload),
            "screenshots": [],
        }
        self.ctx = br.new_context(
            viewport={"width": width, "height": 812},
            device_scale_factor=1,
            has_touch=width < 700,
            locale="fa-IR",
            timezone_id="Asia/Tehran",
            color_scheme=theme,
            reduced_motion="reduce",
            service_workers="allow" if offline else "block",
        )
        self.p = p = self.ctx.new_page()
        p.set_default_timeout(8500)
        p.on("pageerror", lambda e: self.err.append(str(e)))
        self.ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1:)"), lambda r: r.abort())
        p.clock.install(time=DATE)
        p.goto(self.base + "/privacy.html")
        p.evaluate(SEED, self.payload)
        self.go("People" if screen == "People" else "tab/1")
        self.before = self.read()
        assert self.before == self.payload
        if offline:
            p.evaluate("()=>navigator.serviceWorker.ready.then(()=>true)")
            p.wait_for_function("!!navigator.serviceWorker.controller")
            self.r["warm_cache"] = p.evaluate(
                "async()=>({worker:new URL(navigator.serviceWorker.controller.scriptURL).pathname,cache:await caches.keys(),main:!!(await caches.match('/index.html'))})"
            )
            assert self.r["warm_cache"]["main"]
            self.http_before = server.responses
            server.drop = True
            self.ctx.set_offline(True)
            self.r["online_before_registration"] = p.evaluate("navigator.onLine")
            assert self.r["online_before_registration"] is False

    def go(self, route):
        self.p.goto(self.base + "/#/" + route, wait_until="load")
        (
            self.label("افزودن")
            if route == "People"
            else (
                self.txt(NOABS)
                if route == "FollowUp"
                else self.label("ثبت غیبت با صدا")
            )
        ).wait_for()
        self.p.evaluate("document.fonts.ready")

    def label(self, s, root=None):
        return (root or self.p).get_by_label(s, exact=True).first

    def txt(self, s, root=None):
        return (root or self.p).get_by_text(s, exact=True).first

    def button(self, s, root=None):
        return (root or self.p).get_by_role("button", name=s, exact=True).first

    def dlg(self):
        return self.p.get_by_role("dialog").last

    def read(self):
        return self.p.evaluate(READ, self.keys)

    def shot(self, tag, loc=None):
        if loc:
            loc.scroll_into_view_if_needed()
        self.p.wait_for_timeout(160)
        path = self.case + "--" + tag + ".png"
        self.p.screenshot(path=str(self.o / path), animations="disabled")
        self.r["screenshots"].append(path)

    def clickcard(self, label, title):
        # Scope to the actual EmptyState body (its title and action are siblings). No fabricated DOM controls or forced clicks.
        body = self.txt(title).locator("..")
        b = self.button(label, body)
        expect(b).to_be_visible()
        b.click()

    def select_main_b(self):
        self.txt(B).click()

    def student_form(self):
        d = self.dlg()
        expect(self.label(NAME, d)).to_be_visible()
        return d

    def type_student(self):
        d = self.student_form()
        self.label(NAME, d).fill(NEW)
        self.label("نام پدر", d).fill(DAD)

    def save_student(self):
        self.button("ذخیره", self.dlg()).click()

    def class_form(self):
        return self.label(CNAME, self.dlg())

    def make_class(self):
        self.class_form().fill(NEWCLASS)
        self.label("پایه (اختیاری)", self.dlg()).fill("هفتم")
        self.button("افزودن کلاس", self.dlg()).click()

    def after_save_ui(self):
        expect(self.p.get_by_role("dialog")).to_have_count(0)
        self.txt(NEW).wait_for()
        self.r["new_name_in_list_before_reload"] = True

    def wait_written(self, check, limit=4):
        t = time.monotonic() + limit
        while True:
            d = self.read()
            if check(d):
                return d
            if time.monotonic() > t:
                raise AssertionError(("IDB write not observed", d))
            self.p.wait_for_timeout(85)

    def reload(self):
        # Keep the route and change no storage. Establish that the actual app (not a blank cached shell) booted.
        resp = self.p.reload(wait_until="load")
        assert resp and resp.status == 200
        (
            self.label("افزودن")
            if self.p.url.endswith("/People")
            else (
                self.txt(NOABS)
                if self.p.url.endswith("/FollowUp")
                else self.label("ثبت غیبت با صدا")
            )
        ).wait_for()
        self.r["route_after_reload"] = urlparse(self.p.url).fragment
        self.r["reload_document_from_SW"] = resp.from_service_worker
        if self.srv.drop:
            self.r["online_after_reload"] = self.p.evaluate("navigator.onLine")
            self.r["successful_HTTP_during_offline"] = (
                self.srv.responses - self.http_before
            )
            assert (
                self.r["online_after_reload"] is False
                and self.r["successful_HTTP_during_offline"] == 0
                and resp.from_service_worker
            )
        return self.read()

    def verify(self, post, where=None, create=0, newclass=False):
        # Reconstruct the exact expected store by removing the single allowed inserted row/class. Compare all other fixture values, including previous audit history.
        pre = self.before
        acts = [e for e in post[AUD] if e["id"] not in {q["id"] for q in pre[AUD]}]
        assert [a["action"] for a in acts] == (["student.create"] * create), acts
        assert all(a["detail"] == NEW for a in acts)
        assert [e for e in post[AUD] if e not in acts] == pre[AUD]
        rows = [
            (c["id"], s) for c in post[CL] for s in c["students"] if s["name"] == NEW
        ]
        assert (
            len(rows) == 0 if where is None else len(rows) == 1 and rows[0][0] == where
        ), (rows, where)
        if where is not None:
            assert (
                rows[0][1]["fatherName"] == DAD
                and rows[0][1]["id"]
                and rows[0][1]["id"] != "old-a1"
            )
        st = copy.deepcopy(post[CL])
        target = next((c for c in st if c["id"] == where), None)
        if target:
            target["students"] = [
                s for s in target["students"] if s["id"] != rows[0][1]["id"]
            ]
        if newclass:
            assert target == {
                "id": where,
                "name": NEWCLASS,
                "grade": "هفتم",
                "students": [],
            }
            st.remove(target)
        assert st == pre[CL], (st, pre[CL])
        assert all(post[k] == pre[k] for k in self.keys if k not in [CL, AUD])

        def summary(classes):
            return [
                {
                    "id": c["id"],
                    "name": c["name"],
                    "count": len(c["students"]),
                    "students": [[s["id"], s["name"]] for s in c["students"]],
                }
                for c in classes
            ]

        self.r.update(
            {
                "before": summary(pre[CL]),
                "after_reload": summary(post[CL]),
                "added_student_class_id": rows[0][0] if rows else None,
                "new_audit": [[v["action"], v.get("detail")] for v in acts],
                "old_records_equal": True,
                "unchanged_other_keys": [k for k in self.keys if k not in [CL, AUD]],
                "old_audit_ids": [e["id"] for e in pre[AUD]],
            }
        )

    def finish(self):
        try:
            assert not self.err, self.err
            self.r["uncaught_page_errors"] = self.err
            self.r["checks_passed"] = True
        finally:
            self.srv.drop = False
            self.ctx.close()


def seen_empty(x, n, shot=False):
    title = (
        ("هنوز کلاسی ندارید" if n == 0 else "این کلاس هنوز دانش‌آموز ندارد")
        if x.proto
        else (
            "دانش‌آموزی ثبت نشده"
            if x.screen == "People"
            else "کلاسی انتخاب نشده یا دانش‌آموزی ندارد."
        )
    )
    body = x.txt(title).locator("..")
    x.txt(title).wait_for()
    ct = body.locator('a,button,[role=button],[tabindex="0"]').count()
    x.r.setdefault("empty_states", []).append({"title": title, "actions_in_card": ct})
    assert ct == (1 if x.proto else 0)
    if shot:
        x.shot(
            "empty",
            x.button(FIRST if n == 0 else ADD, body) if x.proto else x.txt(title),
        )
    return title


def invalid(x):
    seen_empty(x, 0)
    x.label("افزودن").click()
    x.type_student()
    x.save_student()
    if x.proto:
        expect(x.txt(ERR, x.dlg())).to_be_visible()
        assert x.label(NAME, x.dlg()).input_value() == NEW
        x.r["visible_validation"] = ERR
        x.shot("validation", x.txt(ERR, x.dlg()))
        assert x.read()[AUD] == x.before[AUD]
    else:
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        x.wait_written(lambda r: len(r[AUD]) == 2)
    x.r["form_closed_on_invalid"] = x.p.get_by_role("dialog").count() == 0
    x.verify(x.reload(), create=0 if x.proto else 1)


def guided(x, n, offline=False):
    if n == 2:
        x.select_main_b()
    title = seen_empty(
        x,
        n,
        shot=not offline
        and (
            (x.screen == "Attendance" and n in [0, 2])
            or (x.screen == "People" and n == 1)
        ),
    )
    if not x.proto and x.screen == "Attendance":
        x.label("دانش‌آموزان").click()
        x.label("افزودن").wait_for()
        x.r["detour"] = "Education → students segment → existing form"
        if n == 2:
            x.label("پروندهٔ " + EXIST).wait_for()
            x.r["A_shown_after_segment_switch"] = True
            if offline:
                x.select_main_b()
                x.r["manually_reselected_B"] = True
    if n == 0:
        if x.proto:
            x.clickcard(FIRST, title)
        else:
            x.txt("کلاس جدید").click()
        x.class_form().wait_for()
        x.r["real_class_field_open"] = CNAME
        x.make_class()
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        mid = x.wait_written(lambda r: len(r[CL]) == 1)
        where = mid[CL][0]["id"]
        assert not mid[CL][0]["students"] and mid[AUD] == x.before[AUD]
        x.r["after_class_only"] = {
            "class_id": where,
            "students": 0,
            "student_events": 0,
        }
        title = "این کلاس هنوز دانش‌آموز ندارد"
    else:
        where = (
            "a"
            if n == 1
            else (
                "a" if not x.proto and x.screen == "Attendance" and not offline else "b"
            )
        )
    if x.proto:
        x.clickcard(ADD, title)
    else:
        x.label("افزودن").click()
    x.student_form()
    x.r["real_student_field_open"] = NAME
    if x.proto:
        destname = NEWCLASS if n == 0 else A if n == 1 else B
        x.txt("کلاس مقصد: " + destname, x.dlg()).wait_for()
        x.r["displayed_destination"] = destname
    x.type_student()
    x.save_student()
    x.after_save_ui()
    x.wait_written(
        lambda r: any(s["name"] == NEW for c in r[CL] for s in c["students"])
        and len(r[AUD]) == 2
    )
    post = x.reload()
    x.verify(post, where, 1, newclass=n == 0)
    # Browser navigation state is not the durability check. Reselect the persisted destination and read the *rendered* roster again too.
    if n == 2 and where == "b":
        x.select_main_b()
    x.txt(NEW).wait_for()
    x.r["name_visible_in_verified_class_after_reload"] = True
    if x.case == "attendance-two":
        x.shot("reloaded", x.txt(NEW))


def draft(x):
    x.label("افزودن").click()
    x.type_student()
    if not x.proto:
        assert x.button(FIRST, x.dlg()).count() == 0 and x.class_form().count() == 0
        x.button("بستن", x.dlg()).click()
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        x.txt("کلاس جدید").click()
        x.make_class()
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        x.label("افزودن").click()
        expect(x.label(NAME, x.dlg())).to_have_value("")
        expect(x.label("نام پدر", x.dlg())).to_have_value("")
        x.r["name_after_close_create_reopen"] = ""
        x.r["retyped_for_final_save"] = True
        x.type_student()
        x.save_student()
        x.after_save_ui()
        mid = x.wait_written(
            lambda d: len(d[AUD]) == 2
            and len(d[CL]) == 1
            and len(d[CL][0]["students"]) == 1
        )
        x.verify(x.reload(), mid[CL][0]["id"], 1, True)
        return
    x.save_student()
    expect(x.txt(ERR, x.dlg())).to_be_visible()
    x.button(FIRST, x.dlg()).click()
    x.class_form().fill("کلاس لغوشده")
    x.button("بازگشت به فرم دانش‌آموز", x.dlg()).click()
    assert (
        x.label(NAME, x.dlg()).input_value() == NEW
        and x.label("نام پدر", x.dlg()).input_value() == DAD
    )
    assert x.read()[CL] == []
    x.button(FIRST, x.dlg()).click()
    expect(x.class_form()).to_have_value("")
    x.button("افزودن کلاس", x.dlg()).click()
    expect(x.txt("نام کلاس را وارد کنید.", x.dlg())).to_be_visible()
    x.p.wait_for_timeout(550)
    x.make_class()
    x.txt("کلاس مقصد: " + NEWCLASS, x.dlg()).wait_for()
    assert (
        x.label(NAME, x.dlg()).input_value() == NEW
        and x.label("نام پدر", x.dlg()).input_value() == DAD
    )
    x.shot("draft-restored", x.label(NAME, x.dlg()))
    mid = x.wait_written(lambda r: len(r[CL]) == 1)
    assert not mid[CL][0]["students"] and mid[AUD] == x.before[AUD]
    x.r["cancelled_class_not_saved"] = True
    x.r["class_error_shown"] = True
    x.r["draft_values_after_cancel_and_create"] = [NEW, DAD]
    x.r["students_before_explicit_save"] = 0
    x.save_student()
    x.after_save_ui()
    x.wait_written(lambda d: len(d[AUD]) == 2 and len(d[CL][0]["students"]) == 1)
    x.verify(x.reload(), mid[CL][0]["id"], 1, True)


def switch(x):
    x.label("افزودن").click()
    x.type_student()
    if not x.proto:
        assert (
            x.txt(B, x.dlg()).count() == 0
            and x.button("ساخت کلاس جدید", x.dlg()).count() == 0
        )
        x.r["destination_chooser_in_form"] = False
        x.button("بستن", x.dlg()).click()
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        x.select_main_b()
        x.label("افزودن").click()
        expect(x.label(NAME, x.dlg())).to_have_value("")
        x.r["name_after_close_reselect_reopen"] = ""
        x.verify(x.reload())
        return
    x.txt(B, x.dlg()).click()
    x.txt("کلاس مقصد: " + B, x.dlg()).wait_for()
    assert (
        x.label(NAME, x.dlg()).input_value() == NEW
        and x.label("نام پدر", x.dlg()).input_value() == DAD
    )
    x.r["name_after_A_to_B"] = NEW
    x.r["destination_chooser_in_form"] = True
    x.save_student()
    x.after_save_ui()
    x.wait_written(lambda d: len(d[CL][1]["students"]) == 1 and len(d[AUD]) == 2)
    x.verify(x.reload(), "b", 1)


def alternatives(x):
    x.label("ثبت غیبت با صدا").click()
    d = x.dlg()
    q = d.get_by_placeholder("جستجوی نام دانش‌آموز")
    q.fill("ژژژ نام ناموجود")
    assert x.txt(EXIST, d).count() == 0
    assert not (x.button(FIRST, d).count() or x.button(ADD, d).count())
    x.r["no_match_create_buttons"] = 0
    x.r["clear_on_no_match"] = x.button(CLE, d).count() == 1
    assert x.r["clear_on_no_match"] == x.proto
    if x.proto:
        x.txt("با این نام دانش‌آموزی پیدا نشد.", d).wait_for()
        x.shot("no-match", x.button(CLE, d))
        x.button(CLE, d).click()
    else:
        q.fill("")
    expect(q).to_have_value("")
    q.fill("باران")
    x.txt(EXIST, d).wait_for()
    x.r["known_query_after_reset"] = EXIST
    x.button("پایان", d).click()
    x.go("FollowUp")
    sub = x.txt("امروز برای کلاس‌ها غیبتی ثبت نشده است.")
    sub.wait_for()
    ct = (
        x.txt(NOABS)
        .locator("..")
        .locator('[role=button],button,a,[tabindex="0"]')
        .count()
    )
    assert ct == 0
    x.r["today_no_absence"] = {
        "title": NOABS,
        "subtitle": sub.inner_text(),
        "card_actions": ct,
        "fixture_today": "present",
        "fixture_yesterday": "absent",
    }
    x.verify(x.reload())


def stale(x):
    # A real local deletion makes the selected B id obsolete while A still exists.
    x.select_main_b()
    x.button("حذف کلاس").click()
    base = x.wait_written(
        lambda d: [c["id"] for c in d[CL]] == ["a"]
        and d[AUD][0]["action"] == "class.delete"
    )
    assert base[CL] == x.before[CL][:1]
    expected_audit = x.before[AUD]
    assert base[AUD][1:] == expected_audit
    x.before = base
    x.r["setup"] = (
        "B selected, then deliberately deleted through People before entering the draft"
    )
    x.label("افزودن").click()
    x.type_student()
    x.save_student()
    if not x.proto:
        expect(x.p.get_by_role("dialog")).to_have_count(0)
        x.wait_written(lambda d: len(d[AUD]) == 3)
        x.r["invalid_closed"] = True
        x.verify(x.reload(), create=1)
        return
    msg = "دانش‌آموز ثبت نشد. کلاس مقصد را از فهرست انتخاب کنید."
    expect(x.txt(msg, x.dlg())).to_be_visible()
    assert x.read() == base
    x.r["invalid_closed"] = False
    x.r["invalid_save_audit_delta"] = 0
    x.txt(A, x.dlg()).click()
    expect(x.label(NAME, x.dlg())).to_have_value(NEW)
    x.r["new_destination_explicit"] = A
    x.p.wait_for_timeout(530)
    x.save_student()
    x.after_save_ui()
    x.wait_written(lambda d: len(d[CL][0]["students"]) == 2 and len(d[AUD]) == 3)
    x.verify(x.reload(), "a", 1)


def duplicate(x):
    x.label("افزودن").click()
    d = x.dlg()
    x.label(NAME, d).fill(EXIST)
    x.label("نام پدر", d).fill("سام نمونه")
    x.save_student()
    d.get_by_text("اگر دو نفر جدا هستند", exact=False).wait_for()
    assert x.read() == x.before
    x.r["first_save_inserted"] = 0
    x.p.wait_for_timeout(550)
    x.save_student()
    expect(x.p.get_by_role("dialog")).to_have_count(0)
    x.wait_written(lambda r: len(r[CL][0]["students"]) == 2 and len(r[AUD]) == 2)
    r = x.reload()
    a, b = r[CL]
    existing, new = a["students"]
    assert (
        existing == x.before[CL][0]["students"][0]
        and new["name"] == EXIST
        and new["fatherName"] == "سام نمونه"
        and new["id"] != existing["id"]
    )
    assert b == x.before[CL][1]
    assert (
        r[AUD][0]["action"] == "student.create"
        and r[AUD][0]["detail"] == EXIST
        and r[AUD][1:] == x.before[AUD]
    )
    assert all(r[k] == x.before[k] for k in x.keys if k not in (CL, AUD))
    x.r.update(
        {
            "deliberate_confirmation_inserted": 1,
            "destination": "a",
            "existing_id": existing["id"],
            "new_id": new["id"],
            "after_counts": [len(a["students"]), len(b["students"])],
        }
    )


def edits(x):
    # Shared-form smoke regression: edit existing student and class, retaining id, dated note, attendance and classmates.
    x.label("ویرایش دانش‌آموز").click()
    field = x.label(NAME, x.dlg())
    expect(field).to_have_value(EXIST)
    field.fill(EXIST + " ویرایش")
    x.save_student()
    expect(x.p.get_by_role("dialog")).to_have_count(0)
    x.txt(EXIST + " ویرایش").wait_for()
    x.label("ویرایش کلاس").click()
    x.class_form().fill(A + " ویرایش")
    x.button("ذخیرهٔ تغییرات", x.dlg()).click()
    expect(x.p.get_by_role("dialog")).to_have_count(0)
    x.wait_written(lambda d: d[CL][0]["name"] == A + " ویرایش" and len(d[AUD]) == 2)
    r = x.reload()
    expected = copy.deepcopy(x.before[CL])
    expected[0]["name"] = A + " ویرایش"
    expected[0]["students"][0]["name"] = EXIST + " ویرایش"
    assert r[CL] == expected
    assert [e["action"] for e in r[AUD]] == ["student.edit", "sample.marker"] and r[
        AUD
    ][1:] == x.before[AUD]
    assert all(r[k] == x.before[k] for k in x.keys if k not in (CL, AUD))
    x.r.update(
        {
            "old_student_id_retained": "old-a1",
            "old_note_and_attendance_unchanged": True,
            "audit_delta": "student.edit",
            "classes_after_reload": r[CL],
        }
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--variant", choices=["control", "candidate"], required=True)
    ap.add_argument("--site", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--case", nargs="*", default=["*"])
    args = ap.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    v = json.loads((args.site / "version.json").read_text())
    expected = ("1.3.12", 10312) if args.variant == "control" else ("1.3.13", 10313)
    assert (v["version"], v["versionCode"]) == expected
    cases = [
        ("invalid-no-class", "People", 0, invalid, {}),
        *[
            (
                s.lower() + "-" + ["zero", "one", "two"][n],
                s,
                n,
                lambda x, n=n: guided(x, n),
                {},
            )
            for n in range(3)
            for s in ["People", "Attendance"]
        ],
        ("switch-draft", "People", 2, switch, {}),
        ("filter-and-absence", "Attendance", 2, alternatives, {}),
        ("edit-regression", "People", 2, edits, {}),
        *[
            (
                s.lower() + "-offline-B",
                s,
                2,
                lambda x: guided(x, 2, True),
                {"offline": True},
            )
            for s in ["People", "Attendance"]
        ],
        (
            "attendance-dark-large",
            "Attendance",
            2,
            lambda x: guided(x, 2),
            {"theme": "dark", "scale": "large"},
        ),
        ("people-desktop", "People", 1, lambda x: guided(x, 1), {"width": 1280}),
    ]
    cases.extend(
        [
            ("draft-cancel-and-create", "People", 0, draft, {}),
            ("deleted-destination", "People", 2, stale, {}),
            ("duplicate-confirmation", "People", 2, duplicate, {}),
            (
                "attendance-offline-zero",
                "Attendance",
                0,
                lambda x: guided(x, 0, True),
                {"offline": True},
            ),
        ]
    )
    fail = []
    done = []
    with Server(
        ("127.0.0.1", 0), partial(Handler, directory=str(args.site.resolve()))
    ) as srv, sync_playwright() as pw:
        th = threading.Thread(target=srv.serve_forever, daemon=True)
        th.start()
        br = pw.chromium.launch(
            args=[
                "--no-sandbox",
                "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
            ]
        )
        for case, s, n, fn, opts in cases:
            if not any(fnmatch.fnmatchcase(case, pattern) for pattern in args.case):
                continue
            x = None
            try:
                x = Run(br, srv, args, case, n, s, **opts)
                fn(x)
                x.finish()
                x.r["browser"] = "Chromium " + br.version
                (args.out / (case + ".json")).write_text(json.dumps(x.r, **FMT) + "\n")
                done.append(case)
                print("OK", args.variant, case, flush=True)
            except Exception as e:
                fail.append(case)
                print("FAIL", args.variant, case, flush=True)
                traceback.print_exc()
                srv.drop = False
                if x is not None:
                    try:
                        (args.out / (case + ".debug.txt")).write_text(
                            x.p.locator("body").inner_text() + "\n" + repr(x.err)
                        )
                        x.ctx.close()
                    except Exception:
                        pass
        br.close()
        srv.shutdown()
    assert done or fail, "No tests selected"
    print(
        "Checked",
        len(done),
        "expected observations;",
        len(fail),
        "test failures:",
        fail,
        flush=True,
    )
    return int(bool(fail))


if __name__ == "__main__":
    sys.exit(main())
