/**
 * خروجی گزارش هفتگی — نسخهٔ وب
 * PDF: پنجرهٔ چاپ مرورگر (ذخیره به‌صورت PDF) با همان HTML چاپی
 * تصویر: کشیدن پوستر تک‌صفحه‌ای روی canvas و اشتراک/دانلود PNG
 */
import { weeklyReportHtml, weeklyPoster, WeeklyReport } from './weeklyReport';

export type ExportResult = 'shared' | 'saved' | 'printed' | 'failed';
export type ExportMode = 'save' | 'share';

const FA_FONT = "'Vazirmatn', 'Tahoma', 'Iranian Sans', sans-serif";

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function exportWeeklyPdf(r: WeeklyReport, mode: ExportMode = 'save'): Promise<ExportResult> {
  try {
    const html = weeklyReportHtml(r);
    const win = window.open('', '_blank');
    if (!win) {
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'modiryar-weekly.html');
      return 'saved';
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      try { win.print(); } catch { /* دستی Ctrl+P */ }
    }, 350);
    return mode === 'share' ? 'shared' : 'printed';
  } catch {
    return 'failed';
  }
}

/** شکستن متن فارسی روی عرض مشخص (canvas اندازه‌گیری می‌کند) */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || '').split(' ');
  const lines: string[] = [];
  let cur = '';
  words.forEach((w) => {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  });
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

export function renderWeeklyCanvas(r: WeeklyReport): HTMLCanvasElement {
  const P = weeklyPoster(r);
  const W = 1080;
  const pad = 56;

  // — مرحلهٔ ۱: اندازه‌گیری (تا ارتفاع دقیق پوستر حساب شود) —
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.direction = 'rtl';
  measure.font = `500 25px ${FA_FONT}`;
  const laid = P.sections.map((sec) => ({
    title: sec.title,
    lines: sec.lines.flatMap((l) => wrap(measure, `• ${l}`, W - pad * 2 - 30)),
  }));
  const sectionsH = laid.reduce((a, s) => a + 46 + s.lines.length * 36 + 8 + 22, 0);
  const H = Math.max(760, 300 + 210 + sectionsH + 170);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  // نوار بالا
  const grad = ctx.createLinearGradient(0, 0, W, 250);
  grad.addColorStop(0, '#6C5CD0');
  grad.addColorStop(1, '#4B3FA8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 250);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 46px ${FA_FONT}`;
  ctx.fillText(P.title, W - pad, 92);
  ctx.font = `500 27px ${FA_FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(P.subtitle, W - pad, 140);
  ctx.font = `800 26px ${FA_FONT}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(P.school, W - pad, 196);
  if (P.manager) {
    ctx.font = `500 22px ${FA_FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.textAlign = 'left';
    ctx.fillText(`مدیر: ${P.manager}`, pad, 196);
    ctx.textAlign = 'right';
  }

  // کارت‌های عددی
  const kpiTop = 300;
  const gap = 20;
  const bw = (W - pad * 2 - gap * 3) / 4;
  P.kpis.forEach((k, i) => {
    const x = W - pad - bw - i * (bw + gap);
    ctx.fillStyle = '#F6F5FC';
    ctx.strokeStyle = '#E3E0F5';
    ctx.lineWidth = 2;
    roundRect(ctx, x, kpiTop, bw, 150, 20);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B3FA8';
    ctx.font = `800 44px ${FA_FONT}`;
    ctx.fillText(k.value, x + bw / 2, kpiTop + 72);
    ctx.fillStyle = '#6B7280';
    ctx.font = `500 22px ${FA_FONT}`;
    ctx.fillText(k.label, x + bw / 2, kpiTop + 118);
    ctx.textAlign = 'right';
  });

  // بخش‌ها
  let y = kpiTop + 210;
  laid.forEach((sec) => {
    ctx.fillStyle = '#4B3FA8';
    ctx.fillRect(W - pad, y - 30, 6, 40);
    ctx.font = `800 30px ${FA_FONT}`;
    ctx.fillText(sec.title, W - pad - 18, y);
    y += 46;
    ctx.fillStyle = '#1B2559';
    ctx.font = `500 25px ${FA_FONT}`;
    sec.lines.forEach((ln) => {
      ctx.fillText(ln, W - pad - 24, y);
      y += 36;
    });
    y += 30;
  });

  // پانویس
  ctx.strokeStyle = '#E3E0F5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, H - 110);
  ctx.lineTo(W - pad, H - 110);
  ctx.stroke();
  ctx.fillStyle = '#8A8AA3';
  ctx.font = `500 22px ${FA_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(P.footer, W - pad, H - 64);
  ctx.textAlign = 'left';
  ctx.fillText('modiryar-app.vercel.app', pad, H - 64);
  ctx.textAlign = 'right';

  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function exportWeeklyPng(r: WeeklyReport, fileName: string, _ref?: any, mode: ExportMode = 'save'): Promise<ExportResult> {
  try {
    const canvas = renderWeeklyCanvas(r);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return 'failed';
    const name = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (mode === 'share' && nav?.canShare?.({ files: [file] }) && nav?.share) {
      await nav.share({ files: [file], title: 'گزارش هفتگی مدرسه' });
      return 'shared';
    }
    downloadBlob(blob, name);
    return 'saved';
  } catch {
    return 'failed';
  }
}
