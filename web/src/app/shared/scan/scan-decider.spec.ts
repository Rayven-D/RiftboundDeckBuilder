/**
 * SPEC-020 SCAN-018, SCAN-021 to SCAN-030, SCAN-050 to SCAN-053 (H-1229): the lock rules, the name fallback, the picker
 * triggers and options, the same-card rule and the pause, as pure-function tests on text (ACs 4 to 11, 19, 24).
 */
import { PICKER_REASONS, ScanDecider, confirmOptions, optionList, type CodeRead, type Decision, type PickerRequest, type Tick } from './scan-decider';
import { addScanned, applyPickerChoice, changePrinting, restoreLine } from './scan-list';
import { SCAN_TUNING } from './scan-tuning';
import type { Binarisation } from './scan-geometry';
import { codeRead, nameRead, printing, realScan } from './testing/scan-fixtures';

/**
 * These rules run whenever reads run. Since 0.3.0 the loop holds the reader after a lock (SCAN-110, `scan-watch.spec`),
 * so the same-card rules of SCAN-028 (b) below are the fallback for reads running with the last card in view (after
 * Skip, after a camera restart): this decider has the hold off, as before 0.3.0 (H-1561).
 */
const decider = () => {
  const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
  d.start();
  return d;
};
const tick = (code: CodeRead | null, ...names: string[]): Tick => ({ code, names: names.map(nameRead) });
/** OGN-247/298's name: a card of the pile counts again only with it (SCAN-152). */
const DAUGHTER = 'Daughter of the Void';
const lockOf = (r: Decision) => (r.kind === 'lock' ? r.lock : null);
/** SCAN-183 (H-1900): `r`, or what follows when the closer look it asks for finds no star. */
const noStar = (d: ScanDecider, r: Decision, now: number) => (r.kind === 'look' ? d.looked(false, now) : r);
const pickerOf = (r: Decision) => (r.kind === 'picker' ? r.picker : null);
/** A read of OGN-030a/298 at distance 0.6 (two confusable swaps that survive the parse), at confidence 75. */
const farRead = (confidence = 75, bin: Binarisation = 'adapt'): CodeRead => {
  const r = codeRead('OGN • 030a/298', confidence, 'up', bin);
  return { ...r, snap: { ...r.snap, dist: 0.6 } };
};

describe('SPEC-020 locking (SCAN-021, SCAN-022)', () => {
  it('AC 4 / SCAN-021 OGN • 030a/298 read with confidence 82 locks OGN-030a/298 on that one read (rule "exact code")', () => {
    const d = decider();
    const l = lockOf(d.handle(tick(codeRead('OGN • 030a/298', 82)), 1000));
    expect(l?.printing.code).toBe('OGN-030a/298');
    expect(l?.rule).toBe('exact code');
  });

  it('AC 4 / SCAN-021 0GN 03Oa/298 (look-alike characters) read with confidence 75 is OGN-030a/298 at distance 0 and locks on that one read', () => {
    const d = decider();
    const r = codeRead('0GN 03Oa/298', 75);
    expect(r.snap.printing?.code).toBe('OGN-030a/298');
    expect(r.snap.dist).toBe(0);
    const l = lockOf(d.handle(tick(r), 1000));
    expect(l?.printing.code).toBe('OGN-030a/298');
    expect(l?.rule).toBe('exact code');
  });

  it('AC 31 / SCAN-021, SCAN-183 (d) (RJ Q79) a confident read of OGN-299/298 (the * missed, confidence 75), and a closer look that finds no star, lock OGN-299/298 with no picker; Change printing to OGN-299*/298 moves the count', () => {
    const d = decider();
    const r = codeRead('OGN • 299/298', 75);
    expect(d.handle(tick(r), 1000).kind).toBe('look');
    const decision = d.looked(false, 1200);
    expect(pickerOf(decision)).toBeNull();
    const l = lockOf(decision)!;
    expect(l.printing.code).toBe('OGN-299/298');
    expect(l.rule).toBe('exact code');
    // The name check after it asks nothing when it finds no name (SCAN-027).
    expect(d.checkName(l, '')).toBeNull();
    let list = addScanned(addScanned([], l.printing), l.printing);
    list = changePrinting(list, 'OGN-299/298', printing('OGN-299*/298'));
    expect(list.map((x) => [x.printingId, x.count])).toEqual([['OGN-299*/298', 2]]);
  });

  it('AC 31 / SCAN-183 (c) the same read, and a closer look that finds the star: OGN-299*/298 locks', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN • 299/298', 75)), 1000);
    expect(lockOf(d.looked(true, 1200))?.printing.code).toBe('OGN-299*/298');
  });

  it('AC 4 / SCAN-021 OGN • 299*/298 at confidence 90 locks OGN-299*/298 (Daughter of the Void, overnumbered)', () => {
    const l = lockOf(decider().handle(tick(codeRead('OGN • 299*/298', 90)), 1000));
    expect(l?.printing.code).toBe('OGN-299*/298');
    expect(l?.printing.variant).toBe('overnumbered');
  });

  it('SCAN-021 an exact code under confidence 60 does not lock on one read', () => {
    const d = decider();
    expect(d.handle(tick(codeRead('OGN • 030a/298', 59)), 1000)).toEqual({ kind: 'idle', status: 'reading' });
    expect(SCAN_TUNING.minCodeConfidence).toBe(60);
  });

  it('AC 4 / SCAN-022 a read at distance 0.6 (over 0.3) does not lock on one read but locks when the same code reads on 2 of the last 3', () => {
    const d = decider();
    expect(d.handle(tick(farRead()), 1000).kind).toBe('idle');
    expect(d.handle(tick(codeRead('the quick brown fox')), 1100).kind).toBe('idle');
    const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 1200)); // 0.3.1: the two in different filters
    expect(l?.printing.code).toBe('OGN-030a/298');
    expect(l?.rule).toBe('2 of 3');
  });

  it('AC 24 / SCAN-022 0GN 03Oa/298 read twice in the last three reads, one with adapt and one with otsu, locks OGN-030a/298; the same two in one filter do not', () => {
    const d = decider();
    d.handle(tick(codeRead('0GN 03Oa/298', 40, 'up', 'adapt')), 1000);
    d.handle(tick(null), 1100);
    expect(lockOf(d.handle(tick(codeRead('0GN 03Oa/298', 40, 'up', 'otsu')), 1200))?.printing.code).toBe('OGN-030a/298');
    const e = decider();
    e.handle(tick(codeRead('0GN 03Oa/298', 40, 'up', 'adapt')), 1000);
    e.handle(tick(null), 1100);
    expect(e.handle(tick(codeRead('0GN 03Oa/298', 40, 'up', 'adapt')), 1200).kind).toBe('idle');
  });

  it('SCAN-022 the same code on 2 reads outside the last 3 does not lock', () => {
    const d = decider();
    d.handle(tick(farRead()), 1000);
    d.handle(tick(null), 1100);
    d.handle(tick(null), 1200);
    expect(d.handle(tick(farRead()), 1300).kind).toBe('idle');
  });

  it('AC 5 / SCAN-020 a tie (0GN 3O0a/298) is no match: no lock, the card is not added', () => {
    const d = decider();
    for (let i = 0; i < 4; i++) expect(d.handle(tick(codeRead('0GN 3O0a/298', 95)), 1000 + i * 100)).toEqual({ kind: 'idle', status: 'looking' });
  });

  it('AC 9 / SCAN-020 noise is no card: no lock and no picker', () => {
    const d = decider();
    for (const [i, raw] of ['the quick brown fox', 'When you play me, discard 2. League Splash Team 2025RGI'].entries()) {
      expect(d.handle(tick(codeRead(raw, 90)), 1000 + i * 100)).toEqual({ kind: 'idle', status: 'looking' });
    }
  });
});

