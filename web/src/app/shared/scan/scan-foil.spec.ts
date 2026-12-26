/**
 * SPEC-020 0.7.0 SCAN-160 (d), SCAN-161, SCAN-162, SCAN-163 (a), (b), ACs 172, 175, 176 (H-1641; RJ Q63, Q64: a Foil box,
 * foil cards their own rows with the FOIL chip; the rest *default, proposed*, Open question 49), and SPEC-003 0.39
 * IMP-084 (c), AC 81 (a scan's foil count is added as marks). Pure list rules; the screen is in the e2e set.
 * Example data: Wielder of Water `OGN-055/298` (base, Normal and Foil), Jinx `OGN-030a/298` (alt-art, Foil only).
 */
import { fixtureF1 } from '../import/testing/fixture-f1';
import { listToImport } from '../import/add-list';
import type { CollectionCatalogView } from '../../core/decks/types';
import {
  addScanned,
  applyPickerChoice,
  changePrinting,
  keyFoil,
  keyOfLine,
  keyPrinting,
  moveMark,
  parseScanList,
  printingListed,
  removeOneOf,
  removeRow,
  restoreLine,
  rowCount,
  rowKey,
  serializeScanList,
  stepDown,
  stepUp,
  swapOne,
  type RowKey,
  type ScanList,
} from './scan-list';
import { markAdded, stripPrinting } from './scan-strip';
import { SCAN_TEXT } from './scan-text';
import { ScanDecider, type PickerRequest } from './scan-decider';
import type { ScanPrinting } from './scan-catalog';
import { nameRead, codeRead, printing, realScan } from './testing/scan-fixtures';
import { screenRules } from './testing/scan-screen-rules';

const W = { printingId: 'OGN-055/298', cardKey: 'wielder of water' };
const J = { printingId: 'OGN-030a/298', cardKey: 'jinx, demolitionist' };
const WF = rowKey(W.printingId, true);

describe('SPEC-020 0.7.0 SCAN-161 (a): rows per printing and kind (H-1641; RJ Q64)', () => {
  it('SCAN-161 (a): a row key is the printing id for the unmarked row, <id>~f for the foil row', () => {
    expect(rowKey(W.printingId, false)).toBe('OGN-055/298');
    expect(WF).toBe('OGN-055/298~f');
    expect(keyFoil(WF)).toBe(true);
    expect(keyPrinting(WF)).toBe(W.printingId);
    expect(keyOfLine({ printingId: W.printingId, foil: true })).toBe(WF);
  });

  it('SCAN-161 (d) / AC 172: every scan adds an unmarked copy; a printing with both kinds is two rows; the total counts every copy, cards by card', () => {
    let list: ScanList = addScanned([], W);
    expect(list).toEqual([{ ...W, count: 1 }]);
    list = moveMark(list, W.printingId, 'foil') as ScanList; // AC 172: checking makes the one row the foil row
    expect(list).toEqual([{ ...W, count: 1, foil: true }]);
    list = addScanned(list, W); // "Scan anyway": an unmarked copy, a second row on top
    expect(list).toEqual([{ ...W, count: 1 }, { ...W, count: 1, foil: true }]);
    expect(rowCount(list, W.printingId)).toBe(1);
    expect(rowCount(list, WF)).toBe(1);
    expect(printingListed(list, W.printingId)).toBe(true); // SCAN-162 (e): "same card" compares printings
    // SCAN-161 (b): "2 copies of 1 card".
    expect(SCAN_TEXT.totals(2, 1)).toBe('2 copies of 1 card');
  });

  it('SCAN-160 (d) / AC 172: unchecking moves the one copy back; the row it leaves goes at 0', () => {
    const foil = moveMark(addScanned([], W), W.printingId, 'foil') as ScanList;
    expect(moveMark(foil, WF, 'foil')).toEqual([{ ...W, count: 1 }]);
  });

  it('SCAN-161 (b): a copy moved to foil makes the foil row the newest (top) when it is new, else only raises its count', () => {
    let list: ScanList = [{ ...J, count: 1 }, { ...W, count: 3 }];
    list = moveMark(list, W.printingId, 'foil') as ScanList;
    expect(list).toEqual([{ ...W, count: 1, foil: true }, { ...J, count: 1 }, { ...W, count: 2 }]);
    list = moveMark(list, W.printingId, 'foil') as ScanList;
    expect(list).toEqual([{ ...W, count: 2, foil: true }, { ...J, count: 1 }, { ...W, count: 1 }]);
  });

  it('SCAN-161 (b): − and + act on their own row (1 to 99); Remove removes that row only', () => {
    const list: ScanList = [{ ...W, count: 2 }, { ...W, count: 1, foil: true }];
    expect(stepUp(list, WF)).toEqual([{ ...W, count: 2 }, { ...W, count: 2, foil: true }]);
    expect(stepDown(list, W.printingId)).toEqual([{ ...W, count: 1 }, { ...W, count: 1, foil: true }]);
    expect(stepDown(list, WF)).toEqual(list); // never below 1
    expect(removeRow(list, WF)).toEqual([{ ...W, count: 2 }]);
  });

  it('SCAN-117 (b), SCAN-161 (c): the strip shows the newest row on the list; the tab moves it to the row the copy went to', () => {
    let list: ScanList = addScanned([], W);
    let order = markAdded([], W.printingId);
    expect(stripPrinting(order, list)).toBe(W.printingId);
    list = moveMark(list, W.printingId, 'foil') as ScanList;
    order = markAdded(order, WF);
    expect(stripPrinting(order, list)).toBe(WF);
  });
});

