/**
 * SPEC-020 0.3.0 (H-1561): heat and lag, as pure tests: the hold after a lock (SCAN-110), the picture check
 * (SCAN-111), a swap during the countdown and its held lock or picker (SCAN-112), burst then rest (SCAN-113), the
 * gate's pace (SCAN-114) and the states that stop all reads (SCAN-115). The fake-camera checks of ACs 66 to 75 are in
 * `e2e/camera-scan-heat-h1561.e2e.ts`.
 */
import { ScanDecider, filterOf, type CodeRead, type Decision, type PickerRequest, type Tick } from './scan-decider';
import { FramePace, firstHit, nextVideoFrame } from './scan-loop';
import { SCAN_TUNING } from './scan-tuning';
import { PictureStreak, ReadPace, pictureDiff, pictureOf, type Picture } from './scan-watch';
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
  return d;
}

/** SCAN-155: after a swap at `from` the new card stands still for 3 looks: the reads may start. */
function settles(d: ScanDecider, pic: Picture, from: number): void {
  expect(d.readSlots(from, 2, 0)).toBe(0);
  checks(d, pic, from + 66);
}

/** `n` picture checks of `pic`, 66 ms apart from `from`; the events they gave. */
function checks(d: ScanDecider, pic: Picture, from: number, n = 3): (string | null)[] {
  return Array.from({ length: n }, (_, i) => d.picture(pic, from + i * 66));
}

describe('SPEC-020 0.3.0 the picture check (SCAN-111)', () => {
  it('SCAN-111, SCAN-132 (g) / AC 118 the measure: the same picture is 0; a card moved up to 3 px (1 % of the box is under 1 px) is under `backBelow`; another card is over `otherAbove`; pictures of different sizes differ fully', () => {
    expect(pictureDiff(PIC_A, PIC_A)).toBe(0);
    for (const [dx, dy] of [
      [2, 0],
      [0, 2],
      [-2, 1],
      [3, -3],
      [-3, 3],
    ]) {
      expect(pictureDiff(PIC_A, cardPicture(1, dx, dy))).toBeLessThan(SCAN_TUNING.picture.backBelow);
    }
    expect(pictureDiff(PIC_A, PIC_B)).toBeGreaterThan(SCAN_TUNING.picture.otherAbove);
    expect(pictureDiff(PIC_A, cardPicture(3, 1, 1))).toBeGreaterThan(SCAN_TUNING.picture.otherAbove);
    expect(pictureDiff(PIC_A, { w: 64, h: 64, g: new Uint8Array(64 * 64) })).toBe(100);
  });

  it('SCAN-111, SCAN-132 (g) / AC 118 a change of light is no other card: darker, brighter, a shadow or a glare over a part; and another card is another card in any light', () => {
    const lit = (p: Picture, f: (x: number, y: number, v: number) => number): Picture => ({ ...p, g: p.g.map((v, i) => Math.max(0, Math.min(255, f(i % p.w, Math.floor(i / p.w), v)))) });
    const lights: ((x: number, y: number, v: number) => number)[] = [
      (_x, _y, v) => v * 0.6,
      (_x, _y, v) => v * 0.7 + 70,
      (x, _y, v) => v * (0.55 + (0.45 * x) / W),
      (x, y, v) => v + 60 * Math.exp(-((x - 25) ** 2 + (y - 20) ** 2) / 200) * (v < 190 ? 1 : 0.2),
    ];
    for (const f of lights) {
      expect(pictureDiff(lit(PIC_A, f), PIC_A)).toBeLessThan(SCAN_TUNING.picture.otherAbove);
      expect(pictureDiff(lit(PIC_B, f), PIC_A)).toBeGreaterThan(SCAN_TUNING.picture.otherAbove);
    }
  });

  it('SCAN-111 a flat picture has nothing to compare: another one than a card, the same as a flat one', () => {
    const flat = (v: number): Picture => ({ w: W, h: H, g: new Uint8Array(W * H).fill(v) });
    expect(pictureDiff(flat(120), PIC_A)).toBe(100);
    expect(pictureDiff(PIC_A, flat(120))).toBe(100);
    expect(pictureDiff(flat(120), flat(60))).toBe(0);
  });

  it('SCAN-111 / SCAN-100, SCAN-132 (g) the values: the whole box at 45 x 63 px, over 25 for "another card", under 18 for "back", 3 checks in a row, shifts up to 3 px, the light and the contrast over 6 px evened out', () => {
    expect(SCAN_TUNING.picture).toEqual({ w: 45, h: 63, otherAbove: 25, backBelow: 18, checks: 3, shiftPx: 3, lightPx: 6, contrastPx: 6 });
  });

  it('SCAN-111 the grey picture of the gate\'s RGBA copy', () => {
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 100, 100, 100, 255]);
    expect([...pictureOf(rgba, 3, 1).g]).toEqual([255, 0, 100]);
  });

  it('SCAN-111 three checks in a row: two then a break is nothing', () => {
    const s = new PictureStreak(3);
    expect([s.see(true), s.see(true), s.see(false), s.see(true), s.see(true), s.see(true)]).toEqual([false, false, false, false, false, true]);
  });
});

