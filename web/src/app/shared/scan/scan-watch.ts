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

/** The grey picture of an RGBA pixel buffer (a canvas's `getImageData`). */
export function pictureOf(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Picture {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return { w, h, g };
}

/** What the comparison looks at: the picture without its fine grain, its local light and its local contrast, at four half-pixel places. */
const details = new WeakMap<Picture, Float32Array[]>();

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

function detailsOf(p: Picture): Float32Array[] {
  let d = details.get(p);
  if (!d) {
    const { w, h } = p;
    const { lightPx, contrastPx } = SCAN_TUNING.picture;
    const soft = meanAround(meanAround(meanAround(p.g, w, h, 1), w, h, 1), w, h, 1);
    const light = meanAround(soft, w, h, lightPx);
    const raw = soft.map((v, i) => v - light[i]);
    const power = meanAround(raw.map((v) => v * v), w, h, contrastPx);
    // Even contrast: else the bright frame and text every Battlefield shares outweigh its art. Under about 6 grey levels it fades.
    const base = raw.map((v, i) => v / Math.sqrt(power[i] + 36));
    const moved = (ax: number, ay: number) => {
      const o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        const y1 = Math.min(h - 1, y + ay) * w;
        for (let x = 0; x < w; x++) {
          const x1 = Math.min(w - 1, x + ax);
          o[y * w + x] = (base[y * w + x] + base[y * w + x1] + base[y1 + x] + base[y1 + x1]) / 4;
        }
      }
      return o;
    };
    d = [base, moved(1, 0), moved(0, 1), moved(1, 1)];
    details.set(p, d);
  }
  return d;
}

/**
 * SCAN-111, SCAN-132 (g) (H-1569): how different two pictures of the guide box are, 0 (the same card) to 100 (nothing in
 * common): 100 x (1 - the correlation of their details) at the best of the shifts up to `shiftPx` either way, then half a
 * pixel around it. The local light and contrast are taken out first, so a shadow, a glare or the camera's exposure is no other card; the
 * whole card is compared, art included, because the code band alone looks the same on many cards. Pictures of different
 * sizes, or one of them flat, are as different as can be.
 */
export function pictureDiff(a: Picture, b: Picture, shift: number = SCAN_TUNING.picture.shiftPx): number {
  if (a.w !== b.w || a.h !== b.h) return 100;
  const { w, h } = a;
  const m = Math.max(0, Math.min(shift, Math.floor((Math.min(w, h) - 2) / 2)));
  const n = (w - 2 * m) * (h - 2 * m);
  const [pa] = detailsOf(a);
  const pb = detailsOf(b);
  let sa = 0;
  let saa = 0;
  for (let y = m; y < h - m; y++) {
    for (let x = m; x < w - m; x++) {
      const v = pa[y * w + x];
      sa += v;
      saa += v * v;
    }
  }
  const va = saa - (sa * sa) / n;
  const flat = 0.05 * n;
  const at = (q: Float32Array, dx: number, dy: number): number => {
    let sb = 0;
    let sbb = 0;
    let sab = 0;
    for (let y = m; y < h - m; y++) {
      let i = y * w + m;
      let j = (y + dy) * w + m + dx;
      for (let x = m; x < w - m; x++, i++, j++) {
        const v = q[j];
        sb += v;
        sbb += v * v;
        sab += pa[i] * v;
      }
    }
    const vb = sbb - (sb * sb) / n;
    // A flat picture has nothing to compare: two of them are the same.
    if (va < flat || vb < flat) return va < flat && vb < flat ? 0 : 100;
    return 100 * (1 - (sab - (sa * sb) / n) / Math.sqrt(va * vb));
  };
  let best = at(pb[0], 0, 0);
  // A still card: no search (the common case while a card is held).
  if (best <= SCAN_TUNING.picture.backBelow / 2) return best;
  let bx = 0;
  let by = 0;
  for (let dy = -m; dy <= m; dy++) {
    for (let dx = -m; dx <= m; dx++) {
      const d = at(pb[0], dx, dy);
      if (d < best) [best, bx, by] = [d, dx, dy];
    }
  }
  for (let dy = Math.max(-m, by - 1); dy <= by; dy++) for (let dx = Math.max(-m, bx - 1); dx <= bx; dx++) for (const q of [pb[1], pb[2], pb[3]]) best = Math.min(best, at(q, dx, dy));
  return best;
}

/** How much detail a picture has (0 to about 1), evened out as for `pictureDiff`. */
export function detailOf(p: Picture): number {
  const [d] = detailsOf(p);
  let sum = 0;
  let squares = 0;
  for (const v of d) {
    sum += v;
    squares += v * v;
  }
  return (squares - (sum * sum) / d.length) / d.length;
}

/** SCAN-111: "another card" = more than `otherAbove` on `checks` checks in a row; "back" = under `backBelow` as often. */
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
