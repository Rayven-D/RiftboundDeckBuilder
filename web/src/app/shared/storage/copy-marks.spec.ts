/**
 * `@shared/marks` (SPEC-003 0.28.1 IMP-083, H-1168): the foil and promo mark counts per copy key. RJ 2026-12-10: foil
 * and promo are tracked, nothing displays them; the counts, the removal order and the clamp are *default, proposed*.
 */
import {
  addMarks,
  applyMarksDelta,
  clampMarks,
  cleanMarks,
  dropMarksOf,
  markOf,
  marksDelta,
  takeMarks,
  readCardMarks,
  readMarks,
  readPlaceMarks,
} from '@shared/marks';

const P = 'OGN-007a/298';

describe('IMP-083 foil and promo marks per copy key', () => {
  it('IMP-083 (d): -Foil → f, a promo word → p, both → fp, neither → no mark', () => {
    expect([markOf(true, false), markOf(false, true), markOf(true, true), markOf(false, false)]).toEqual(['f', 'p', 'fp', null]);
  });

  it('IMP-083 (b): a count of 0, an empty entry and an empty map are left out', () => {
    expect(cleanMarks({ [P]: { f: 0, p: 2 }, u: {} })).toStrictEqual({ [P]: { p: 2 } });
    expect(cleanMarks({ u: { f: 0 } })).toBeUndefined();
  });

  it('IMP-083 (e), (f): marks add per copy key and per kind', () => {
    expect(addMarks({ [P]: { f: 1 } }, { [P]: { f: 1, fp: 1 }, u: { p: 1 } })).toStrictEqual({ [P]: { f: 2, fp: 1 }, u: { p: 1 } });
    expect(addMarks(undefined, undefined)).toBeUndefined();
  });

  it('IMP-083 (g): removals take unmarked copies first, then foil only, promo only, foil and promo', () => {
    // 3 unassigned Gust: 1 unmarked, 1 promo, 1 foil promo; 2 leave → the unmarked one, then the promo one.
    expect(takeMarks({ u: { p: 1, fp: 1 } }, 'u', 3, 2)).toStrictEqual({ marks: { u: { fp: 1 } }, taken: { p: 1 } });
    // 3 of OGN-007a, 1 foil; 2 leave → both unmarked ones; the foil copy stays.
    expect(takeMarks({ [P]: { f: 1 } }, P, 3, 2)).toStrictEqual({ marks: { [P]: { f: 1 } }, taken: {} });
    // f, then p, then fp.
    expect(takeMarks({ u: { f: 1, p: 1, fp: 1 } }, 'u', 3, 2)).toStrictEqual({ marks: { u: { fp: 1 } }, taken: { f: 1, p: 1 } });
  });

  it('IMP-083 (g): a copy key left with no copy loses its whole entry; other keys are kept', () => {
    expect(takeMarks({ [P]: { f: 1 }, u: { p: 1 } }, P, 1, 1)).toStrictEqual({ marks: { u: { p: 1 } }, taken: { f: 1 } });
  });

  it('SPEC-007 COLL-120 (h): the SAMPLE drop removes the dropped printing\'s whole marks entry, whatever its marks', () => {
    expect(dropMarksOf({ [P]: { f: 1, fp: 2 }, u: { p: 1 } }, P)).toStrictEqual({ u: { p: 1 } });
    expect(dropMarksOf({ [P]: { f: 1 } }, P)).toBeUndefined();
  });

  it('TRADE-106 / IMP-083 (b): the clamp lowers f, then p, then fp until f + p + fp fits; a key with no copy goes', () => {
    const owned = new Map([[P, 2]]);
    expect(clampMarks({ [P]: { f: 1, p: 1, fp: 2 }, u: { f: 1 } }, owned)).toStrictEqual({ [P]: { fp: 2 } });
    expect(clampMarks({ [P]: { f: 1 } }, owned)).toStrictEqual({ [P]: { f: 1 } });
  });

  it('TRADE-104 / TRADE-106: the signed delta, and adding it back', () => {
    const d = marksDelta({ [P]: { f: 2 } }, { [P]: { f: 1 } });
    expect(d).toStrictEqual({ [P]: { f: -1 } });
    expect(applyMarksDelta({ [P]: { f: 2 } }, d)).toStrictEqual({ [P]: { f: 1 } });
    expect(applyMarksDelta({ [P]: { f: 1 } }, d)).toBeUndefined();
    expect(marksDelta(undefined, undefined)).toBeUndefined();
  });

  it('SYNC-190 (a): an entry that can\'t be true is ignored whole, never lowered; the others stay', () => {
    const p = { [P]: 3 };
    const none = { marks: undefined, ignored: true };
    expect(readCardMarks(undefined, 3, p)).toEqual({ marks: undefined, ignored: false });
    expect(readCardMarks({ [P]: { f: 1 } }, 3, p)).toEqual({ marks: { [P]: { f: 1 } }, ignored: false });
    expect(readCardMarks({ u: { p: 1 } }, 4, p)).toEqual({ marks: { u: { p: 1 } }, ignored: false });
    expect(readCardMarks({ [P]: { f: 2, fp: 2 } }, 3, p)).toEqual(none); // sum above the count: not lowered to 3
    expect(readCardMarks({ u: { p: 1 } }, 3, p)).toEqual(none); // no unassigned copy
    expect(readCardMarks({ 'OGN-007/298': { f: 1 } }, 3, p)).toEqual(none); // not a key of p
    for (const bad of [{ x: 1 }, { f: 1, x: 1 }, { f: 0 }, { f: -1 }, { f: 1.5 }, { f: '1' }, {}, null, [1], 'f']) {
      expect(readCardMarks({ [P]: bad }, 3, p)).toEqual(none);
    }
    expect(readCardMarks({ [P]: { f: 10000 } }, 10000, { [P]: 10000 })).toEqual(none);
    expect(readCardMarks({ u: { p: 1 } }, 0, {})).toEqual(none); // a tombstone has no marks
    expect(readCardMarks({ [P]: { f: 4 }, u: { p: 1 } }, 4, p)).toEqual({ marks: { u: { p: 1 } }, ignored: true });
  });

  it('SYNC-190: marks that are no map, or an empty one, are ignored entirely; a name like a built-in property is no copy key', () => {
    for (const bad of [null, 5, 'f', [], {}]) {
      expect(readMarks(bad, { [P]: 3 })).toEqual({ marks: undefined, ignored: true });
      expect(readPlaceMarks(bad, { gust: { [P]: 3 } })).toEqual({ marks: undefined, ignored: true });
    }
    expect(readMarks({ constructor: { f: 1 } }, { [P]: 3 })).toEqual({ marks: undefined, ignored: true });
  });

  it('SYNC-190 (a): place marks (a deck\'s copyMarks, a folder\'s marks) are read per card and copy key', () => {
    const copies = { gust: { [P]: 1, u: 2 } };
    expect(readPlaceMarks({ gust: { [P]: { f: 3 }, u: { p: 2 } }, jinx: { u: { f: 1 } } }, copies)).toEqual({
      marks: { gust: { u: { p: 2 } } },
      ignored: true,
    });
    expect(readPlaceMarks({ gust: { u: { f: 1 } } }, copies)).toEqual({ marks: { gust: { u: { f: 1 } } }, ignored: false });
    expect(readPlaceMarks({ gust: { u: { f: 1 } } }, undefined)).toEqual({ marks: undefined, ignored: true });
    expect(readPlaceMarks(undefined, copies)).toEqual({ marks: undefined, ignored: false });
  });
});
