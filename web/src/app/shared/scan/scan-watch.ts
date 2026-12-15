/**
 * SPEC-020 0.3.0 SCAN-111, SCAN-113 (H-1561): the light watch that replaces text reads while a card is held, and the
 * read pace ("burst, then rest"). Pure: pixels and time come in, nothing touches the DOM, the camera or the reader, so
 * both are unit tests.
 *
 * SCAN-080: a `Picture` is the gate's small grey copy of the code band (64 px on its short side). It lives in memory
 * only, is replaced on the next check, and is never stored, sent or logged.
 */
import { SCAN_TUNING } from './scan-tuning';

/** The gate's small grey picture of the code band (SCAN-029, SCAN-111). */
export interface Picture {
  readonly w: number;
  readonly h: number;
  /** Grey levels 0 to 255, row by row. */
  readonly g: Uint8Array;
}

/** The grey picture of an RGBA pixel buffer (the gate's `getImageData`). */
export function pictureOf(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Picture {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return { w, h, g };
}

/**
 * SCAN-111: how different two pictures are: the mean absolute grey difference (of 255) at the best of the shifts up
 * to `shift` px either way (a card that moved a little is the same card), over the pictures' common inner part.
 * Pictures of different sizes (the guide box changed) are as different as can be (255).
 */
export function pictureDiff(a: Picture, b: Picture, shift: number = SCAN_TUNING.picture.shiftPx): number {
  if (a.w !== b.w || a.h !== b.h) return 255;
  const m = Math.max(0, Math.min(shift, Math.floor((Math.min(a.w, a.h) - 2) / 2)));
  const n = (a.w - 2 * m) * (a.h - 2 * m);
  if (n <= 0) return 255;
  const at = (dx: number, dy: number, stop: number): number => {
    const limit = stop * n;
    let s = 0;
    for (let y = m; y < a.h - m; y++) {
      const ra = y * a.w;
      const rb = (y + dy) * a.w + dx;
      for (let x = m; x < a.w - m; x++) s += Math.abs(a.g[ra + x] - b.g[rb + x]);
      if (s > limit) return Infinity; // already worse than the best so far
    }
    return s / n;
  };
  let best = at(0, 0, Infinity);
  // A still card: no search (the common case while a card is held).
  if (best <= SCAN_TUNING.picture.backBelow / 2) return best;
  for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) if (dx || dy) best = Math.min(best, at(dx, dy, best));
  return best;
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
