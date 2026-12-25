/**
 * SPEC-020 0.4.0 (H-1569), as pure tests: which card the strip shows (SCAN-117), what "Not right?" offers and does to the
 * list (SCAN-119, SCAN-120), the pause and the resume (SCAN-126, SCAN-127), "Scan anyway"
 * (SCAN-132, SCAN-122), and a clearly different name after a confident lock (SCAN-027, SCAN-131, RJ Q25). Focus, geometry, sound and
 * the reads themselves are in `e2e/camera-scan-strip-h1569.e2e.ts`.
 */
import { ADD_LIST_MAX, listTotals } from '../import/add-list';
import { ScanDecider, type CodeRead, type Decision, type Lock, type NameRead, type Tick } from './scan-decider';
import { addScanned, applyPickerChoice, changePrinting, restoreLine, swapOne, type ScanList } from './scan-list';
import { markAdded, nearestCodes, notRightOptions, renameAdded, stripPrinting, withNames, type AddedOrder } from './scan-strip';
import { SCAN_TEXT } from './scan-text';
import { SCAN_TUNING } from './scan-tuning';
import type { Picture } from './scan-watch';
import { editDistance } from './snap';
import { cardPicture, codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

const JINX_ALT = 'OGN-030a/298';
const JINX = 'OGN-030/298';
const VIKTOR = 'OGN-265/298';
const KAISA = 'OGN-247/298';
const list = (...lines: [string, number][]): ScanList => lines.map(([code, count]) => ({ printingId: printing(code).printingId, cardKey: printing(code).cardKey, count }));
const added = (...codes: string[]): AddedOrder => codes.reduce<AddedOrder>(markAdded, []);

const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const tick = (code: CodeRead | null, ...names: string[]): Tick => ({ code, names: names.map(nameRead) });
const lockOf = (r: Decision | null): Lock | null => (r?.kind === 'lock' ? r.lock : null);
const sure = (code: string) => codeRead(code, 90);
const A = cardPicture(1);
const B = cardPicture(2);
const look = (d: ScanDecider, p: Picture, from: number, n = 3) => Array.from({ length: n }, (_, i) => d.picture(p, from + i * 66));
/** OGN-030a/298 locked at 1000, its picture taken. */
const held = () => {
  const d = decider();
  const lock = lockOf(d.handle(tick(sure('OGN • 030a/298')), 1000))!;
  d.picture(A, 1060);
  return { d, lock };
};
/** A name read that matched these cards with these scores (the text itself matches nothing). */
const scored = (...m: [string, number][]): NameRead => ({
  text: '',
  matches: m.map(([code, score]) => ({ card: realScan().names.find((n) => n.name === printing(code).name)!, score, line: '' })),
});

describe('SPEC-020 0.4.0 what the strip shows (SCAN-117)', () => {
  it('AC 80, AC 82 / SCAN-117 (a), (b), SCAN-116 (c) the newest added printing still on the list; removed, the one added before it; none left, no strip (the hint)', () => {
    const order = added(JINX_ALT, VIKTOR);
    expect(stripPrinting(order, list([VIKTOR, 1], [JINX_ALT, 1]))).toBe(VIKTOR);
    expect(stripPrinting(order, list([JINX_ALT, 1]))).toBe(JINX_ALT);
    expect(stripPrinting(order, [])).toBeNull();
    // Added again, it is the newest again.
    expect(stripPrinting(markAdded(order, JINX_ALT), list([VIKTOR, 1], [JINX_ALT, 2]))).toBe(JINX_ALT);
  });

  it('AC 83 / SCAN-117 (c) Undo brings the strip back to the card only if nothing was added since', () => {
    const order = added(JINX_ALT, VIKTOR);
    expect(stripPrinting(order, list([VIKTOR, 1], [JINX_ALT, 1]))).toBe(VIKTOR); // undone
    expect(stripPrinting(markAdded(order, KAISA), list([KAISA, 1], [VIKTOR, 1], [JINX_ALT, 1]))).toBe(KAISA);
  });

  it('AC 83 / SCAN-117 (d) Change printing on the strip\'s row: the strip follows, also into an existing row; on another row it stays, even when that row becomes a card removed before', () => {
    const order = added(KAISA, JINX_ALT);
    expect(stripPrinting(renameAdded(order, JINX_ALT, JINX, false), list([JINX, 1], [KAISA, 1]))).toBe(JINX);
    expect(renameAdded(added(JINX, KAISA, JINX_ALT), JINX_ALT, JINX, true)).toEqual([KAISA, JINX]);
    expect(stripPrinting(renameAdded(order, KAISA, VIKTOR, false), list([JINX_ALT, 1], [VIKTOR, 1]))).toBe(JINX_ALT);
    // OGN-030 was the newest and its row was removed; now Kai'Sa's row is changed to it: it is not the newest by that.
    expect(stripPrinting(renameAdded(added(KAISA, JINX_ALT, JINX), KAISA, JINX, false), list([JINX_ALT, 1], [JINX, 1]))).toBe(JINX_ALT);
    // A row of an earlier list was never added on this opening.
    expect(renameAdded(order, VIKTOR, 'OGN-001/298', false)).toEqual(order);
  });

  it('AC 83 / SCAN-117 (e) a kept earlier list does not count as added on this opening: no strip', () => {
    expect(stripPrinting([], list([JINX_ALT, 3]))).toBeNull();
  });
});

describe('SPEC-020 0.4.0 the options of "Not right?" (SCAN-119)', () => {
  const { index, scan } = realScan();
  const options = (code: string, e: Parameters<typeof notRightOptions>[1]) => notRightOptions(printing(code), e, index, (k) => scan.printingsOf(k)).map((p) => p.code);
  const others = (codes: string[]) => codes.filter((c) => printing(c).name !== printing(JINX_ALT).name);

  it('AC 86 / SCAN-119 (c) no evidence, and a confident read: every other printing of the card, then at most 5 printings of other cards within distance 2, nearest first, ties by code', () => {
    const { lock } = held();
    const none = options(JINX_ALT, null);
    expect(options(JINX_ALT, lock.evidence)).toEqual(none);
    const own = scan.printingsOf(printing(JINX_ALT).cardKey).map((p) => p.code).filter((c) => c !== JINX_ALT);
    expect(own).toContain(JINX);
    expect(none.slice(0, own.length)).toEqual(own);
    const near = others(none);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThanOrEqual(5);
    const dist = near.map((c) => editDistance(JINX_ALT.toUpperCase(), c.toUpperCase()));
    for (const d of dist) expect(d).toBeLessThanOrEqual(SCAN_TUNING.maxDist);
    expect(dist).toEqual([...dist].sort((a, b) => a - b));
    expect(near).toEqual(nearestCodes(printing(JINX_ALT), index).map((p) => p.code));
    for (let i = 1; i < near.length; i++) if (dist[i] === dist[i - 1]) expect(near[i - 1].localeCompare(near[i], 'en', { numeric: true })).toBeLessThan(0);
    expect(none.length).toBeLessThanOrEqual(9);
    expect(new Set([JINX_ALT, ...none]).size).toBe(none.length + 1);
  });

  it('AC 86 / SCAN-119 (c) a lock by code and name whose name read also matched Herald of the Arcane at 0.7, or only at 0.6: OGN-265/298 is among the options', () => {
    for (const score of [0.7, 0.6]) {
      const d = decider();
      d.noteName(scored([JINX_ALT, 0.9], [VIKTOR, score]), 900);
      const lock = lockOf(d.handle(tick(codeRead('OGN • 030a/', 50)), 1000))!;
      expect([lock.printing.name, lock.rule]).toEqual([printing(JINX_ALT).name, 'code + name']);
      expect(lock.evidence.sure).toBe(false);
      expect(options(lock.printing.code, lock.evidence)).toContain(VIKTOR);
      expect(options(lock.printing.code, lock.evidence).length).toBeLessThanOrEqual(9);
    }
  });

  it('SCAN-119 (c), SCAN-027 the names the lock\'s own name check read join its evidence (0.6 or more); below that they do not', () => {
    const { lock } = held();
    expect(options(JINX_ALT, withNames(lock.evidence, scored([VIKTOR, 0.75]).matches))).toContain(VIKTOR);
    expect(options(JINX_ALT, withNames(lock.evidence, scored([VIKTOR, 0.55]).matches))).not.toContain(VIKTOR);
  });

  it('SCAN-119 (c) / AC 86 the next card\'s lock has only its own evidence', () => {
    const d = decider();
    d.noteName(scored([JINX_ALT, 0.9], [VIKTOR, 0.7]), 900);
    d.handle(tick(codeRead('OGN • 030a/', 50)), 1000);
    d.picture(A, 1060);
    d.endPauseIfDue(4000);
    look(d, B, 5000);
    const next = lockOf(d.handle(tick(sure('OGN • 247/298')), 5300))!;
    expect(next.printing.code).toBe(KAISA);
    expect(next.evidence.names).toEqual([]);
  });

  it('AC 86 / SCAN-055, SCAN-119 (a), (b) the words: ", added", "Added as", the reason', () => {
    expect(SCAN_TEXT.optionName('Jinx, Demolitionist', 'OGN-030a/298 Alt Art', 'added')).toBe('Jinx, Demolitionist, OGN-030a/298 Alt Art, added');
    expect(SCAN_TEXT.addedAs).toBe('Added as');
    expect(SCAN_TEXT.notRightReason).toBe('Tap the right card, or this one to keep it.');
  });
});

describe('SPEC-020 0.4.0 "Not right?" and the list (SCAN-120)', () => {
  it('AC 87 / SCAN-120 (a) a choice swaps one copy: the total never changes, other copies stay, a line of 1 goes; the same printing changes nothing', () => {
    const before = list([JINX_ALT, 2], [VIKTOR, 1]);
    const after = swapOne(before, JINX_ALT, printing(JINX));
    expect([...after].sort((a, b) => a.printingId.localeCompare(b.printingId))).toEqual(list([JINX, 1], [JINX_ALT, 1], [VIKTOR, 1]));
    expect(listTotals(before)).toEqual({ copies: 3, cards: 2 }); // two printings of one card are one card
    expect(listTotals(after)).toEqual({ copies: 3, cards: 2 });
    expect(swapOne(list([JINX_ALT, 1], [JINX, 4]), JINX_ALT, printing(JINX))).toEqual(list([JINX, 5]));
    expect(swapOne(before, JINX_ALT, printing(JINX_ALT))).toBe(before);
  });

  it('AC 89 / SCAN-120 (c) a printing at 99 gains none, and then nothing is removed either', () => {
    const before = list([JINX_ALT, 1], [JINX, ADD_LIST_MAX]);
    expect(swapOne(before, JINX_ALT, printing(JINX))).toBe(before);
  });

  it('AC 88 / SCAN-120 (e) Undo of "None of these" puts one copy back: the line at its old place, or one more in its row, never over 99', () => {
    const one = list([JINX_ALT, 1])[0];
    expect(restoreLine(list([KAISA, 1], [VIKTOR, 1]), one, 1)).toEqual(list([KAISA, 1], [JINX_ALT, 1], [VIKTOR, 1]));
    expect(restoreLine(list([JINX_ALT, 1]), one, 0)).toEqual(list([JINX_ALT, 2]));
    expect(restoreLine(list([JINX_ALT, 99]), one, 0)).toEqual(list([JINX_ALT, 99]));
  });
});

describe('SPEC-020 0.4.0 paused and resumed (SCAN-121, SCAN-126, SCAN-127)', () => {
  it('AC 99 / SCAN-126 (b), (c) a pause abandons the countdown and drops a held decision; after the resume that card is read and locks at once', () => {
    const { d } = held();
    look(d, B, 2000);
    d.handle(tick(sure('OGN • 265/298')), 2300);
    expect(d.isPending).toBe(true);
    d.halt(2500);
    expect(d.isPending).toBe(false);
    expect(d.pauseLeft(2500)).toBe(0);
    expect(d.endPauseIfDue(9000)).toBe(false);
    expect(d.takeFired()).toBeNull();
    d.resume(12_000);
    expect(d.phase).toBe('scanning');
    expect(d.readSlots(12_010, 2, 0)).toBe(2);
    expect(lockOf(d.handle(tick(sure('OGN • 265/298')), 12_200))?.printing.code).toBe(VIKTOR);
  });

  it('AC 99 / SCAN-126 (a) a read of a frame from before the pause counts for nothing after it', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN • 030a/298', 45)), 1000);
    d.halt(1100);
    d.noteName(nameRead('Jinx\nDEMOLITIONIST'), 1200, 1050);
    d.resume(1300);
    expect(d.handle(tick(codeRead('OGN • 030a/298', 45, 'up', 'otsu')), 1400).kind).toBe('idle');
  });

  it('AC 92, AC 101 / SCAN-127 (b), SCAN-158 (d) the resume starts a full scan; the card still in view is held again by its name and code, and never added again; another card is read at once and locks with no countdown', () => {
    const { d } = held();
    d.halt(1500);
    d.resume(11_500);
    expect([d.isHeld, d.readSlots(11_510, 2, 0)]).toEqual([false, 2]);
    look(d, A, 11_520, 1);
    expect(d.handle(tick(sure('OGN • 030a/298'), 'Jinx\nDEMOLITIONIST'), 11_550)).toEqual({ kind: 'idle', status: 'same-card' });
    for (let t = 11_600; t < 27_000; t += 66) {
      expect(d.picture(A, t)).toBeNull();
      expect(d.readSlots(t, 2, 0)).toBe(0);
    }
    expect(look(d, B, 27_100)).toEqual(['another', null, null]); // at once, then it stands still (SCAN-155)
    expect(d.readSlots(27_500, 2, 0)).toBe(2);
    expect(lockOf(d.handle(tick(sure('OGN • 247/298')), 27_600))?.printing.code).toBe(KAISA);
  });

  it('AC 92 / SCAN-121 (d), SCAN-028 after a swap the chosen printing is the held card too: read in either printing, the card in view adds nothing', () => {
    const { d } = held();
    d.halt(1500);
    d.alsoCard(printing(JINX));
    d.resume(2000);
    look(d, B, 2100); // it moved a lot: read again
    for (const [i, code] of ['OGN • 030/298', 'OGN • 030a/298'].entries()) {
      const t = 2400 + i * 1000;
      expect(lockOf(d.handle(tick(sure(code), 'Jinx\nDEMOLITIONIST'), t))).toBeNull(); // by its own name too: SCAN-153
      expect(d.isHeld).toBe(true);
      look(d, A, t + 100);
      look(d, B, t + 400);
    }
  });

  it('SCAN-127 (b) paused before the first look at a locked card, or with the guide box moved meanwhile: the code is read again, the same card is held with nothing added, another one locks', () => {
    const start = () => {
      const d = decider();
      d.handle(tick(sure('OGN • 030a/298')), 1000);
      return d;
    };
    const early = start();
    early.halt(1010);
    early.resume(2000);
    const moved = held().d;
    moved.halt(1500);
    moved.resume(2000);
    moved.guideMoved(2010);
    for (const d of [early, moved]) {
      expect(d.isHeld).toBe(false);
      expect(d.readSlots(2020, 2, 0)).toBe(2);
      // Held at once; its notice waits for the 3 s of the add (SCAN-154).
      expect(d.handle(tick(sure('OGN • 030a/298'), 'Jinx\nDEMOLITIONIST'), 2100)).toEqual({ kind: 'idle', status: 'looking' });
      expect(d.heldStatus(4000)).toBe('same-card');
      expect(d.isHeld).toBe(true);
    }
    const other = start();
    other.halt(1010);
    other.resume(2000);
    other.noteCode(sure('OGN • 247/298'), 2100);
    expect(lockOf(other.handle(tick(sure('OGN • 247/298')), 2200))?.printing.code).toBe(KAISA);
  });

  it('AC 101 / SCAN-127 (b), SCAN-113 with no card held the resume is a burst and the 10 s count from 0', () => {
    const d = decider();
    d.pace.sharp(1000);
    d.pace.sharp(12_000);
    expect(d.pace.resting).toBe(true);
    d.halt(12_100);
    d.resume(13_000);
    expect(d.pace.resting).toBe(false);
    expect(d.readSlots(13_010, 2, 0)).toBe(2);
    d.pace.sharp(13_010);
    d.pace.sharp(22_900);
    expect(d.pace.resting).toBe(false);
  });

  it('AC 107 / SCAN-131 (b), (c), SCAN-126 (b) a name check still running when scanning pauses asks nothing, then or later', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN • 030a/298', 45)), 1000);
    const lock = lockOf(d.handle(tick(codeRead('OGN • 030a/298', 45, 'up', 'otsu')), 1100))!;
    expect(lock.rule).toBe('2 of 3');
    d.halt(1200);
    expect(d.checkName(lock, nameRead('Herald of the Arcane'))).toBeNull();
    d.resume(1300);
    expect(d.checkName(lock, nameRead('Herald of the Arcane'))).toBeNull();
  });
});

