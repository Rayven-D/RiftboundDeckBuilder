/**
 * SPEC-020 0.4.1 (H-1600, H-1552, H-1575): cards scanned as a pile, each one laid on the last (SCAN-150 to SCAN-156, ACs 150
 * to 156), and AC 158: a seeded random run of piles in which no card may stay stuck. The fake-camera run is
 * `e2e/camera-scan-stack-h1600.e2e.ts`.
 */
import { ScanDecider, snapOnTop, type CodeRead, type Decision, type Lock, type Tick } from './scan-decider';
import { JobPlanner, type Job } from './scan-jobs';
import { ScanLoop } from './scan-loop';
import { SCAN_TUNING } from './scan-tuning';
import type { ScanPrinting } from './scan-catalog';
import type { Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

const T = SCAN_TUNING;
const H = T.held;
const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const tick = (code: CodeRead | null, ...names: string[]): Tick => ({ code, names: names.map(nameRead) });
const lockOf = (r: Decision | null) => (r?.kind === 'lock' ? r.lock.printing.code : null);
const pickerOf = (r: Decision | null) => (r?.kind === 'picker' ? r.picker : null);
/** Three cards: code, name, picture. */
const A = { code: 'OGN-247/298', name: 'Daughter of the Void', pic: cardPicture(1) };
const B = { code: 'OGN-265/298', name: 'Herald of the Arcane', pic: cardPicture(2) };
const C = { code: 'OGN-030a/298', name: 'Jinx\nDEMOLITIONIST', pic: cardPicture(3) };
type Card = typeof A;
const sure = (c: Card) => codeRead(c.code, 90);

/** `c` locked at `at`, held with the picture its lock was read from; the countdown over when `over`. */
function locked(c: Card, at = 1000, over = true): ScanDecider {
  const d = decider();
  expect(lockOf(d.handle(tick(sure(c)), at))).toBe(c.code);
  d.readFrom(c.pic);
  if (over) d.endPauseIfDue(at + T.pauseMs);
  return d;
}
const look = (d: ScanDecider, pic: Picture, from: number, n = 3) => Array.from({ length: n }, (_, i) => d.picture(pic, from + i * 66));

/** One text check of the held card: its name and / or code read at `t` from a frame showing `pic`. */
function check(d: ScanDecider, t: number, read: { code?: CodeRead; name?: string }, pic: Picture): Decision {
  d.checkStarted(t);
  if (read.name) d.noteName(nameRead(read.name), t, t, pic);
  if (read.code) d.noteCode(read.code, t, t);
  const r = d.handle({ code: read.code, codes: [] }, t);
  d.readFrom(pic);
  d.checkDone(t);
  return r;
}

/** `c` laid on the pile at `t`, seen by the picture check, then added by its code and name. */
function next(d: ScanDecider, c: Card, t: number): void {
  expect(look(d, c.pic, t)).toEqual([null, null, 'another']);
  d.noteName(nameRead(c.name), t + 400, t + 300, c.pic);
  expect(lockOf(d.handle(tick(sure(c)), t + 400))).toBe(c.code);
  d.readFrom(c.pic);
  d.endPauseIfDue(t + 400 + T.pauseMs);
}

describe('SPEC-020 0.4.1 reading never stops while a card is held (SCAN-150)', () => {
  /** When the checks start in the `ms` after `from`, each taking 50 ms, the held card found in them or not. */
  function starts(d: ScanDecider, from: number, ms: number, found: boolean): number[] {
    const at: number[] = [];
    let end = Infinity;
    for (let t = from; t < from + ms; t += 10) {
      d.endPauseIfDue(t);
      if (t >= end) {
        if (found) d.noteName(nameRead(A.name), t, t, A.pic);
        d.checkDone(t);
        end = Infinity;
      }
      if (end === Infinity && d.checkDue(t)) {
        at.push(t - from);
        d.checkStarted(t);
        end = t + 50;
      }
    }
    return at;
  }
  const gapsOf = (at: readonly number[]) => at.slice(1).map((t, i) => t - at[i]);

  it('AC 150 / SCAN-150 the first check 0.3 s after the lock, in the countdown too, then one a second for 10 s, then one every 3 s, for good', () => {
    const at = starts(locked(A, 0, false), 0, 120_000, true);
    expect(at[0]).toBe(300);
    expect(at.filter((t) => t < 10_000).length).toBeLessThanOrEqual(11);
    expect(at.filter((t) => t >= 12_000 && t < 30_000).length).toBeLessThanOrEqual(7);
    for (const [i, gap] of gapsOf(at).entries()) expect(gap).toBeLessThanOrEqual((at[i] < 9900 ? H.everyMs : H.slowMs) + 60);
    expect(at.at(-1)!).toBeGreaterThan(120_000 - H.slowMs - 60); // still reading after 2 minutes
  });

  it('AC 150 / SCAN-150 checks that do not find the held card follow each other at once, 6 in a row, then one a second', () => {
    const gaps = gapsOf(starts(locked(A, 0), 0, 12_000, false));
    expect(gaps.slice(0, H.doubts).every((g) => g <= 60)).toBe(true);
    expect(gaps.length).toBeGreaterThan(H.doubts + 5);
    expect(gaps.slice(H.doubts).every((g) => g >= H.everyMs && g <= H.everyMs + 60)).toBe(true);
  });

  it('AC 150 / SCAN-150 a stirred picture (over 12) and a moved guide box start the checks at once', () => {
    const d = locked(A, 0);
    d.checkStarted(20_000);
    d.noteName(nameRead(A.name), 20_000, 20_000, A.pic);
    d.checkDone(20_000);
    expect(d.checkDue(20_100)).toBe(false);
    d.picture(B.pic, 20_100);
    expect(d.checkDue(20_100)).toBe(true);
    const e = locked(A, 0);
    expect(e.checkDue(100)).toBe(false);
    e.guideMoved(100);
    expect(e.checkDue(100)).toBe(true);
  });

  it('AC 150 / SCAN-150 no check without a held card, and none while a decision waits for the countdown', () => {
    expect(decider().checkDue(60_000)).toBe(false);
    const d = locked(A, 0, false);
    look(d, B.pic, 500);
    d.handle(tick(sure(B)), 900);
    expect([d.isPending, d.checkDue(60_000)]).toEqual([true, false]);
  });

  it('AC 150 / SCAN-150 a read that takes over 8 s counts as finding nothing; its worker stays busy until it ends', async () => {
    vi.useFakeTimers();
    try {
      const slot = { busy: false };
      let end: (v: string) => void = () => undefined;
      const runOn = (ScanLoop.prototype as unknown as { runOn(s: object, j: () => Promise<string>): Promise<string> }).runOn;
      const got: string[] = [];
      void runOn(slot, () => new Promise<string>((r) => (end = r))).then(
        (v) => got.push(v),
        () => got.push('nothing'),
      );
      await vi.advanceTimersByTimeAsync(7900);
      expect(got).toEqual([]);
      await vi.advanceTimersByTimeAsync(200);
      expect(got).toEqual(['nothing']);
      expect(slot.busy).toBe(true);
      end('late');
      await vi.advanceTimersByTimeAsync(0);
      expect([got, slot.busy]).toEqual([['nothing'], false]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SPEC-020 0.4.1 another card ends the hold (SCAN-151)', () => {
  // The picture check never sees the swap in these: the picture stays A's while the text is B's.
  it('AC 151 (a) / SCAN-151 its code and name read together: added at once after the countdown; in the countdown it waits for its end', () => {
    const both = { name: B.name, code: codeRead(B.code, 40) };
    expect(lockOf(check(locked(A), 11_000, both, A.pic))).toBe(B.code);
    const d = locked(A, 1000, false);
    expect(check(d, 2000, both, A.pic)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(3999)).toBe(false);
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(lockOf(d.takeFired())).toBe(B.code);
  });

  it('AC 151 (b) / SCAN-151 only its code, surely on two code reads in a row; a read of the held card between them starts the row again', () => {
    const d = locked(A);
    expect(check(d, 11_000, { code: sure(B) }, A.pic)).toEqual({ kind: 'idle', status: 'same-card' });
    check(d, 11_200, { code: sure(A) }, A.pic);
    expect(check(d, 11_400, { code: sure(B) }, A.pic).kind).toBe('idle');
    expect(lockOf(check(d, 11_600, { code: sure(B) }, A.pic))).toBe(B.code);
    const e = locked(A, 1000, false);
    check(e, 2000, { code: sure(B) }, A.pic);
    expect(check(e, 2200, { code: sure(B) }, A.pic)).toEqual({ kind: 'idle', status: 'paused' });
    expect(e.isPending).toBe(true);
    e.endPauseIfDue(4000);
    expect(lockOf(e.takeFired())).toBe(B.code);
  });

  it('AC 151 (c) / SCAN-151 only its strong name: the hold ends and nothing is added; the reads go on for its code, the question comes after 6 s', () => {
    const d = locked(A);
    expect(check(d, 11_000, { name: B.name }, A.pic)).toEqual({ kind: 'idle', status: 'reading' });
    expect(d.isHeld).toBe(false);
    expect(d.readSlots(11_010, 2, 0)).toBe(2);
    for (let t = 11_500; t < 17_000; t += 500) expect(d.handle(tick(null, B.name), t).kind).toBe('idle');
    expect(pickerOf(d.handle(tick(null, B.name), 17_000))?.best.name).toContain('Herald of the Arcane');
  });
});

describe('SPEC-020 0.4.1 the codes of the pile count only with their own name (SCAN-152)', () => {
  it('AC 152 / SCAN-152 A, B, A with each name read adds A again by itself', () => {
    const d = locked(A);
    next(d, B, 10_000);
    next(d, A, 20_000);
  });

  it("AC 152 / SCAN-152 A, B, A where A's name is never read: nothing for 6 s, then the app asks with A as the best guess; it never adds it by itself", () => {
    const d = locked(A);
    next(d, B, 10_000);
    look(d, A.pic, 20_000);
    let asked = 0;
    for (let t = 20_400; !asked && t < 30_000; t += 400) {
      const r = d.handle(tick(sure(A)), t);
      expect(r.kind).not.toBe('lock');
      if (r.kind === 'picker') {
        asked = t;
        expect([r.picker.mode, r.picker.best.code]).toEqual(['confirm', A.code]);
      }
    }
    expect(asked).toBeGreaterThanOrEqual(26_000);
    expect(asked).toBeLessThan(27_000);
    expect(d.phase).toBe('picker');
  });

  it('AC 152 / SCAN-152 no question while a name is read (the new card has its own), or while the reads of that code are unsure', () => {
    const weakName = { ...nameRead(C.name), matches: nameRead(C.name).matches.slice(0, 1).map((m) => ({ ...m, score: 0.75 })) };
    for (const [confidence, named] of [
      [90, true],
      [40, false],
    ] as const) {
      const d = locked(A);
      next(d, B, 10_000);
      look(d, C.pic, 20_000);
      for (let t = 20_400; t < 40_000; t += 400) {
        if (named) d.noteName(weakName, t, t, C.pic);
        expect(d.handle(tick(codeRead(A.code, confidence)), t).kind).toBe('idle');
      }
    }
  });

  it('AC 152 / SCAN-152 a lying card with a lower code peeking out neither adds nor asks in 2 minutes, also after the guide box moved', () => {
    const d = locked(A);
    next(d, B, 10_000);
    d.guideMoved(14_000);
    for (let t = 14_000, i = 0; t < 134_000; t += 500, i++) {
      d.picture(B.pic, t);
      expect(check(d, t, i % 2 ? { name: B.name } : { code: sure(A) }, B.pic).kind).toBe('idle');
    }
    expect([d.isHeld, d.heldStatus()]).toEqual([true, 'same-card']);
  });

  it('AC 152 / SCAN-152 the last 12 cards added need their name; the one before them adds by its code alone, as usual', () => {
    const codes = realScan()
      .scan.printings.filter((p) => !p.landscape && /^OGN-\d\d\d\/298$/.test(p.code))
      .map((p) => p.code)
      .slice(0, 13);
    const d = decider();
    let t = 1000;
    codes.forEach((code, i) => {
      if (i) look(d, cardPicture(20 + i), t);
      expect(lockOf(d.handle(tick(codeRead(code, 90)), t + 400))).toBe(code);
      d.readFrom(cardPicture(20 + i));
      d.endPauseIfDue((t += 5000));
    });
    expect(codes.filter((c) => !d.inPile(printing(c)))).toEqual([codes[0]]);
    look(d, cardPicture(40), t);
    expect(d.handle(tick(codeRead(codes[1], 90)), t + 400).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead(codes[0], 90)), t + 600))).toBe(codes[0]);
  });

  it('AC 152 / SCAN-152 two codes in one band: the one that is not of the pile is the card on top', () => {
    const of = (pile: string) => snapOnTop(`${A.code}\n${B.code}`, 'up', realScan().index, (p) => p.code === pile).printing?.code;
    expect(of(A.code)).toBe(B.code);
    expect(of(B.code)).toBe(A.code);
    // Both of the pile: the held card's own, whichever line is first.
    const held = (code: string) => snapOnTop(`${A.code}\n${B.code}`, 'up', realScan().index, () => true, (p) => p.code === code).printing?.code;
    expect([held(A.code), held(B.code)]).toEqual([A.code, B.code]);
  });
});

describe('SPEC-020 0.4.1 the held card is taken back by its own name (SCAN-153)', () => {
  const shaded = cardPicture(9); // the held card looking like another picture (a hand, the light)

  it('AC 153 / SCAN-153 after a swap its own name holds it again; the reference is the frame that name was read from', () => {
    const d = locked(A);
    look(d, shaded, 10_000);
    expect(d.isHeld).toBe(false);
    d.noteName(nameRead(A.name), 10_500, 10_400, shaded);
    expect(d.handle(tick(sure(A)), 10_500)).toEqual({ kind: 'idle', status: 'same-card' });
    for (let t = 10_600; t < 12_000; t += 66) expect(d.picture(shaded, t)).toBeNull();
    expect(look(d, A.pic, 12_000)).toEqual([null, null, 'another']);
  });

  it('AC 153 / SCAN-153 the fallback: its code alone, 3 times over 4 s, and no name', () => {
    const d = locked(A);
    look(d, shaded, 10_000);
    for (const t of [10_400, 10_800, 11_200, 14_300]) expect(d.handle(tick(sure(A)), t)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.isHeld).toBe(false);
    expect(d.handle(tick(sure(A)), 14_400).kind).toBe('idle');
    expect(d.isHeld).toBe(true);
  });

  it('AC 153 / SCAN-153 after the guide box moved the same fallback confirms a held card whose name cannot be read, once every direction was looked at: the checks slow down again', () => {
    const d = locked(A);
    d.guideMoved(10_000);
    d.picture(A.pic, 11_600);
    for (let i = 0; i < H.searched; i++) {
      check(d, 11_700 + i * 1000, i % 3 ? {} : { code: sure(A) }, A.pic);
      expect(d.heldStatus()).toBe('looking');
    }
    const t = 11_700 + H.searched * 1000;
    check(d, t, { code: sure(A) }, A.pic);
    expect([d.heldStatus(), d.checkDue(t + 1), d.checkDue(t + H.slowMs)]).toEqual(['same-card', false, true]);
  });

  it("AC 152, AC 153 / SCAN-152, SCAN-153 after the guide box moved, the held card's code peeking out from under a new card does not stop the search: the new card's code, sure twice in a row, adds it", () => {
    const d = locked(A);
    d.guideMoved(10_000);
    const planner = new JobPlanner();
    planner.found({ kind: 'band', o: 'up', bin: 'adapt' });
    let got: string | null = null;
    let t = 10_000;
    for (; !got && t < 40_000; t += 100) {
      d.picture(B.pic, t);
      if (!d.checkDue(t)) continue;
      const job = planner.check('up', d.seen(), d.doubts);
      // B lies turned and only the Otsu filter reads it; A's code shows upright in both; no name is readable.
      const code = job.kind !== 'band' ? undefined : job.o === 'up' ? sure(A) : job.o === 'ccw' && job.bin === 'otsu' ? codeRead('OGN 280/298', 90, 'ccw', 'otsu') : codeRead('', 0, job.o, job.bin);
      got = lockOf(check(d, t, { code }, B.pic));
      if (d.heldFound) planner.found(job);
    }
    expect(got).toBe('OGN-280/298');
    expect(t).toBeLessThan(20_000);
  });

  it('AC 153 / SCAN-153 its own name alone asks nothing: it is held again', () => {
    const d = locked(A);
    look(d, shaded, 10_000);
    expect(d.handle(tick(null, A.name), 10_500).kind).toBe('idle');
    expect(d.isHeld).toBe(true);
  });

  /** A model of the loop: `top(t)` is in the box, its name and code are read in turn. What was added, and when. */
  function play(d: ScanDecider, from: number, to: number, top: (t: number) => Card): [string, number][] {
    const added: [string, number][] = [];
    for (let t = from, i = 0; t < to; t += 100, i++) {
      const c = top(t);
      let r: Decision | null = null;
      if (d.endPauseIfDue(t)) r = d.takeFired();
      const swapped = d.picture(c.pic, t);
      const read = i % 2 ? { name: c.name } : { code: sure(c) };
      if (!r && !swapped && d.isHeld && d.checkDue(t)) r = check(d, t, read, c.pic);
      else if (!r && !swapped && d.readsAllowed()) {
        if (read.name) d.noteName(nameRead(read.name), t, t, c.pic);
        r = d.handle(tick(read.code ?? null), t);
        d.readFrom(c.pic);
      }
      expect(r?.kind).not.toBe('picker');
      if (lockOf(r)) added.push([lockOf(r)!, t]);
    }
    return added;
  }

  it('AC 153 / SCAN-153, H-1552 a card laid on 0.4 s or 1.9 s after the lock, the guide box just moved by the growing list: added when the countdown ends; left there, the first card is not added again', () => {
    for (const at of [400, 1900]) {
      const d = locked(A, 0, false);
      d.guideMoved(100);
      const added = play(d, 100, 15_000, (t) => (t < at ? A : B));
      expect(added.map(([c]) => c)).toEqual([B.code]);
      expect(added[0][1]).toBeLessThanOrEqual(T.pauseMs + 1000);
    }
    const d = locked(A, 0, false);
    d.guideMoved(100);
    expect(play(d, 100, 30_000, () => A)).toEqual([]);
    expect(d.isHeld).toBe(true);
  });

  describe('H-1575 a card swapped in while a picker is open, the list open (the choice moves the guide box)', () => {
    /** Each picker, opened at 0 for card B. */
    const opened: Record<string, () => ScanDecider> = {
      'name only': () => {
        const d = decider();
        d.handle(tick(null), -6000);
        d.noteName(nameRead(B.name), 0, 0, B.pic);
        expect(pickerOf(d.handle(tick(null), 0))?.mode).toBe('name');
        return d;
      },
      'partial code': () => {
        const d = decider();
        let mode: string | undefined;
        for (let t = -2600; !mode && t <= 0; t += 200) mode = pickerOf(d.handle(tick(codeRead('SFD 203/2', 90)), t))?.mode;
        d.readFrom(B.pic);
        expect(mode).toBe('partial');
        return d;
      },
      'confirm (2 of 3)': () => {
        const d = decider();
        d.handle(tick(codeRead(B.code, 45, 'up', 'adapt')), -100);
        const r = d.handle(tick(codeRead(B.code, 45, 'up', 'otsu')), 0);
        d.readFrom(B.pic);
        expect(r.kind === 'lock' && d.checkName(r.lock, nameRead(C.name))?.mode).toBe('confirm');
        return d;
      },
      'a confident lock with another name (RJ Q25)': () => {
        const d = decider();
        const r = d.handle(tick(sure(B)), 0);
        d.readFrom(B.pic);
        expect(r.kind === 'lock' && d.checkName(r.lock, nameRead(C.name))?.mode).toBe('confirm');
        return d;
      },
    };
    for (const [what, open] of Object.entries(opened)) {
      it(`AC 153 / SCAN-153, H-1575 ${what}: the swapped card is added within 1 s of the countdown's end; the chosen card still there is not added again for 15 s`, () => {
        const request = { mode: 'confirm' as const, best: printing(B.code), options: [], reason: '' };
        const choose = () => {
          const d = open();
          d.chosen(request, request.best, 1000);
          d.guideMoved(1100);
          return d;
        };
        const added = play(choose(), 1100, 16_000, () => A);
        expect(added.map(([c]) => c)).toEqual([A.code]);
        expect(added[0][1]).toBeLessThanOrEqual(1000 + T.pauseMs + 1000);
        expect(play(choose(), 1100, 16_000, () => B)).toEqual([]);
      });
    }
  });
});

describe('SPEC-020 0.4.1 the notice goes when the card changes (SCAN-154)', () => {
  it('AC 154 / SCAN-154 "Card already scanned." only for the held card known to be there; the check that sees another picture ends it', () => {
    const d = locked(A);
    expect([d.heldStatus(), d.cardChanged]).toEqual(['same-card', false]);
    look(d, B.pic, 10_000);
    expect([d.isHeld, d.cardChanged]).toEqual([false, true]);
  });

  it('AC 154 / SCAN-154 after the guide box moved the card is not known until its own name is read: "Looking for a card" meanwhile', () => {
    const d = locked(A);
    d.guideMoved(10_000);
    look(d, A.pic, 10_100);
    expect(d.heldStatus()).toBe('looking');
    check(d, 10_500, { name: A.name }, A.pic);
    expect(d.heldStatus()).toBe('same-card');
  });

  it('AC 154 / SCAN-154 a different card that cannot be read gets the normal states, never "Card already scanned."', () => {
    const d = locked(A);
    look(d, B.pic, 10_000);
    for (let t = 10_300; t < 60_000; t += 300) expect(d.handle(tick(null), t)).toEqual({ kind: 'idle', status: 'looking' });
  });
});

describe('SPEC-020 0.4.1 after a swap (SCAN-155)', () => {
  it('AC 155 (a) / SCAN-155 the reads start once the new card stands still, at most 1 s after the swap', () => {
    const d = locked(A);
    look(d, B.pic, 10_000);
    expect(d.readSlots(10_140, 2, 0)).toBe(0);
    look(d, B.pic, 10_200);
    expect(d.readSlots(10_340, 2, 0)).toBe(2);
    const e = locked(A);
    look(e, B.pic, 10_000); // the swap at 10132
    for (let t = 10_200, i = 0; t < 11_132; t += 66, i++) {
      e.picture(cardPicture(10 + (i % 5)), t); // it keeps sliding
      expect(e.readSlots(t, 2, 0)).toBe(0);
    }
    e.picture(cardPicture(16), 11_140);
    expect(e.readSlots(11_140, 2, 0)).toBe(2);
  });

  it('AC 155 (b) / SCAN-155 the direction a full code was read in is known; part of a code says nothing about it', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN 275/', 40, 'cw')), 1000);
    expect(d.seen()).toBeNull();
    d.handle(tick(codeRead('OGN 275/298', 40, 'cw')), 1100);
    expect(d.seen()).toEqual({ o: 'cw', bin: 'adapt' });
  });

  it('AC 155 (c) / SCAN-155 a code and a name 4 s apart combine, 6 s apart do not', () => {
    for (const [gap, added] of [
      [4000, B.code],
      [6000, null],
    ] as const) {
      const d = decider();
      d.handle(tick(codeRead('OGN 265/', 30)), 1000);
      expect(lockOf(d.handle(tick(null, B.name), 1000 + gap))).toBe(added);
    }
  });

  it('AC 155 (d) / SCAN-155 a question from a name alone waits 6 s without a lock', () => {
    const d = decider();
    let asked = -1;
    for (let t = 0; asked < 0 && t < 20_000; t += 100) if (d.handle(tick(null, B.name), t).kind === 'picker') asked = t;
    expect(asked).toBe(6000);
  });

  it('SCAN-155 / SCAN-100 the values; the reading areas are unchanged (RJ Q44)', () => {
    expect(T.held).toEqual({
      firstMs: 300,
      everyMs: 1000,
      slowAfterMs: 10_000,
      slowMs: 3000,
      doubts: 6,
      stirAbove: 12,
      stirMs: 2000,
      pile: 12,
      ownReads: 3,
      ownMs: 4000,
      searched: 10,
      stillBelow: 8,
      stillChecks: 2,
      settleMs: 1000,
    });
    expect([T.evidenceMs, T.namePickerMs, T.readTimeoutMs]).toEqual([5000, 6000, 8000]);
    expect(T.crops).toEqual({ code: { x: -0.03, y: 0.78, w: 0.68, h: 0.32 }, name: { x: 0.03, y: 0.5, w: 0.75, h: 0.3 } });
    expect(T.landscapeCrops).toEqual({ code: { x: -0.12, y: 0.72, w: 0.72, h: 0.38 }, name: { x: 0.04, y: 0.65, w: 0.6, h: 0.14 } });
  });
});

describe('SPEC-020 0.4.1 the held card is checked as its lock\'s name check read it (SCAN-150)', () => {
  /** The loop's own name check, with a reader that answers `adapt` and `otsu`; what the next two checks read. */
  const afterNameCheck = async (adapt: string, otsu: string, held = true) => {
    const planner = new JobPlanner();
    const d = locked(C);
    const r = { printing: printing(C.code), orient: 'up', rule: 'exact code' } as unknown as Lock;
    if (!held) d.scanAnyway(10_000);
    const self = {
      running: true,
      checks: 0,
      nameCanvas: 'adapt',
      nameCanvasOtsu: 'otsu',
      names: realScan().names,
      decider: d,
      planner,
      host: { nameChecked: () => undefined, picker: () => undefined },
      acquire: async () => ({ busy: true, ocr: { readName: async (c: string) => ({ text: c === 'adapt' ? adapt : otsu }) } }),
    };
    await (ScanLoop.prototype as unknown as { checkName(this: object, l: Lock): Promise<void> }).checkName.call(self, r);
    return [0, 0].map(() => planner.check('up', null, 0)).map((j) => `${j.kind} ${j.bin}`);
  };

  it('AC 94, AC 150 / SCAN-150 a name only the Otsu copy reads: the checks read it in that filter; else, or once it is not held, as before', async () => {
    expect(await afterNameCheck('on HIONIS.', C.name)).toEqual(['name otsu', 'band adapt']);
    expect(await afterNameCheck(C.name, C.name)).toEqual(['name adapt', 'band adapt']);
    expect(await afterNameCheck('', '')).toEqual(['name adapt', 'band adapt']);
    expect(await afterNameCheck('', C.name, false)).toEqual(['name adapt', 'band adapt']);
  });
});

describe('SPEC-020 0.4.1 blur alone is not the card leaving (SCAN-156)', () => {
  const TABLE: Picture = { w: T.picture.w, h: T.picture.h, g: new Uint8Array(T.picture.w * T.picture.h).fill(122) };
  const soft = (d: ScanDecider, pic: Picture, from: number, ms: number) => {
    for (let t = from; t <= from + ms; t += 66) d.handle({ soft: true, pic }, t);
  };

  it('AC 156 / SCAN-156 1 s and 3 s of soft frames that still show the card: it stays held, its code and name add nothing', () => {
    for (const ms of [1000, 3000]) {
      const d = locked(A);
      soft(d, cardPicture(1, 1, 0), 10_000, ms);
      expect(d.isHeld).toBe(true);
      for (let t = 10_100 + ms; t < 20_000; t += 300) {
        expect(d.picture(A.pic, t)).toBeNull();
        expect(check(d, t, { name: A.name, code: sure(A) }, A.pic).kind).toBe('idle');
      }
    }
  });

  it('AC 156 / SCAN-156 an empty table for 1 s and the card laid down again: a second copy, by its code and name', () => {
    const d = locked(A);
    soft(d, TABLE, 10_000, 1000);
    expect(d.isHeld).toBe(false);
    expect(lockOf(d.handle(tick(sure(A), A.name), 11_500))).toBe(A.code);
  });

  it('AC 156 / SCAN-156 blurred after the guide box moved, before there is a new reference: still held, its code and name add nothing', () => {
    const d = locked(A);
    d.guideMoved(10_000);
    soft(d, A.pic, 10_066, 4000);
    expect(d.isHeld).toBe(true);
    expect(check(d, 14_200, { name: A.name, code: sure(A) }, A.pic).kind).toBe('idle');
  });

  it('AC 156, AC 58 / SCAN-156 taken away as the guide box moves (no reference yet): an empty table ends the hold, and the card shown again counts', () => {
    const d = locked(A);
    d.guideMoved(10_000);
    soft(d, TABLE, 10_050, 2100); // the 1.5 s settle, and under 0.8 s of the empty table after it
    expect(d.isHeld).toBe(true);
    soft(d, TABLE, 12_216, 300);
    expect(d.isHeld).toBe(false);
    expect(lockOf(d.handle(tick(sure(A), A.name), 13_500))).toBe(A.code);
  });

  it('AC 156 / SCAN-156, SCAN-112 (d) a card that waits for the countdown still waits after a blur; a blurred empty table drops it', () => {
    for (const [pic, added] of [
      [cardPicture(2, 1, 1), B.code],
      [TABLE, null],
    ] as const) {
      const d = locked(A, 1000, false);
      look(d, B.pic, 1500);
      d.handle(tick(sure(B)), 1800);
      d.readFrom(B.pic);
      soft(d, pic, 2000, 1200);
      d.endPauseIfDue(4000);
      expect(lockOf(d.takeFired())).toBe(added);
    }
  });
});

/**
 * AC 158: piles of 7 cards laid at random times, with blur, guide box moves, weak reads, unread names and lower codes peeking
 * out, on a model of the loop: two workers, a frame every 80 ms. The player answers a question with the card on top.
 */
describe('SPEC-020 0.4.1 nothing stays stuck (AC 158, SCAN-150 to SCAN-156)', () => {
  interface Face {
    readonly p: ScanPrinting;
    readonly pic: Picture;
    /** The only direction its print can be read in. */
    readonly dir: Job['o'];
  }
  interface Read {
    readonly job: Job;
    readonly check: boolean;
    readonly epoch: number;
    readonly at: number;
    readonly end: number;
    readonly top: Face;
    readonly under: readonly Face[];
  }
  const RUNS = 200;
  const FRAME = 80;
  const LIMIT = 60_000;
  const [w, h] = [24, 33]; // small pictures: comparing them costs most of the time

  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chance = (p: number) => random() < p;
  const oneOf = <X>(xs: readonly X[]) => xs[Math.floor(random() * xs.length)];

  const faces = (): Face[] =>
    Array.from({ length: 40 }, (_, i) => {
      const code = `OGN-${String(i * 7 + 11).padStart(3, '0')}/298`;
      const landscape = i % 3 === 0;
      const grey = Array.from({ length: 88 }, () => random() * 255);
      const g = Uint8Array.from({ length: w * h }, (_x, k) => grey[Math.floor((k % w) / 3) + 8 * Math.floor(Math.floor(k / w) / 3)]);
      const p = { code, printingId: code, name: `Card ${i}`, cardKey: `c${i}`, landscape } as unknown as ScanPrinting;
      return { p, pic: { w, h, g }, dir: landscape ? (i % 2 ? 'cw' : 'ccw') : 'up' };
    });

  function run(cards: readonly Face[]): { late: number; noticed: number; wrong: number; twice: number } {
    const d = new ScanDecider((k) => cards.filter((c) => c.p.cardKey === k).map((c) => c.p));
    const planner = new JobPlanner();
    const readMs = 150 + random() * 1600;
    const sharp = chance(0.3) ? 1 : 0.3 + random() * 0.7;
    const softEvery = chance(0.3) ? 2 + Math.floor(random() * 4) : 0;
    const [peek, moves, weak] = [chance(0.5), chance(0.4), chance(0.4)];
    const order: Face[] = [];
    for (let i = 0; i < 7; i++) {
      let c = i >= 2 && chance(0.25) ? order[i - 2] : oneOf(cards);
      while (c === order.at(-1)) c = oneOf(cards);
      order.push(c);
    }
    const pile: Face[] = [];
    const added: string[] = [];
    let reads: Read[] = [];
    let [t, frame, epoch] = [0, 0, 0];
    d.start();

    const on = (r: Decision) => {
      if (r.kind === 'idle') return;
      planner.reset();
      if (r.kind === 'lock') added.push(r.lock.printing.code);
      else {
        added.push(pile.at(-1)!.p.code);
        d.chosen(r.picker, pile.at(-1)!.p, t);
      }
      if (moves && chance(0.6)) {
        d.guideMoved(t);
        epoch++;
      }
    };
    const finish = (q: Read) => {
      const { job, top } = q;
      let code: CodeRead | undefined;
      if (job.kind === 'name') {
        const card = { name: top.p.name, cardKey: top.p.cardKey, targets: [], printings: [top.p] };
        d.noteName({ matches: job.o === top.dir && chance(0.85) ? [{ card, score: 1, line: '' }] : [], text: '', orient: job.o }, t, q.at, top.pic);
      } else {
        const low = peek && q.under.length && chance(0.35) ? oneOf(q.under) : null;
        const p = low && low.p.landscape === (job.o !== 'up') ? low.p : job.o === top.dir && chance(0.85) ? top.p : null;
        const snap = { printing: p, partial: false, dist: 0, top: p ? [{ printing: p, dist: 0 }] : [] } as unknown as CodeRead['snap'];
        code = { orient: job.o, snap, confidence: weak ? 30 + random() * 25 : 90, raw: '', bin: job.bin };
        d.noteCode(code, t, q.at);
      }
      if (q.epoch !== epoch) return;
      const r = d.handle({ code, codes: [] }, t);
      d.readFrom(top.pic);
      on(r);
      if (q.check && d.heldFound) planner.found(job);
      if (q.check) d.checkDone(t);
    };
    const step = () => {
      t += FRAME;
      frame++;
      if (d.endPauseIfDue(t)) on(d.takeFired() ?? { kind: 'idle', status: 'looking' });
      const done = reads.filter((r) => r.end <= t);
      reads = reads.filter((r) => r.end > t);
      done.forEach(finish);
      const top = pile.at(-1)!;
      if (softEvery ? frame % softEvery === 0 : !chance(sharp)) {
        d.handle({ soft: true, pic: d.needsPicture() ? top.pic : null }, t);
        return;
      }
      if (d.picture(top.pic, t)) {
        epoch++;
        planner.reset();
      }
      const start = (job: Job, isCheck: boolean) => reads.push({ job, check: isCheck, epoch, at: t, end: t + readMs, top, under: pile.slice(0, -1) });
      const free = 2 - reads.length;
      if (d.isHeld) {
        if (free && d.checkDue(t)) {
          d.checkStarted(t);
          start(planner.check(d.lastOrient, d.seen(), d.doubts), true);
        }
        return;
      }
      if (!d.readsAllowed()) return;
      d.pace.sharp(t);
      const n = reads.some((r) => !r.check) ? 0 : d.readSlots(t, free, reads.length);
      if (!n) return;
      d.pace.started(t);
      for (const job of planner.next(d.pace.resting ? 1 : n, d.preferredOrientation(), d.seen())) start(job, false);
    };

    let [late, noticed] = [0, 0];
    for (const c of order) {
      pile.push(c);
      const [from, n] = [t, added.length];
      const isAdded = () => added.slice(n).includes(c.p.code);
      while (t - from < LIMIT && !isAdded()) step();
      if (!isAdded()) {
        late++;
        if (d.isHeld && d.heldStatus() === 'same-card') noticed++;
      }
      for (const until = t + random() * 6000; t < until; ) step();
    }
    for (const until = t + 20_000; t < until; ) step(); // the last one is left lying
    const count = (xs: readonly string[], x: string) => xs.filter((y) => y === x).length;
    const placed = order.map((c) => c.p.code);
    const kinds = [...new Set(added)];
    return { late, noticed, wrong: kinds.filter((x) => !placed.includes(x)).length, twice: kinds.filter((x) => count(added, x) > count(placed, x)).length };
  }

  it(`AC 158 every card of ${RUNS} random piles is added or asked about within 60 s, none twice, none wrong`, () => {
    seed = 1600;
    const cards = faces();
    const bad: string[] = [];
    for (let i = 0; i < RUNS; i++) {
      seed = i * 7907 + 13;
      const r = run(cards);
      if (r.late || r.noticed || r.wrong || r.twice) bad.push(`run ${i}: ${JSON.stringify(r)}`);
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

describe('SCAN-025 (H-1604) the name proves the card, the code proves the printing', () => {
  const NAME = printing('UNL-113/219').name.replace(', ', '\n');
  /** A card known by name; then code reads `[text, filter, confidence, ms after the name]`: each one's lock or picker. */
  const reads = (d: ScanDecider, name: string, ...codes: [text: string, bin: 'adapt' | 'otsu', confidence: number, ms: number][]) => {
    expect(d.handle(tick(null, name), 0).kind).toBe('idle');
    return codes.map(([text, bin, confidence, ms]) => {
      const r = d.handle({ code: codeRead(text, confidence, 'up', bin) }, ms);
      return lockOf(r) ?? (pickerOf(r) ? 'asks' : null);
    });
  };

  it('the `a` read as a digit: UNL 1132/219 and the name add UNL-113a/219 at once, never UNL-113/219', () => {
    for (const text of ['UNL 1132/219', 'UNL 1133/219', 'UNL 1134/219', 'UNL 113a/219', 'UNL 113a', 'UNL 1132/2']) expect(reads(decider(), NAME, [text, 'adapt', 18, 500])).toEqual(['UNL-113a/219']);
    // The `*` too.
    expect(reads(decider(), printing('UNL-227/219').name.replace(', ', '\n'), ['UNL 2277/219', 'adapt', 18, 500])).toEqual(['UNL-227*/219']);
  });

  it('without a slash a digit more proves nothing (RAD 114/167 was read RAD 1144, SFD 230/221 was read SFD 230221): the reads go on, a read of the number itself settles it', () => {
    const riven = printing('RAD-114/167').name.replace(', ', '\n');
    expect(reads(decider(), riven, ['RAD 1144', 'otsu', 54, 500], ['RAD 114/167', 'adapt', 73, 1000])).toEqual([null, 'RAD-114/167']);
    expect(reads(decider(), printing('SFD-230/221').name.replace(', ', '\n'), ['SFD 230221', 'adapt', 51, 500])).toEqual([null]);
  });

  it('when no read had the number itself for 3 s, the app asks, the plain card first and the alt art among the options', () => {
    const d = decider();
    const ms = 500 + T.printWaitMs;
    expect(reads(d, printing('OGN-202/298').name.replace(', ', '\n'), ['OGN 2022', 'adapt', 48, 500], ['OGN 2022', 'adapt', 48, ms - 1])).toEqual([null, null]);
    const p = pickerOf(d.handle(tick(codeRead('OGN 2022', 48)), ms))!;
    expect([p.mode, p.best.code, p.options[0].code, p.reason]).toEqual(['partial', 'OGN-202/298', 'OGN-202a/298', 'Only part of the code was readable (OGN 2022). Tap the right card.']);
  });

  it('an unsure read without the `a` waits; the second read settles it: the same in the other filter is the plain card, one with the `a` is the alt art', () => {
    expect(reads(decider(), NAME, ['UNL 113/219', 'adapt', 45, 500], ['UNL 113/219', 'otsu', 45, 1000])).toEqual([null, 'UNL-113/219']);
    expect(reads(decider(), NAME, ['UNL 113/219', 'adapt', 45, 500], ['UNL 113a/219', 'otsu', 20, 1000])).toEqual([null, 'UNL-113a/219']);
    expect(reads(decider(), NAME, ['UNL 113/219', 'adapt', 45, 500], ['UNL 1132/219', 'otsu', 20, 1000])).toEqual([null, 'UNL-113a/219']);
  });

  it('the same filter again proves nothing more; after 3 s the plain card is added, with no question', () => {
    const ms = 500 + T.printWaitMs;
    expect(
      reads(decider(), NAME, ['UNL 113/219', 'adapt', 45, 500], ['UNL 113/219', 'adapt', 45, 1500], ['UNL 113/219', 'adapt', 45, ms - 1], ['UNL 113/219', 'adapt', 45, ms]),
    ).toEqual([null, null, null, 'UNL-113/219']);
  });

  it('no delay for a sure read of a card with an alt art, or for any read of a card without one', () => {
    expect(reads(decider(), NAME, ['UNL 113/219', 'adapt', 60, 500])).toEqual(['UNL-113/219']);
    expect(reads(decider(), A.name, ['OGN 247/298', 'adapt', 10, 500])).toEqual([A.code]);
    // Nor for part of its code, or another print with another number.
    expect(reads(decider(), A.name, ['OGN 247', 'adapt', 10, 500])).toEqual([A.code]);
  });

  it('without a name: an `a` read in the last 5 s also counts for a later read that misses it (sure, or the second of two)', () => {
    const codes = (...list: [string, number, 'adapt' | 'otsu', number][]) => {
      const d = decider();
      return list.map(([text, confidence, bin, ms]) => lockOf(d.handle(tick(codeRead(text, confidence, 'up', bin)), ms)));
    };
    expect(codes(['VEN 063a/166', 30, 'adapt', 0], ['VEN 063/166', 68, 'adapt', 500])).toEqual([null, 'VEN-063a/166']);
    expect(codes(['VEN 063a/166', 30, 'adapt', 0], ['VEN 063/166', 40, 'otsu', 500])).toEqual([null, 'VEN-063a/166']);
    expect(codes(['VEN 063/166', 68, 'adapt', 0])).toEqual(['VEN-063/166']);
    expect(codes(['VEN 063a/166', 30, 'adapt', 0], ['VEN 063/166', 68, 'adapt', T.evidenceMs + 1])).toEqual([null, 'VEN-063/166']);
  });

  it('laid on another card: the hold and its notice end at once, the printing follows with the next read', () => {
    const d = locked(A);
    d.checkStarted(10_000);
    d.noteName(nameRead(NAME), 10_000, 10_000, C.pic);
    d.handle({ code: undefined }, 10_000);
    const r = check(d, 10_500, { code: codeRead('UNL 113/219', 45) }, C.pic);
    expect(d.isHeld).toBe(false);
    expect(r).toEqual({ kind: 'idle', status: 'reading' });
    expect(lockOf(d.handle(tick(codeRead('UNL 113a/219', 20)), 11_000))).toBe('UNL-113a/219');
  });

  it('an alt art on its own plain card, and the reverse: sure reads of the new code, in a row, add it', () => {
    for (const [under, top] of [
      ['UNL-113/219', 'UNL-113a/219'],
      ['UNL-113a/219', 'UNL-113/219'],
    ]) {
      const d = locked({ code: under, name: NAME, pic: A.pic });
      const both = [10_000, 11_000].map((t) => lockOf(check(d, t, { code: codeRead(top, 90) }, B.pic)));
      expect(both).toEqual([null, top]);
    }
  });
});
