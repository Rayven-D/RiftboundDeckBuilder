/**
 * SPEC-020 0.3.0 (H-1561): heat and lag, as pure tests: the hold after a lock (SCAN-110), the picture check
 * (SCAN-111), a swap during the countdown and its held lock or picker (SCAN-112), burst then rest (SCAN-113), the
 * gate's pace (SCAN-114) and the states that stop all reads (SCAN-115). The fake-camera checks of ACs 66 to 75 are in
 * `e2e/camera-scan-heat-h1561.e2e.ts`.
 */
import { ScanDecider, filterOf, type CodeRead, type Decision, type PickerRequest, type Tick } from './scan-decider';
import { FramePace, nextVideoFrame } from './scan-loop';
import { SCAN_TUNING } from './scan-tuning';
import { PictureStreak, ReadPace, changedTiles, pictureOf, type Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, realScan } from './testing/scan-fixtures';

const { w: W, h: H } = SCAN_TUNING.picture;

const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const tick = (code: CodeRead | null, ...names: string[]): Tick => ({ code, names: names.map(nameRead) });
const lockOf = (r: Decision | null) => (r?.kind === 'lock' ? r.lock : null);
const pickerOf = (r: Decision | null) => (r?.kind === 'picker' ? r.picker : null);
const A = () => codeRead('OGN • 247/298', 90);
const B = () => codeRead('OGN • 265/298', 90);
const PIC_A = cardPicture(1);
const PIC_B = cardPicture(2);

const JINX = 'Jinx\nDEMOLITIONIST';
const DAUGHTER = 'Daughter of the Void';

/** Card A locked at `at`, held with the picture its lock was read from. */
function lockedA(at = 1000): ScanDecider {
  const d = decider();
  expect(lockOf(d.handle(tick(A()), at))?.printing.code).toBe('OGN-247/298');
  d.readFrom(PIC_A);
  d.picture(PIC_A, at + 20);
  return d;
}

/** Two pictures of `pic` from `from`: laid there (the first one moves, seen at once), then standing still: the reads may start. */
function laid(d: ScanDecider, pic: Picture, from: number): void {
  expect(checks(d, pic, from, 1)).toEqual(['another']);
  expect(d.readSlots(from, 2, 0)).toBe(0);
  checks(d, pic, from + 66, 3);
}

/** `n` picture checks of `pic`, 66 ms apart from `from`; the events they gave. */
function checks(d: ScanDecider, pic: Picture, from: number, n = 3): (string | null)[] {
  return Array.from({ length: n }, (_, i) => d.picture(pic, from + i * 66));
}

/** The last card's own name read at `t`, in a frame taken then (and A's code: other prints have its name): it is held, with its notice. */
function readName(d: ScanDecider, name: string, t: number, pic: Picture | null = PIC_A): Decision {
  d.noteName(nameRead(name), t, t, pic);
  if (name === DAUGHTER) d.noteCode(A(), t, t);
  return d.handle({ code: undefined }, t);
}

