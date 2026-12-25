/**
 * خوانندهٔ سبک PNG و ICO فقط برای تست‌ها (بدون وابستگی بیرونی).
 * فقط PNG هشت‌بیتی و غیردرهم‌تنیده و ICO با تصویر PNG یا BMP ۲۴/۳۲ بیتی را می‌خواند.
 */
import { inflateSync } from 'node:zlib';

export type Rgba = { width: number; height: number; data: Uint8Array };

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function isPng(buf: Buffer): boolean {
  return buf.length > 8 && buf.subarray(0, 8).equals(PNG_SIG);
}

export function decodePng(buf: Buffer): Rgba {
  if (!isPng(buf)) throw new Error('فایل PNG نیست');
  let off = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const body = buf.subarray(off + 8, off + 8 + len);
    off += 12 + len;
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      bitDepth = body[8];
      colorType = body[9];
      interlace = body[12];
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      break;
    }
  }
  if (bitDepth !== 8 || interlace !== 0) throw new Error(`PNG پشتیبانی‌نشده: عمق ${bitDepth}، interlace ${interlace}`);
  const channels = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[colorType];
  if (!channels) throw new Error(`نوع رنگ PNG پشتیبانی‌نشده: ${colorType}`);

  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = new Uint8Array(stride * height);
  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const row = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[cur + x - channels] : 0;
      const b = y > 0 ? out[cur - stride + x] : 0;
      const c = x >= channels && y > 0 ? out[cur - stride + x - channels] : 0;
      let v = row[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) v += paeth(a, b, c);
      else if (filter !== 0) throw new Error(`فیلتر PNG ناشناخته: ${filter}`);
      out[cur + x] = v & 255;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels, d = i * 4;
    if (channels === 1) { rgba[d] = rgba[d + 1] = rgba[d + 2] = out[s]; rgba[d + 3] = 255; }
    else if (channels === 2) { rgba[d] = rgba[d + 1] = rgba[d + 2] = out[s]; rgba[d + 3] = out[s + 1]; }
    else if (channels === 3) { rgba[d] = out[s]; rgba[d + 1] = out[s + 1]; rgba[d + 2] = out[s + 2]; rgba[d + 3] = 255; }
    else { rgba[d] = out[s]; rgba[d + 1] = out[s + 1]; rgba[d + 2] = out[s + 2]; rgba[d + 3] = out[s + 3]; }
  }
  return { width, height, data: rgba };
}

/** خواندن همهٔ تصویرهای یک فایل ICO */
export function decodeIco(buf: Buffer): Rgba[] {
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) throw new Error('فایل ICO معتبر نیست');
  const count = buf.readUInt16LE(4);
  const images: Rgba[] = [];
  for (let i = 0; i < count; i++) {
    const e = 6 + i * 16;
    const w = buf[e] || 256;
    const h = buf[e + 1] || 256;
    const bpp = buf.readUInt16LE(e + 6);
    const size = buf.readUInt32LE(e + 8);
    const off = buf.readUInt32LE(e + 12);
    const body = buf.subarray(off, off + size);
    if (isPng(body)) {
      images.push(decodePng(body));
      continue;
    }
    // BMP: سربرگ DIB + پیکسل‌های پایین‌به‌بالا
    const biSize = body.readUInt32LE(0);
    const bw = body.readInt32LE(4);
    const bh = Math.abs(body.readInt32LE(8)) / 2;
    const dibBpp = body.readUInt16LE(14);
    if (dibBpp !== 32 && dibBpp !== 24) throw new Error(`ICO bitmap ${dibBpp}bpp پشتیبانی نمی‌شود`);
    const step = dibBpp / 8;
    const rowBytes = Math.ceil((bw * step) / 4) * 4;
    const px = body.subarray(biSize);
    const data = new Uint8Array(bw * bh * 4);
    for (let y = 0; y < bh; y++) {
      const srcRow = (bh - 1 - y) * rowBytes;
      for (let x = 0; x < bw; x++) {
        const s = srcRow + x * step, d = (y * bw + x) * 4;
        data[d] = px[s + 2]; data[d + 1] = px[s + 1]; data[d + 2] = px[s];
        data[d + 3] = dibBpp === 32 ? px[s + 3] : 255;
      }
    }
    images.push({ width: bw, height: bh, data });
  }
  return images;
}

/** ترکیب تصویر روی یک رنگ پس‌زمینه (برای لایه‌های شفاف) */
export function flatten(img: Rgba, bg: [number, number, number] = [244, 249, 249]): Rgba {
  const data = new Uint8Array(img.data.length);
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] / 255;
    data[i] = Math.round(img.data[i] * a + bg[0] * (1 - a));
    data[i + 1] = Math.round(img.data[i + 1] * a + bg[1] * (1 - a));
    data[i + 2] = Math.round(img.data[i + 2] * a + bg[2] * (1 - a));
    data[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}

/** میانگین رنگ در شبکه‌ای n×n (برای مقایسهٔ تصویرهایی با اندازهٔ متفاوت) */
export function averageGrid(img: Rgba, n = 16): number[] {
  const sums = new Float64Array(n * n * 3);
  const counts = new Float64Array(n * n);
  for (let y = 0; y < img.height; y++) {
    const gy = Math.min(n - 1, Math.floor((y * n) / img.height));
    for (let x = 0; x < img.width; x++) {
      const gx = Math.min(n - 1, Math.floor((x * n) / img.width));
      const i = (y * img.width + x) * 4;
      const c = gy * n + gx;
      sums[c * 3] += img.data[i];
      sums[c * 3 + 1] += img.data[i + 1];
      sums[c * 3 + 2] += img.data[i + 2];
      counts[c] += 1;
    }
  }
  const grid: number[] = [];
  for (let c = 0; c < n * n; c++) {
    const k = counts[c] || 1;
    grid.push(sums[c * 3] / k, sums[c * 3 + 1] / k, sums[c * 3 + 2] / k);
  }
  return grid;
}

/** میانگین اختلاف مطلق دو شبکه (۰ تا ۲۵۵) */
export function gridDiff(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}