describe('SPEC-020 0.4.0 "Scan anyway" (SCAN-132, SCAN-122, RJ Q31, Q32)', () => {
  const ready = () => {
    const h = held();
    h.d.endPauseIfDue(4000);
    h.d.handle(tick(sure('OGN • 030a/298'), 'Jinx\nDEMOLITIONIST'), 4100);
    expect(h.d.isHeld).toBe(true);
    return h.d;
  };

  it('AC 114, AC 118 / SCAN-132 (b) a swap the picture check missed, then the press: one sure read locks the new card (no 2 sure reads in a row, no code plus name)', () => {
    const d = ready();
    expect(look(d, A, 5000, 20).every((e) => e === null)).toBe(true); // the check sees no change
    expect(d.readSlots(6300, 2, 0)).toBe(0);
    d.scanAnyway(6500);
    expect(lockOf(d.handle(tick(sure('OGN • 265/298')), 6700))).toMatchObject({ printing: { code: VIKTOR }, rule: 'exact code', at: 6700 });
    expect(d.pauseLeft(6700)).toBe(3000);
  });

  it('AC 93, AC 106, AC 115 / SCAN-132 (c), (d), SCAN-122 the same card is a normal lock with a new 3 s; then it is held again and never added by itself; a later press adds one more', () => {
    const d = ready();
    let at = 5000;
    for (let press = 0; press < 2; press++) {
      d.scanAnyway(at);
      expect(lockOf(d.handle(tick(sure('OGN • 030a/298')), at + 200))?.printing.code).toBe(JINX_ALT);
      expect(d.pauseLeft(at + 200)).toBe(3000);
      d.endPauseIfDue(at + 3200);
      expect(d.handle(tick(sure('OGN • 030a/298'), 'Jinx\nDEMOLITIONIST'), at + 3250)).toEqual({ kind: 'idle', status: 'same-card' });
      for (let t = at + 3300; t < at + 15_300; t += 66) {
        expect(d.picture(A, t)).toBeNull();
        expect(d.readSlots(t, 2, 0)).toBe(0);
      }
      expect(lockOf(d.handle(tick(sure('OGN • 030a/298')), at + 15_400))).toBeNull();
      at += 20_000;
    }
  });

  it('AC 115 / SCAN-132 (d) the protection is back after the one scan also where the reads run: the same card read again is the same card', () => {
    const d = ready();
    d.scanAnyway(5000);
    d.handle(tick(sure('OGN • 030a/298')), 5200);
    d.warmUp(); // a camera restart: the hold is gone, the same-card rule stays
    d.start();
    expect(d.handle(tick(sure('OGN • 030a/298'), 'Jinx\nDEMOLITIONIST'), 9000)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 94, AC 116 / SCAN-132 (b), (d) nothing in the box after the press: nothing is added and the status is the normal one', () => {
    const d = ready();
    d.scanAnyway(5000);
    expect(d.handle(tick(null), 5200)).toEqual({ kind: 'idle', status: 'looking' });
    expect(d.handle({ soft: true }, 5400)).toEqual({ kind: 'idle', status: 'steady' });
  });

  it('AC 118 / SCAN-132 (b) a read in flight at the press, and what was read before it, count for nothing; SCAN-022 still needs both filters', () => {
    const d = ready();
    d.scanAnyway(5000);
    d.noteName(nameRead('Jinx\nDEMOLITIONIST'), 5050, 4900); // of a frame from before
    expect(d.handle(tick(codeRead('OGN • 030a/298', 45)), 5100).kind).toBe('idle');
    expect(d.handle(tick(codeRead('OGN • 030a/298', 45)), 5200).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead('OGN • 030a/298', 45, 'up', 'otsu')), 5300))?.rule).toBe('2 of 3');
  });

  it('AC 117, AC 62 / SCAN-132 (a) after a Skip the press lets the skipped card be asked about and locked again', () => {
    const d = decider();
    const lock = lockOf(d.handle(tick(codeRead('OGN • 265/298', 75)), 1000))!;
    d.chosen(d.checkName(lock, [nameRead('Jinx\nDEMOLITIONIST')])!, null, 2000);
    d.endPauseIfDue(5000);
    expect(d.handle(tick(codeRead('OGN • 265/298', 75), 'Herald of the Arcane'), 5100)).toEqual({ kind: 'idle', status: 'same-card' });
    d.scanAnyway(5200);
    expect(lockOf(d.handle(tick(codeRead('OGN • 265/298', 75)), 5400))?.printing.code).toBe(VIKTOR);
  });

  it('SCAN-132 (a) in the countdown a press does nothing', () => {
    const { d } = held();
    d.scanAnyway(2000);
    expect(d.pauseLeft(2000)).toBe(2000);
    expect(d.unmoved).toBe(true);
  });

  it('AC 52, AC 117, AC 185 / SCAN-132 (0.8.0), SCAN-167 (d) the words: "Card already scanned." alone is the pill at 99', () => {
    expect(SCAN_TEXT.sameCard).toBe('Card already scanned.');
    expect(SCAN_TEXT.scanAnyway).toBe('Scan anyway');
    expect(JSON.stringify(Object.values(SCAN_TEXT))).not.toMatch(/Add another|Added, now|Added\. Next/);
  });
});