describe('SPEC-020 the picture check (SCAN-111)', () => {
  const OTHER = SCAN_TUNING.picture.otherTiles;
  const lit = (p: Picture, f: (x: number, y: number, v: number) => number): Picture => ({ ...p, g: p.g.map((v, i) => Math.max(0, Math.min(255, f(i % p.w, Math.floor(i / p.w), v)))) });

  it('SCAN-111, SCAN-132 (g) / AC 118 the measure: the same picture changes no tile, nor does grain; another card changes at least `otherTiles`; pictures of different sizes differ in all', () => {
    expect(changedTiles(PIC_A, PIC_A)).toBe(0);
    expect(changedTiles(PIC_A, lit(PIC_A, (x, y, v) => v + ((x * 7 + y * 13) % 11) - 5))).toBe(0);
    for (const [a, b] of [
      [1, 2],
      [1, 3],
      [2, 3],
      [4, 5],
    ])
      expect(changedTiles(cardPicture(a), cardPicture(b))).toBeGreaterThanOrEqual(OTHER);
    expect(changedTiles(PIC_A, { w: 64, h: 64, g: new Uint8Array(64 * 64) })).toBe(24);
  });

  it('SCAN-111, SCAN-132 (g) / AC 118 a change of light is no other card: darker, brighter, a shadow or a glare over a part; and another card is another card in any light', () => {
    const lights: ((x: number, y: number, v: number) => number)[] = [
      (_x, _y, v) => v * 0.6,
      (_x, _y, v) => v * 0.7 + 70,
      (x, _y, v) => v * (0.55 + (0.45 * x) / W),
      (x, y, v) => v + 60 * Math.exp(-((x - 25) ** 2 + (y - 20) ** 2) / 200) * (v < 190 ? 1 : 0.2),
    ];
    for (const f of lights) {
      expect(changedTiles(lit(PIC_A, f), PIC_A)).toBeLessThan(OTHER);
      expect(changedTiles(lit(PIC_B, f), PIC_A)).toBeGreaterThanOrEqual(OTHER);
    }
  });

  it("SCAN-111 (RJ's stand, 2026-12-16) another card in the middle of a fixed background, under a torch glare in one place, is another card; the same scene still is not", () => {
    const scene = (card: number) => {
      const inner = cardPicture(card);
      // The card fills two thirds of the box; the rest never changes.
      const at = lit(cardPicture(9), (x, y, v) => (x >= 3 && x < 35 && y >= 15 && y < 60 ? inner.g[Math.min(H - 1, Math.round(((y - 15) * H) / 45)) * W + Math.min(W - 1, Math.round(((x - 3) * W) / 32))] : v));
      return lit(at, (x, y, v) => v + 255 * Math.max(0, 1.4 - Math.hypot(x - 19, y - 27) / 6));
    };
    for (const card of [2, 4, 5, 6, 7]) expect(changedTiles(scene(1), scene(card))).toBeGreaterThanOrEqual(OTHER);
    expect(changedTiles(scene(1), lit(scene(1), (_x, _y, v) => v * 0.97))).toBe(0);
  });

  it('SCAN-111 a glare alone over a part of the card, or a flat picture beside itself, changes nothing; a card beside an empty table does', () => {
    const flat = (v: number): Picture => ({ w: W, h: H, g: new Uint8Array(W * H).fill(v) });
    expect(changedTiles(PIC_A, lit(PIC_A, (x, y, v) => (Math.hypot(x - 15, y - 20) < 7 ? 255 : v)))).toBeLessThan(OTHER);
    expect(changedTiles(flat(120), PIC_A)).toBeGreaterThanOrEqual(OTHER);
    expect(changedTiles(flat(120), flat(60))).toBe(0);
  });

  it('AC 165 / SCAN-111, SCAN-100, SCAN-132 (g) the values: the whole box at 45 x 63 px in tiles of 9, 4 changed tiles on 2 checks in a row', () => {
    expect(SCAN_TUNING.picture).toEqual({ w: 45, h: 63, tilePx: 9, tileChanged: 0.45, tileGrey: 8, blown: 244, otherTiles: 4, resetTiles: 2, checks: 2, lightPx: 6, jitterOver: 9, jitterMax: 6 });
  });

  it("SCAN-111 the grey picture cut from the gate's RGBA copy: the box's part of it, each pixel the mean of those it covers", () => {
    const [w, h] = [W * 2 + 4, H * 2];
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 0; y < h; y++) for (let x = 4; x < w; x++) rgba.fill((x - 4) % 2 ? 100 : 60, (y * w + x) * 4, (y * w + x) * 4 + 3);
    const p = pictureOf(rgba, w, h, { x: 4, y: 0, w: W * 2, h: H * 2 });
    expect([p.w, p.h, new Set(p.g).size, p.g[0]]).toEqual([W, H, 1, 80]);
  });

  it('AC 165 / SCAN-111 two checks in a row: one, then a break, is nothing', () => {
    const s = new PictureStreak();
    expect([s.see(true), s.see(false), s.see(true), s.see(true)]).toEqual([false, false, false, true]);
  });

  it('AC 165 / SCAN-111 a held card whose picture slowly turns into another one, with no movement to see, is another card after 2 checks', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_A, 4100, 4);
    readName(d, DAUGHTER, 4500);
    const mix = (k: number): Picture => ({ ...PIC_A, g: PIC_A.g.map((v, i) => v + (PIC_B.g[i] - v) * k) });
    const events: (string | null)[] = [];
    for (let i = 1; i <= 24; i++) events.push(d.picture(mix(i / 24), 4600 + i * 66));
    expect(events.filter(Boolean)).toEqual(['another']);
    const first = events.indexOf('another');
    expect([1, 2].map((n) => changedTiles(PIC_A, mix((first + 2 - n) / 24)) >= OTHER)).toEqual([true, true]);
    expect(d.isHeld).toBe(false);
  });
});

