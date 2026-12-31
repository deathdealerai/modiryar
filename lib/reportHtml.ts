/**
 * مدیریار — سازندهٔ سند HTML چاپی (پایهٔ PDF واقعی)
 *
 * چرا این فایل جدا است؟
 *  • خروجی PDF در دستگاه با `expo-print` از همین HTML ساخته می‌شود؛ HTML خالص و
 *    بدون وابستگی به React Native است، پس در تست‌ها هم بدون شبیه‌ساز بررسی می‌شود.
 *  • همهٔ متن‌ها escape می‌شوند (نام دانش‌آموز/والی ممکن است `<` داشته باشد).
 *  • چیدمان A4 با حاشیهٔ چاپ، راست‌به‌چپ، سرصفحه با نام مدرسه و مدیر، و
 *    جای امضا در پایان — همان چیزی که برای پروندهٔ کاغذی لازم است.
 */

export type DocStatTone = 'ok' | 'bad' | 'warn' | 'muted';

export type DocSection =
  | { kind: 'stats'; items: { label: string; value: string; tone?: DocStatTone }[] }
  | { kind: 'table'; columns: string[]; rows: string[][]; note?: string }
  | { kind: 'text'; title?: string; body: string }
  | { kind: 'list'; title?: string; items: string[]; ordered?: boolean }
  | { kind: 'kv'; title?: string; rows: { k: string; v: string }[] }
  | { kind: 'sign'; roles?: string[] };

export type PdfDoc = {
  /** عنوان اصلی سند، مثلاً «گزارش حضور و غیاب» */
  title: string;
  /** زیرعنوان: بازهٔ گزارش یا نام جلسه */
  subtitle?: string;
  /** سطرهای شناسنامه‌ای: مدرسه، مدیر، تاریخ تهیه … */
  meta?: string[];
  sections: DocSection[];
  /** یادداشت پایانی (پانویس سند) */
  footer?: string;
};

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** escape متن برای درج امن در HTML */
export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

/** تبدیل پایان‌خط‌ها به <br> پس از escape */
export function nl2br(s: unknown): string {
  return esc(s).replace(/\r?\n/g, '<br>');
}

const TONE_COLORS: Record<DocStatTone, { bg: string; fg: string; bd: string }> = {
  ok: { bg: '#ECFDF5', fg: '#047857', bd: '#A7F3D0' },
  bad: { bg: '#FEF2F2', fg: '#B91C1C', bd: '#FECACA' },
  warn: { bg: '#FFFBEB', fg: '#B45309', bd: '#FDE68A' },
  muted: { bg: '#F8FAFC', fg: '#334155', bd: '#E2E8F0' },
};

function statsHtml(items: { label: string; value: string; tone?: DocStatTone }[]): string {
  const cells = items
    .map((it) => {
      const t = TONE_COLORS[it.tone || 'muted'];
      return `<div class="stat" style="background:${t.bg};border-color:${t.bd}">
        <div class="stat-v" style="color:${t.fg}">${esc(it.value)}</div>
        <div class="stat-l" style="color:${t.fg}">${esc(it.label)}</div>
      </div>`;
    })
    .join('');
  return `<div class="stats">${cells}</div>`;
}