describe('SPEC-020 0.7.0 SCAN-162: the tab with the other list actions (H-1641)', () => {
  it('SCAN-162 (a) / AC 175: "None of these" on the foil row removes one copy of that row; the unmarked row stays ×2', () => {
    const list: ScanList = [{ ...W, count: 1, foil: true }, { ...W, count: 2 }];
    const next = removeOneOf(list, WF);
    expect(next).toEqual([{ ...W, count: 2 }]);
    expect(stripPrinting([W.printingId, WF], next)).toBe(W.printingId); // the strip falls back to the unmarked row
  });

  it('SCAN-162 (b) / AC 175: a swap keeps the kind, except to a printing with no non-foil version (the foil mark is dropped); the total never changes', () => {
    const list: ScanList = [{ ...W, count: 1, foil: true }, { ...W, count: 2 }];
    expect(swapOne(list, WF, J, false)).toEqual([{ ...J, count: 1 }, { ...W, count: 2 }]);
    const base = { printingId: 'OGN-056/298', cardKey: 'x' };
    expect(swapOne(list, WF, base)).toEqual([{ ...base, count: 1, foil: true }, { ...W, count: 2 }]);
  });

  it('SCAN-162 (c): Undo of a Remove puts the row back with its kind and count', () => {
    const list: ScanList = [{ ...W, count: 2 }, { ...W, count: 3, foil: true }];
    expect(restoreLine(removeRow(list, WF), { ...W, count: 3, foil: true }, 1)).toEqual(list);
    // A row of that kind came back meanwhile: the count joins it (at most 99).
    expect(restoreLine([{ ...W, count: 1, foil: true }], { ...W, count: 3, foil: true }, 0)).toEqual([{ ...W, count: 4, foil: true }]);
  });

  it('SCAN-162 (f) / AC 175: checking when the foil row is at 99 is refused, and so is unchecking when the unmarked row is at 99', () => {
    expect(moveMark([{ ...W, count: 2 }, { ...W, count: 99, foil: true }], W.printingId, 'foil')).toBe('full');
    expect(moveMark([{ ...W, count: 99 }, { ...W, count: 1, foil: true }], WF, 'foil')).toBe('full');
    expect(SCAN_TEXT.foilOn('Wielder of Water', 'OGN-055/298', 1)).toBe('Foil. Wielder of Water, OGN-055/298, now 1 foil.');
  });

  it('SCAN-161 (e): Change printing keeps the row\'s kind; a foil row moved to a printing with no non-foil version becomes unmarked there', () => {
    const base = { printingId: 'OGN-056/298', cardKey: 'wielder of water' };
    const list: ScanList = [{ ...W, count: 2, foil: true }];
    expect(changePrinting(list, WF, base)).toEqual([{ ...base, count: 2, foil: true }]);
    expect(changePrinting(list, WF, J, false)).toEqual([{ ...J, count: 2 }]);
    // Merged into that printing's row of the same kind.
    expect(changePrinting([...list, { ...base, count: 1, foil: true }], WF, base)).toEqual([{ ...base, count: 3, foil: true }]);
  });

  it('SCAN-053 (a) (H-2101): the picker\'s Skip of a confirm removes one copy of the row it is told, and of no other row of the guess', () => {
    const request = { mode: 'confirm', best: { ...W } as unknown as ScanPrinting } as unknown as PickerRequest;
    const both: ScanList = [{ ...W, count: 1, foil: true }, { ...W, count: 1 }];
    expect(applyPickerChoice(both, request, null, WF).list).toEqual([{ ...W, count: 1 }]);
    expect(applyPickerChoice(both, request, null).list).toEqual([{ ...W, count: 1, foil: true }]);
    expect(applyPickerChoice(both, request, null, null).list).toEqual(both);
    expect(applyPickerChoice([{ ...W, count: 1 }], request, null, WF).list).toEqual([{ ...W, count: 1 }]); // that row is gone
  });
});

