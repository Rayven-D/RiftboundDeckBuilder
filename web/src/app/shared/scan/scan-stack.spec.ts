/**
 * SPEC-020 0.4.1 (H-1600, H-1552, H-1575): cards scanned as a pile, each one laid on the last (SCAN-150 to SCAN-156, ACs 150
 * to 156), and AC 158: a seeded random run of piles in which no card may stay stuck. The fake-camera run is
 * `e2e/camera-scan-stack-h1600.e2e.ts`.
 */
import { ScanDecider, snapOnTop, type CodeRead, type Decision, type Lock, type Tick } from './scan-decider';
import { JobPlanner, type Job } from './scan-jobs';
import { ScanLoop } from './scan-loop';
import { addScanned } from './scan-list';
import { SCAN_TUNING } from './scan-tuning';
import type { ScanPrinting } from './scan-catalog';
import type { Picture } from './scan-watch';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';
import { screenRules } from './testing/scan-screen-rules';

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

/** `c` added at `at`, its picture seen; the countdown over when `over`. */
function locked(c: Card, at = 1000, over = true): ScanDecider {
  const d = decider();
  const r = d.handle(tick(sure(c)), at);
  expect(lockOf(r.kind === 'look' ? d.looked(false, at) : r)).toBe(c.code); // SCAN-183: a plain card, no star
  look(d, c.pic, at + 50, 3);
  if (over) d.endPauseIfDue(at + T.pauseMs);
  return d;
}
/** `locked`, and read again after the countdown: held, with its notice. */
function held(c: Card, at = 1000): ScanDecider {
  const d = locked(c, at);
  d.noteName(nameRead(c.name), at + 3100, at + 3050, c.pic);
  expect(d.handle(tick(sure(c)), at + 3100)).toEqual({ kind: 'idle', status: 'same-card' });
  return d;
}
const look = (d: ScanDecider, pic: Picture, from: number, n = 3) => Array.from({ length: n }, (_, i) => d.picture(pic, from + i * 66));

/** One text check of the held card: its name and / or code read at `t` from a frame showing `pic`. */
function check(d: ScanDecider, t: number, read: { code?: CodeRead; name?: string }, pic: Picture): Decision {
  d.checkStarted(t, read.code && !read.name ? 'band' : 'name');
  if (read.name) d.noteName(nameRead(read.name), t, t, pic);
  if (read.code) d.noteCode(read.code, t, t);
  const r = d.handle({ code: read.code, codes: [] }, t);
  d.checkDone(t);
  return r;
}

/** `c` laid on the pile at `t`, seen as movement, then added by its code and name. */
function next(d: ScanDecider, c: Card, t: number): void {
  expect(look(d, c.pic, t, 4)[0]).toBe('another');
  d.noteName(nameRead(c.name), t + 400, t + 300, c.pic);
  expect(lockOf(d.handle(tick(sure(c)), t + 400))).toBe(c.code);
  d.endPauseIfDue(t + 400 + T.pauseMs);
}

describe('SPEC-020 0.4.1 the countdown and the full scan at its end (SCAN-158)', () => {
  it('AC 160 / SCAN-158 (a) movement in the 3 s starts no burst: one read at a time, none while something moves, a read of the old frame counts for nothing', () => {
    const d = locked(A, 0, false);
    expect(d.readSlots(300, 2, 0)).toBe(1);
    d.readStarted(300);
    expect(look(d, B.pic, 500, 1)).toEqual(['another']);
    expect(d.readSlots(510, 1, 0)).toBe(0);
    look(d, B.pic, 566, 3);
    // The read of A's frame still runs: it does not count, so the next one starts beside it, alone.
    expect(d.readSlots(700, 1, 0)).toBe(1);
    expect(d.readSlots(700, 1, 1)).toBe(0);
    d.noteCode(sure(C), 800, 400); // made of the old frame
    d.noteName(nameRead(C.name), 800, 400);
    expect(d.handle(tick(null), 810)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.isPending).toBe(false);
  });

  it('AC 160 / SCAN-158 (b) at zero both workers start, whatever the picture says; the last card\'s own code and name add nothing, and a read of the new card adds it', () => {
    const d = locked(A, 0);
    expect(d.readSlots(3000, 2, 0)).toBe(2);
    expect(d.handle(tick(sure(A)), 3300)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.handle(tick(null, A.name), 3500)).toEqual({ kind: 'idle', status: 'same-card' });
    // Never a movement or another picture, as with a swap the check can't see: the read alone adds it.
    const e = locked(A, 0);
    expect(lockOf(e.handle(tick(sure(B)), 3500))).toBe(B.code);
  });

  it('AC 160 / SCAN-158 a card read in the 3 s is added at their end, also when its frame looked like the old card', () => {
    const d = locked(A, 0, false);
    expect(d.handle(tick(sure(B)), 1500)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(2999)).toBe(false);
    expect(d.endPauseIfDue(3000)).toBe(true);
    expect(lockOf(d.takeFired())).toBe(B.code);
  });

  it('AC 160, AC 162 / SCAN-158 (d), SCAN-126, SCAN-127 a pause in the countdown ends it: no scan and no notice at its end; the resume starts a full scan, and the notice waits for a read and for the 3 s of the add', () => {
    const d = locked(A, 0, false);
    d.halt(500);
    expect([d.phase, d.heldStatus(600)]).toEqual(['scanning', 'looking']);
    d.resume(1000);
    expect(d.readSlots(1010, 2, 0)).toBe(2);
    expect(d.handle(tick(sure(A), A.name), 1500)).toEqual({ kind: 'idle', status: 'looking' });
    expect([d.isHeld, d.heldStatus(2999), d.heldStatus(3000)]).toEqual([true, 'looking', 'same-card']);
    // A different card after the resume is added at once.
    d.halt(5000);
    d.resume(6000);
    expect(d.heldStatus(6000)).toBe('looking');
    expect(lockOf(d.handle(tick(sure(B)), 6300))).toBe(B.code);
  });

  it('AC 162 / SCAN-154 no notice in the countdown, and after it only from a read of a frame taken after zero: the name read from an older frame, or the code alone, says nothing', () => {
    const d = locked(A, 0, false);
    for (let t = 300; t < 3000; t += 100) expect(d.handle(tick(sure(A), A.name), t)).toEqual({ kind: 'idle', status: 'paused' });
    d.endPauseIfDue(3000);
    d.noteName(nameRead(A.name), 3200, 2900, A.pic);
    expect(d.handle(tick(sure(A)), 3200)).toEqual({ kind: 'idle', status: 'looking' });
    d.noteName(nameRead(A.name), 3600, 3100, A.pic);
    expect(d.handle(tick(null), 3600)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 163 / SCAN-158 a misread of a lying card adds nothing: a code one character away, once or again and again from one filter; nor a wild code read together with its own name', () => {
    const near = 'OGN-241/298';
    const d = locked(A, 0);
    for (const t of [3200, 3700, 4200]) expect(d.handle(tick(codeRead(near, 90)), t).kind).toBe('idle');
    const e = locked(A, 0);
    e.noteName(nameRead(A.name), 3200, 3100, A.pic);
    expect(e.handle(tick(codeRead('OGN-124/298', 90)), 3200).kind).toBe('idle');
    // A read of its own code between takes the doubt away.
    const f = locked(A, 0);
    f.handle(tick(codeRead(near, 90, 'up', 'adapt')), 3200);
    f.handle(tick(sure(A)), 3400);
    expect(f.handle(tick(codeRead(near, 90, 'up', 'otsu')), 3600).kind).toBe('idle');
  });

  it('AC 163 / SCAN-158 a new card whose code is one character from the last one: added once both filters read it; by only one filter it is asked about', () => {
    const near = 'OGN-241/298';
    const d = locked(A, 0);
    expect(d.handle(tick(codeRead(near, 90, 'up', 'adapt')), 3200).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead(near, 90, 'up', 'otsu')), 3700))).toBe(near);
    const e = locked(A, 0);
    let asked = 0;
    for (let t = 3200; !asked && t < 12_000; t += 400) if (pickerOf(e.handle(tick(codeRead(near, 90)), t))?.best.code === near) asked = t;
    expect(asked).toBeGreaterThanOrEqual(9000);
  });

  it('AC 164 / SCAN-158, SCAN-025 a signed card laid on its unsigned twin (one art, one name): its code in both filters adds it; its name never calls it the same card; and the reverse', () => {
    const name = printing('OGN-299/298').name.replace(', ', '\n');
    for (const [under, top] of [
      ['OGN-299/298', 'OGN-299*/298'],
      ['OGN-299*/298', 'OGN-299/298'],
    ]) {
      const d = locked({ code: under, name, pic: A.pic }, 0);
      expect(d.handle(tick(null, name), 3200)).toEqual({ kind: 'idle', status: 'looking' });
      expect(d.handle(tick(codeRead(top, 90, 'up', 'adapt')), 3600).kind).toBe('idle');
      const added = d.handle(tick(codeRead(top, 90, 'up', 'otsu')), 4000);
      // SCAN-183 (0.10.0): the unsigned one is looked at first; there is no star on it.
      expect(added.kind).toBe(top.includes('*') ? 'lock' : 'look');
      expect(lockOf(added.kind === 'look' ? d.looked(false, 4100) : added)).toBe(top);
      // Left there, one filter that sees (or misses) the mark adds nothing.
      const e = locked({ code: under, name, pic: A.pic }, 0);
      for (const t of [3200, 3700, 4200]) expect(e.handle(tick(codeRead(top, 90, 'up', 'adapt'), name), t).kind).toBe('idle');
      // The other filter reads the card below: nothing is said while the two disagree; that filter's own read of it settles it.
      expect(e.handle(tick(codeRead(under, 90, 'up', 'otsu'), name), 4700).kind).toBe('idle');
      expect([e.isHeld, e.heldStatus()]).toEqual([false, 'looking']);
      expect(e.handle(tick(codeRead(under, 90, 'up', 'adapt'), name), 5200)).toEqual({ kind: 'idle', status: 'same-card' });
    }
  });
});