describe('SPEC-020 0.3.0 no reads while a locked card is held (SCAN-110)', () => {
  it('AC 67 / SCAN-110 from the lock no read of a new card starts (only the light check, SCAN-150), through the 3 s pause and after it, while the same picture stays; the status is the countdown, then "Card already scanned." (same-card)', () => {
    const d = lockedA(1000);
    expect(d.isHeld).toBe(true);
    expect(d.readSlots(1100, 2, 0)).toBe(0);
    expect(d.heldStatus()).toBe('paused');
    for (let t = 1100; t < 16_000; t += 66) {
      if (d.endPauseIfDue(t)) expect(d.takeFired()).toBeNull();
      expect(d.picture(cardPicture(1, (t / 66) % 3 === 0 ? 1 : 0), t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBe(0);
      expect(d.needsPicture()).toBe(true);
    }
    expect(d.phase).toBe('scanning');
    expect(d.isHeld).toBe(true);
    expect(d.heldStatus()).toBe('same-card');
  });

  it('SCAN-110, SCAN-151 a read of a frame from before the hold counts for nothing; one sure read of another code after it is not enough either', () => {
    const d = lockedA(1000);
    d.noteCode(B(), 1300, 900);
    d.endPauseIfDue(4000);
    expect(d.handle(tick(B()), 4600)).toEqual({ kind: 'idle', status: 'same-card' });
    expect(d.isHeld).toBe(true);
  });

  it('AC 73 / SCAN-132 (b) "Scan anyway" while held: no read before the press, a burst of both workers right after it', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    for (let t = 4000; t < 5000; t += 66) {
      expect(d.picture(PIC_A, t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBe(0);
    }
    d.scanAnyway(5000);
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(5010, 2, 0)).toBe(2);
  });

  it('SCAN-110 (b) / SCAN-028 (a) the frame soft for 0.8 s ends the hold (the card has left); taken away and shown again it locks again, by its code and name (SCAN-152)', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    d.handle({ soft: true }, 5000);
    expect(d.isHeld).toBe(true);
    d.handle({ soft: true }, 5800);
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(5900, 2, 0)).toBe(2);
    expect(lockOf(d.handle(tick(A(), DAUGHTER), 6000))?.printing.code).toBe('OGN-247/298');
  });

  it('AC 71 / SCAN-110, SCAN-028 (a) soft stretches with sharp frames between are not one 0.8 s gap: covered 0.1 s, then 0.6 s, the card stays held', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    d.handle({ soft: true }, 5000);
    d.handle({ soft: true }, 5100);
    for (let t = 5166; t < 7000; t += 66) d.picture(PIC_A, t);
    for (let t = 7000; t <= 7600; t += 66) d.handle({ soft: true }, t);
    d.picture(PIC_A, 7666);
    expect(d.isHeld).toBe(true);
    expect(d.readSlots(7700, 2, 0)).toBe(0);
  });

  it('SCAN-110 a picker choice that adds a card holds it; Skip does not (SCAN-028\'s same-card rule keeps the skipped card quiet)', () => {
    const d = decider();
    d.handle(tick(null), 0);
    const named = pickerOf(d.handle(tick(null, JINX), 6000))!;
    d.chosen(named, named.best, 7000);
    expect(d.isHeld).toBe(true);
    const e = decider();
    e.handle(tick(null), 0);
    const named2 = pickerOf(e.handle(tick(null, JINX), 6000))!;
    e.chosen(named2, null, 7000);
    expect(e.isHeld).toBe(false);
    e.endPauseIfDue(10_500);
    expect(e.readSlots(10_600, 2, 0)).toBe(2);
  });

  describe('AC 120, AC 121 / SCAN-121 (f2), SCAN-111, SCAN-112 (a) (H-1571) a card chosen in a picker that opened by itself is held with the picture the picker was opened for', () => {
    const PIC_C = cardPicture(3);
    /** Each picker, opened for the card of PIC_A at about 1000. */
    const opened: Record<string, () => { d: ScanDecider; request: PickerRequest }> = {
      'a confident lock with another name (RJ Q25)': () => {
        const d = decider();
        const l = lockOf(d.handle(tick(B()), 1000))!;
        d.readFrom(PIC_A);
        return { d, request: d.checkName(l, nameRead(JINX))! };
      },
      'the same, the card swapped before the name was read': () => {
        const d = decider();
        const l = lockOf(d.handle(tick(B()), 1000))!;
        d.readFrom(PIC_A);
        expect(checks(d, PIC_C, 1060)).toEqual([null, null, 'another']);
        return { d, request: d.checkName(l, nameRead(JINX))! };
      },
      'confirm (2 of 3)': () => {
        const d = decider();
        const unsure = (bin: 'adapt' | 'otsu') => ({ ...codeRead('OGN • 265/298', 45, 'up', bin) });
        d.handle(tick(unsure('adapt')), 900);
        d.readFrom(PIC_C);
        const l = lockOf(d.handle(tick(unsure('otsu')), 1000))!;
        d.readFrom(PIC_A);
        return { d, request: d.checkName(l, nameRead(JINX))! };
      },
      'name only': () => {
        const d = decider();
        d.handle(tick(null), -5000);
        const request = pickerOf(d.handle(tick(null, JINX), 1000))!;
        d.readFrom(PIC_A);
        return { d, request };
      },
      'name only, decided on a later frame': () => {
        const d = decider();
        d.handle(tick(null), -5000);
        d.noteName(nameRead(JINX), 900, 800, PIC_A);
        const request = pickerOf(d.handle(tick(null), 1000))!;
        d.readFrom(PIC_C);
        return { d, request };
      },
      'partial code': () => {
        const d = decider();
        let request: PickerRequest | null = null;
        for (let t = 0; t <= 2600 && !request; t += 200) {
          request = pickerOf(d.handle(tick(codeRead('SFD 203/2', 90)), t));
          if (request) d.readFrom(PIC_A);
        }
        return { d, request: request! };
      },
      'partial code, reached in the countdown': () => {
        const d = lockedA(-5000);
        checks(d, PIC_B, -4900);
        for (let t = -4500; t < -2200; t += 200) d.handle(tick(codeRead('SFD 203/2', 90)), t);
        expect(d.handle(tick(codeRead('SFD 203/2', 90)), -2200)).toEqual({ kind: 'idle', status: 'paused' });
        d.readFrom(PIC_A);
        d.endPauseIfDue(-2000);
        return { d, request: pickerOf(d.takeFired())! };
      },
    };
    for (const [what, open] of Object.entries(opened)) {
      it(`${what}: another card in the box afterwards is seen at once, in the countdown; the same card stays held`, () => {
        const { d, request } = open();
        expect(d.phase).toBe('picker');
        d.halt(4000); // RJ Q35: paused while it is open; that takes nothing the picker needs
        expect(d.phase).toBe('picker');
        d.chosen(request, request.best, 5000);
        expect(checks(d, PIC_C, 5060)).toEqual([null, null, 'another']);
        expect(d.phase).toBe('paused');
        settles(d, PIC_C, 5192);
        expect(d.readSlots(5400, 2, 0)).toBe(2);
        d.handle(tick(codeRead('OGN • 147/298', 90)), 5400);
        d.readFrom(PIC_C);
        expect(d.endPauseIfDue(7999)).toBe(false);
        expect(d.endPauseIfDue(8000)).toBe(true);
        expect(lockOf(d.takeFired())?.printing.code).toBe('OGN-147/298');

        const same = open();
        same.d.chosen(same.request, same.request.best, 5000);
        for (let t = 5060; t < 20_000; t += 66) {
          expect(same.d.picture(PIC_A, t)).toBeNull();
          same.d.endPauseIfDue(t);
        }
        expect(same.d.isHeld).toBe(true);
      });
    }
  });

  it('SCAN-110 after a camera restart (warm-up) the reads run again, and reading the held card\'s code holds it again with no add', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    d.warmUp();
    d.start();
    expect(d.isHeld).toBe(false);
    expect(d.handle(tick(A()), 6000)).toEqual({ kind: 'idle', status: 'same-card' });
    expect(d.isHeld).toBe(true);
  });
});