describe('SPEC-020 SCAN-053 (a), SCAN-162 (a), SCAN-175 (e): the name check asks about a card marked meanwhile (H-2101)', () => {
  const [P, O] = [printing('OGN-055/298'), printing('OGN-030/298')];
  interface Marks {
    foil?: true;
    promo?: true;
  }
  const row = (p: ScanPrinting, count: number, marks: Marks = {}) => ({ printingId: p.printingId, cardKey: p.cardKey, count, ...marks });
  const [F, PR, FP] = [rowKey(P.printingId, true), rowKey(P.printingId, false, true), rowKey(P.printingId, true, true)];
  type Screen = ReturnType<typeof screenRules>;

  /** `P` scanned onto `before`; `meanwhile` while its name check runs, which then reads another card's name and asks. */
  const asked = (before: ScanList, meanwhile: (s: Screen) => void) => {
    const d = new ScanDecider((k) => realScan().scan.printingsOf(k));
    d.start();
    const r = d.handle({ code: codeRead('OGN 055/298', 90) }, 1000);
    if (r.kind !== 'lock') throw new Error(r.kind);
    const s = screenRules(d, before);
    s.lock(r.lock);
    meanwhile(s);
    const reads = [nameRead('Herald of the Arcane')];
    const request = d.checkName(r.lock, reads);
    if (request?.mode !== 'confirm') throw new Error('nothing asked');
    s.nameChecked(r.lock, true, reads);
    return { s, answer: (choice: ScanPrinting | null) => (s.pick(request, choice), s.list()) };
  };
  const ticks = (...marks: ('foil' | 'promo')[]) => (s: Screen) => marks.forEach((m) => s.tick(m));
  const cases: [string, ('foil' | 'promo')[], RowKey, Marks][] = [
    ['Foil', ['foil'], F, { foil: true }],
    ['Promo', ['promo'], PR, { promo: true }],
    ['Foil and Promo', ['foil', 'promo'], FP, { foil: true, promo: true }],
    ['Foil ticked and unticked', ['foil', 'foil'], P.printingId, {}],
  ];

  for (const [what, marks, key, kind] of cases) {
    it(`AC 258 / SCAN-053 (a), SCAN-175 (e) ${what}: Skip and another card take the copy the scan added, an older unmarked one stays; the other card comes unmarked`, () => {
      const skip = asked([row(P, 1)], ticks(...marks));
      expect(skip.s.strip()?.key).toBe(key);
      expect(skip.answer(null)).toEqual([row(P, 1)]);
      expect(skip.s.strip()?.key).toBe(P.printingId);
      const other = asked([row(P, 1)], ticks(...marks));
      expect(other.answer(O)).toEqual([row(O, 1), row(P, 1)]);
      expect(other.s.strip()?.key).toBe(O.printingId);
      expect(asked([], ticks(...marks)).answer(null)).toEqual([]);
    });

    it(`SCAN-053 (a), SCAN-161 (c) ${what}: the card itself chosen: the list, the strip, its boxes and the timer bar stay on that copy's row, its count is said, and the next tick changes that copy`, () => {
      for (const older of [0, 2]) {
        const { s, answer } = asked(older ? [row(P, older)] : [], ticks(...marks));
        const list = s.list();
        const count = rowCount(list, key);
        expect(count).toBe(kind.foil || kind.promo ? 1 : older + 1);
        expect(answer(P)).toEqual(list);
        expect(s.strip()).toMatchObject({ key, foil: !!kind.foil, promo: !!kind.promo, count });
        expect(s.barRow()).toBe(key);
        expect(s.announcement()).toContain(`Now ${count}.`);
        s.tick('promo');
        const next = rowKey(P.printingId, !!kind.foil, !kind.promo);
        expect(s.strip()?.key).toBe(next);
        expect(s.list()).toEqual(moveMark(list, key, 'promo'));
      }
    });
  }

  it('SCAN-053 (a) its row was lowered in the list meanwhile: Skip takes one copy of that row, and none of another', () => {
    const { s, answer } = asked([row(P, 2, { foil: true }), row(P, 1)], (x) => (x.tick('foil'), x.fewer(F)));
    expect(s.list()).toEqual([row(P, 2, { foil: true }), row(P, 1)]);
    expect(answer(null)).toEqual([row(P, 1, { foil: true }), row(P, 1)]);
  });

  it('AC 258 / SCAN-053 (a) its row was removed meanwhile: Skip and another card take nothing, also when the older copy was marked since; the card itself is added again', () => {
    const removed = (s: Screen) => (s.tick('foil'), s.removeRow(F));
    expect(asked([row(P, 1)], removed).answer(null)).toEqual([row(P, 1)]);
    expect(asked([row(P, 1)], removed).answer(O)).toEqual([row(O, 1), row(P, 1)]);
    expect(asked([row(P, 1)], (s) => (removed(s), s.tick('foil'))).answer(null)).toEqual([row(P, 1, { foil: true })]);
    expect(asked([], removed).answer(null)).toEqual([]);
    const { s, answer } = asked([], removed);
    expect(answer(P)).toEqual([row(P, 1)]);
    expect(s.announcement()).toContain('Now 1.');
  });

  it('SCAN-053 (a), SCAN-162 (c) its row was removed and put back with Undo: Skip takes that copy', () => {
    const { s, answer } = asked([row(P, 1)], (x) => (x.tick('foil'), x.removeRow(F), x.undo()));
    expect(s.list()).toEqual([row(P, 1, { foil: true }), row(P, 1)]);
    expect(answer(null)).toEqual([row(P, 1)]);
  });
});