describe('SPEC-020 0.4.0 a confident lock and a clearly different name (SCAN-027, SCAN-131, RJ Q25)', () => {
  /** A confident lock of OGN-265/298 at confidence 75, distance 0. */
  const viktor = () => {
    const d = decider();
    const lock = lockOf(d.handle(tick(codeRead('OGN • 265/298', 75)), 1000))!;
    expect([lock.printing.code, lock.rule, lock.nameCheck]).toEqual([VIKTOR, 'exact code', true]);
    return { d, lock };
  };

  it('AC 108 / SCAN-027, SCAN-052 (a) Jinx, Demolitionist read strongly in both copies: the picker, the guess first, the reason naming Jinx; its options have OGN-030a/298', () => {
    const { d, lock } = viktor();
    const r = nameRead('Jinx\nDEMOLITIONIST');
    const p = d.checkName(lock, [r, r])!;
    expect(p.mode).toBe('confirm');
    expect(p.best.code).toBe(VIKTOR);
    expect(p.reason).toBe("The name didn't match (name looks like Jinx, Demolitionist)");
    expect(p.options.map((o) => o.code)).toContain(JINX_ALT);
    expect(d.phase).toBe('picker');
  });

  it('AC 108, AC 24 / SCAN-027, SCAN-131 a name check that ends after the countdown (a slow phone) still asks, for a confident lock and for 2 of 3; not once a newer card was added', () => {
    const other = [nameRead('Jinx\nDEMOLITIONIST')];
    const a = viktor();
    expect(a.d.endPauseIfDue(1000 + SCAN_TUNING.pauseMs)).toBe(true);
    expect(a.d.phase).toBe('scanning');
    expect(a.d.checkName(a.lock, other)?.mode).toBe('confirm');
    expect(a.d.phase).toBe('picker');

    const b = decider();
    b.handle(tick(codeRead('OGN • 265/298', 45)), 0);
    const two = lockOf(b.handle(tick(codeRead('OGN • 265/298', 45, 'up', 'otsu')), 100))!;
    expect(two.rule).toBe('2 of 3');
    b.endPauseIfDue(100 + SCAN_TUNING.pauseMs);
    expect(b.checkName(two, other)?.mode).toBe('confirm');

    const c = viktor();
    c.d.endPauseIfDue(1000 + SCAN_TUNING.pauseMs);
    c.d.scanAnyway(4100);
    expect(lockOf(c.d.handle(tick(codeRead('OGN • 247/298', 90)), 4200))?.printing.code).toBe('OGN-247/298');
    expect(c.d.checkName(c.lock, other)).toBeNull();
    expect(c.d.phase).toBe('paused');
  });

  it('AC 108 / SCAN-053 (a) Skip takes the guess off the list; OGN-030a/298 chosen replaces it', () => {
    const { d, lock } = viktor();
    const p = d.checkName(lock, [nameRead('Jinx\nDEMOLITIONIST')])!;
    const on = addScanned([], lock.printing);
    expect(applyPickerChoice(on, p, null)).toMatchObject({ list: [], signal: false });
    expect(applyPickerChoice(on, p, printing(JINX_ALT))).toMatchObject({ list: list([JINX_ALT, 1]), signal: false });
  });

  it('AC 109 / SCAN-027 no picker: no name; its own name at 0.7; another name only at 0.75 or 0.79; another printing of its own name', () => {
    for (const reads of [
      [scored(), scored()],
      [scored([VIKTOR, 0.7], [JINX_ALT, 0.9])],
      [scored([JINX_ALT, 0.75]), scored([JINX_ALT, 0.75])],
      [scored([JINX_ALT, 0.79])],
      [scored([VIKTOR, 1])],
    ]) {
      const { d, lock } = viktor();
      expect(d.checkName(lock, reads)).toBeNull();
      expect(d.phase).toBe('paused');
    }
    const { d, lock } = viktor();
    expect(d.checkName(lock, [scored([JINX_ALT, 0.8])])).not.toBeNull();
  });

  it('AC 110 / SCAN-027 the Otsu copy confirming at 0.75 wins over the adaptive copy naming another card at 0.9; a strong other name in either copy, with neither confirming, asks', () => {
    const other = scored([JINX_ALT, 0.9]);
    const own = scored([VIKTOR, 0.75]);
    const a = viktor();
    expect(a.d.checkName(a.lock, [other, own])).toBeNull();
    const b = viktor();
    expect(b.d.checkName(b.lock, [other, other])?.otherName).toBe('Jinx, Demolitionist');
    const c = viktor();
    expect(c.d.checkName(c.lock, [scored([KAISA, 0.72]), other])?.otherName).toBe('Jinx, Demolitionist');
  });

  it('AC 111 / SCAN-131 (a), SCAN-042 the picker after a confident lock is quiet (no two-note); after a 2-of-3 lock it is not', () => {
    const { d, lock } = viktor();
    expect(d.checkName(lock, [nameRead('Jinx\nDEMOLITIONIST')])?.quiet).toBe(true);
    const e = decider();
    e.handle(tick(codeRead('OGN • 265/298', 45)), 1000);
    const two = lockOf(e.handle(tick(codeRead('OGN • 265/298', 45, 'up', 'otsu')), 1100))!;
    expect(e.checkName(two, [nameRead('Jinx\nDEMOLITIONIST')])?.quiet).toBe(false);
  });

  it('AC 112 / SCAN-131 (d), SCAN-112 a confident lock held back by the countdown is questioned when it fires', () => {
    const { d } = held();
    look(d, B, 2000);
    d.handle(tick(codeRead('OGN • 265/298', 75)), 2300);
    expect(d.endPauseIfDue(4000)).toBe(true);
    const lock = lockOf(d.takeFired())!;
    expect([lock.printing.code, lock.nameCheck, lock.at]).toEqual([VIKTOR, true, 4000]);
    expect(d.checkName(lock, [nameRead("Kai'Sa\nDAUGHTER OF THE VOID")])?.otherName).toBe("Kai'Sa, Daughter of the Void");
  });

  it('SCAN-028 / AC 113 after Skip the guess, and the card its name looked like, are the card in view', () => {
    const { d, lock } = viktor();
    const p = d.checkName(lock, [nameRead('Jinx\nDEMOLITIONIST')])!;
    d.chosen(p, null, 2000);
    d.endPauseIfDue(5000);
    expect(d.handle(tick(codeRead('OGN • 265/298', 75), 'Herald of the Arcane'), 5100)).toEqual({ kind: 'idle', status: 'same-card' });
  });
});