describe('SPEC-020 0.3.0 a new card starts the reads at once (SCAN-112)', () => {
  it('AC 68 / SCAN-112 (a), (f) after the pause: another picture for 3 checks starts both workers once it stands still (SCAN-155) and one sure read locks (no 2-sure-reads wait)', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    expect(checks(d, PIC_B, 6000, 2)).toEqual([null, null]);
    expect(d.isHeld).toBe(true);
    expect(d.picture(PIC_B, 6132)).toBe('another');
    expect(d.isHeld).toBe(false);
    settles(d, PIC_B, 6132);
    expect(d.readSlots(6330, 2, 0)).toBe(2);
    const l = lockOf(d.handle(tick(B()), 6400));
    expect(l?.printing.code).toBe('OGN-265/298');
    expect(l?.rule).toBe('exact code');
  });

  it('AC 69 / SCAN-112 (a) to (e) a swap at t0 + 1 s: both workers read in the pause, the lock is held until the countdown ends, then fires at once; the countdown is not restarted; a new one starts for B', () => {
    const t0 = 1000;
    const d = lockedA(t0);
    const end = t0 + SCAN_TUNING.pauseMs;
    expect(checks(d, PIC_B, t0 + 1000)).toEqual([null, null, 'another']);
    expect(d.readsCount()).toBe(true);
    settles(d, PIC_B, t0 + 1132);
    expect(d.readSlots(t0 + 1330, 2, 0)).toBe(2);
    expect(d.pauseLeft(t0 + 1140)).toBe(end - (t0 + 1140));
    // B read surely in the pause: no lock now, the countdown goes on.
    expect(d.handle(tick(B()), t0 + 1350)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    expect(d.readSlots(t0 + 1400, 2, 0)).toBe(0);
    expect(d.pauseLeft(t0 + 2000)).toBe(end - (t0 + 2000));
    for (let t = t0 + 1400; t < end; t += 66) {
      expect(d.picture(PIC_B, t)).toBeNull();
      expect(d.endPauseIfDue(t)).toBe(false);
    }
    expect(d.endPauseIfDue(end)).toBe(true);
    const l = lockOf(d.takeFired());
    expect(l?.printing.code).toBe('OGN-265/298');
    expect(l?.at).toBe(end);
    expect(d.takeFired()).toBeNull();
    expect(d.phase).toBe('paused');
    expect(d.pauseLeft(end)).toBe(SCAN_TUNING.pauseMs);
    expect(d.isHeld).toBe(true);
  });

  it('SCAN-112 (b), SCAN-028 (a) the card taken away during the pause (soft 0.8 s) and a card shown before it ends: the reads start at once and its lock fires when the pause ends', () => {
    const d = lockedA(1000);
    d.handle({ soft: true }, 1500);
    d.handle({ soft: true }, 2300);
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(2300, 2, 0)).toBe(0);
    expect(d.picture(PIC_A, 2500)).toBe('another');
    expect(d.readSlots(2500, 2, 0)).toBe(2);
    expect(d.handle(tick(A(), DAUGHTER), 2600)).toEqual({ kind: 'idle', status: 'paused' }); // its name too: SCAN-152
    d.endPauseIfDue(4000);
    expect(lockOf(d.takeFired())?.printing.code).toBe('OGN-247/298');
  });

  it('SCAN-111 the reference is the picture the lock was read from: a card swapped in while that read ran is another card, after a lock and while a decision waits', () => {
    const d = decider();
    expect(lockOf(d.handle(tick(A()), 1000))?.printing.code).toBe('OGN-247/298');
    d.readFrom(PIC_A);
    // B has been in the box since before the lock: no check ever saw A.
    expect(checks(d, PIC_B, 1060)).toEqual([null, null, 'another']);
    d.handle(tick(B()), 1300);
    d.readFrom(PIC_B);
    expect(d.isPending).toBe(true);
    expect(checks(d, cardPicture(3), 1400)).toEqual([null, null, 'another']);
    expect(d.isPending).toBe(false);
    // Reads that led to no lock leave no reference behind.
    d.readFrom(PIC_A);
    expect(d.isHeld).toBe(false);
  });

  it('SCAN-112 (b) reads made in the pause count towards the next lock under the usual rules: 2 of 3 unsure reads', () => {
    const d = lockedA(1000);
    checks(d, PIC_B, 2000);
    const unsure = (bin: 'adapt' | 'otsu') => ({ ...codeRead('OGN • 265/298', 75, 'up', bin), snap: { ...B().snap, dist: 0.6 } });
    expect(d.handle(tick(unsure('adapt')), 2300)).toEqual({ kind: 'idle', status: 'reading' });
    expect(d.handle(tick(unsure('otsu')), 2500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    d.endPauseIfDue(4000);
    expect(lockOf(d.takeFired())?.rule).toBe('2 of 3');
  });

  it('AC 70 / SCAN-112 (g), SCAN-155 a name-only card swapped in during the countdown: no picker in it; the app asks after 6 s without a lock', () => {
    const d = lockedA(1000);
    checks(d, PIC_B, 2000);
    expect(d.handle(tick(null, JINX), 2300).kind).toBe('idle');
    expect(d.phase).toBe('paused');
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect(d.handle(tick(null, JINX), 8100).kind).toBe('idle');
    expect(pickerOf(d.handle(tick(null, JINX), 8132))?.mode).toBe('name');
    expect(d.phase).toBe('picker');
  });

  it('AC 71 / SCAN-112 (d) a held decision is dropped when the first card comes back ("back"): nothing is added, A is held again', () => {
    const d = lockedA(1000);
    checks(d, PIC_B, 2000);
    d.handle(tick(B()), 2300);
    expect(d.isPending).toBe(true);
    d.picture(PIC_B, 2400);
    expect(checks(d, PIC_A, 3000)).toEqual([null, null, 'back']);
    expect(d.isPending).toBe(false);
    expect(d.isHeld).toBe(true);
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect(d.heldStatus()).toBe('same-card');
  });

  it('SCAN-112 (d) yet another picture drops the held decision and starts the reads again; the frame soft for 0.8 s drops it too', () => {
    const d = lockedA(1000);
    checks(d, PIC_B, 1500);
    d.handle(tick(B()), 1700);
    d.picture(PIC_B, 1800);
    expect(checks(d, cardPicture(3), 2000)).toEqual([null, null, 'another']);
    expect(d.isPending).toBe(false);
    expect(d.readSlots(2200, 2, 0)).toBe(2);
    d.handle(tick(B()), 2400);
    expect(d.isPending).toBe(true);
    d.handle({ soft: true }, 2500);
    d.handle({ soft: true }, 3300);
    expect(d.isPending).toBe(false);
    d.endPauseIfDue(4000);
    expect(d.takeFired()).toBeNull();
  });

  it('AC 75 / SCAN-112 (d), SCAN-115 a held decision is dropped when reads stop (a hidden page, the camera menu): `interrupted`', () => {
    const d = lockedA(1000);
    checks(d, PIC_B, 1500);
    d.handle(tick(B()), 1700);
    d.interrupted(1800);
    expect(d.isPending).toBe(false);
    d.endPauseIfDue(4000);
    expect(d.takeFired()).toBeNull();
  });

  it('SCAN-111 "back" before a lock: the reads stop and what they gathered is dropped', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, PIC_B, 5000);
    const unsure = { ...B(), confidence: 40 };
    d.handle(tick(unsure), 5300);
    expect(checks(d, PIC_A, 5400)).toEqual([null, null, 'back']);
    expect(d.isHeld).toBe(true);
    expect(d.readSlots(5600, 2, 0)).toBe(0);
  });

  it('SCAN-112 (a) guard (H-1561): after a swap, a read of the held card\'s own name is the card back, never a second copy; its code alone may be the old card\'s edge (SCAN-152, SCAN-153)', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    checks(d, cardPicture(4), 5000); // the same card half behind a hand: another picture
    expect(d.isHeld).toBe(false);
    expect(d.handle(tick(A()), 5300)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.isHeld).toBe(false);
    d.noteName(nameRead(DAUGHTER), 5500, 5400, cardPicture(4));
    expect(d.handle(tick(A()), 5500)).toEqual({ kind: 'idle', status: 'same-card' });
    expect(d.isHeld).toBe(true);
  });

  it('SCAN-028 (H-1272) a guide box that moved: the references are taken again once it settles; no swap is seen', () => {
    const d = lockedA(1000);
    d.endPauseIfDue(4000);
    d.guideMoved(5000);
    for (let t = 5000; t < 6400; t += 66) expect(d.picture(PIC_B, t)).toBeNull();
    for (let t = 6600; t < 9000; t += 66) expect(d.picture(PIC_B, t)).toBeNull();
    expect(d.isHeld).toBe(true);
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
    expect(checks(d, PIC_A, t + 100)).toEqual([null, null, 'another']);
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

  it('SCAN-114 the gate is needed only when a read may start or the picture check needs it: not while scanning with both workers busy and no card held', () => {
    const d = decider();
    expect(d.readSlots(0, 0, 2)).toBe(0);
    expect(d.needsPicture()).toBe(false);
    expect(d.readSlots(0, 1, 1)).toBe(1);
    const e = lockedA(1000);
    expect(e.needsPicture()).toBe(true);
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
  interface Try {
    readonly hit: boolean;
    readonly id: string;
  }
  const later = <T>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));

  it('SCAN-021, SCAN-022 H-1563: the tick is decided on the first hit; a read that finishes after it goes on to `late`, not lost', async () => {
    const attempts: Try[] = [];
    const late: Try[] = [];
    const hit = await firstHit([later(5, { hit: true, id: 'weak' }), later(30, { hit: true, id: 'sure' })], attempts, (a) => late.push(a));
    expect(hit?.id).toBe('weak');
    expect(attempts.map((a) => a.id)).toEqual(['weak']);
    await later(40, null);
    expect(late.map((a) => a.id)).toEqual(['sure']);
  });

  it('SCAN-022 H-1563: no hit: the tick waits for every read and nothing is late', async () => {
    const attempts: Try[] = [];
    const late: Try[] = [];
    expect(await firstHit([later(5, { hit: false, id: 'a' }), later(15, { hit: false, id: 'b' })], attempts, (a) => late.push(a))).toBeNull();
    expect(attempts.map((a) => a.id)).toEqual(['a', 'b']);
    await later(20, null);
    expect(late).toEqual([]);
  });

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
    checks(d, PIC_B, 2000);
    expect(d.handle(tick(read('OGN • 265/298', 45, 'adapt')), 2300).kind).toBe('idle');
    expect(d.handle(tick(read('OGN • 265/298', 45, 'adapt')), 2400).kind).toBe('idle');
    expect(d.isPending).toBe(false);
    expect(d.handle(tick(read('OGN • 265/298', 45, 'otsu')), 2500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(true);
    expect(d.endPauseIfDue(4000)).toBe(true);
    const l = lockOf(d.takeFired());
    expect([l?.printing.code, l?.rule]).toEqual(['OGN-265/298', '2 of 3']);
    const e = lockedA(1000);
    checks(e, PIC_B, 2000);
    e.handle(tick(read('OGN • 265/298', 90, 'adapt')), 2300);
    expect(e.isPending).toBe(true);
  });

  it('AC 79 / SCAN-112 (b) reads of the card held before the swap count for nothing towards the new card', () => {
    const d = lockedA(1000);
    // Read of A (held) at 1500: counts for nothing.
    expect(d.handle(tick(read('OGN • 247/298', 45, 'otsu')), 1500).kind).toBe('idle');
    checks(d, PIC_B, 2000);
    expect(d.handle(tick(read('OGN • 247/298', 45, 'adapt')), 2300).kind).toBe('idle');
    expect(d.isPending).toBe(false);
    expect(d.phase).toBe('paused');
  });
});