describe('SPEC-020 0.7.0 SCAN-163 (a), (b) / AC 176; SPEC-003 0.39 IMP-084 (c) / AC 81: kept list and commit (H-1641)', () => {
  it('SCAN-163 (a) / AC 176: the kept list keeps each printing\'s foil count (codes and counts only) and both rows return with their kinds', () => {
    const list: ScanList = [{ ...W, count: 1 }, { ...W, count: 1, foil: true }];
    const raw = serializeScanList(list);
    expect(JSON.parse(raw)).toEqual({ v: 1, lines: [{ p: W.printingId, n: 1 }, { p: W.printingId, n: 1, f: 1 }] });
    expect(parseScanList(raw, () => ({ cardKey: W.cardKey }))).toEqual(list);
    // A kept list from before v0.7.0 reads as before; a doubled row is dropped.
    expect(parseScanList(JSON.stringify({ v: 1, lines: [{ p: W.printingId, n: 2 }, { p: W.printingId, n: 1 }] }), () => ({ cardKey: W.cardKey }))).toEqual([{ ...W, count: 2 }]);
  });

  it('SCAN-163 (b) / AC 81: Add hands the foil count to the import: byPrinting x2, marks f 1, promo never set', () => {
    const f1 = fixtureF1();
    const p = Object.values(f1.printings).find((x) => x.variant.kind === 'base')!;
    const catalog: CollectionCatalogView = f1;
    const line = { printingId: p.printingId, cardKey: p.cardKey };
    const resolved = listToImport([{ ...line, count: 1 }, { ...line, count: 1, foil: true }], catalog);
    expect(resolved.cards[p.cardKey]).toEqual({ quantity: 2, byPrinting: { [p.printingId]: 2 }, marks: { [p.printingId]: { f: 1 } } });
    expect(resolved.copies).toBe(2);
    expect(resolved.cardCount).toBe(1);
    // An unmarked line (f 0) is unmarked as before.
    expect(listToImport([{ ...line, count: 2 }], catalog).cards[p.cardKey]).toEqual({ quantity: 2, byPrinting: { [p.printingId]: 2 } });
  });
});

describe('SPEC-020 0.7.0 SCAN-160 (f), SCAN-161 (a), (c), SCAN-165 (b): the strings (H-1641)', () => {
  it('SCAN-160 (f), SCAN-165 (b): the label, the description and the announcements', () => {
    expect(SCAN_TEXT.foilTab).toBe('Foil');
    expect(SCAN_TEXT.foilDescribe('Wielder of Water', 'OGN-055/298')).toBe('Mark Wielder of Water, OGN-055/298 as foil');
    expect(SCAN_TEXT.foilOff('Wielder of Water', 'OGN-055/298', 1)).toBe('Not foil. Wielder of Water, OGN-055/298, now 1.');
    expect(SCAN_TEXT.addedAnnounce('Wielder of Water', 'OGN-055/298', 1) + SCAN_TEXT.boxesAvailable(true, false)).toBe('Added Wielder of Water, OGN-055/298. Now 1. Foil box available.');
  });

  it('SCAN-161 (a), (c): a foil row\'s control names and "Not right?" end ", foil"', () => {
    const n = `Wielder of Water${SCAN_TEXT.markSuffix('f')}`;
    expect([SCAN_TEXT.changeOf(n), SCAN_TEXT.oneFewer(n), SCAN_TEXT.oneMore(n), SCAN_TEXT.remove(n)]).toEqual([
      'Change printing of Wielder of Water, foil',
      'One fewer Wielder of Water, foil',
      'One more Wielder of Water, foil',
      'Remove Wielder of Water, foil',
    ]);
    expect(SCAN_TEXT.notRightName('Wielder of Water', `OGN-055/298${SCAN_TEXT.markSuffix('f')}`)).toBe('Not right? Wielder of Water, OGN-055/298, foil');
  });
});