describe('SPEC-020 partial codes (SCAN-023, SCAN-052 (c))', () => {
  it('AC 6 / SCAN-023 SFD 203/2 never locks alone; on 2 of the last 3 after 2.5 s the picker opens with SFD-203/221 first', () => {
    const d = decider();
    const r = codeRead('SFD 203/2', 95);
    expect(d.handle(tick(r), 0).kind).toBe('idle');
    expect(d.handle(tick(r), 1000).kind).toBe('idle');
    expect(d.handle(tick(r), 2000).kind).toBe('idle');
    const p = pickerOf(d.handle(tick(r), 2600));
    expect(p?.mode).toBe('partial');
    expect(p?.best.code).toBe('SFD-203/221');
    expect(p?.reason).toBe('Only part of the code was readable (SFD 203/2). Tap the right card.');
    expect(p?.options.map((o) => o.code)).not.toContain('SFD-T03');
  });

  it('AC 6 / SCAN-023 RAD 1d and RAD 167 never lock, however often they are read', () => {
    for (const raw of ['RAD 1d', 'RAD 167']) {
      const d = decider();
      for (let i = 0; i < 5; i++) expect(lockOf(d.handle(tick(codeRead(raw, 99)), i * 100))).toBeNull();
    }
  });

  it('SCAN-052 (c) a partial code opens no picker before 2.5 s of sharp frames', () => {
    const d = decider();
    const r = codeRead('SFD 203', 95);
    for (let t = 0; t <= 2400; t += 300) expect(d.handle(tick(r), t).kind).toBe('idle');
  });
});

describe('SPEC-020 AC 170 / SCAN-052 (e) (H-1710): a full code in one filter, below confidence 60, no name', () => {
  /** VEN-177/166 (Renekton, Brute, overnumbered) read in full at confidence 45 with the `adapt` filter, as the AC has it. */
  const low = (confidence = 45, bin: Binarisation = 'adapt') => codeRead('VEN • 177/166', confidence, 'up', bin);
  const REASON = 'Read with low confidence (VEN-177/166). Tap the right card.';

  it('AC 170 / SCAN-052 (e) read on 2 of the last 3 reads, 2.5 s after the sharp stretch began: nothing locks, the picker opens with VEN-177/166 first, the reason line, the partial-code kind of sheet; nothing is on the list until a choice, and scanning waits for it', () => {
    const d = decider();
    expect(d.handle(tick(low()), 0)).toEqual({ kind: 'idle', status: 'reading' });
    expect(d.handle(tick(low()), 1000)).toEqual({ kind: 'idle', status: 'reading' });
    expect(d.handle(tick(low()), 2400)).toEqual({ kind: 'idle', status: 'reading' });
    const decision = d.handle(tick(low()), 2500);
    expect(lockOf(decision)).toBeNull();
    const p = pickerOf(decision)!;
    expect(p.mode).toBe('partial');
    expect(p.best.code).toBe('VEN-177/166');
    expect(p.reason).toBe(REASON);
    expect(PICKER_REASONS.lowConfidence('VEN-177/166')).toBe(REASON);
    // The card's other printings are among the options (the partial-code kind of sheet).
    expect(p.options.map((o) => o.code)).toEqual(expect.arrayContaining(['VEN-092/166', 'VEN-092a/166']));
    // Scanning waits for the answer (SCAN-121 (f)): no read decides anything meanwhile.
    expect(d.phase).toBe('picker');
    expect(d.handle(tick(codeRead('OGN 247/298', 95)), 2600)).toEqual({ kind: 'idle', status: 'waiting' });
    // Nothing is on the list until a choice: Skip adds nothing, a choice adds one copy.
    expect(applyPickerChoice([], p, null).list).toEqual([]);
    expect(applyPickerChoice([], p, p.best).list.map((l) => [l.printingId, l.count])).toEqual([['VEN-177/166', 1]]);
  });

  it('AC 170 / SCAN-052 (e) only 1 of the last 3 reads is that code (the others found no card): no picker', () => {
    const d = decider();
    for (let t = 0; t < 12_000; t += 300) {
      const r = t % 900 === 0 ? low() : codeRead('the quick brown fox', 45);
      expect(pickerOf(d.handle(tick(r), t)), `at ${t}`).toBeNull();
    }
  });

  it('AC 170 / SCAN-052 (e) the code read at distance over 0.3: no picker, however long', () => {
    const d = decider();
    const far = (): CodeRead => ({ ...low(), snap: { ...low().snap, dist: 0.6 } });
    for (let t = 0; t < 12_000; t += 300) expect(d.handle(tick(far()), t).kind, `at ${t}`).toBe('idle');
  });

  it('AC 170 / SCAN-021 the same reads at confidence 60 or more lock on one read, and no picker opens', () => {
    // SCAN-183: above the size, so looked at first; no star here.
    const d = decider();
    const l = lockOf(noStar(d, d.handle(tick(low(60)), 0), 100));
    expect([l?.printing.code, l?.rule]).toEqual(['VEN-177/166', 'exact code']);
  });

  it('AC 170 / SCAN-022 the two agreeing reads of different filters (adapt and otsu) lock by 2 of 3, and no picker opens', () => {
    const d = decider();
    expect(d.handle(tick(low()), 0).kind).toBe('idle');
    const l = lockOf(noStar(d, d.handle(tick(low(45, 'otsu')), 2600), 2700));
    expect([l?.printing.code, l?.rule]).toEqual(['VEN-177/166', '2 of 3']);
  });

  it('AC 170 / SCAN-025 a name of that card read in the last 5 s locks by code and name, and no picker opens', () => {
    const d = decider();
    expect(d.handle(tick(low()), 0).kind).toBe('idle');
    d.noteName(nameRead('Renekton, Brute'), 1000);
    const l = lockOf(noStar(d, d.handle(tick(low()), 2600), 2700));
    expect([l?.printing.code, l?.rule]).toEqual(['VEN-177/166', 'code + name']);
  });

  it('SCAN-052 (e), Open question 34 (h): any name read of the last 5 s holds the picker back; it opens once that read is over 5 s old', () => {
    const d = decider();
    d.handle(tick(low(), 'Herald of the Arcane'), 0);
    for (let t = 300; t <= 4800; t += 300) expect(pickerOf(d.handle(tick(low()), t)), `at ${t}`).toBeNull();
    expect(pickerOf(d.handle(tick(low()), 5100))?.best.code).toBe('VEN-177/166');
  });

  it('AC 170 / SCAN-052 (e), H-1607 / SCAN-028 (c) to (e): never over the card just added while it lies unmoved; once it has left, it asks', () => {
    const d = decider();
    expect(lockOf(d.handle(tick(codeRead('OGN 247/298', 90)), 0))?.printing.code).toBe('OGN-247/298');
    d.endPauseIfDue(3000);
    expect(d.unmoved).toBe(true);
    for (let t = 3100; t < 15_000; t += 300) expect(pickerOf(d.handle(tick(low()), t)), `at ${t}`).toBeNull();
    // The table empty for 0.8 s: the card has left.
    for (let t = 15_000; t <= 16_000; t += 100) d.handle({ soft: true }, t);
    expect(d.unmoved).toBe(false);
    d.handle(tick(low()), 16_100);
    d.handle(tick(low()), 17_000);
    expect(pickerOf(d.handle(tick(low()), 18_600))?.best.code).toBe('VEN-177/166');
  });

  it('SCAN-052 (e), Open question 34 (h): skipped, it is not asked about again until it has left (SCAN-028); then it is', () => {
    const d = decider();
    d.handle(tick(low()), 0);
    d.handle(tick(low()), 1000);
    const p = pickerOf(d.handle(tick(low()), 2600))!;
    d.chosen(p, null, 3000);
    d.endPauseIfDue(6000);
    for (let t = 6100; t < 30_000; t += 300) expect(d.handle(tick(low()), t).kind, `at ${t}`).toBe('idle');
    for (let t = 30_000; t <= 31_000; t += 100) d.handle({ soft: true }, t);
    d.handle(tick(low()), 31_100);
    d.handle(tick(low()), 32_000);
    expect(pickerOf(d.handle(tick(low()), 33_700))?.best.code).toBe('VEN-177/166');
  });
});