describe('SPEC-020 0.4.0 words (SCAN-118, SCAN-124 to SCAN-126)', () => {
  it('AC 84, AC 96, AC 97 / SCAN-118 (a), (b), SCAN-124 (b), SCAN-125 (b), SCAN-126 (d)', () => {
    expect(SCAN_TEXT.notRight).toBe('Not right?');
    expect(SCAN_TEXT.notRightName('Jinx, Demolitionist', 'OGN-030a/298 Alt Art')).toBe('Not right? Jinx, Demolitionist, OGN-030a/298 Alt Art');
    expect(SCAN_TEXT.changedAnnounce('Jinx, Demolitionist', 'OGN-030/298', 1)).toBe('Changed to Jinx, Demolitionist, OGN-030/298. Now 1.');
    expect([SCAN_TEXT.pauseScanning, SCAN_TEXT.resumeScanning, SCAN_TEXT.paused, SCAN_TEXT.pausedAnnounce, SCAN_TEXT.resumedAnnounce]).toEqual([
      'Pause scanning',
      'Resume scanning',
      'Scanning paused',
      'Scanning paused.',
      'Scanning resumed.',
    ]);
    expect(SCAN_TEXT.removedPill).toBe('Removed. Show the next card.');
  });

  it('SCAN-061 Change printing is unchanged: the whole count moves', () => {
    expect(changePrinting(list([JINX_ALT, 2]), JINX_ALT, printing(JINX))).toEqual(list([JINX, 2]));
  });
});