describe('SPEC-020 the held card (SCAN-110, SCAN-150, SCAN-158)', () => {
  it('AC 67, AC 160 / SCAN-110, SCAN-158 after the lock one read at a time for 2 s, the full scan from 1 s before zero (RJ Q53), and no more new reads once the card is read again; the status is the countdown, then "Looking for a card", then "Card already scanned."', () => {
    const d = lockedA(1000);
    expect(d.heldStatus()).toBe('paused');
    expect(d.readSlots(1100, 2, 0)).toBe(0);
    expect(d.readSlots(1300, 2, 0)).toBe(1);
    expect(d.readSlots(1300, 1, 1)).toBe(0);
    for (let t = 1100; t < 4000; t += 66) {
      expect(d.endPauseIfDue(t)).toBe(false);
      expect(d.picture(PIC_A, t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBeLessThanOrEqual(t < 3000 ? 1 : 2);
    }
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect(d.readSlots(4000, 2, 0)).toBe(2);
    expect(d.heldStatus()).toBe('looking');
    expect(readName(d, DAUGHTER, 4600)).toEqual({ kind: 'idle', status: 'same-card' });
    for (let t = 4700; t < 16_000; t += 66) {
      expect(d.picture(PIC_A, t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBe(0);
    }
    expect([d.phase, d.isHeld, d.heldStatus()]).toEqual(['scanning', true, 'same-card']);
  });

  it('SCAN-110, SCAN-151 a read of a frame from before the add counts for nothing', () => {
    const d = lockedA(1000);
    d.noteCode(B(), 1300, 900);
    d.noteName(nameRead('Herald of the Arcane'), 1300, 900);
    d.endPauseIfDue(4000);
    expect(d.handle(tick(null), 4100)).toEqual({ kind: 'idle', status: 'looking' });
  });

  it('AC 73 / SCAN-132 (b) "Scan anyway" while held: no new read before the press, both workers right after it', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    readName(d, DAUGHTER, 4100);
    for (let t = 4200; t < 5000; t += 66) {
      expect(d.picture(PIC_A, t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBe(0);
    }
    d.scanAnyway(5000);
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(5010, 2, 0)).toBe(2);
    expect(lockOf(d.handle(tick(A()), 5300))?.printing.code).toBe('OGN-247/298');
  });

  it('SCAN-110 (b) / SCAN-028 (a) an empty table for 0.8 s: the card has left; shown again it locks again, by its code and name', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    readName(d, DAUGHTER, 4100);
    for (const t of [5000, 5400, 5700]) d.handle({ soft: true }, t);
    expect(d.handle(tick(A(), DAUGHTER), 5750).kind).toBe('idle');
    for (const t of [6000, 6400, 6800]) d.handle({ soft: true }, t);
    expect(d.readSlots(6900, 2, 0)).toBe(2);
    expect(lockOf(d.handle(tick(A(), DAUGHTER), 7000))?.printing.code).toBe('OGN-247/298');
  });

  it('AC 71 / SCAN-110, SCAN-028 (a) covered 0.1 s, then 0.6 s: the notice goes, the card is read again, and no copy is added', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_A, 4050);
    readName(d, DAUGHTER, 4300);
    for (const [from, ms] of [
      [5000, 100],
      [7000, 600],
    ]) {
      for (let t = from; t <= from + ms; t += 50) d.handle({ soft: true }, t);
      expect([d.isHeld, d.heldStatus()]).toEqual([false, 'looking']);
      checks(d, PIC_A, from + ms + 66);
      expect(d.handle(tick(A(), DAUGHTER), from + ms + 500)).toEqual({ kind: 'idle', status: 'same-card' });
    }
  });

  it('AC 162 / SCAN-110, SCAN-154 a picker choice and Skip: the 3 s, then a full scan; reading the same card again adds nothing', () => {
    for (const choose of [true, false]) {
      const d = decider();
      d.handle(tick(null), 0);
      const named = pickerOf(d.handle(tick(null, JINX), 6000))!;
      d.chosen(named, choose ? named.best : null, 7000);
      expect([d.phase, d.isHeld, d.heldStatus()]).toEqual(['paused', false, 'paused']);
      expect(d.endPauseIfDue(10_000)).toBe(true);
      expect(d.readSlots(10_010, 2, 0)).toBe(2);
      // Any print of it may lie there after Skip: its name is enough, once no other print is read for `printWaitMs`.
      expect(readName(d, JINX, 10_100).kind).toBe('idle');
      expect(readName(d, JINX, 10_000 + SCAN_TUNING.printWaitMs)).toEqual({ kind: 'idle', status: 'same-card' });
    }
  });

  describe('AC 120, AC 121 / SCAN-121 (f2), SCAN-112 (a) (H-1571) after a choice in a picker that opened by itself, another card in the box is added when the 3 s end; the same card is not', () => {
    const PIC_C = cardPicture(3);
    /** Each picker, opened for the card of PIC_A at about 1000. */
    const opened: Record<string, () => { d: ScanDecider; request: PickerRequest; name: string; pic?: Picture }> = {
      'a confident lock with another name (RJ Q25)': () => {
        const d = decider();
        const l = lockOf(d.handle(tick(B()), 1000))!;
        return { d, request: d.checkName(l, nameRead(JINX))!, name: 'Herald of the Arcane' };
      },
      'confirm (2 of 3)': () => {
        const d = decider();
        d.handle(tick(codeRead('OGN • 265/298', 45, 'up', 'adapt')), 900);
        const l = lockOf(d.handle(tick(codeRead('OGN • 265/298', 45, 'up', 'otsu')), 1000))!;
        return { d, request: d.checkName(l, nameRead(JINX))!, name: 'Herald of the Arcane' };
      },
      'name only': () => {
        const d = decider();
        d.handle(tick(null), -5000);
        return { d, request: pickerOf(d.handle(tick(null, JINX), 1000))!, name: JINX };
      },
      'partial code': () => {
        const d = decider();
        let request: PickerRequest | null = null;
        for (let t = 0; t <= 2600 && !request; t += 200) request = pickerOf(d.handle(tick(codeRead('SFD 203/2', 90)), t));
        return { d, request: request!, name: 'Battle Mistress' };
      },
      'partial code, reached in the countdown': () => {
        const d = lockedA(-5000);
        laid(d, PIC_B, -4900);
        for (let t = -4500; t < -2200; t += 200) d.handle(tick(codeRead('SFD 203/2', 90)), t);
        expect(d.handle(tick(codeRead('SFD 203/2', 90)), -2200)).toEqual({ kind: 'idle', status: 'paused' });
        d.endPauseIfDue(-2000);
        return { d, request: pickerOf(d.takeFired())!, name: 'Battle Mistress', pic: PIC_B };
      },
    };
    for (const [what, open] of Object.entries(opened)) {
      it(what, () => {
        const { d, request } = open();
        expect(d.phase).toBe('picker');
        d.halt(4000); // RJ Q35: paused while it is open; that takes nothing the picker needs
        expect(d.phase).toBe('picker');
        d.chosen(request, request.best, 5000);
        checks(d, PIC_C, 5060);
        expect(d.phase).toBe('paused');
        // Both filters: one character from a card of the pile (OGN-247).
        for (const [i, bin] of (['adapt', 'otsu'] as const).entries()) expect(d.handle(tick(codeRead('OGN • 147/298', 90, 'up', bin)), 5600 + i * 500)).toEqual({ kind: 'idle', status: 'paused' });
        expect(d.endPauseIfDue(7999)).toBe(false);
        expect(d.endPauseIfDue(8000)).toBe(true);
        expect(lockOf(d.takeFired())?.printing.code).toBe('OGN-147/298');

        const same = open();
        same.d.chosen(same.request, same.request.best, 5000);
        for (let t = 5060, i = 0; t < 20_000; t += 66, i++) {
          expect(same.d.picture(same.pic ?? PIC_A, t)).toBeNull();
          same.d.endPauseIfDue(t);
          expect(same.d.takeFired()).toBeNull();
          if (i % 8 === 0) expect(same.d.handle(i % 16 ? tick(null, same.name) : tick(codeRead(same.request.best.code, 90)), t).kind).toBe('idle');
        }
        expect(same.d.heldStatus()).toBe('same-card');
      });
    }
  });

  it("SCAN-110 after a camera restart (warm-up) the reads run again; the last card's own name holds it again with no add", () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    d.warmUp();
    d.start();
    expect([d.isHeld, d.heldStatus()]).toEqual([false, 'looking']);
    expect(d.handle(tick(A(), DAUGHTER), 6000)).toEqual({ kind: 'idle', status: 'same-card' });
  });
});

