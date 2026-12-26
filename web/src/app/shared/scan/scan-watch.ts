/**
 * SPEC-020 0.3.0 SCAN-111, SCAN-113 (H-1561): the light watch that replaces text reads while a card is held, and the
 * read pace ("burst, then rest"). Pure: pixels and time come in, nothing touches the DOM, the camera or the reader, so
 * both are unit tests.
 *
 * SCAN-080: a `Picture` is a small grey copy of the guide box (45 x 63 px, SCAN-132 (g)). It lives in memory
 * only, is replaced on the next check, and is never stored, sent or logged.
 */
import { SCAN_TUNING } from './scan-tuning';

/** The small grey picture of the guide box, taken with the gate's grab (SCAN-111). */
export interface Picture {
  readonly w: number;
  readonly h: number;
  /** Grey levels 0 to 255, row by row. */
  readonly g: Uint8Array;
}

/** The small grey picture of the part `r` of an RGBA pixel buffer `w` px wide: each of its pixels the mean of those it covers. */
export function pictureOf(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, r: { x: number; y: number; w: number; h: number }): Picture {
  const { w: pw, h: ph } = SCAN_TUNING.picture;
  const g = new Uint8Array(pw * ph);
  const edge = (from: number, size: number, i: number, n: number, max: number) => Math.min(max, Math.max(0, Math.round(from + (size * i) / n)));
  for (let y = 0; y < ph; y++) {
    const y0 = Math.min(h - 1, edge(r.y, r.h, y, ph, h));
    const y1 = Math.max(y0 + 1, edge(r.y, r.h, y + 1, ph, h));
    for (let x = 0; x < pw; x++) {
      const x0 = Math.min(w - 1, edge(r.x, r.w, x, pw, w));
      const x1 = Math.max(x0 + 1, edge(r.x, r.w, x + 1, pw, w));
      let sum = 0;
      for (let i = y0; i < y1; i++) for (let j = (i * w + x0) * 4; j < (i * w + x1) * 4; j += 4) sum += rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29;
      g[y * pw + x] = sum / ((y1 - y0) * (x1 - x0)) / 256;
    }
  }
  return { w: pw, h: ph, g };
}

/** The mean around each point, `r` px either way. */
function meanAround(g: ArrayLike<number>, w: number, h: number, r: number): Float32Array {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) {
      s += g[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + s;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - r) * (w + 1);
    const b = Math.min(h, y + r + 1) * (w + 1);
    for (let x = 0; x < w; x++) {
      const c = Math.max(0, x - r);
      const d = Math.min(w, x + r + 1);
      out[y * w + x] = (sum[b + d] - sum[a + d] - sum[b + c] + sum[a + c]) / (((b - a) / (w + 1)) * (d - c));
    }
  }
  return out;
}

/** A picture without its fine grain (1 px) and its local light (`SCAN_TUNING.picture.lightPx`): what is drawn there. */
const drawings = new WeakMap<Picture, Float32Array>();

function drawingOf(p: Picture): Float32Array {
  let d = drawings.get(p);
  if (!d) {
    const soft = meanAround(p.g, p.w, p.h, 1);
    const light = meanAround(soft, p.w, p.h, SCAN_TUNING.picture.lightPx);
    d = soft.map((v, i) => v - light[i]);
    drawings.set(p, d);
  }
  return d;
}

/**
 * SCAN-111, SCAN-132 (g) (H-1600): how many tiles of the guide box show something else in `b` than in `a`. One score for the
 * whole box can't tell: a fixed background, a glare in one place and the frame all cards share pull it down, so another card on
 * RJ's stand scored 11 to 22 of 100, as a still one may. A tile under a glare in either says nothing, and a background never
 * changes. A card lying still changes none. Pictures of different sizes differ in every tile.
 * `dx`, `dy`: `b` is compared with `a` moved by that many px; no tile reaches past either picture. It stops counting past `most`.
 */