describe('SPEC-020 AC 171 / SCAN-021 (H-1567, RJ Q61): trust the read for the `a` twin', () => {
  it('AC 171 / SCAN-021 VEN 042/166 read at confidence 80 (the `a` missed) adds VEN-042/166 at once, no picker and no second read; Change printing to VEN-042a/166 moves the count', () => {
    const decision = decider().handle(tick(codeRead('VEN • 042/166', 80)), 0);
    expect(pickerOf(decision)).toBeNull();
    const l = lockOf(decision)!;
    expect([l.printing.code, l.rule]).toEqual(['VEN-042/166', 'exact code']);
    const list = changePrinting(addScanned([], l.printing), 'VEN-042/166', printing('VEN-042a/166'));
    expect(list.map((x) => [x.printingId, x.count])).toEqual([['VEN-042a/166', 1]]);
  });

  it('AC 171 / SCAN-021 (H-1604) after a read of the last 5 s showed VEN-042a/166, a read without the `a` counts as VEN-042a/166', () => {
    const d = decider();
    d.handle(tick(codeRead('VEN • 042a/166', 40)), 0);
    const l = lockOf(d.handle(tick(codeRead('VEN • 042/166', 80)), 300));
    expect(l?.printing.code).toBe('VEN-042a/166');
  });
});

describe('SPEC-020 names (SCAN-024 to SCAN-027)', () => {
  it('AC 7 / SCAN-025 the partial code OGN 265/ and the name Herald of the Arcane within 3 s lock OGN-265/298 by "code + name", no picker', () => {
    for (const name of ['Herald of the Arcane', 'Heraid of the Arcane']) {
      const d = decider();
      expect(d.handle(tick(codeRead('OGN 265/', 30)), 1000).kind).toBe('idle');
      const l = lockOf(d.handle(tick(null, name), 2500));
      expect(l?.printing.code).toBe('OGN-265/298');
      expect(l?.rule).toBe('code + name');
      expect(l?.nameCheck).toBe(false);
    }
  });

  it('SCAN-025 a code and a name more than 5 s apart do not combine (SCAN-155; 3 s until 0.4.0)', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN 265/', 30)), 1000);
    expect(d.handle(tick(null, 'Herald of the Arcane'), 6500).kind).not.toBe('lock');
  });

  it('AC 8 / SCAN-026 Jinx + DEMOLITIONIST with no code opens the picker (name only) with OGN-030a/298 among the card\'s printings; nothing locks', () => {
    const d = decider();
    d.handle(tick(null), 0);
    // SCAN-155 (0.4.1): its code is looked for first, for 6 s (1.3 s here until 0.4.0).
    expect(d.handle(tick(null, 'Jinx\nDEMOLITIONIST'), 5900).kind).toBe('idle');
    const p = pickerOf(d.handle(tick(null, 'Jinx\nDEMOLITIONIST'), 6000));
    expect(p?.mode).toBe('name');
    expect(p?.reason).toBe("Read by name only (the code wasn't readable). Tap the right printing.");
    expect(p?.best.name).toBe('Jinx, Demolitionist');
    const codes = [p!.best, ...p!.options].map((o) => o.code);
    expect(codes).toContain('OGN-030a/298');
    for (const q of realScan().scan.printingsOf(p!.best.cardKey)) expect(codes).toContain(q.code);
    expect(d.phase).toBe('picker');
  });

  it('AC 8 / SCAN-024 LEGEND SIVIR alone matches no card and opens no picker', () => {
    const d = decider();
    d.handle(tick(null), 0);
    expect(d.handle(tick(null, 'LEGEND SIVIR'), 1300)).toEqual({ kind: 'idle', status: 'looking' });
  });

  it('SCAN-026 a name alone never locks, however strong', () => {
    const d = decider();
    for (let i = 0; i < 3; i++) expect(d.handle(tick(null, 'Jinx\nDEMOLITIONIST'), i * 500).kind).not.toBe('lock');
  });

  it('AC 24 / SCAN-027 a 2-of-3 lock of OGN-030a/298 and a name read of Jinx DEMOLITIONIST: confirmed, no picker', () => {
    const d = decider();
    d.handle(tick(farRead()), 0);
    const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 100))!;
    expect(l.rule).toBe('2 of 3');
    expect(d.checkName(l, nameRead('Jinx\nDEMOLITIONIST'))).toBeNull();
  });

  it('AC 11 / AC 24 / SCAN-027 a lower-confidence lock and a name read of Herald of the Arcane open the picker (Confirm)', () => {
    const d = decider();
    d.handle(tick(farRead()), 0);
    const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 100))!;
    const p = d.checkName(l, nameRead('Herald of the Arcane'))!;
    expect(p.mode).toBe('confirm');
    expect(p.best.code).toBe('OGN-030a/298');
    expect(p.reason).toBe(PICKER_REASONS.confirmOther('Viktor, Herald of the Arcane'));
    expect(p.reason).toBe("The name didn't match (name looks like Viktor, Herald of the Arcane)");
    expect(p.options.length).toBeLessThanOrEqual(9);
    expect(p.options.map((o) => o.code)).toContain('OGN-265/298');
    // The scan waits while the picker is open (SCAN-050): no reads, no countdown.
    expect(d.phase).toBe('picker');
    expect(d.handle(tick(codeRead('OGN 247/298', 99)), 200)).toEqual({ kind: 'idle', status: 'waiting' });
    expect(d.pauseLeft(200)).toBe(0);
  });

  it('SCAN-027 / SCAN-052 (a) a name check that finds no name asks "(name not found)" after a 2-of-3 lock', () => {
    const d = decider();
    d.handle(tick(farRead()), 0);
    const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 100))!;
    expect(d.checkName(l, nameRead(''))?.reason).toBe("The name didn't match (name not found)");
  });

  it('AC 24, AC 109 / SCAN-027 a confident exact code is not questioned when the name read finds nothing', () => {
    const d = decider();
    const l = lockOf(d.handle(tick(codeRead('OGN • 030a/298', 90)), 0))!;
    expect(l.rule).toBe('exact code');
    expect(d.checkName(l, nameRead(''))).toBeNull();
    expect(d.checkName(l, [nameRead(''), nameRead('')])).toBeNull();
    expect(d.phase).toBe('paused');
  });

  it('SCAN-027 / SCAN-052 (a) a name check that ends after the countdown still asks', () => {
    const d = decider();
    d.handle(tick(farRead()), 0);
    const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 100))!;
    d.endPauseIfDue(100 + SCAN_TUNING.pauseMs);
    expect(d.checkName(l, nameRead('Herald of the Arcane'))?.reason).toBe(PICKER_REASONS.confirmOther('Viktor, Herald of the Arcane'));
  });
});