function tableHtml(columns: string[], rows: string[][], note?: string): string {
  const head = columns.map((c) => `<th>${esc(c)}</th>`).join('');
  const body = rows
    .map((r) => `<tr>${columns.map((_, i) => `<td>${nl2br(r[i] ?? '')}</td>`).join('')}</tr>`)
    .join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${
    note ? `<div class="tnote">${nl2br(note)}</div>` : ''
  }`;
}

function sectionHtml(s: DocSection): string {
  switch (s.kind) {
    case 'stats':
      return statsHtml(s.items);
    case 'table':
      return tableHtml(s.columns, s.rows, s.note);
    case 'text':
      return `<div class="block">${s.title ? `<h3>${esc(s.title)}</h3>` : ''}<p>${nl2br(s.body)}</p></div>`;
    case 'list': {
      const tag = s.ordered ? 'ol' : 'ul';
      const items = s.items.map((i) => `<li>${nl2br(i)}</li>`).join('');
      return `<div class="block">${s.title ? `<h3>${esc(s.title)}</h3>` : ''}<${tag}>${items}</${tag}></div>`;
    }
    case 'kv': {
      const rows = s.rows
        .filter((r) => String(r.v ?? '').trim() !== '')
        .map((r) => `<tr><th>${esc(r.k)}</th><td>${nl2br(r.v)}</td></tr>`)
        .join('');
      if (!rows) return '';
      return `<div class="block">${s.title ? `<h3>${esc(s.title)}</h3>` : ''}<table class="kv"><tbody>${rows}</tbody></table></div>`;
    }
    case 'sign': {
      const roles = s.roles && s.roles.length ? s.roles : ['مدیر مدرسه', 'مهر و امضا'];
      const cells = roles
        .map((r) => `<div class="sign"><div class="sign-t">${esc(r)}</div><div class="sign-l"></div></div>`)
        .join('');
      return `<div class="signs">${cells}</div>`;
    }
    default:
      return '';
  }
}

/**
 * ساخت کل سند HTML. `opts.font` برای جاسازی فونت (در صورت وجود) است.
 * خروجی «خودبسنده» است: هیچ فایل بیرونی، هیچ CDN — آفلاین چاپ می‌شود.
 */
export function reportHtml(doc: PdfDoc, opts: { font?: string; brand?: string } = {}): string {
  const meta = (doc.meta || []).filter((m) => String(m || '').trim() !== '');
  const metaHtml = meta.length
    ? `<div class="meta">${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</div>`
    : '';
  const fontFace = opts.font
    ? `@font-face{font-family:'MYEmbedded';src:url(data:font/ttf;base64,${opts.font});font-weight:400 800;}`
    : '';
  const family = opts.font ? "'MYEmbedded'," : '';
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(doc.title)}</title>
<style>
${fontFace}
@page { size: A4; margin: 14mm 12mm 16mm 12mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; }
body {
  font-family: ${family}'Vazirmatn','IRANSans','Sahel','Tahoma','Noto Naskh Arabic',sans-serif;
  color: #0F172A; background: #fff; font-size: 12.5px; line-height: 1.85; direction: rtl;
}
.sheet { padding: 4px 2px; }
header.doc { border-bottom: 2.5px solid #0E7490; padding-bottom: 10px; margin-bottom: 14px; }
.doc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.brand { font-size: 12px; color: #0E7490; font-weight: 700; }
h1 { font-size: 19px; margin: 2px 0 2px; }
.sub { font-size: 12.5px; color: #475569; margin: 0; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 8px; font-size: 11.5px; color: #334155; }
.meta span { background: #F1F5F9; border: 1px solid #E2E8F0; border-radius: 999px; padding: 2px 10px; }
h3 { font-size: 13.5px; margin: 0 0 6px; color: #0E7490; }
.block { margin: 0 0 12px; }
.block p { margin: 0; text-align: justify; }
.stats { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
.stat { flex: 1 1 110px; border: 1px solid #E2E8F0; border-radius: 10px; padding: 8px 10px; text-align: center; }
.stat-v { font-size: 17px; font-weight: 800; line-height: 1.4; }
.stat-l { font-size: 11px; font-weight: 600; opacity: .92; }
table { width: 100%; border-collapse: collapse; margin: 0 0 12px; font-size: 12px; }
th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: right; vertical-align: top; }
thead th { background: #ECFEFF; color: #0E7490; font-size: 12px; }
tbody tr:nth-child(even) td { background: #F8FAFC; }
table.kv th { background: #F1F5F9; width: 32%; font-weight: 700; }
.tnote { font-size: 11px; color: #64748B; margin: -6px 0 12px; }
ul, ol { margin: 0; padding-inline-start: 20px; }
li { margin-bottom: 4px; }
.signs { display: flex; gap: 14px; margin-top: 22px; }
.sign { flex: 1; text-align: center; }
.sign-t { font-size: 11.5px; color: #475569; margin-bottom: 26px; }
.sign-l { border-top: 1px dashed #94A3B8; }
footer.doc { margin-top: 18px; border-top: 1px solid #E2E8F0; padding-top: 8px; font-size: 10.5px; color: #64748B; display: flex; justify-content: space-between; gap: 10px; }
@media print { .sheet { padding: 0; } }
</style>
</head>
<body>
<div class="sheet">
  <header class="doc">
    <div class="doc-top">
      <div>
        <div class="brand">${esc(opts.brand || 'مدیریار — دستیار مدیر مدرسه')}</div>
        <h1>${esc(doc.title)}</h1>
        ${doc.subtitle ? `<p class="sub">${esc(doc.subtitle)}</p>` : ''}
      </div>
    </div>
    ${metaHtml}
  </header>
  ${doc.sections.map(sectionHtml).join('\n  ')}
  <footer class="doc">
    <span>${esc(doc.footer || 'این سند در برنامهٔ مدیریار تهیه شده است.')}</span>
    <span>${esc(new Date().toLocaleDateString('fa-IR'))}</span>
  </footer>
</div>
</body>
</html>`;
}

/** نام فایل امن برای ذخیره روی دستگاه (بدون کاراکترهای ممنوع) */
export function safeFileName(base: string, ext = 'pdf'): string {
  const clean = String(base || 'modiryar')
    .trim()
    .replace(/\.(pdf|html?)$/i, '')
    .replace(/[\\/:*?"<>|\n\r\t]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return `${clean || 'modiryar'}.${ext}`;
}