export function changedTiles(a: Picture, b: Picture, dx = 0, dy = 0, most = Infinity): number {
  const { tilePx: t, tileChanged, tileGrey, blown } = SCAN_TUNING.picture;
  const { w, h } = a;
  const [cols, rows] = [Math.floor((w - 6) / t), Math.floor((h - 6) / t)];
  if (b.w !== w || b.h !== h) return cols * rows;
  const [da, db] = [drawingOf(a), drawingOf(b)];
  const n = t * t;
  /** From a pixel of `b` to the one of `a` that shows the same spot. */
  const back = dy * w + dx;
  let changed = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const y0 = inBoth(3 + Math.round((row * (h - 6 - t)) / Math.max(1, rows - 1)), dy, h - t);
      const x0 = inBoth(3 + Math.round((col * (w - 6 - t)) / Math.max(1, cols - 1)), dx, w - t);
      let [sa, sb, saa, sbb, sab, wa, wb] = [0, 0, 0, 0, 0, 0, 0];
      for (let y = y0; y < y0 + t; y++) {
        for (let i = y * w + x0; i < y * w + x0 + t; i++) {
          const [va, vb] = [da[i - back], db[i]];
          sa += va;
          sb += vb;
          saa += va * va;
          sbb += vb * vb;
          sab += va * vb;
          if (a.g[i - back] > blown) wa++;
          if (b.g[i] > blown) wb++;
        }
      }
      if (Math.max(wa, wb) > 0.4 * n) continue;
      const both = (saa + sbb) / n - (sa * sa + sb * sb) / (n * n);
      const common = sab / n - (sa * sb) / (n * n);
      // 0: the same drawing, as strong; 1: nothing in common. Grain on an empty tile fades out.
      if ((both - 2 * common) / (both + 2 * tileGrey * tileGrey) > tileChanged && ++changed > most) return changed;
    }
  }
  return changed;
}

/** The start of a tile nearest to `at` that fits (0 to `last`) both there and `d` px back. */
const inBoth = (at: number, d: number, last: number) => Math.min(last + Math.min(0, d), Math.max(at, 0, d));

/** Blown out over 40 % (a white sheet, a torch): as with a tile, the picture doesn't say what lies there. */
const mostlyBlown = (p: Picture) => p.g.reduce((n, v) => n + +(v > SCAN_TUNING.picture.blown), 0) > 0.4 * p.g.length;

/** SCAN-150 (ii) (H-1919): `b` shows the drawing of `a`, at most shifted by `SCAN_TUNING.shake`: the phone shook. */
export function onlyShifted(a: Picture, b: Picture): boolean {
  const { x, y, tiles } = SCAN_TUNING.shake;
  if (mostlyBlown(a) || mostlyBlown(b)) return false;
  for (let dy = -y; dy <= y; dy++) {
    for (let dx = -x; dx <= x; dx++) if (changedTiles(a, b, dx, dy, tiles) <= tiles) return true;
  }
  return false;
}

/** How much detail a picture has (0 to about 1), with its local light and contrast evened out: an empty table has none. */
export function detailOf(p: Picture): number {
  const { w, h } = p;
  const { lightPx } = SCAN_TUNING.picture;
  const soft = meanAround(meanAround(meanAround(p.g, w, h, 1), w, h, 1), w, h, 1);
  const light = meanAround(soft, w, h, lightPx);
  const raw = soft.map((v, i) => v - light[i]);
  const power = meanAround(raw.map((v) => v * v), w, h, lightPx);
  let sum = 0;
  let squares = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i] / Math.sqrt(power[i] + 36);
    sum += v;
    squares += v * v;
  }
  return (squares - (sum * sum) / raw.length) / raw.length;
}

/** SCAN-111: "another card" = `otherTiles` changed on `checks` checks in a row. */
export class PictureStreak {
  private run = 0;

  constructor(private readonly checks: number = SCAN_TUNING.picture.checks) {}

  /** One check: true once the condition has held `checks` times in a row. */
  see(hit: boolean): boolean {
    this.run = hit ? this.run + 1 : 0;
    return this.run >= this.checks;
  }

  reset(): void {
    this.run = 0;
  }
}

/**
 * SCAN-113 burst, then rest. Sharp time without a lock is counted, from one sharp check to the next (reads running
 * in between count: a phone's read takes about 1.5 s). Time with the gate shut, the picker, the camera menu, a hidden
 * page or a card held does not: the loop calls `pause` then, and the next sharp check starts the count again from
 * there. Past `restAfterMs` the reads rest: one at a time, a new one at most every `restGapMs`.
 */
export class ReadPace {
  private sharpMs = 0;
  private lastSharp: number | null = null;
  private lastStart = -Infinity;

  constructor(private readonly t = SCAN_TUNING) {}

  /** A sharp frame was seen with reads allowed. */
  sharp(now: number): void {
    if (this.lastSharp !== null) this.sharpMs += Math.max(0, now - this.lastSharp);
    this.lastSharp = now;
  }

  /** The gate shut, or reads stopped: the next sharp frame does not count the time in between. */
  pause(): void {
    this.lastSharp = null;
  }

  /** A lock, or another picture: a burst again, and the 10 s count again. */
  reset(): void {
    this.sharpMs = 0;
    this.lastSharp = null;
    this.lastStart = -Infinity;
  }

  get resting(): boolean {
    return this.sharpMs >= this.t.restAfterMs;
  }

  /** How many reads may start now, with `free` workers free and `busy` reads running. */
  slots(now: number, free: number, busy: number): number {
    if (!this.resting) return free;
    return busy === 0 && free > 0 && now - this.lastStart >= this.t.restGapMs ? 1 : 0;
  }

  started(now: number): void {
    this.lastStart = now;
  }
}