/** SCAN-151, SCAN-158: another code read surely in both filters, `t` and `t` + 100: the code of the lock (the first read adds nothing). */
const twice = (d: ScanDecider, text: string, t: number) => {
  expect(d.handle(tick(codeRead(text, 90, 'up', 'adapt')), t).kind).toBe('idle');
  return lockOf(d.handle(tick(codeRead(text, 90, 'up', 'otsu')), t + 100))?.printing.code;
};

describe('SPEC-020 the pause and the same-card rule (SCAN-028, SCAN-030)', () => {
  it('AC 10 / SCAN-030 after a lock the scan waits 3 s (a fixed wait, RJ Q27), then looks for the next card', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN 247/298', 90)), 1000);
    expect(d.phase).toBe('paused');
    expect(d.pauseLeft(1000)).toBe(3000);
    expect(d.pauseLeft(1800)).toBe(2200);
    expect(d.endPauseIfDue(3999)).toBe(false);
    expect(d.endPauseIfDue(4000)).toBe(true);
    expect(d.phase).toBe('scanning');
  });

  it('AC 52 / SCAN-028 the card left in view is never added by a read; taken away and shown again, it counts by itself once its name is read too (SCAN-152)', () => {
    const d = decider();
    const p = lockOf(d.handle(tick(codeRead('OGN • 030a/298', 90)), 0))!.printing;
    d.endPauseIfDue(3000);
    for (let t = 3100; t < 14_000; t += 300) expect(d.handle(tick(codeRead('OGN • 030a/298', 90), 'Jinx\nDEMOLITIONIST'), t)).toEqual({ kind: 'idle', status: 'same-card' });
    for (let t = 14_100; t <= 15_000; t += 100) d.handle({ soft: true }, t);
    expect(d.handle(tick(codeRead('OGN • 030a/298', 90)), 15_200).kind).toBe('idle');
    expect(lockOf(d.handle(tick(codeRead('OGN • 030a/298', 90), 'Jinx\nDEMOLITIONIST'), 15_300))?.printing).toBe(p);
  });

  it('SCAN-061 Undo puts back only the removed row: cards added meanwhile stay, and its copies join the row if it is back', () => {
    const a = { ...addScanned([], printing('OGN-030a/298'))[0], count: 3 };
    const b = addScanned([], printing('OGN-247/298'))[0];
    expect(restoreLine([b], a, 1)).toEqual([b, a]);
    expect(restoreLine([{ ...a, count: 1 }, b], a, 0)).toEqual([{ ...a, count: 4 }, b]);
    expect(restoreLine([{ ...a, count: 98 }], a, 0)[0].count).toBe(99);
  });

  it('AC 10 / SCAN-028 the same card left in view is not counted again; after a soft gap of 0.8 s it is, by its code and name (SCAN-152)', () => {
    const d = decider();
    const r = codeRead('OGN 247/298', 90);
    expect(lockOf(d.handle(tick(r), 0))?.printing.code).toBe('OGN-247/298');
    // During the pause only the change watch runs.
    expect(d.handle(tick(r), 1000)).toEqual({ kind: 'idle', status: 'paused' });
    d.endPauseIfDue(3000);
    expect(d.handle(tick(r, DAUGHTER), 3600)).toEqual({ kind: 'idle', status: 'same-card' });
    expect(d.handle(tick(r), 3700)).toEqual({ kind: 'idle', status: 'same-card' });
    // A swap: the frame is soft for 0.8 s.
    expect(d.handle({ soft: true }, 3800)).toEqual({ kind: 'idle', status: 'steady' });
    d.handle({ soft: true }, 4600);
    expect(d.handle(tick(r), 4700).kind).toBe('idle');
    expect(lockOf(d.handle(tick(r, DAUGHTER), 4800))?.printing.code).toBe('OGN-247/298');
  });

  it('SCAN-156, SCAN-151 reads that find no code do not mean the card left: its own code and name after them add nothing; another code adds once both filters read it', () => {
    const d = decider();
    const r = codeRead('OGN 247/298', 90);
    d.handle(tick(r), 0);
    for (const t of [1000, 1400, 1800]) d.handle(tick(null), t); // during the pause: the card left
    d.endPauseIfDue(3000);
    expect(d.handle(tick(r, DAUGHTER), 3500).kind).toBe('idle');
    expect(twice(d, 'OGN 265/298', 3600)).toBe('OGN-265/298');
  });

  it('AC 58 / SCAN-028 (H-1272) for 1.5 s after the guide box moved a missing code or soft frames are not the card leaving; another card still is', () => {
    const d = decider();
    const r = codeRead('OGN 247/298', 90);
    d.handle(tick(r), 0);
    d.guideMoved(100);
    for (let t = 100; t < 800; t += 100) d.handle(tick(null), t);
    for (let t = 800; t < 1600; t += 100) d.handle({ soft: true }, t);
    d.endPauseIfDue(3000);
    expect(d.handle(tick(r, DAUGHTER), 3600)).toEqual({ kind: 'idle', status: 'same-card' });
    for (const t of [3700, 4100, 4500]) d.handle(tick(null), t);
    expect(twice(d, 'OGN 265/298', 4600)).toBe('OGN-265/298');
  });

  it('SCAN-158 (b) after the countdown one sure read of another full code is a new card, also while the guide box settles', () => {
    const d = decider();
    d.handle(tick(codeRead('OGN 247/298', 90)), 0);
    d.endPauseIfDue(3000);
    d.guideMoved(3000);
    expect(lockOf(d.handle(tick(codeRead('OGN 265/298', 90)), 3600))?.printing.code).toBe('OGN-265/298');
  });

  it('H-1249 / SCAN-028 / AC 10 a card left in view for 15 s is added once: ticks where only the name was read (no code read finished) are not "no code"', () => {
    const d = decider();
    const r = codeRead('OGN 247/298', 90);
    expect(lockOf(d.handle(tick(r), 0))).not.toBeNull();
    for (let t = 300; t <= 15_000; t += 300) {
      d.endPauseIfDue(t);
      // Every third tick the name read won the race (the card's name is sharp): no code read finished.
      const res = t % 900 === 0 ? d.handle({ code: undefined, names: [nameRead('Daughter of the Void')] }, t) : d.handle(tick(r), t);
      expect(lockOf(res)).toBeNull();
      expect(pickerOf(res)).toBeNull();
      if (t > 3600) expect(res).toEqual({ kind: 'idle', status: 'same-card' });
    }
  });

  it('H-1254 / SCAN-025, SCAN-052 a name read of a frame taken before the card left (finishing late) does not open a stale name-only picker for the next card', () => {
    const d = decider();
    // Kai'Sa in view; a name read starts at 1000 (slow reader).
    d.handle(tick(null), 0);
    // The table empties: soft for 0.8 s and more.
    for (let t = 1100; t <= 2200; t += 100) d.handle({ soft: true }, t);
    // The old read finishes now, for a frame taken at 1000.
    d.noteName(nameRead("Kai'Sa\nSURVIVOR"), 2300, 1000);
    // The next card: a partial code and no name.
    const res = d.handle(tick(codeRead('SFD • 203', 80)), 2400);
    expect(pickerOf(res)?.mode).not.toBe('name');
    expect(pickerOf(res)?.best.name).not.toBe("Kai'Sa");
  });

  it('H-1254 / SCAN-053 after Skip, a name read of a frame from before the Skip is not evidence', () => {
    const d = decider();
    d.handle(tick(null), 0);
    const p = pickerOf(d.handle(tick(null, "Kai'Sa\nSURVIVOR"), 6000))!;
    expect(p.mode).toBe('name');
    d.chosen(p, null, 7000);
    d.endPauseIfDue(10_600);
    d.noteName(nameRead("Kai'Sa\nSURVIVOR"), 10_700, 6900);
    expect(pickerOf(d.handle(tick(null), 10_800))).toBeNull();
  });

  it('SCAN-029 a soft frame is not read: the status says "Hold the card steady" (steady) and nothing locks', () => {
    const d = decider();
    expect(d.handle({ soft: true }, 0)).toEqual({ kind: 'idle', status: 'steady' });
  });

  it('SCAN-053 / SCAN-030 a picker choice starts the pause (not the picker opening); guess and choice both count as the card in view', () => {
    const d = decider();
    d.handle(tick(null), 0);
    const p = pickerOf(d.handle(tick(null, 'Jinx\nDEMOLITIONIST'), 6000))!;
    expect(d.pauseLeft(6000)).toBe(0);
    d.chosen(p, printing('OGN-030a/298'), 9000);
    expect(d.phase).toBe('paused');
    expect(d.pauseLeft(9000)).toBe(3000);
    d.endPauseIfDue(12_000);
    expect(d.handle(tick(codeRead('OGN • 030a/298', 99), 'Jinx\nDEMOLITIONIST'), 12_600)).toEqual({ kind: 'idle', status: 'same-card' });
  });

  it('AC 19 / SCAN-018 while warming up nothing is read and nothing can lock, open the picker or add a card', () => {
    const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
    expect(d.phase).toBe('warming');
    expect(d.handle(tick(codeRead('OGN • 030a/298', 99)), 0)).toEqual({ kind: 'idle', status: 'waiting' });
    expect(d.handle(tick(null, 'Jinx\nDEMOLITIONIST'), 5000)).toEqual({ kind: 'idle', status: 'waiting' });
    d.start();
    expect(lockOf(d.handle(tick(codeRead('OGN • 030a/298', 99)), 6000))?.printing.code).toBe('OGN-030a/298');
  });

  describe('SCAN-028 / SPEC-020 AC 57 (H-1271): when the last card has left', () => {
    const R = codeRead('OGN 247/298', 90);
    /** Daughter of the Void locked at 0, the pause over, still in view at 4000. */
    const held = () => {
      const d = decider();
      d.handle(tick(R), 0);
      d.endPauseIfDue(3000);
      expect(d.handle(tick(R, DAUGHTER), 4000)).toEqual({ kind: 'idle', status: 'same-card' });
      return d;
    };
    const wrong = codeRead('OGN 147/298', 0);

    it('single odd reads (no code, a wrong code at confidence 0) between good ones for 60 s add nothing', () => {
      const d = held();
      for (let t = 4100, i = 0; t <= 64_000; t += 100, i++) {
        const read = i % 4 === 0 ? null : i % 4 === 2 ? wrong : R;
        expect(d.handle(tick(read), t).kind).toBe('idle');
      }
    });

    it('a wrong code twice in 3 reads locks nothing, and two odd reads far apart in time are not three', () => {
      const d = held();
      for (const [i, read] of [wrong, R, wrong, wrong, R, wrong, null, R].entries()) expect(d.handle(tick(read), 4100 + i * 900).kind).toBe('idle');
    });

    it('SCAN-156 odd reads are never the card leaving, however long; another code adds once both filters read it (SCAN-151)', () => {
      const d = held();
      for (const t of [4100, 4300, 4500, 4899]) d.handle(tick(null), t);
      expect(d.handle(tick(R), 4950)).toEqual({ kind: 'idle', status: 'same-card' });
      for (const t of [5000, 5400, 5800]) d.handle(tick(null), t);
      expect(d.handle(tick(R, DAUGHTER), 5850)).toEqual({ kind: 'idle', status: 'same-card' });
      expect(twice(d, 'OGN 265/298', 5900)).toBe('OGN-265/298');
    });

    it('a name read of the last card in that time keeps it in the box; another code still adds', () => {
      const d = held();
      for (const t of [4100, 4500]) d.handle(tick(null), t);
      d.noteName(nameRead('Daughter of the Void'), 4600, 4550);
      d.handle(tick(null), 4900);
      expect(d.handle(tick(R), 5000)).toEqual({ kind: 'idle', status: 'same-card' });
      for (const t of [5100, 5500]) d.handle(tick(null), t);
      d.noteName(nameRead('Daughter of the Void'), 5600, 5050);
      d.handle(tick(null), 5900);
      expect(twice(d, 'OGN 265/298', 6000)).toBe('OGN-265/298');
    });

    it('SCAN-022 another card read unsurely locks once both filters read it, and a sure one too (SCAN-151)', () => {
      const d = held();
      const unsure = (bin: Binarisation = 'adapt') => codeRead('OGN 265/298', 20, 'up', bin);
      for (const t of [4100, 4300, 4500, 4700]) expect(d.handle(tick(unsure()), t).kind).toBe('idle');
      const l = lockOf(d.handle(tick(unsure('otsu')), 4900));
      expect([l?.printing.code, l?.rule]).toEqual(['OGN-265/298', '2 of 3']);
      const e = held();
      expect(twice(e, 'OGN 265/298', 4100)).toBe('OGN-265/298');
    });

    it('SCAN-026 one odd name read of another card opens no picker; a swapped-in card with a code and a name locks, and is not asked about by name first', () => {
      const d = held();
      expect(d.handle(tick(null, 'Herald of the Arcane'), 4100).kind).toBe('idle');
      expect(d.handle(tick(R, DAUGHTER), 4200)).toEqual({ kind: 'idle', status: 'same-card' });
      const e = held();
      expect(e.handle(tick(null, 'Herald of the Arcane'), 4100).kind).toBe('idle');
      expect(lockOf(e.handle(tick(codeRead('OGN 265/298', 20)), 4300))?.rule).toBe('code + name');
    });

    it('SCAN-023 a misread part of a code opens no picker while the last card is in view', () => {
      const d = held();
      for (let t = 4200; t < 12_000; t += 300) expect(d.handle(tick(t % 900 ? codeRead('SFD 203/2', 50) : R), t).kind).toBe('idle');
    });

    it('a layout change starts the count again: reads before it do not count', () => {
      const d = held();
      for (const t of [4100, 4500]) d.handle(tick(null), t);
      d.guideMoved(4600);
      for (const t of [5000, 5900, 6050]) d.handle(tick(null), t);
      expect(d.handle(tick(R, DAUGHTER), 6150)).toEqual({ kind: 'idle', status: 'same-card' });
    });
  });

  describe('SCAN-028, SCAN-021 / SPEC-020 AC 61 (H-1276): another card while the last one is in view', () => {
    const R = codeRead('OGN 265/298', 90);
    const held = () => {
      const d = decider();
      d.handle(tick(R), 0);
      d.endPauseIfDue(3000);
      expect(d.handle(tick(R, 'Herald of the Arcane'), 4000)).toEqual({ kind: 'idle', status: 'same-card' });
      return d;
    };

    it('one confident read of a nearby code between good reads locks nothing, for 20 s of such reads', () => {
      const d = held();
      for (let t = 4100, i = 0; t <= 24_000; t += 100, i++) {
        const read = i % 5 === 2 ? codeRead(['OGN 200/298', 'OGN 260/298', 'OGN * 205/298'][i % 3], 88) : R;
        expect(d.handle(tick(read), t).kind).toBe('idle');
      }
    });

    it('two sure reads of another card with a read of no code, or of the last card, between them are not "in a row"', () => {
      const d = held();
      expect(d.handle(tick(codeRead('OGN 200/298', 88)), 4100).kind).toBe('idle');
      expect(d.handle(tick(R, 'Herald of the Arcane'), 4200)).toEqual({ kind: 'idle', status: 'same-card' });
      expect(d.handle(tick(codeRead('OGN 200/298', 88)), 4300).kind).toBe('idle');
      expect(d.handle(tick(null), 4400).kind).toBe('idle');
      expect(d.handle(tick(codeRead('OGN 200/298', 88)), 4500).kind).toBe('idle');
    });

    it('swapped straight for another card, it locks on its second sure code read in a row, made with the other filter (a tick with only a name read between does not break the row)', () => {
      const d = held();
      const other = codeRead('OGN 247/298', 90);
      expect(d.handle(tick(other), 4100)).toEqual({ kind: 'idle', status: 'reading' });
      expect(d.handle({ code: undefined, names: [] }, 4150).kind).toBe('idle');
      const l = lockOf(d.handle(tick(codeRead('OGN 247/298', 90, 'up', 'otsu')), 4200));
      expect([l?.printing.code, l?.rule]).toEqual(['OGN-247/298', 'exact code']);
    });

    it('two sure reads of another card do not lock while a name read of the last 3 s named the last card and not that one; with its own name read too it locks (by code and name, H-1280); code and name still lock', () => {
      const other = codeRead('OGN 247/298', 90);
      const d = held();
      d.noteName(nameRead('Herald of the Arcane'), 4050);
      for (const t of [4100, 4200, 4300]) expect(d.handle(tick(other), t).kind).toBe('idle');
      const e = held();
      e.noteName(nameRead('Herald of the Arcane'), 4050);
      e.noteName(nameRead('Daughter of the Void'), 4060);
      expect(lockOf(e.handle(tick(other), 4100))?.printing.code).toBe('OGN-247/298');
      expect(lockOf(held().handle(tick(codeRead('OGN 247/', 30), 'Daughter of the Void'), 4100))?.rule).toBe('code + name');
    });

    it('once the last card has left, one sure read locks as before (SCAN-021)', () => {
      const d = held();
      for (let t = 4100; t <= 5000; t += 100) d.handle({ soft: true }, t);
      expect(lockOf(d.handle(tick(codeRead('OGN 247/298', 90)), 5100))?.rule).toBe('exact code');
    });
  });

  describe('SCAN-028, SCAN-025 / SPEC-020 AC 61 (H-1278, H-1280): a card swapped straight for another', () => {
    const MISTRESS = codeRead('SFD 203/221', 93);
    /** `R` locked at 0 and still in view at 4000, with its own code and name read at 4000 (evidence for 3 s). */
    const held = (r: CodeRead, name: string) => {
      const d = decider();
      d.handle(tick(r), 0);
      d.endPauseIfDue(3000);
      expect(d.handle(tick(r, name), 4000)).toEqual({ kind: 'idle', status: 'same-card' });
      return d;
    };

    it('H-1278: the reads of the new card that make the last card count as left do not lock the last card again by its own code and name from before', () => {
      const d = held(MISTRESS, 'Battle Mistress');
      const herald = codeRead('OGN 265/298', 40);
      expect(d.handle(tick(herald), 4200).kind).toBe('idle');
      expect(d.handle(tick(herald), 4600).kind).toBe('idle');
      // The third read over 0.8 s: Battle Mistress has left (SCAN-028 (b)) inside this tick; it is an Otsu read (0.3.1).
      const l = lockOf(d.handle(tick(codeRead('OGN 265/298', 40, 'up', 'otsu')), 5000));
      expect(l?.printing.code).not.toBe('SFD-203/221');
      expect([l?.printing.code, l?.rule]).toEqual(['OGN-265/298', '2 of 3']);
    });

    it('H-1278: name reads of the new card that make the last card count as left do not lock the last card again by its code and name from before', () => {
      const d = held(codeRead('OGN 147/298', 90), 'Wildclaw Shaman');
      const scorcher = () => ({ code: undefined, names: [nameRead('Blazing Scorcher')] });
      for (const t of [4200, 4600]) expect(d.handle(scorcher(), t)).toEqual({ kind: 'idle', status: 'looking' }); // a strong other name ends the hold (SCAN-151 (c))
      expect(d.handle(scorcher(), 5100).kind).toBe('idle');
      // It is asked about after 6 s without a lock (SCAN-155; at once until 0.4.0).
      for (let t = 5500; t < 10_200; t += 400) expect(d.handle(scorcher(), t).kind).toBe('idle');
      const res = d.handle(scorcher(), 10_200);
      expect(lockOf(res)).toBeNull();
      expect(pickerOf(res)?.best.name).toBe('Blazing Scorcher');
    });

    it('H-1278: a read of a frame taken before the last card left, finishing after it left, does not bring its code and name back', () => {
      const d = held(MISTRESS, 'Battle Mistress');
      // Three other cards' unsure codes over 0.8 s (no 2 of 3): Battle Mistress has left at 5000.
      for (const [t, code] of [[4200, 'OGN 265/298'], [4600, 'OGN 247/298'], [5000, 'OGN 147/298']] as const) {
        expect(lockOf(d.handle({ code: codeRead(code, 40), codes: [] }, t))).toBeNull();
      }
      // Slow reads of a frame from 4500 finish now.
      d.noteCode(MISTRESS, 5100, 4500);
      d.noteName(nameRead('Battle Mistress'), 5150, 4500);
      const res = d.handle({ code: undefined, names: [] }, 5200);
      expect(lockOf(res)).toBeNull();
      expect(pickerOf(res)).toBeNull();
    });

    it('H-1278 / AC 57: the last card shown again after it left locks again from fresh reads (x2), by code and name too', () => {
      const d = held(MISTRESS, 'Battle Mistress');
      for (let t = 4100; t <= 5000; t += 100) d.handle({ soft: true }, t);
      expect(lockOf(d.handle(tick(codeRead('SFD 203/', 30), 'Battle Mistress'), 5100))?.rule).toBe('code + name');
    });

    it('H-1280 / AC 61: a card swapped in locks by its code and name although the code and name of the last card (from the last 3 s) tie with them', () => {
      const d = held(codeRead('OGN 001/298', 90), 'Blazing Scorcher');
      const res = d.handle(tick(codeRead('OGN * 147/298', 74), 'Wildclaw Shaman'), 4100);
      expect([lockOf(res)?.printing.code, lockOf(res)?.rule]).toEqual(['OGN-147/298', 'code + name']);
      expect(pickerOf(res)).toBeNull();
    });

    it('H-1280 / AC 61: a shaking card swapped in, its sure reads with misreads between, locks by code and name with no picker and the last card never again', () => {
      const d = held(codeRead('OGN 001/298', 90), 'Blazing Scorcher');
      const shaman = codeRead('OGN * 147/298', 61);
      const seq: [CodeRead | null, string[]][] = [
        [shaman, []],
        [codeRead('DGN 47/298', 59), []],
        [shaman, []],
        [codeRead('OGN 14', 30), ['Wildclaw Shaman']],
      ];
      let locked: string | undefined;
      for (const [i, [r, names]] of seq.entries()) {
        const res = d.handle(tick(r, ...names), 4100 + i * 250);
        expect(pickerOf(res)).toBeNull();
        locked ??= lockOf(res)?.printing.code;
      }
      expect(locked).toBe('OGN-147/298');
    });
  });

  describe('SCAN-028, SCAN-021 / SPEC-020 AC 61 (H-1279): "2 code reads in a row" counts every code read', () => {
    it('H-1279: a sure read of the last card (noted only, not the read the tick decides on) between two sure misreads of another card breaks the row: no lock', () => {
      const d = decider();
      const R = codeRead('OGN 265/298', 94);
      d.handle(tick(R), 0);
      d.endPauseIfDue(3000);
      expect(d.handle(tick(R, 'Herald of the Arcane'), 7000)).toEqual({ kind: 'idle', status: 'same-card' });
      expect(d.handle(tick(codeRead('OGN 200/298', 81)), 7266).kind).toBe('idle');
      d.noteCode(R, 7285);
      const res = d.handle(tick(codeRead('OGN 200/298', 83)), 7345);
      expect(lockOf(res)).toBeNull();
      // Two sure reads with nothing between, one per filter, still lock (the swap case).
      expect(lockOf(d.handle(tick(codeRead('OGN 200/298', 83, 'up', 'otsu')), 7400))?.printing.code).toBe('OGN-200/298');
    });

    it('H-1279: an unsure code read noted between two sure reads of another card breaks the row too', () => {
      const d = decider();
      const R = codeRead('OGN 265/298', 94);
      d.handle(tick(R), 0);
      d.endPauseIfDue(3000);
      d.handle(tick(R), 7000);
      d.handle(tick(codeRead('OGN 200/298', 81)), 7266);
      d.noteCode(codeRead('OGN 265/298', 20), 7285);
      expect(lockOf(d.handle(tick(codeRead('OGN 200/298', 83)), 7345))).toBeNull();
    });
  });

  describe('SCAN-028, SCAN-053 / SPEC-020 AC 59 (H-1273): a skipped card stays quiet until it has left', () => {
    const JINX = 'Jinx\nDEMOLITIONIST';
    const skipped = () => {
      const d = decider();
      d.handle(tick(null), 0);
      d.chosen(pickerOf(d.handle(tick(null, JINX), 6000))!, null, 7000);
      d.endPauseIfDue(10_500);
      return d;
    };

    it('a name-only card: no picker for 30 s of no code and its name, nor is it added by any of its printings', () => {
      const d = skipped();
      for (let t = 10_600; t < 41_000; t += 200) expect(d.handle(t % 600 ? tick(null) : tick(null, JINX), t).kind).toBe('idle');
      for (const c of ['OGN 030/298', 'OGN 030a/298']) expect(d.handle(tick(codeRead(c, 95)), 41_100)).toEqual({ kind: 'idle', status: 'same-card' });
    });

    it('taken away and shown again it is asked about; another card found by name is asked about after 6 s without a lock (SCAN-155)', () => {
      const d = skipped();
      for (let t = 11_000; t <= 12_000; t += 200) d.handle({ soft: true }, t);
      d.handle(tick(null), 12_100);
      expect(d.handle(tick(null, JINX), 18_000).kind).toBe('idle');
      expect(pickerOf(d.handle(tick(null, JINX), 18_100))?.best.name).toBe('Jinx, Demolitionist');
      const e = skipped();
      for (let t = 10_600; t < 16_500; t += 400) expect(e.handle(tick(null, 'Herald of the Arcane'), t).kind).toBe('idle');
      expect(pickerOf(e.handle(tick(null, 'Herald of the Arcane'), 16_500))?.best.name).toBe('Viktor, Herald of the Arcane');
    });

    it('SCAN-156, SCAN-158 neither missing codes nor unsure codes of another card let it be asked about again: only an empty table or another card added does', () => {
      const d = skipped();
      for (let t = 11_000; t <= 18_000; t += 300) d.handle(tick(null), t);
      expect(pickerOf(d.handle(tick(null, JINX), 18_100))).toBeNull();
      for (const t of [24_000, 24_400, 24_800]) d.handle(tick(codeRead('OGN 247/298', 20)), t); //
      expect(d.handle(tick(null, JINX), 24_900)).toEqual({ kind: 'idle', status: 'same-card' });
    });

    it('the guess skipped after a name check: neither it nor the card its name looked like is asked about', () => {
      const d = decider();
      d.handle(tick(farRead()), 0);
      const l = lockOf(d.handle(tick(farRead(75, 'otsu')), 100))!;
      d.chosen(d.checkName(l, nameRead('Herald of the Arcane'))!, null, 1000);
      d.endPauseIfDue(4500);
      for (let t = 4600; t < 15_000; t += 200) expect(d.handle(t % 600 ? tick(farRead()) : tick(null, 'Herald of the Arcane'), t).kind).toBe('idle');
    });
  });

  it('SCAN-031 the orientation that last locked is read first', () => {
    const d = decider();
    expect(d.preferredOrientation()).toBe('up');
    const l = lockOf(d.handle(tick(codeRead('OGN 275/298', 95, 'cw')), 0));
    expect(l?.printing.code).toBe('OGN-275/298');
    expect(l?.orient).toBe('cw');
    expect(d.preferredOrientation()).toBe('cw');
  });

  it('SCAN-031 a turned read must match a landscape printing (an upright read of a Battlefield code is no match)', () => {
    expect(codeRead('OGN 275/298', 95, 'up').snap.printing).toBeNull();
    expect(codeRead('OGN 275/298', 95, 'ccw').snap.printing?.landscape).toBe(true);
    expect(codeRead('OGN 247/298', 95, 'cw').snap.printing).toBeNull();
  });
});

