#!/usr/bin/env python3
"""Render the actual app with fictional school data. Check the material on the data
itself (not just the wallpaper), sample text contrast, and exercise touch targets.
    python3 scripts/glass-audit.py http://127.0.0.1:4180 /tmp/modiryar-glass
Requires Playwright/Chromium and Pillow. Uses disposable browser contexts only.
"""
import argparse
import io
import json
import re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

SEED = """async ({data, mode}) => {
  const db = await new Promise((ok, err) => { const r = indexedDB.open('modiryar', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => err(r.error); });
  await new Promise((ok, err) => { const tx = db.transaction('kv', 'readwrite');
    for (const [key,value] of Object.entries(data)) tx.objectStore('kv').put(JSON.stringify(value),key);
    tx.oncomplete = ok; tx.onerror = () => err(tx.error); });
  db.close(); localStorage.setItem('modiryar.theme.v1', JSON.stringify(mode));
  localStorage.setItem('modiryar.install.dismissed', '1');
}"""
NAMES = ['آوا نمونه', 'رها نمونه', 'مهسا نمونه', 'نگار نمونه', 'نوا نمونه', 'هستی نمونه']
DATA = {
    'modiryar.v3.profile': {'school': 'دبیرستان سپیدار', 'manager': 'خانم روشن'},
    'modiryar.v3.classes': [
        {'id': 'a', 'name': 'هفتم الف', 'grade': 'هفتم', 'students': [
            {'id': f's{i}', 'name': n, 'isRep': i == 0} for i, n in enumerate(NAMES)]},
        {'id': 'b', 'name': 'هفتم ب', 'grade': 'هفتم', 'students': [
            {'id': f'b{i}', 'name': n + ' ب'} for i, n in enumerate(NAMES[:4])]}],
    'modiryar.v3.teachers': [{'id': f't{i}', 'name': n, 'role': 'teacher'} for i, n in enumerate(NAMES[:3])],
    'modiryar.v3.attendance': {'1405-09-18': {'a': {'s0': 'present', 's2': 'absent', 's3': 'late'}}},
    'modiryar.tour.v1': {'done': True},
}

STYLE = """el => { for(let p=el;p;p=p.parentElement) { const s=getComputedStyle(p);
  if(s.backgroundImage.includes('linear-gradient') && s.backgroundColor.startsWith('rgba('))
    return {fill:s.backgroundColor, refract:s.backdropFilter, text:getComputedStyle(el).color};
} return null; }"""


def lum(rgb):
    channels = [v / 255 for v in rgb[:3]]
    return sum(w * (s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4)
               for w, s in zip((.2126, .7152, .0722), channels))


def check_card(page, text, dest):
    label = page.get_by_text(text, exact=True).first
    label.wait_for(state='visible', timeout=10000)
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(450)
    info = label.evaluate(STYLE)
    assert info and 0 < float(info['fill'].split(',')[-1][:-1]) < 1, (text, info)
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
    box = label.bounding_box()
    assert box and box['y'] >= 0 and box['y'] + box['height'] <= page.viewport_size['height'], box
    page.screenshot(path=str(dest), animations='disabled')
    # Hide only the glyphs, then sample the actual composite immediately behind them.
    old = label.evaluate("e=>{const v=e.style.visibility; e.style.visibility='hidden';return v}")
    try:
        image = Image.open(io.BytesIO(page.screenshot(scale='css', animations='disabled'))).convert('RGB')
    finally:
        label.evaluate('(e,v)=>e.style.visibility=v', old)
    ink = lum([int(x) for x in re.findall(r'\d+', info['text'])[:3]])
    ratios = []
    for rel in (.15, .5, .85):
        x, y = int(box['x'] + rel * box['width']), int(box['y'] + box['height'] / 2)
        bg = lum(image.getpixel((x, y)))
        ratios.append((max(ink, bg) + .05) / (min(ink, bg) + .05))
    assert min(ratios) >= 4.5, (text, ratios)
    return {'label': text, 'surface': info['fill'], 'sample_min_contrast': round(min(ratios), 2)}


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('base'); parser.add_argument('output', type=Path)
    args = parser.parse_args(); base = args.base.rstrip('/'); out = args.output; out.mkdir(parents=True, exist_ok=True)
    results = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--no-sandbox'])
        for mode in ('light', 'dark'):
            ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1.5,
                                      reduced_motion='reduce', locale='fa-IR', timezone_id='Asia/Tehran', service_workers='block')
            p = ctx.new_page(); errors = []; p.on('pageerror', lambda e: errors.append(str(e)))
            p.clock.set_fixed_time('2026-12-09T09:15:00+03:30')
            p.goto(base + '/#/tab/0', wait_until='load'); p.get_by_label('باز کردن منو', exact=True).first.wait_for()
            p.evaluate(SEED, {'data': DATA, 'mode': mode}); p.reload(wait_until='load')
            for route, tag, text in [('tab/0', 'dashboard', 'دبیرستان سپیدار'), ('People', 'people', 'رها نمونه'), ('tab/1', 'attendance', 'حاضر')]:
                p.goto(base + '/#/' + route, wait_until='load')
                key = mode + '-' + tag; results[key] = check_card(p, text, out / (key + '.png'))
                print(key, results[key], flush=True)
            # Real state changes via controls sitting above the material. No forced clicks.
            present = p.get_by_text('حاضر', exact=True).first.locator('../..')
            assert '۱' in present.inner_text(), 'unexpected seeded count'
            p.get_by_label('حاضر — رها نمونه', exact=True).click()
            present.get_by_text('۲', exact=True).wait_for(state='visible')
            p.goto(base + '/#/People'); p.get_by_label('پروندهٔ رها نمونه', exact=True).click()
            p.get_by_label('کشیدن به پایین برای بستن').first.wait_for(state='visible')
            assert not errors, errors
            ctx.close()
        browser.close()
    (out / 'checks.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