describe('SPEC-020 a new card (SCAN-112, SCAN-158)', () => {
  it('AC 68 / SCAN-112 (a), (f) after the pause: a card laid on starts both workers once it stands still (SCAN-155) and one sure read locks', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_A, 4050);
    readName(d, DAUGHTER, 4300);
    laid(d, PIC_B, 6000);
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(6330, 2, 0)).toBe(2);
    const l = lockOf(d.handle(tick(B()), 6400));
    expect([l?.printing.code, l?.rule]).toEqual(['OGN-265/298', 'exact code']);
  });

  it('AC 69, AC 160 / SCAN-112 (a) to (e), SCAN-158 (a) a swap at t0 + 1 s: one read at a time in the pause, the lock is held until the countdown ends, then fires at once; the countdown is not restarted; a new one starts for B', () => {
    const t0 = 1000;
    const d = lockedA(t0);
    const end = t0 + SCAN_TUNING.pauseMs;
    checks(d, PIC_A, t0 + 100);
    laid(d, PIC_B, t0 + 1000);
    expect(d.readSlots(t0 + 1330, 2, 0)).toBe(1);
    expect(d.pauseLeft(t0 + 1140)).toBe(end - (t0 + 1140));
    // B read surely in the pause: no lock now, the countdown goes on.
    expect(d.handle(tick(B()), t0 + 1350)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    expect(d.readSlots(t0 + 1400, 2, 0)).toBe(0);
    for (let t = t0 + 1400; t < end; t += 66) {
      expect(d.picture(PIC_B, t)).toBeNull();
      expect(d.endPauseIfDue(t)).toBe(false);
    }
    expect(d.endPauseIfDue(end)).toBe(true);
    const l = lockOf(d.takeFired());
    expect([l?.printing.code, l?.at]).toEqual(['OGN-265/298', end]);
    expect(d.takeFired()).toBeNull();
    expect([d.phase, d.pauseLeft(end)]).toEqual(['paused', SCAN_TUNING.pauseMs]);
  });

  it('SCAN-112 (b), SCAN-028 (a) the card taken away in the pause (an empty table for 0.8 s) and shown before it ends: its lock fires when the pause ends', () => {
    const d = lockedA(1000);
    for (const t of [1500, 1900, 2300]) d.handle({ soft: true }, t);
    checks(d, PIC_A, 2400);
    expect(d.handle(tick(A(), DAUGHTER), 2700)).toEqual({ kind: 'idle', status: 'paused' });
    d.endPauseIfDue(4000);
    expect(lockOf(d.takeFired())?.printing.code).toBe('OGN-247/298');
  });

  it('SCAN-111, SCAN-112 (d) a waiting decision keeps the picture its read was made of: a card swapped in while that read ran drops it', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 1100);
    d.handle(tick(B()), 1700);
    d.readFrom(PIC_B);
    expect(d.isPending).toBe(true);
    checks(d, cardPicture(3), 1800, 5);
    expect(d.isPending).toBe(false);
  });

  it('SCAN-112 (b) reads made in the pause count towards the next lock under the usual rules: 2 of 3 unsure reads', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 2000);
    const unsure = (bin: 'adapt' | 'otsu') => ({ ...codeRead('OGN • 265/298', 75, 'up', bin), snap: { ...B().snap, dist: 0.6 } });
    expect(d.handle(tick(unsure('adapt')), 2300)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(false);
    expect(d.handle(tick(unsure('otsu')), 2500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    d.endPauseIfDue(4000);
    expect(lockOf(d.takeFired())?.rule).toBe('2 of 3');
  });

  it('AC 70 / SCAN-112 (g), SCAN-155 a name-only card swapped in during the countdown: no picker in it; the app asks 6 s after it ended', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 2000);
    expect(d.handle(tick(null, JINX), 2300).kind).toBe('idle');
    expect(d.phase).toBe('paused');
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect(d.handle(tick(null, JINX), 9900).kind).toBe('idle');
    expect(pickerOf(d.handle(tick(null, JINX), 10_000))?.mode).toBe('name');
  });

  it('AC 71 / SCAN-112 (d) a held decision is dropped when the first card comes back: nothing is added; its name, read after the countdown, holds it', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 2000);
    d.handle(tick(B()), 2300);
    d.picture(PIC_B, 2400);
    expect(d.isPending).toBe(true);
    checks(d, PIC_A, 3000, 5);
    expect([d.isPending, d.isHeld]).toEqual([false, false]);
    expect(d.handle(tick(A(), DAUGHTER), 3500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect(readName(d, DAUGHTER, 4300)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('SCAN-112 (d) an empty table for 0.8 s drops the held decision too', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 1500);
    d.handle(tick(B()), 1900);
    expect(d.isPending).toBe(true);
    for (const t of [2500, 2900, 3300]) d.handle({ soft: true }, t);
    expect(d.isPending).toBe(false);
    d.endPauseIfDue(4000);
    expect(d.takeFired()).toBeNull();
  });

  it('AC 75 / SCAN-112 (d), SCAN-115 a held decision is dropped when reads stop (a hidden page, the camera menu): `interrupted`', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 1500);
    d.handle(tick(B()), 1900);
    d.interrupted(2000);
    expect(d.isPending).toBe(false);
    d.endPauseIfDue(4000);
    expect(d.takeFired()).toBeNull();
  });

  it('SCAN-153 (RJ 2026-12-16) the old picture alone never takes the last card back: seen again, it is read like any card', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_A, 4050);
    readName(d, DAUGHTER, 4300);
    laid(d, PIC_B, 5000);
    checks(d, PIC_A, 5500, 10);
    expect([d.isHeld, d.heldStatus(), d.readSlots(6200, 2, 0)]).toEqual([false, 'looking', 2]);
    expect(lockOf(d.handle(tick(B()), 6300))?.printing.code).toBe('OGN-265/298');
  });

  it("SCAN-112 (a) guard (H-1561): a read of the last card's own name is the same card, never a second copy; its code alone may be the old card's edge (SCAN-152, SCAN-153)", () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    laid(d, cardPicture(4), 5000); // the same card half behind a hand
    expect(d.handle(tick(A()), 5300)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.isHeld).toBe(false);
    d.noteName(nameRead(DAUGHTER), 5500, 5400, cardPicture(4));
    expect(d.handle(tick(A()), 5500)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('SCAN-028 (H-1272) a guide box that moved: the pictures are taken again once it settles; no movement is seen', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_A, 4050);
    d.guideMoved(5000);
    for (let t = 5000; t < 6400; t += 66) expect(d.picture(PIC_B, t)).toBeNull();
    for (let t = 6600; t < 9000; t += 66) expect(d.picture(PIC_B, t)).toBeNull();
  });
});