describe('SPEC-020 0.4.1 another print laid on the last card (SCAN-025, SCAN-158)', () => {
  const YI = { code: 'UNL-113/219', name: printing('UNL-113/219').name.replace(', ', '\n'), pic: A.pic };

  it('AC 162, AC 164 / SCAN-154, SCAN-025 the `a` read by one filter, without confidence, and missed by the other: no notice, and the app asks 6 s after zero with the alt art first; nothing is added by itself', () => {
    const d = locked(YI, 0, false);
    look(d, B.pic, 500, 4);
    expect(d.handle(tick(codeRead('UNL 113a/219', 0)), 1000).kind).toBe('idle');
    d.endPauseIfDue(3000);
    for (let t = 3500, i = 0; t < 9000; t += 500, i++) {
      const read = i % 3 === 2 ? codeRead('UNL 113a/219', 0) : codeRead('UNL 113/219', 63, 'up', 'otsu');
      expect(d.handle(tick(read, YI.name), t).kind).toBe('idle');
      expect(d.heldStatus(t)).toBe('looking');
    }
    const p = pickerOf(d.handle(tick(null, YI.name), 9000))!;
    expect([p.best.code, p.options[0].code]).toEqual(['UNL-113a/219', 'UNL-113/219']);
  });

  it('AC 162, AC 164 / SCAN-154 a sure read of the plain card laid on its alt art is not undone by an unsure read of the alt art in the same filter: no notice', () => {
    const d = locked({ ...YI, code: 'UNL-113a/219' }, 0);
    look(d, B.pic, 3010, 4); // laid on it: the picture moves
    expect(d.handle(tick(codeRead('UNL 113/219', 93, 'up', 'otsu')), 3300).kind).toBe('idle');
    expect(d.handle(tick(codeRead('UNL 113a/219', 0, 'up', 'otsu'), YI.name), 3800).kind).toBe('idle');
    expect([d.isHeld, d.heldStatus(3800)]).toEqual([false, 'looking']);
    expect(lockOf(d.handle(tick(codeRead('UNL 113/219', 93)), 4300))).toBe('UNL-113/219');
  });

  it('AC 164 / SCAN-025, SCAN-022 the `a` read by both filters, without confidence: the alt art is added', () => {
    const d = locked(YI, 0);
    look(d, B.pic, 3010, 4);
    expect(d.handle(tick(codeRead('UNL 113a/219', 20)), 3300).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead('UNL 113a/219', 20, 'up', 'otsu')), 3800))).toBe('UNL-113a/219');
  });
});

