/**
 * SPEC-020 SCAN-183 (b) (H-1900): the closer look at the spot right after the number: is a star printed between it and the slash?
 * Pure pixel work on the read's own grey band, so it looks at the very frame the number was read from, in every direction (the band
 * is upright already), and costs no second reader call.
 *
 * A printed code is three digits, a slash, three digits; a star adds its own width before the slash, and it stands high: nothing
 * of it touches the line the digits stand on. The look finds the slash and compares the widths of its two sides:
 *  - **star**: the number's side is clearly wider than the size's, and next to the slash there is ink above but none at the foot;
 *  - **none**: both sides are about as wide;
 *  - **unsure**: anything else (glare, foil speckle, a blur, art behind the code). It never counts as a star.
 */
import type { Rect } from './scan-geometry';
import { SCAN_TUNING } from './scan-tuning';

/** The code's line, cut from the grey band of one read, in memory only and as long as the read is evidence (SCAN-080, 5 s). */
export interface Spot {
  readonly gray: Uint8Array;
  readonly w: number;
  readonly h: number;
}

export type StarSign = 'star' | 'none' | 'unsure';

/** The spot around `box` (the words of the code) in a band of `w` x `h` grey pixels; null when the box is no line of text. */
export function cutSpot(gray: Uint8Array, w: number, h: number, box: Rect): Spot | null {
  if (!(box.h >= 6 && box.w > box.h)) return null;
  const pad = box.h * SCAN_TUNING.starLook.pad;
  const [x0, y0] = [Math.max(0, Math.floor(box.x - pad)), Math.max(0, Math.floor(box.y - pad))];
  const [x1, y1] = [Math.min(w, Math.ceil(box.x + box.w + pad)), Math.min(h, Math.ceil(box.y + box.h + pad))];
  const out = new Uint8Array((x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++) out.set(gray.subarray(y * w + x0, y * w + x1), (y - y0) * (x1 - x0));
  return { gray: out, w: x1 - x0, h: y1 - y0 };
}

/** The spot `by` times as large (bilinear). */
function enlarge(s: Spot, by: number): Spot {
  const [w, h] = [s.w * by, s.h * by];
  const gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(s.h - 1, (y + 0.5) / by - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(s.h - 1, y0 + 1);
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(s.w - 1, (x + 0.5) / by - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(s.w - 1, x0 + 1);
      const top = s.gray[y0 * s.w + x0] * (x0 + 1 - sx) + s.gray[y0 * s.w + x1] * (sx - x0);
      const low = s.gray[y1 * s.w + x0] * (x0 + 1 - sx) + s.gray[y1 * s.w + x1] * (sx - x0);
      gray[y * w + x] = top * (y0 + 1 - sy) + low * (sy - y0);
    }
  }
  return { gray, w, h };
}

/** What lies behind the text at each column: the median of the columns within `r` (text covers less than half of them). */
function background(s: Spot, r: number): Uint8Array {
  const out = new Uint8Array(s.w);
  const hist = new Uint32Array(256);
  let n = 0;
  const column = (x: number, by: 1 | -1) => {
    for (let y = 0; y < s.h; y++) hist[s.gray[y * s.w + x]] += by;
    n += by * s.h;
  };
  for (let x = 0; x < Math.min(r, s.w); x++) column(x, 1);
  for (let x = 0; x < s.w; x++) {
    if (x + r < s.w) column(x + r, 1);
    if (x - r - 1 >= 0) column(x - r - 1, -1);
    let [sum, v] = [0, 0];
    while (v < 255 && (sum += hist[v]) * 2 < n) v++;
    out[x] = v;
  }
  return out;
}

/** The ink of one polarity, 0 to 1 of the print's own strength; null when there is no print to speak of. */
function inkOf(s: Spot, back: Uint8Array, light: boolean): Float32Array | null {
  const ink = new Float32Array(s.w * s.h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < ink.length; i++) {
    const d = light ? s.gray[i] - back[i % s.w] : back[i % s.w] - s.gray[i];
    hist[(ink[i] = Math.max(0, d))]++;
  }
  let [n, full] = [ink.length * SCAN_TUNING.starLook.printShare, 255];
  while (full > 0 && (n -= hist[full]) > 0) full--;
  if (full < SCAN_TUNING.starLook.minContrast) return null;
  for (let i = 0; i < ink.length; i++) ink[i] = Math.min(1, ink[i] / full);
  return ink;
}

/** The rows the digits stand in: from the first to the last row with a fair share of ink, around the middle. */
function rowsOf(ink: Float32Array, w: number, h: number): [number, number] {
  const row = Array.from({ length: h }, (_, y) => {
    let n = 0;
    for (let x = 0; x < w; x++) if (ink[y * w + x] >= 0.5) n++;
    return n;
  });
  const middle = row.slice(Math.floor(h * 0.3), Math.ceil(h * 0.7)).sort((a, b) => a - b);
  const least = middle[middle.length >> 1] * 0.4;
  let [top, foot] = [h >> 1, h >> 1];
  while (top > 0 && row[top - 1] >= least) top--;
  while (foot < h - 1 && row[foot + 1] >= least) foot++;
  return [top, foot];
}

/** SCAN-183 (b): is there a star between the number and the slash? */
export function starSign(spot: Spot): StarSign {
  const t = SCAN_TUNING.starLook;
  const s = enlarge(spot, t.scale);
  const back = background(s, Math.round(s.h * 0.6));
  // Real cards print the code in white; a dark print is looked at too.
  for (const light of [true, false]) {
    const ink = inkOf(s, back, light);
    const sign = ink && signIn(ink, s.w, s.h);
    if (sign) return sign;
  }
  return 'unsure';
}

/** The sign in one polarity's ink; null when no `NNN/SSS` is found there. */
function signIn(ink: Float32Array, w: number, h: number): StarSign | null {
  const t = SCAN_TUNING.starLook;
  const [top, foot] = rowsOf(ink, w, h);
  const H = foot - top + 1;
  if (H < h * 0.3) return null;
  const at = (x: number, y: number) => (x < 0 || x >= w ? 0 : ink[y * w + Math.round(x)] || 0);
  // A bullet is no part of the code: its columns have ink at half height only.
  const inked = Array.from({ length: w }, (_, x) => {
    for (let y = top; y <= foot; y++) if (at(x, y) >= t.ink && Math.abs(y - (top + foot) / 2) > H * 0.25) return true;
    return false;
  });
  /** From `x` to the first blank as wide as a space. */
  const end = (x: number, step: 1 | -1) => {
    let last = x;
    for (let i = x; i >= 0 && i < w && Math.abs(i - last) <= H * t.space; i += step) if (inked[i]) last = i;
    return Math.abs(last - x) / H;
  };
  let best: { x: number; ink: number; left: number; right: number } | null = null;
  for (let slope = t.slash.from; slope <= t.slash.to; slope += 0.05) {
    for (let x = 0; x < w; x++) {
      // `x`: the slash at half height. A `2` or a `7` has a full stroke of that slant too, but ink left of its top or right of its foot.
      const on = (y: number) => x + slope * ((top + foot) / 2 - y);
      let sum = 0;
      for (let y = top; y <= foot; y++) sum += at(on(y), y);
      let corner = 0;
      for (let i = 0; i < H / 4; i++) corner += at(on(top + i) - H * t.slash.clear, top + i) + at(on(foot - i) + H * t.slash.clear, foot - i);
      const line = sum / H - corner / H;
      if (line < t.slash.ink || line <= (best?.ink ?? 0)) continue;
      const [left, right] = [end(x, -1), end(x, 1)];
      if (left >= t.side.from && right >= t.side.from) best = { x, ink: line, left, right };
    }
  }
  if (!best) return null;
  // Art as bright as the print runs on from the size: the widths say nothing.
  if (best.right > t.side.to) return 'unsure';
  /** The share of the columns next to the slash with ink between two heights (0: the top, 1: the foot). */
  const beside = (from: number, to: number) => {
    let [n, all] = [0, 0];
    for (let x = Math.round(best.x - H * t.beside.from); x <= best.x - H * t.beside.to; x++, all++) {
      for (let y = Math.round(top + H * from); y <= top + H * to; y++)
        if (at(x, y) >= t.ink) {
          n++;
          break;
        }
    }
    return all ? n / all : 0;
  };
  const wider = best.left / best.right;
  const above = beside(0, t.beside.foot);
  const below = beside(t.beside.foot, 1);
  if (wider >= t.star.wider && wider <= t.star.widest && above >= t.star.above && below <= t.star.below) return 'star';
  if (wider >= t.none.narrowest && wider <= t.none.wider) return 'none';
  return 'unsure';
}