describe('SPEC-020 0.3.0 burst, then rest (SCAN-113)', () => {
  it('AC 72 / SCAN-113 (a), (c) both workers for the first 10 s of sharp frames; then one read at a time, at most one a second; another picture is a burst again', () => {
    const d = decider();
    let t = 0;
    d.handle(tick(null), 0); // sharp text that never locks: the name timer runs from 0
    expect(d.noLockMs(2000)).toBe(2000);
    for (; t < 9900; t += 66) {
      d.pace.sharp(t);
      expect(d.readSlots(t, 2, 0)).toBe(2);
    }
    for (; t < 10_200; t += 66) d.pace.sharp(t);
    expect(d.pace.resting).toBe(true);
    expect(d.readSlots(t, 2, 0)).toBe(1);
    d.pace.started(t);
    expect(d.readSlots(t + 500, 2, 0)).toBe(0);
    expect(d.readSlots(t + 1000, 1, 1)).toBe(0); // never two in flight
    expect(d.readSlots(t + 1000, 2, 0)).toBe(1);
    expect(d.needsPicture()).toBe(true);
    const there = cardPicture(5);
    d.picture(there, t);
    laid(d, PIC_A, t + 100);
    expect(d.pace.resting).toBe(false);
    expect(d.readSlots(t + 400, 2, 0)).toBe(2);
    // The new card is read as a new card: the last one's time without a lock is dropped.
    expect(d.noLockMs(t + 400)).toBeLessThan(400);
  });

  it('SCAN-113 (c) time with the gate shut, the picker or a hidden page does not count towards the 10 s; a lock starts the count again', () => {
    const p = new ReadPace();
    for (let t = 0; t <= 5000; t += 66) p.sharp(t);
    p.pause();
    p.sharp(60_000);
    expect(p.resting).toBe(false);
    for (let t = 60_000; t <= 65_200; t += 66) p.sharp(t);
    expect(p.resting).toBe(true);
    p.reset();
    expect(p.resting).toBe(false);
    expect(p.slots(0, 2, 0)).toBe(2);
  });

  it('SCAN-113 / SCAN-100 the values: rest after 10 s, about 1 read a second', () => {
    expect([SCAN_TUNING.restAfterMs, SCAN_TUNING.restGapMs]).toEqual([10_000, 1000]);
  });

  it('SCAN-113 (c) a lock ends the rest', () => {
    const d = decider();
    for (let t = 0; t <= 10_400; t += 66) d.pace.sharp(t);
    expect(d.pace.resting).toBe(true);
    d.handle(tick(A()), 10_500);
    expect(d.pace.resting).toBe(false);
  });
});