describe('SPEC-020 the picker (SCAN-051, SCAN-053)', () => {
  const printingsOf = (k: string) => realScan().scan.printingsOf(k);

  it('SCAN-051 every printing of the guess\'s card first, then the other groups, each printing once, at most 9 besides the guess', () => {
    const best = printing('OGN-030a/298');
    const all = realScan().scan.printings;
    const out = optionList(best, [all.slice(0, 30), all.slice(0, 30)], printingsOf);
    expect(out.length).toBe(9);
    expect(new Set(out.map((p) => p.printingId)).size).toBe(9);
    expect(out.map((p) => p.printingId)).not.toContain(best.printingId);
    const own = printingsOf(best.cardKey).filter((p) => p.printingId !== best.printingId);
    expect(out.slice(0, own.length)).toEqual(own);
    expect(SCAN_TUNING.pickerMaxOptions).toBe(9);
  });

  it('SCAN-051 confirm options: other cards whose name matched at 0.6 or more, then the near codes', () => {
    const best = printing('OGN-030a/298');
    const out = confirmOptions(best, [{ printing: printing('OGN-247/298') }], nameRead('Herald of the Arcane').matches, printingsOf);
    const codes = out.map((p) => p.code);
    expect(codes).toContain('OGN-265/298');
    expect(codes.indexOf('OGN-265/298')).toBeLessThan(codes.indexOf('OGN-247/298'));
  });

  const confirm = (): PickerRequest => ({ mode: 'confirm', best: printing('OGN-030a/298'), options: [printing('OGN-265/298')], reason: '' });
  const named = (): PickerRequest => ({ mode: 'name', best: printing('OGN-030/298'), options: [printing('OGN-030a/298')], reason: '' });

  it('AC 11 / SCAN-053 (a) choosing OGN-265/298: the Jinx line reads one fewer, OGN-265/298 x1 is added, no second chime', () => {
    const list = addScanned(addScanned([], printing('OGN-030a/298')), printing('OGN-030a/298'));
    const out = applyPickerChoice(list, confirm(), printing('OGN-265/298'));
    expect(out.list.find((l) => l.printingId === 'OGN-030a/298')?.count).toBe(1);
    expect(out.list.find((l) => l.printingId === 'OGN-265/298')?.count).toBe(1);
    expect(out.signal).toBe(false);
    expect(out.shown?.code).toBe('OGN-265/298');
  });

  it('AC 11 / SCAN-053 (a) Skip: the guess leaves the list one copy and nothing else is added', () => {
    const list = addScanned([], printing('OGN-030a/298'));
    const out = applyPickerChoice(list, confirm(), null);
    expect(out.list).toEqual([]);
    expect(out.signal).toBe(false);
  });

  it('SCAN-053 (a) choosing the guess itself adds nothing (the copy is not added twice)', () => {
    const list = addScanned([], printing('OGN-030a/298'));
    expect(applyPickerChoice(list, confirm(), printing('OGN-030a/298')).list).toEqual(list);
  });

  it('AC 169 / H-1577 / SCAN-053 (a) the lock found the guess at 99 and added nothing: Skip leaves x99, the guess keeps x99, another card adds one and takes none back', () => {
    const list = [{ printingId: 'OGN-030a/298', cardKey: 'jinx demolitionist', count: 99 }];
    expect(applyPickerChoice(list, confirm(), null, false).list).toEqual(list);
    expect(applyPickerChoice(list, confirm(), printing('OGN-030a/298'), false).list).toEqual(list);
    const other = applyPickerChoice(list, confirm(), printing('OGN-265/298'), false);
    expect(other.list.map((l) => [l.printingId, l.count])).toEqual([['OGN-265/298', 1], ['OGN-030a/298', 99]]);
  });

  it('SCAN-053 (b) / SCAN-043 a choice after a name-only picker adds one copy with one buzz and chime; Skip adds nothing and plays nothing', () => {
    const out = applyPickerChoice([], named(), printing('OGN-030a/298'));
    expect(out.list).toEqual([{ printingId: 'OGN-030a/298', cardKey: 'jinx demolitionist', count: 1 }]);
    expect(out.signal).toBe(true);
    const skip = applyPickerChoice([], named(), null);
    expect(skip.list).toEqual([]);
    expect(skip.signal).toBe(false);
  });
});