describe('SPEC-020 0.4.1 reading never stops while a card is held (SCAN-150)', () => {
  /** When the checks start in the `ms` after `from`, each taking 50 ms and finding the card. */
  function starts(d: ScanDecider, from: number, ms: number): number[] {
    const at: number[] = [];
    let end = Infinity;
    for (let t = from; t < from + ms; t += 10) {
      if (t >= end) {
        d.noteName(nameRead(A.name), t, t, A.pic);
        d.checkDone(t);
        end = Infinity;
      }
      if (end === Infinity && d.checkDue(t)) {
        at.push(t - from);
        d.checkStarted(t, d.nextCheck());
        end = t + 50;
      }
    }
    return at;
  }

  it('AC 150 / SCAN-150 from the read that found it one check a second for 10 s, then one every 3 s, for good', () => {
    const at = starts(held(A, 0), 3100, 120_000);
    expect(at[0]).toBe(H.everyMs);
    expect(at.filter((t) => t < 10_000).length).toBeLessThanOrEqual(11);
    expect(at.filter((t) => t >= 12_000 && t < 30_000).length).toBeLessThanOrEqual(7);
    for (const [i, t] of at.slice(1).entries()) expect(t - at[i]).toBeLessThanOrEqual((at[i] < 9900 ? H.everyMs : H.slowMs) + 60);
    expect(at.at(-1)!).toBeGreaterThan(120_000 - H.slowMs - 60); // still reading after 2 minutes
  });

  it('AC 150 / SCAN-150 a check that misses the held card: full speed again, with both workers, until a card is read', () => {
    const d = held(A, 0);
    d.checkStarted(5000);
    d.checkDone(5400);
    expect([d.isHeld, d.heldStatus(), d.readSlots(5400, 2, 0)]).toEqual([false, 'looking', 2]);
    expect(d.handle(tick(sure(A), A.name), 5900)).toEqual({ kind: 'idle', status: 'same-card' });
    expect(d.readSlots(5900, 2, 0)).toBe(0);
  });

  it('AC 150 / SCAN-150 a moved guide box and movement start the reads again; no limit drops the last movement, it only waits', () => {
    const d = held(A, 0);
    d.guideMoved(4000);
    expect([d.isHeld, d.readSlots(4000, 2, 0)]).toEqual([false, 2]);
    const e = held(A, 0);
    const pics = [B.pic, C.pic];
    const seen: number[] = [];
    let t = 5000;
    for (let i = 0; i < H.movesMax; i++, t += 400) if (look(e, pics[i % 2], t, 5)[0]) seen.push(t);
    expect(seen.length).toBe(H.movesMax);
    // One more within the 6 s: it waits, and comes by itself with the picture standing still.
    expect(look(e, cardPicture(6), t, 1)).toEqual([null]);
    let late = 0;
    for (let u = t + 66; !late && u < 20_000; u += 66) if (e.picture(cardPicture(6), u)) late = u;
    expect(late).toBeGreaterThanOrEqual(5000 + H.movesMs);
    expect(late).toBeLessThan(5000 + H.movesMs + 100);
  });

  it('AC 150 / SCAN-150 at 3 frames a second the reads start on the first still frame; a hand-held phone\'s own shake is no movement', () => {
    const d = held(A, 0);
    expect(d.picture(A.pic, 5000)).toBeNull();
    expect(d.picture(B.pic, 5333)).toBe('another');
    expect(d.readSlots(5340, 2, 0)).toBe(0);
    d.picture(B.pic, 5666);
    expect(d.readSlots(5670, 2, 0)).toBe(2);
    const e = held(A, 0);
    const shake = (i: number) => cardPicture(1, (i % 3) - 1, i % 2);
    const events = Array.from({ length: 60 }, (_, i) => e.picture(shake(i), 5000 + i * 66));
    expect(events.filter(Boolean).length).toBeLessThanOrEqual(H.movesMax);
    expect(events.slice(20).filter(Boolean)).toEqual([]);
  });

  it('AC 150 / SCAN-150 no check without a held card, and none while a decision waits for the countdown', () => {
    expect(decider().checkDue(60_000)).toBe(false);
    const d = locked(A, 0, false);
    expect(d.checkDue(60_000)).toBe(false);
    look(d, B.pic, 500, 4);
    d.handle(tick(sure(B)), 900);
    expect([d.isPending, d.checkDue(60_000), d.readSlots(1000, 2, 0)]).toEqual([true, false, 0]);
  });

  it('AC 150 / SCAN-150 a read that takes over 8 s counts as finding nothing; its worker stays busy until it ends', async () => {
    vi.useFakeTimers();
    try {
      const slot = { busy: false, epoch: 0, since: 0 };
      let end: (v: string) => void = () => undefined;
      const runOn = (ScanLoop.prototype as unknown as { runOn(s: object, j: () => Promise<string>): Promise<string> }).runOn;
      const got: string[] = [];
      void runOn.call({ epoch: 0, took: [], now: () => Date.now() }, slot, () => new Promise<string>((r) => (end = r))).then(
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

describe('SPEC-020 0.4.1 a slow read holds nothing up (SCAN-159)', () => {
  interface Fake {
    busy: boolean;
    epoch: number | null;
    since: number;
  }
  /** How many workers a read may start on at 10 000 ms. */
  const free = (slots: Fake[], took: number[] = [500, 500, 500], phase = 'scanning', left = 0): number => {
    const loop = Object.assign(Object.create(ScanLoop.prototype) as object, { slots, took, epoch: 0, decider: { phase, pauseLeft: () => left } });
    return (loop as unknown as { freeSlots(now: number): Fake[] }).freeSlots(10_000).length;
  };
  const idle: Fake = { busy: false, epoch: null, since: 0 };
  const read = (ms: number): Fake => ({ busy: true, epoch: 0, since: 10_000 - ms });

  it('AC 161 / SCAN-159, SCAN-032 two reads at a time; one over 1.5 s gives its place to the spare worker, unless reads usually take that long', () => {
    expect(free([idle, idle, idle])).toBe(2);
    expect(free([read(400), idle, idle])).toBe(1);
    expect(free([read(400), read(300), idle])).toBe(0);
    expect(free([read(1600), read(300), idle])).toBe(1);
    expect(free([read(1600), read(1600), idle])).toBe(1); // only the spare is left
    expect(free([read(1600), read(300), idle], [1400, 1400, 1400])).toBe(0);
    expect(free([read(3600), read(300), idle], [1400, 1400, 1400])).toBe(1);
  });

  it('AC 160 / SCAN-158 (b) the name check of the last card never holds up the full scan, from 1 s before zero (RJ Q53); before that it counts as the one read', () => {
    const name: Fake = { busy: true, epoch: null, since: 9900 };
    expect(free([name, idle, idle])).toBe(2);
    expect(free([name, idle, idle], [500], 'paused', 1000)).toBe(2);
    expect(free([name, idle, idle], [500], 'paused', 1200)).toBe(1);
  });
});

describe('SPEC-020 0.4.1 the full scan 1 s before zero (SCAN-158, RJ Q53)', () => {
  it('AC 160 / SCAN-158 the full scan starts at t0 + 2 s: before it one read at a time, from it both workers', () => {
    const d = locked(A, 1000, false);
    expect(T.earlyScanMs).toBe(1000);
    expect(d.readSlots(2300, 2, 0)).toBe(1);
    expect(d.readSlots(2300, 1, 1)).toBe(0);
    expect(d.readSlots(2999, 1, 1)).toBe(0);
    expect(d.readSlots(3000, 2, 0)).toBe(2);
    expect(d.readSlots(3000, 1, 1)).toBe(1);
  });

  it('AC 160 / SCAN-158, SCAN-112 (c) a different card read by the full scan before zero is added at zero, not before', () => {
    const d = locked(A, 1000, false);
    d.noteName(nameRead(B.name), 3300, 3200, B.pic);
    expect(d.handle(tick(sure(B)), 3300)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(3999)).toBe(false);
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(lockOf(d.takeFired())).toBe(B.code);
  });

  it('AC 160, AC 162 / SCAN-158, SCAN-154 the full scan before zero read only the old card: no notice from it; a fresh scan at zero, both workers, and only a read of a frame after zero shows the notice', () => {
    const d = locked(A, 1000, false);
    d.noteName(nameRead(A.name), 3400, 3300, A.pic);
    expect(d.handle(tick(sure(A)), 3400)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.takeFired()).toBeNull();
    expect([d.isHeld, d.heldStatus(4000), d.readSlots(4000, 2, 0)]).toEqual([false, 'looking', 2]);
    d.noteName(nameRead(A.name), 4100, 3950, A.pic);
    expect(d.handle(tick(sure(A)), 4100)).toEqual({ kind: 'idle', status: 'looking' });
    d.noteName(nameRead(A.name), 4600, 4050, A.pic);
    expect(d.handle(tick(sure(A)), 4600)).toEqual({ kind: 'idle', status: 'same-card' });
  });
});

describe('SPEC-020 0.4.1 another card ends the hold (SCAN-151)', () => {
  // The picture check never sees the swap in these: the picture stays A's while the text is B's.
  it('AC 151 (a) / SCAN-151 its code and name read together: added at once after the countdown; in the countdown it waits for its end', () => {
    const both = { name: B.name, code: codeRead(B.code, 40) };
    expect(lockOf(check(held(A), 11_000, both, A.pic))).toBe(B.code);
    const d = locked(A, 1000, false);
    d.noteName(nameRead(B.name), 2000, 1900, A.pic);
    expect(d.handle(tick(codeRead(B.code, 40)), 2000)).toEqual({ kind: 'idle', status: 'paused' });
    expect(d.endPauseIfDue(3999)).toBe(false);
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(lockOf(d.takeFired())).toBe(B.code);
  });

  it('AC 151 (b) / SCAN-151 only its code, read surely twice, by both filters: added; once, or twice by one filter, adds nothing', () => {
    const d = held(A);
    expect(check(d, 11_000, { code: sure(B) }, A.pic).kind).toBe('idle');
    expect([d.isHeld, d.readSlots(11_010, 2, 0)]).toEqual([false, 2]); // both workers look at once
    expect(d.handle(tick(sure(B)), 11_500).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead(B.code, 90, 'up', 'otsu')), 12_000))).toBe(B.code);
  });

  it('AC 151 (c) / SCAN-151 only its strong name: the hold ends and nothing is added; the reads go on for its code, the question comes after 6 s', () => {
    const d = held(A);
    expect(check(d, 11_000, { name: B.name }, A.pic).kind).toBe('idle');
    expect([d.isHeld, d.heldStatus()]).toEqual([false, 'looking']);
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
    look(d, A.pic, 20_000, 4);
    let asked = 0;
    for (let t = 20_400; !asked && t < 30_000; t += 400) {
      const r = d.handle(tick(sure(A)), t);
      expect(r.kind).not.toBe('lock');
      if (r.kind === 'picker') {
        asked = t;
        expect([r.picker.mode, r.picker.best.code]).toEqual(['partial', A.code]);
        expect(r.picker.reason).toBe("The name didn't match (name not found)");
      }
    }
    expect(asked).toBeGreaterThanOrEqual(26_000);
    expect(asked).toBeLessThan(27_000);
    expect(d.phase).toBe('picker');
  });

  const D = { code: 'OGN-055/298', name: 'Wielder of Water', pic: cardPicture(3) };
  const answers: [string, Card | null, [string, number][], string][] = [
    ['A adds one', A, [[B.code, 1], [A.code, 2]], A.code],
    ['Skip changes nothing', null, [[B.code, 1], [A.code, 1]], B.code],
    ['another card, C, adds that one and takes no A', C, [[C.code, 1], [B.code, 1], [A.code, 1]], C.code],
  ];
  for (const [what, choice, rows, onStrip] of answers) {
    it(`AC 152 / SCAN-152, SCAN-053 (H-2100) A, B, A where A's name is never read, answered: ${what}; the card still lying there is not added or asked about again, the next one is added`, () => {
      const d = locked(A);
      next(d, B, 10_000);
      look(d, A.pic, 20_000, 4);
      let t = 20_400;
      let request = pickerOf(d.handle(tick(sure(A)), t));
      while (!request && t < 30_000) request = pickerOf(d.handle(tick(sure(A)), (t += 400)));
      const [a, b] = [printing(A.code), printing(B.code)];
      const screen = screenRules(d, addScanned(addScanned([], a), b), [a.printingId, b.printingId]);
      const clock = vi.spyOn(performance, 'now').mockReturnValue(t);
      try {
        screen.pick(request!, choice && printing(choice.code));
      } finally {
        clock.mockRestore();
      }
      expect(screen.list().map((l) => [l.printingId, l.count])).toEqual(rows.map(([code, n]) => [printing(code).printingId, n]));
      expect(screen.strip()?.p.code).toBe(onStrip);
      if (choice) expect(screen.announcement()).toContain(`Now ${choice === A ? 2 : 1}.`);

      expect(d.endPauseIfDue(t + T.pauseMs)).toBe(true);
      expect(d.takeFired()).toBeNull();
      const end = t + T.pauseMs + 20_000;
      for (t += T.pauseMs + 400; t < end; t += 400) {
        d.picture(A.pic, t - 100);
        expect(d.handle(tick(sure(A)), t).kind).toBe('idle');
        if (choice) expect(d.handle(tick(sure(choice)), t + 200).kind).toBe('idle');
      }
      next(d, D, t + 1000);
    });
  }

  it('AC 152 / SCAN-152 no question while a name is read (the new card has its own), or while the reads of that code are unsure', () => {
    const weakName = { ...nameRead(C.name), matches: nameRead(C.name).matches.slice(0, 1).map((m) => ({ ...m, score: 0.75 })) };
    for (const [confidence, named] of [
      [90, true],
      [40, false],
    ] as const) {
      const d = locked(A);
      next(d, B, 10_000);
      look(d, C.pic, 20_000, 4);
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
      const read = i % 2 ? { name: B.name } : { code: sure(A) };
      if (d.isHeld) expect(check(d, t, read, B.pic).kind).toBe('idle');
      else expect(d.handle(tick(read.code ?? null, ...(read.name ? [read.name] : [])), t).kind).toBe('idle');
    }
    expect([d.isHeld, d.heldStatus()]).toEqual([true, 'same-card']);
  });

  it("AC 163 / SCAN-152 a misread of a lower card's edge (OGN 097 read as OGN 007) adds nothing: a code one character from one of the pile needs both filters, or its own name", () => {
    const low = { code: 'OGN-097/298', name: printing('OGN-097/298').name.replace(', ', '\n'), pic: C.pic };
    const d = locked(low);
    next(d, A, 5000);
    d.handle(tick(null), 9000);
    for (const t of [9500, 10_000, 10_500]) expect(d.handle(tick(codeRead('OGN 007/298', 90)), t).kind).toBe('idle');
    // Laid there, it is added by the second filter.
    look(d, B.pic, 20_000, 4);
    expect(d.handle(tick(codeRead('OGN 007/298', 90)), 20_400).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead('OGN 007/298', 90, 'up', 'otsu')), 20_900))).toBe('OGN-007/298');
  });

  it('AC 152 / SCAN-152 the last 12 cards added need their name; the one before them adds by its code alone, as usual', () => {
    const codes = realScan()
      .scan.printings.filter((p) => !p.landscape && /^OGN-\d\d\d\/298$/.test(p.code))
      .map((p) => p.code)
      .slice(0, 13);
    const d = decider();
    let t = 1000;
    codes.forEach((code, i) => {
      look(d, cardPicture(20 + i), t, 4);
      // One character from one of the pile: both filters must read it (SCAN-158).
      const first = lockOf(d.handle(tick(codeRead(code, 90, 'up', 'adapt')), t + 400));
      expect(first ?? lockOf(d.handle(tick(codeRead(code, 90, 'up', 'otsu')), t + 500))).toBe(code);
      d.endPauseIfDue((t += 5000));
    });
    expect(codes.filter((c) => !d.inPile(printing(c)))).toEqual([codes[0]]);
    look(d, cardPicture(40), t, 4);
    expect(d.handle(tick(codeRead(codes[1], 90)), t + 400).kind).toBe('idle');
    const first = lockOf(d.handle(tick(codeRead(codes[0], 90)), t + 600));
    expect(first ?? lockOf(d.handle(tick(codeRead(codes[0], 90, 'up', 'otsu')), t + 700))).toBe(codes[0]);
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

describe('SPEC-020 0.4.1 the last card is taken back only by a positive read (SCAN-153, SCAN-154)', () => {
  it('AC 153 / SCAN-153 after a swap its own name holds it again, whatever the picture; a picture alone never does', () => {
    const d = held(A);
    look(d, B.pic, 10_000, 4);
    look(d, A.pic, 10_400, 10);
    expect([d.isHeld, d.heldStatus()]).toEqual([false, 'looking']);
    d.noteName(nameRead(A.name), 11_600, 11_500, A.pic);
    expect(d.handle(tick(sure(A)), 11_600)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 153 / SCAN-153, SCAN-154 (RJ 2026-12-16) the last card\'s code alone never takes it back: no hold, no notice, no copy, no question, the full pace stays', () => {
    const d = locked(A, 0);
    for (let t = 3200; t < 15_000; t += 300) {
      expect(d.handle(tick(sure(A)), t)).toEqual({ kind: 'idle', status: 'looking' });
      expect([d.isHeld, d.heldStatus(t)]).toEqual([false, 'looking']);
    }
    expect(d.readSlots(15_000, 2, 0)).toBe(2);
    const e = locked(A, 0);
    for (let t = 3200; t < 9000; t += 400) {
      e.handle(tick(codeRead('SFD 203/2', 40)), t);
      expect(e.handle(tick(sure(A)), t + 200).kind).toBe('idle');
    }
    expect(e.isHeld).toBe(false);
  });

  it('AC 153, AC 165 / SCAN-153, SCAN-158 (RJ 2026-12-16) after a swap, a name read of the old card from a frame before it never takes it back; one from a frame after it does', () => {
    const d = held(A, 0);
    expect(look(d, B.pic, 5000, 4)[0]).toBe('another');
    // A read that ends after the swap, of a frame taken before it.
    d.noteName(nameRead(A.name), 5300, 4900, A.pic);
    for (const t of [5300, 5600, 5900]) expect(d.handle(tick(sure(A)), t)).toEqual({ kind: 'idle', status: 'looking' });
    expect([d.isHeld, d.heldStatus(5900)]).toEqual([false, 'looking']);
    // Nor does a picker about it open: the old card is no new card.
    for (let t = 6000; t < 13_000; t += 500) expect(d.handle(tick(null), t).kind).toBe('idle');
    d.noteName(nameRead(A.name), 13_100, 13_050, A.pic);
    expect(d.handle(tick(sure(A)), 13_100)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 153, AC 160 / SCAN-153, SCAN-158 (RJ 2026-12-16) at zero, a name read of the last card from a frame of the countdown never takes it back; nor does its code', () => {
    const d = locked(A, 0, false);
    d.noteName(nameRead(A.name), 2900, 2800, A.pic);
    expect(d.endPauseIfDue(3000)).toBe(true);
    d.noteName(nameRead(A.name), 3200, 2950, A.pic);
    for (const t of [3200, 3500, 3800]) expect(d.handle(tick(sure(A)), t)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.isHeld).toBe(false);
    d.noteName(nameRead(A.name), 4100, 3900, A.pic);
    expect(d.handle(tick(sure(A)), 4100)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 160 / SCAN-158 (RJ 2026-12-16) no lock and no picker takes the last card back from reads of the countdown: a new card is still added', () => {
    const d = locked(A, 0, false);
    for (const t of [1500, 2000, 2500]) d.noteName(nameRead(A.name), t, t - 100, A.pic);
    for (const t of [1600, 2100, 2600]) d.noteCode(sure(A), t, t - 100);
    d.endPauseIfDue(3000);
    for (let t = 3100; t < 10_000; t += 400) {
      const r = d.handle(tick(sure(A)), t);
      expect([r.kind, d.isHeld]).toEqual(['idle', false]);
    }
    d.noteName(nameRead(B.name), 10_000, 9900, B.pic);
    expect(lockOf(d.handle(tick(sure(B)), 10_000))).toBe(B.code);
  });

  it("AC 152, AC 153 / SCAN-152, SCAN-153 the last card's code peeking out from under a new card does not stop the search: the new card's code adds it, in whatever direction it lies", () => {
    const d = locked(A, 0);
    const planner = new JobPlanner();
    let got: string | null = null;
    let t = 3000;
    for (; !got && t < 40_000; t += 500)
      for (const job of planner.next(2, d.preferredOrientation(), d.seen())) {
        // The new card lies turned and only the Otsu filter reads it; A's code shows upright in both; no name is readable.
        const code = job.kind !== 'band' ? undefined : job.o === 'up' ? sure(A) : job.o === 'ccw' && job.bin === 'otsu' ? codeRead('OGN 280/298', 90, 'ccw', 'otsu') : codeRead('', 0, job.o, job.bin);
        got ??= lockOf(d.handle({ code }, t));
      }
    expect(got).toBe('OGN-280/298');
    expect(t).toBeLessThan(12_000);
  });

  /** A model of the loop: `top(t)` is in the box, its name and code are read in turn. What was added, and when. */
  const texts = new Map([A, B, C].map((c) => [c, { name: nameRead(c.name), code: sure(c) }]));
  function play(d: ScanDecider, from: number, to: number, top: (t: number) => Card): [string, number][] {
    const added: [string, number][] = [];
    for (let t = from, i = 0; t < to; t += 100, i++) {
      const c = top(t);
      let r: Decision | null = null;
      if (d.endPauseIfDue(t)) r = d.takeFired();
      const swapped = d.picture(c.pic, t);
      const text = texts.get(c)!;
      const isCheck = d.isHeld && d.checkDue(t);
      if (!r && !swapped && (isCheck || d.readSlots(t, 2, 0))) {
        if (isCheck) d.checkStarted(t, i % 2 ? 'name' : 'band');
        else d.readStarted(t);
        if (i % 2) d.noteName(text.name, t, t, c.pic);
        r = d.handle(tick(i % 2 ? null : text.code), t);
        d.readFrom(c.pic);
        if (isCheck) d.checkDone(t);
      }
      expect(r?.kind).not.toBe('picker');
      if (lockOf(r)) added.push([lockOf(r)!, t]);
    }
    return added;
  }

  it('AC 153, AC 161 / SCAN-153, SCAN-158, H-1552 a card laid on 0.1 to 2 s after the lock, also with the guide box just moved by the growing list: added within 1 s of the countdown\'s end; left there, the first card is not added again', () => {
    for (const moved of [true, false])
      for (const at of [100, 300, 500, 1000, 2000]) {
        const d = locked(A, 0, false);
        if (moved) d.guideMoved(100);
        const added = play(d, 100, 15_000, (t) => (t < at ? A : B));
        expect(added.map(([c]) => c)).toEqual([B.code]);
        expect(added[0][1]).toBeLessThanOrEqual(T.pauseMs + 1000);
      }
    const d = locked(A, 0, false);
    d.guideMoved(100);
    expect(play(d, 100, 60_000, () => A)).toEqual([]);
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
  it('AC 154 / SCAN-154 "Card already scanned." only for the card read there; the first frame that moves ends it', () => {
    const d = held(A);
    expect(d.heldStatus()).toBe('same-card');
    expect(look(d, B.pic, 10_000, 1)).toEqual(['another']);
    expect(d.heldStatus()).toBe('looking');
  });

  it('AC 154 / SCAN-154 after the guide box moved the card is not known until its own name is read: "Looking for a card" meanwhile', () => {
    const d = held(A);
    d.guideMoved(10_000);
    look(d, A.pic, 10_100);
    expect(d.heldStatus()).toBe('looking');
    expect(d.handle(tick(sure(A), A.name), 10_500)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 154 / SCAN-154 (b) a skipped or removed card keeps its message while nothing moves', () => {
    const d = locked(A);
    expect(d.unmoved).toBe(true);
    look(d, B.pic, 10_000, 1);
    expect(d.unmoved).toBe(false);
  });

  it('AC 154 / SCAN-154 a different card that cannot be read gets the normal states, never "Card already scanned."', () => {
    const d = held(A);
    look(d, B.pic, 10_000, 4);
    for (let t = 10_300; t < 60_000; t += 300) expect(d.handle(tick(null), t)).toEqual({ kind: 'idle', status: 'looking' });
  });
});

describe('SPEC-020 0.4.1 after a swap (SCAN-155)', () => {
  it('AC 155 (a) / SCAN-155 the reads start once the new card stands still, at most 1 s after the swap', () => {
    const d = held(A);
    look(d, B.pic, 10_000, 2);
    expect(d.readSlots(10_070, 2, 0)).toBe(0);
    look(d, B.pic, 10_132, 1);
    expect(d.readSlots(10_140, 2, 0)).toBe(2);
    const e = held(A);
    look(e, B.pic, 10_000, 1);
    for (let t = 10_066, i = 0; t < 11_000; t += 66, i++) {
      e.picture(cardPicture(10 + (i % 5)), t); // it keeps sliding
      expect(e.readSlots(t, 2, 0)).toBe(0);
    }
    e.picture(cardPicture(16), 11_010);
    expect(e.readSlots(11_010, 2, 0)).toBe(2);
  });

  it('AC 155 (b) / SCAN-155 the direction a full code was read in is known; part of a code says nothing about it', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN 275/', 40, 'cw')), 1000);
    expect(d.seen()).toBeNull();
    d.handle(tick(codeRead('OGN 275/298', 40, 'cw')), 1100);
    expect(d.seen()).toEqual({ o: 'cw', bin: 'adapt' });
  });

  it('AC 158 / SCAN-152, SCAN-158 a sure read one character from the number of a pile card with a `*` (UNL-026 for UNL-226*) does not lock alone', () => {
    const STAR = { code: 'UNL-226*/219', name: printing('UNL-226*/219').name, pic: cardPicture(7) };
    const d = locked(STAR, 0);
    expect(d.handle(tick(codeRead('UNL 026/219', 92)), 3300).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead('UNL 026/219', 92, 'up', 'otsu')), 3700))).toBe('UNL-026/219');
  });

  it('AC 155 (b), AC 161 / SCAN-155, SCAN-158 the code of the last card or of a pile card (an edge peeking out) does not steer the next reads: they look for a new card', () => {
    const d = locked(A, 0);
    d.handle(tick(codeRead(A.code, 90, 'cw', 'otsu')), 3200);
    expect(d.seen()).toBeNull();
    next(d, B, 4000);
    d.handle(tick(codeRead(A.code, 90, 'ccw', 'otsu')), 8000);
    expect(d.seen()).toBeNull();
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

  it('SCAN-155 / SCAN-100 the values; the reading areas stay relaxed (RJ Q44), a Battlefield name band larger since H-1600', () => {
    expect(T.held).toEqual({
      firstMs: 300,
      everyMs: 1000,
      slowAfterMs: 10_000,
      slowMs: 3000,
      stirTiles: 2,
      movesMax: 4,
      movesMs: 6000,
      pile: 12,
      codeReads: 3,
      stillMs: 120,
      settleMs: 1000,
    });
    expect([T.evidenceMs, T.namePickerMs, T.readTimeoutMs]).toEqual([5000, 6000, 8000]);
    expect(T.crops).toEqual({ code: { x: -0.03, y: 0.78, w: 0.68, h: 0.32 }, name: { x: 0.03, y: 0.5, w: 0.75, h: 0.3 } });
    // H-1600 (RJ 2026-12-17): a Battlefield's name band keeps the vertical crop's margin; no area is smaller than before.
    expect(T.landscapeCrops).toEqual({ code: { x: -0.12, y: 0.72, w: 0.72, h: 0.38 }, name: { x: -0.02, y: 0.63, w: 0.68, h: 0.18 } });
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
    return (['name', 'band'] as const).map((k) => planner.check(k, 'up')).map((j) => `${j.kind} ${j.bin}`);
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

  it('AC 156 / SCAN-156 1 s and 3 s of soft frames that still show a card: its code and name add nothing afterwards', () => {
    for (const ms of [1000, 3000]) {
      const d = held(A);
      soft(d, cardPicture(1, 1, 0), 10_000, ms);
      expect(d.heldStatus()).toBe('looking'); // a blur may hide a card being laid
      for (let t = 10_100 + ms; t < 20_000; t += 300) {
        d.picture(A.pic, t);
        expect(d.handle(tick(sure(A), A.name), t).kind).toBe('idle');
      }
      expect(d.heldStatus()).toBe('same-card');
    }
  });

  it('AC 163 / SCAN-156, SCAN-158 a hand over the card for 0.6 s and 3 s (a blur with detail, or one that leaves the code line sharp): never a second copy', () => {
    for (const ms of [600, 3000])
      for (const hand of [cardPicture(8, 1, 0), null]) {
        const d = held(A);
        if (hand) soft(d, hand, 10_000, ms);
        else for (let t = 10_000; t < 10_000 + ms; t += 66) d.picture(cardPicture(8), t);
        for (let t = 10_066 + ms, i = 0; t < 25_000; t += 300, i++) {
          d.picture(A.pic, t);
          expect(d.handle(i % 2 ? tick(null, A.name) : tick(sure(A)), t).kind).toBe('idle');
        }
        expect(d.isHeld).toBe(true);
      }
  });

  it('AC 156 / SCAN-156 an empty table for 1 s and the card laid down again: a second copy, by its code and name', () => {
    const d = held(A);
    soft(d, TABLE, 10_000, 1000);
    expect(d.isHeld).toBe(false);
    expect(lockOf(d.handle(tick(sure(A), A.name), 11_500))).toBe(A.code);
  });

  it('AC 156, AC 58 / SCAN-156 taken away as the guide box moves: the 1.5 s it settles say nothing, then 0.8 s of an empty table do', () => {
    const d = held(A);
    d.guideMoved(10_000);
    soft(d, TABLE, 10_050, 2100);
    expect(d.handle(tick(sure(A), A.name), 12_160).kind).toBe('idle');
    soft(d, TABLE, 12_216, 1000);
    expect(lockOf(d.handle(tick(sure(A), A.name), 13_500))).toBe(A.code);
  });

  it('AC 156 / SCAN-156, SCAN-112 (d) a card that waits for the countdown still waits after a blur; a blurred empty table drops it', () => {
    for (const [pic, added] of [
      [cardPicture(2, 1, 1), B.code],
      [TABLE, null],
    ] as const) {
      const d = locked(A, 1000, false);
      look(d, B.pic, 1500, 4);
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
  const { w, h } = T.picture;

  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chance = (p: number) => random() < p;
  const oneOf = <X>(xs: readonly X[]) => xs[Math.floor(random() * xs.length)];

  const faces = (): Face[] =>
    Array.from({ length: 40 }, (_, i) => {
      const code = `OGN-${String(i * 7 + 11).padStart(3, '0')}/298`;
      const landscape = i % 3 === 0;
      const grey = Array.from({ length: 15 * 21 }, () => random() * 255);
      const g = Uint8Array.from({ length: w * h }, (_x, k) => grey[Math.floor((k % w) / 3) + 15 * Math.floor(Math.floor(k / w) / 3)]);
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
      if (r.kind === 'look') throw new Error('a closer look at a card with no * twin');
      if (r.kind === 'corrected') throw new Error('a corrected row with no `a` print about');
      epoch++;
      planner.added(null);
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
      if (q.epoch !== epoch) {
        // SCAN-112 (h): the loop hands a read of an older frame to `lateRead`, unless its card is on the list.
        const late = code && !q.check && code.snap.printing && !added.includes(code.snap.printing.code) ? d.lateRead(code, t) : null;
        if (late) on(late);
        return;
      }
      if (code?.snap.printing && d.isLast(code.snap.printing)) planner.found(job);
      const r = d.handle({ code, codes: [] }, t);
      d.readFrom(top.pic);
      on(r);
      if (q.check && d.isHeld) d.checkDone(t);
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
        d.handle({ soft: true, pic: top.pic }, t);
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
          const kind = d.nextCheck();
          d.checkStarted(t, kind);
          start(planner.check(kind, d.lastOrient), true);
        }
        return;
      }
      if (!d.readsAllowed()) return;
      if (d.phase === 'scanning') d.pace.sharp(t);
      const n = d.readSlots(t, free, reads.filter((r) => r.epoch === epoch).length);
      if (!n) return;
      d.readStarted(t);
      for (const job of planner.next(n, d.preferredOrientation(), d.seen())) start(job, false);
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
    const d = held(A);
    check(d, 10_000, { name: NAME }, C.pic);
    expect([d.isHeld, d.heldStatus()]).toEqual([false, 'looking']);
    expect(d.handle(tick(codeRead('UNL 113/219', 45)), 10_500)).toEqual({ kind: 'idle', status: 'reading' });
    expect(lockOf(d.handle(tick(codeRead('UNL 113a/219', 20)), 11_000))).toBe('UNL-113a/219');
  });

  it('an alt art on its own plain card, and the reverse: sure reads of the new code in both filters add it', () => {
    for (const [under, top] of [
      ['UNL-113/219', 'UNL-113a/219'],
      ['UNL-113a/219', 'UNL-113/219'],
    ]) {
      const d = locked({ code: under, name: NAME, pic: A.pic });
      look(d, B.pic, 9000, 4);
      const both = (['adapt', 'otsu'] as const).map((bin, i) => lockOf(d.handle(tick(codeRead(top, 90, 'up', bin)), 10_000 + i * 1000)));
      expect(both).toEqual([null, top]);
    }
  });
});

describe('SPEC-020 0.4.2 a sure read of a frame from before a change (SCAN-112 (h), RJ Q56)', () => {
  it('SCAN-112 (h) a sure code read of a card covered while the read ran adds it, with no name check; the card that covered it is read as a new one', () => {
    const d = decider();
    const r = d.lateRead(sure(A), 2000);
    expect(lockOf(r)).toBe(A.code);
    expect(r?.kind === 'lock' && r.lock.nameCheck).toBe(false);
    expect(d.phase).toBe('paused');
  });

  /** B in view and being read since 100; A laid on it at 1000 and added at 1400. */
  const laidOver = () => {
    const d = decider();
    look(d, B.pic, 0);
    expect(look(d, A.pic, 1000, 4)[0]).toBe('another');
    const r = d.handle(tick(sure(A)), 1400);
    if (r.kind !== 'lock') throw new Error(r.kind);
    return { d, lock: r.lock };
  };

  for (const [what, at] of [['in the countdown of', 2000], ['after the countdown of', 5000]] as const) {
    it(`SCAN-112 (h), SCAN-028 a slow read of a card ends ${what} the card laid on it: each is added once, and the one on top stays the last card`, () => {
      const { d } = laidOver();
      const added = [A.code];
      const add = (r: Decision | null) => {
        const code = lockOf(r);
        if (code) added.push(code);
      };
      for (let t = 1600; t < 25_000; t += 200) {
        d.picture(A.pic, t);
        if (d.endPauseIfDue(t)) add(d.takeFired());
        if (t === at) add(d.lateRead(sure(B), t, 100, B.pic));
        else if (t > at) add(d.handle(tick(sure(A), A.name), t));
      }
      expect(added).toEqual([A.code, B.code]);
      const [a, b] = [printing(A.code), printing(B.code)];
      expect([d.isLast(a), d.isLast(b), d.inPile(b), d.unmoved, d.heldStatus()]).toEqual([true, false, true, true, 'same-card']);
      // Another copy of the covered card, laid on top now, counts.
      next(d, B, 26_000);
    });
  }

  it('AC 259 / SCAN-112 (h), SCAN-116, SCAN-131 on the screen: the covered card gets its row, the triad, the buzz and its announcement, with no countdown; the strip stays on the card on top, whose name check still takes back its own copy', () => {
    const { d, lock } = laidOver();
    const [a, b] = [printing(A.code), printing(B.code)];
    const run = () => {
      const screen = screenRules(d);
      screen.lock(lock);
      screen.tick('foil');
      return screen;
    };
    const [screen, other] = [run(), run()];
    expect(lockOf(d.lateRead(sure(B), 2000, 100, B.pic))).toBeNull(); // it waits for the end of the countdown
    d.endPauseIfDue(1400 + T.pauseMs);
    const late = d.takeFired();
    if (late?.kind !== 'lock') throw new Error('nothing added');
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    for (const s of [screen, other]) {
      const [sounds, countdowns] = [s.sounds.length, s.countdowns()];
      vibrate.mockClear();
      s.lock(late.lock);
      expect(s.sounds.slice(sounds)).toEqual(['confirmed']);
      expect(vibrate).toHaveBeenCalledOnce();
      expect(s.countdowns()).toBe(countdowns);
      expect(s.list().map((l) => [l.printingId, l.count, !!l.foil])).toEqual([[b.printingId, 1, false], [a.printingId, 1, true]]);
      expect(s.strip()).toMatchObject({ p: a, foil: true });
      expect(s.barRow()).toBeNull();
      expect(s.announcement()).toContain(`Added ${b.name}, ${b.code}. Now 1.`);
    }
    Reflect.deleteProperty(navigator, 'vibrate');
    // The row on top removed: the strip falls back to the covered card (SCAN-117 (b)).
    other.removeRow(`${a.printingId}~f`);
    expect(other.strip()?.p.code).toBe(b.code);
    const request = d.checkName(lock, nameRead(C.name));
    expect(request?.best.code).toBe(a.code);
    screen.pick(request!, null);
    expect(screen.list().map((l) => [l.printingId, l.count])).toEqual([[b.printingId, 1]]);
  });

  it('SCAN-112 (h) not the last card added, nor a card of this pile, nor an unsure read, nor while a decision waits: nothing', () => {
    const d = locked(A);
    expect(d.lateRead(sure(A), 5000)).toBeNull();
    next(d, B, 6000);
    expect(d.lateRead(sure(A), 12_000)).toBeNull();
    expect(d.lateRead(codeRead(C.code, 40), 12_000)).toBeNull();
    const e = locked(A, 1000, false);
    look(e, B.pic, 1500, 4);
    expect(e.handle(tick(sure(B)), 2000)).toEqual({ kind: 'idle', status: 'paused' });
    expect(e.isPending).toBe(true);
    expect(e.lateRead(sure(C), 2100)).toBeNull();
  });
});


describe('H-1607 a question over a card already added and still lying there (SCAN-028, SCAN-052 (c), SCAN-152, AC 157, AC 168)', () => {
  const YI = { code: 'UNL-113a/219', name: 'Master Yi\nTEMPERED', pic: cardPicture(4) };
  /** Its small `a` read as a digit and the size cut short (the fake camera's misread, H-1607). */
  const misread = (confidence = 70, bin: 'adapt' | 'otsu' = 'adapt') => codeRead('UNE 132/21', confidence, 'up', bin);

  it('AC 168 / H-1607 / SCAN-028, SCAN-052 (c) the alt art added lies still and its code reads partly as another card (UNE 132/21), in the countdown and for 20 s after: no question, nothing added', () => {
    expect(misread().snap).toMatchObject({ partial: true, printing: { code: 'UNL-132/219' } });
    for (const confidence of [70, 20]) {
      const d = locked(YI, 1000, false);
      for (let t = 1300; t < 25_000; t += 400) {
        d.endPauseIfDue(t);
        expect(d.takeFired(), `${t}`).toBeNull();
        d.picture(YI.pic, t);
        const r = d.handle(tick(misread(confidence, t % 800 ? 'adapt' : 'otsu')), t);
        expect(r.kind, `${t}`).toBe('idle');
      }
      expect(d.phase).toBe('scanning');
    }
  });

  it('AC 168 / H-1607 / SCAN-028, SCAN-052 (c) also with its own name read now and then: held, never asked about, never added again', () => {
    const d = locked(YI, 1000);
    for (let t = 4100; t < 20_000; t += 500) {
      d.picture(YI.pic, t);
      const r = d.handle(t % 1000 ? tick(misread()) : tick(misread(), YI.name), t);
      expect(r.kind, `${t}`).toBe('idle');
    }
  });

  it('AC 168 / H-1607 / SCAN-052 (c), SCAN-151 a different card laid on it is still asked about by its partial code, and one read surely is still added', () => {
    const d = locked(YI, 1000);
    expect(look(d, B.pic, 5000, 4)[0]).toBe('another');
    let asked = null;
    for (let t = 5400; t < 9000 && !asked; t += 400) asked = pickerOf(d.handle(tick(codeRead('OGN 265/', 70)), t));
    expect(asked).toMatchObject({ mode: 'partial', best: { code: 'OGN-265/298' } });
    // No movement seen at all (a swap the picture check missed): a sure full code still adds the card.
    const e = locked(YI, 1000);
    expect(lockOf(e.handle(tick(sure(B)), 5000))).toBe(B.code);
  });

  it('AC 168 / H-1607 / SCAN-028, SCAN-053 Skip on a question that opened over the unmoved last card leaves that card the last one: lying there, it is not added again', () => {
    // UNL-113/219 added; its alt art's code read surely by one filter only (SCAN-153): the app asks with the alt art first. A menu was
    // open in between, so the scan can't be sure it is the same card, else the row would be put right without asking (SCAN-186 (b)).
    const plain = { code: 'UNL-113/219', name: 'Master Yi\nTEMPERED', pic: YI.pic };
    const d = locked(plain, 1000);
    d.interrupted(4050);
    let asked = null;
    for (let t = 4100; t < 12_000 && !asked; t += 500) {
      d.picture(plain.pic, t);
      asked = pickerOf(d.handle(tick(codeRead('UNL 113a/219', 90, 'up', 'adapt')), t));
    }
    expect(asked).toMatchObject({ best: { code: 'UNL-113a/219' } });
    d.chosen(asked!, null, 12_000);
    d.endPauseIfDue(15_000);
    // The plain card still lies there: its sure code, by both filters, and its name add nothing.
    for (let t = 15_100; t < 30_000; t += 400) {
      d.picture(plain.pic, t);
      const bin = t % 800 ? 'adapt' : 'otsu';
      const r = d.handle(t % 1200 ? tick(codeRead(plain.code, 90, 'up', bin)) : tick(codeRead(plain.code, 90, 'up', bin), plain.name), t);
      expect(r.kind, `${t}`).toBe('idle');
    }
  });

  it('AC 168 / H-1607 / SCAN-152, SCAN-025 A, B, A with B\'s code showing below A in the same band (both pile codes, B the last card): A\'s code stays a candidate, so its name adds it by code and name', () => {
    const d = locked(A, 1000);
    next(d, B, 6000);
    const text = `OGN • 247/298\n\nOGN • 265/298`;
    const read = (): CodeRead => ({ orient: 'up', snap: snapOnTop(text, 'up', realScan().index, d.inPile, d.isLast), confidence: 90, raw: text, bin: 'adapt' });
    expect(read().snap.printing?.code).toBe(B.code); // the held card's own, as before
    expect(read().snap.top.map((t) => t.printing.code)).toContain(A.code);
    expect(look(d, A.pic, 12_000, 4)[0]).toBe('another');
    d.noteCode(read(), 12_400, 12_300);
    d.noteName(nameRead(A.name), 12_400, 12_300, A.pic);
    expect(lockOf(d.handle({ code: read(), codes: [] }, 12_400))).toBe(A.code);
    // A's code alone, with no name of it, still adds nothing.
    const e = locked(A, 1000);
    next(e, B, 6000);
    const alone = (): CodeRead => ({ orient: 'up', snap: snapOnTop(text, 'up', realScan().index, e.inPile, e.isLast), confidence: 90, raw: text, bin: 'adapt' });
    for (let t = 12_000; t < 20_000; t += 400) expect(e.handle({ code: alone(), codes: [] }, t).kind).toBe('idle');
  });

  it('AC 168 / H-1607 / SCAN-028, SCAN-053 Skip once the last card was moved away keeps the old rule: the skipped guess alone is the last card', () => {
    const d = locked(A, 1000);
    expect(look(d, B.pic, 5000, 4)[0]).toBe('another');
    let asked = null;
    for (let t = 5400; t < 9000 && !asked; t += 400) asked = pickerOf(d.handle(tick(codeRead('OGN 265/', 70)), t));
    d.chosen(asked!, null, 9000);
    d.endPauseIfDue(12_000);
    // A laid back on top is a new card again (A, B skipped, A).
    expect(look(d, A.pic, 12_100, 4)[0]).toBe('another');
    d.noteName(nameRead(A.name), 12_600, 12_500, A.pic);
    expect(lockOf(d.handle(tick(sure(A)), 12_600))).toBe(A.code);
  });
});