describe('SPEC-020 0.3.0 the gate\'s pace (SCAN-114) and what stops all reads (SCAN-115)', () => {
  it('SCAN-114 the gate looks on the video\'s next frame (requestVideoFrameCallback), not before', async () => {
    let fire: (() => void) | null = null;
    const video = { requestVideoFrameCallback: (cb: () => void) => ((fire = cb), 1), cancelVideoFrameCallback: () => undefined } as unknown as HTMLVideoElement;
    let done = false;
    const p = nextVideoFrame(video).then(() => (done = true));
    await new Promise((r) => setTimeout(r, 20));
    expect(done).toBe(false);
    fire!();
    await p;
    expect(done).toBe(true);
  });

  it('SCAN-114 without requestVideoFrameCallback the gate looks at most about 15 times a second', async () => {
    vi.useFakeTimers();
    try {
      let n = 0;
      const video = {} as HTMLVideoElement;
      const loop = async () => {
        for (;;) {
          await nextVideoFrame(video);
          n++;
        }
      };
      void loop();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(n).toBeGreaterThanOrEqual(140);
      expect(n).toBeLessThanOrEqual(165); // AC 74: about 15 a second plus 10 %
      expect(SCAN_TUNING.gateHz).toBe(15);
    } finally {
      vi.useRealTimers();
    }
  });

  it('SCAN-114 a stalled video does not stop the loop: after 250 ms it looks again', async () => {
    vi.useFakeTimers();
    try {
      const video = { requestVideoFrameCallback: () => 1, cancelVideoFrameCallback: vi.fn() } as unknown as HTMLVideoElement;
      let done = false;
      void nextVideoFrame(video).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(SCAN_TUNING.frameWaitMs);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  /** A video whose frames the test delivers (`frame()`), with `requestVideoFrameCallback`. */
  const frameVideo = () => {
    let cbs: (() => void)[] = [];
    const video = {
      requestVideoFrameCallback: (cb: () => void) => (cbs.push(cb), cbs.length),
      cancelVideoFrameCallback: () => undefined,
    } as unknown as HTMLVideoElement;
    const frame = () => {
      const now = cbs;
      cbs = [];
      now.forEach((cb) => cb());
    };
    return { video, frame };
  };
  const settled = async (p: Promise<void>) => {
    let done = false;
    void p.then(() => (done = true));
    await new Promise((r) => setTimeout(r, 5));
    return done;
  };

  it('SCAN-114, SCAN-113 (a) H-1563: a new frame came while the reads ran: the next look starts at once (the burst at full speed)', async () => {
    const { video, frame } = frameVideo();
    const pace = new FramePace(video, () => performance.now(), () => true);
    pace.start();
    frame();
    pace.looked(); // the gate grabbed frame 1, the reads run
    frame(); // frame 2 arrives meanwhile
    expect(await settled(pace.next())).toBe(true);
  });

  it('SCAN-114 H-1563: no newer frame than the last look: the loop waits for the next one, so the gate looks at most once per frame', async () => {
    const { video, frame } = frameVideo();
    const pace = new FramePace(video, () => performance.now(), () => true);
    pace.start();
    frame();
    pace.looked();
    const p = pace.next();
    expect(await settled(p)).toBe(false);
    frame();
    expect(await settled(p)).toBe(true);
    // That frame is used up: the next turn waits again.
    pace.looked();
    expect(await settled(pace.next())).toBe(false);
  });

  it('SCAN-114, SCAN-150 (RJ 2026-12-16) while a card is held, at most `heldHz` 8 looks a second, however fast the camera is', async () => {
    vi.useFakeTimers();
    try {
      const { video, frame } = frameVideo();
      const pace = new FramePace(video, () => Date.now(), () => true);
      pace.start();
      frame();
      pace.looked();
      frame();
      let done = false;
      void pace.next(SCAN_TUNING.heldHz).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(100);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(30);
      expect(done).toBe(true);
      expect(SCAN_TUNING.heldHz).toBe(8);
    } finally {
      vi.useRealTimers();
    }
  });

  it('SCAN-114 H-1563: a turn without a look (both workers busy) uses up a frame, so the loop never spins', async () => {
    const { video, frame } = frameVideo();
    const pace = new FramePace(video, () => performance.now(), () => true);
    pace.start();
    frame();
    expect(await settled(pace.next())).toBe(true);
    expect(await settled(pace.next())).toBe(false);
  });

  it('SCAN-114 H-1563 without requestVideoFrameCallback: reads longer than 1/15 s go on at once; shorter ones wait out the 1/15 s', async () => {
    vi.useFakeTimers();
    try {
      const pace = new FramePace({} as HTMLVideoElement, () => Date.now(), () => true);
      pace.looked();
      await vi.advanceTimersByTimeAsync(100); // the reads took 100 ms
      let done = false;
      void pace.next().then(() => (done = true));
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toBe(true);
      pace.looked();
      done = false;
      void pace.next().then(() => (done = true));
      await vi.advanceTimersByTimeAsync(30);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(40);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('SCAN-114, SCAN-150 the gate looks while the reads run too: a card laid meanwhile is seen at once', () => {
    const d = decider();
    expect(d.readSlots(0, 0, 2)).toBe(0);
    expect(d.needsPicture()).toBe(true);
    expect(d.readSlots(0, 1, 1)).toBe(1);
    expect(lockedA(1000).needsPicture()).toBe(true);
  });

  it('AC 75 / SCAN-115 while warming and while the picker is open no read may start and no picture is needed', () => {
    const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
    expect(d.readSlots(0, 2, 0)).toBe(0);
    expect(d.needsPicture()).toBe(false);
    d.start();
    d.handle(tick(null), -5000);
    pickerOf(d.handle(tick(null, JINX), 1000));
    expect(d.phase).toBe('picker');
    expect(d.readSlots(1100, 2, 0)).toBe(0);
    expect(d.needsPicture()).toBe(false);
    expect(d.picture(PIC_A, 1100)).toBeNull();
  });
});

describe('H-1563 a code read that lost the race still counts (SCAN-021, SCAN-022)', () => {
  it('SCAN-021 H-1563 (the logged AC 61 run): a weak SFD 205 read wins a tick, the confident SFD 203 read of the same frame comes in late and locks SFD-203/221, never SFD-205', () => {
    const d = decider();
    expect(d.handle(tick(codeRead('SFD • 205/221', 33)), 2192).kind).toBe('idle');
    const late = d.handle({ code: codeRead('SFD • 203/221', 93), codes: [] }, 2223);
    expect(lockOf(late)?.printing.code).toBe('SFD-203/221');
    expect(lockOf(late)?.rule).toBe('exact code');
  });
});

describe('H-1563 the name check reads the other binarisation when the first finds no confirming name (SCAN-027)', () => {
  const twoOfThree = () => {
    const d = decider();
    d.handle(tick(codeRead('SFD • 203/221', 40)), 1000);
    const lock = lockOf(d.handle(tick(codeRead('SFD • 203/221', 40, 'up', 'otsu')), 1100));
    expect(lock?.rule).toBe('2 of 3');
    return { d, lock: lock! };
  };

  it('SCAN-027 H-1563: nameConfirms is true for a read of the locked card\'s name, false for no name or another card\'s', () => {
    const { d, lock } = twoOfThree();
    expect(d.nameConfirms(lock, nameRead('Battle Mistress'))).toBe(true);
    expect(d.nameConfirms(lock, nameRead(''))).toBe(false);
    expect(d.nameConfirms(lock, nameRead('Herald of the Arcane'))).toBe(false);
  });

  it('SCAN-027 H-1563: a confirming read (the second binarisation\'s) asks nothing; no name at all still opens the picker', () => {
    const a = twoOfThree();
    expect(a.d.checkName(a.lock, nameRead('Battle Mistress'))).toBeNull();
    const b = twoOfThree();
    expect(b.d.checkName(b.lock, nameRead(''))?.mode).toBe('confirm');
  });
});

describe('SPEC-020 0.3.1 two of three needs two filters (SCAN-022, RJ Q23)', () => {
  type Bin = 'adapt' | 'otsu' | 'flip';
  const read = (text: string, confidence: number, bin: Bin): CodeRead => codeRead(text, confidence, 'up', bin);
  const sfd205 = (bin: Bin) => read('SFD 205/221', 33, bin);

  it('SCAN-022 the filters: adapt is one, otsu and flip are the other', () => {
    expect(filterOf('adapt')).toBe('adapt');
    expect(filterOf('otsu')).toBe('otsu');
    expect(filterOf('flip')).toBe('otsu');
  });

  it('AC 76 / SCAN-022 two agreeing reads of one filter never lock: adapt + adapt, otsu + otsu, otsu + flip, with a third read that finds no code', () => {
    for (const [a, b] of [
      ['adapt', 'adapt'],
      ['otsu', 'otsu'],
      ['otsu', 'flip'],
    ] as const) {
      const d = decider();
      expect(d.handle(tick(sfd205(a)), 1000).kind).toBe('idle');
      expect(d.handle(tick(sfd205(b)), 1000).kind).toBe('idle');
      expect(d.handle(tick(null), 1050).kind).toBe('idle');
      expect(d.phase).toBe('scanning');
    }
  });

  it('AC 76 / SCAN-022 the same two reads from two different frames in one filter do not lock either', () => {
    const d = decider();
    expect(d.handle(tick(sfd205('adapt')), 1000).kind).toBe('idle');
    expect(d.handle(tick(sfd205('adapt')), 1400).kind).toBe('idle');
    expect(d.handle(tick(sfd205('adapt')), 1800).kind).toBe('idle');
  });

  it('AC 77 / SCAN-022 adapt and otsu agreeing lock, in either order; adapt, adapt, otsu locks at the otsu read; flip and adapt lock', () => {
    const far = (bin: Bin) => ({ ...read('OGN • 030a/298', 75, bin), snap: { ...codeRead('OGN • 030a/298').snap, dist: 0.6 } });
    for (const [a, b] of [
      ['adapt', 'otsu'],
      ['otsu', 'adapt'],
      ['flip', 'adapt'],
    ] as const) {
      const d = decider();
      expect(d.handle(tick(far(a)), 1000).kind).toBe('idle');
      expect(lockOf(d.handle(tick(far(b)), 1100))?.rule).toBe('2 of 3');
    }
    const d = decider();
    expect(d.handle(tick(read('OGN • 030a/298', 45, 'adapt')), 1000).kind).toBe('idle');
    expect(d.handle(tick(read('OGN • 030a/298', 45, 'adapt')), 1100).kind).toBe('idle');
    const l = lockOf(d.handle(tick(read('OGN • 030a/298', 45, 'otsu')), 1200));
    expect([l?.printing.code, l?.rule]).toEqual(['OGN-030a/298', '2 of 3']);
  });

  it('AC 77 / SCAN-022 a late read (its frame no longer the newest) counts towards the pair', () => {
    const d = decider();
    expect(d.handle(tick(read('OGN • 030a/298', 45, 'adapt')), 1000).kind).toBe('idle');
    // The other worker's read of an older frame, handled as its own tick after the first (H-1563).
    expect(lockOf(d.handle({ code: read('OGN • 030a/298', 45, 'otsu'), codes: [] }, 1010))?.rule).toBe('2 of 3');
  });

  it('AC 78 / SCAN-021, SCAN-022 the logged SFD sequence: 205 twice in adapt does not lock; 203 at 93 locks by one confident read; 205 in otsu instead locks 205 by 2 of 3 (the rule)', () => {
    const d = decider();
    expect(d.handle(tick(sfd205('adapt')), 1000).kind).toBe('idle');
    expect(d.handle(tick(sfd205('adapt')), 1000).kind).toBe('idle');
    const l = lockOf(d.handle(tick(read('SFD 203/221', 93, 'adapt')), 1030));
    expect([l?.printing.code, l?.rule]).toEqual(['SFD-203/221', 'exact code']);
    const e = decider();
    e.handle(tick(sfd205('adapt')), 1000);
    e.handle(tick(sfd205('adapt')), 1000);
    const m = lockOf(e.handle(tick(sfd205('otsu')), 1030));
    expect([m?.printing.code, m?.rule]).toEqual(['SFD-205/221', '2 of 3']);
    expect(m?.nameCheck).toBe(true); // SCAN-027 decides whether the picker opens
  });

  it('SCAN-022 H-1564 (the logged AC 61 run): band OGN 265/298 at 45.7, two OGN * 200/298 at 55 in one filter with a band misread between: nothing locks', () => {
    for (const bin of ['adapt', 'otsu'] as const) {
      const d = decider();
      expect(d.handle(tick(read('OGN 265/298', 45.7, bin === 'adapt' ? 'otsu' : 'adapt')), 1876).kind).toBe('idle');
      expect(d.handle(tick(read('OGN * 200/298', 55, bin)), 1926).kind).toBe('idle');
      expect(d.handle(tick(read('DGNI66/208', 0, bin === 'adapt' ? 'otsu' : 'adapt')), 1952).kind).toBe('idle');
      const res = d.handle(tick(read('OGN * 200/298', 55, bin)), 1961);
      expect(res.kind).toBe('idle');
      expect(d.phase).toBe('scanning');
    }
  });

  it('SCAN-021 unchanged: one confident exact read locks in any filter', () => {
    for (const bin of ['adapt', 'otsu', 'flip'] as const) {
      expect(lockOf(decider().handle(tick(read('OGN 265/298', 90, bin)), 1000))?.rule).toBe('exact code');
    }
  });

  it('AC 79 / SCAN-112 (b), SCAN-022 after a swap in the pause: two adapt reads of the new card at 45 hold nothing; an otsu read agreeing makes the lock, held to the end of the countdown; a confident read locks on its own', () => {
    const d = lockedA(1000);
    laid(d, PIC_B, 2000);
    expect(d.handle(tick(read('OGN • 265/298', 45, 'adapt')), 2300).kind).toBe('idle');
    expect(d.handle(tick(read('OGN • 265/298', 45, 'adapt')), 2400).kind).toBe('idle');
    expect(d.isPending).toBe(false);
    expect(d.handle(tick(read('OGN • 265/298', 45, 'otsu')), 2500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    expect(d.endPauseIfDue(4000)).toBe(true);
    const l = lockOf(d.takeFired());
    expect([l?.printing.code, l?.rule]).toEqual(['OGN-265/298', '2 of 3']);
    const e = lockedA(1000);
    laid(e, PIC_B, 2000);
    e.handle(tick(read('OGN • 265/298', 90, 'adapt')), 2300);
    expect(e.isPending).toBe(true);
  });

  it('AC 79 / SCAN-112 (b) reads of the card held before the swap count for nothing towards the new card', () => {
    const d = lockedA(1000);
    // Read of A (held) at 1500: counts for nothing.
    expect(d.handle(tick(read('OGN • 247/298', 45, 'otsu')), 1500).kind).toBe('idle');
    laid(d, PIC_B, 2000);
    expect(d.handle(tick(read('OGN • 247/298', 45, 'adapt')), 2300).kind).toBe('idle');
    expect(d.isPending).toBe(false);
    expect(d.phase).toBe('paused');
  });
});
