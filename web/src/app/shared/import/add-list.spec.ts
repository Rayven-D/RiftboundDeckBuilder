import { describe, expect, it } from 'vitest';
import { catalogOf, fixtureCard } from '../search/search-fixtures';
import { addToCollection } from './collection-commit';
import {
  ADD_LIST_MAX,
  ADD_LIST_TEXT,
  type AddList,
  addOne,
  atLimit,
  listCount,
  listToImport,
  listTotals,
  listTotalsText,
  preparedFromList,
  printingLabel,
  removeLine,
  removeOne,
} from './add-list';

// SPEC-014 AC 23's cards (fixture names; attributes invented): Ion Arc OGN-012, Kai'Sa, Survivor OGN-007 and OGN-007a
// (Alt Art), Gust.
const ION = fixtureCard('Ion Arc', {}, [{ set: 'OGN', number: '012' }]);
const KAISA = fixtureCard("Kai'Sa, Survivor", {}, [
  { set: 'OGN', number: '007', variant: 'base' },
  { set: 'OGN', number: '007a', variant: 'alt-art' },
]);
const GUST = fixtureCard('Gust', {}, [{ set: 'OGN', number: '020' }]);
const catalog = catalogOf([ION, KAISA, GUST]);
const ion = ION.printings[0];
const [kaiBase, kaiAlt] = KAISA.printings;
const gust = GUST.printings[0];

const build = (...taps: { printingId: string; cardKey: string }[]): AddList => taps.reduce<AddList>((l, p) => addOne(l, p), []);

describe('H-1106 the add search list (SPEC-014 SEARCH-065 (d)-(f), SPEC-003 IMP-082 (c), (d))', () => {
  it('SEARCH-065 (d) / SPEC-014 AC 23d: "Add 1" creates the printing\'s line at 1 and adds 1 per tap; another printing is its own line', () => {
    let list = addOne([], ion);
    expect(list).toEqual([{ printingId: ion.printingId, cardKey: ion.cardKey, count: 1 }]);
    list = addOne(addOne(list, ion), ion);
    expect(listCount(list, ion.printingId)).toBe(3);
    list = addOne(list, kaiAlt);
    expect(list.map((l) => [l.printingId, l.count])).toEqual([
      [ion.printingId, 3],
      [kaiAlt.printingId, 1],
    ]);
    expect(listCount(list, kaiBase.printingId)).toBe(0);
  });

  it('SEARCH-065 (d) / SPEC-014 AC 23d: "Remove 1" lowers by 1; a line at 0 leaves the list; no line, no change', () => {
    const list = build(ion, ion, kaiAlt);
    expect(listCount(removeOne(list, ion.printingId), ion.printingId)).toBe(1);
    expect(removeOne(list, kaiAlt.printingId).map((l) => l.printingId)).toEqual([ion.printingId]);
    expect(removeOne(list, gust.printingId)).toBe(list);
  });

  it('SEARCH-065 (d) / SPEC-014 AC 23e: "Remove line" takes the whole line out, whatever its count; an unknown line changes nothing', () => {
    const list = build(ion, ion, kaiAlt);
    expect(removeLine(list, ion.printingId)).toEqual([{ printingId: kaiAlt.printingId, cardKey: kaiAlt.cardKey, count: 1 }]);
    expect(removeLine(list, gust.printingId)).toBe(list);
  });

  it('IMP-082 (d) / SPEC-003 AC 63: a line holds at most 99; at 99 "Add 1" leaves it at 99 and the limit message is the spec\'s', () => {
    let list: AddList = [];
    for (let i = 0; i < 120; i++) list = addOne(list, ion);
    expect(ADD_LIST_MAX).toBe(99);
    expect(listCount(list, ion.printingId)).toBe(99);
    expect(atLimit(list, ion.printingId)).toBe(true);
    expect(addOne(list, ion)).toBe(list);
    expect(atLimit(removeOne(list, ion.printingId), ion.printingId)).toBe(false);
    expect(ADD_LIST_TEXT.atMax).toBe('You can add up to 99 copies of one printing at once.');
  });

  it('SEARCH-065 (d) / SPEC-014 AC 23d: the footer reads "No cards yet", "1 copy of 1 card", "3 copies of 1 card", "4 copies of 2 cards"; the button "Add 1 copy" / "Add 4 copies"', () => {
    expect(listTotalsText([])).toBe('No cards yet');
    expect(listTotalsText(build(ion))).toBe('1 copy of 1 card');
    expect(listTotalsText(build(ion, ion, ion))).toBe('3 copies of 1 card');
    expect(listTotalsText(build(ion, ion, ion, kaiAlt))).toBe('4 copies of 2 cards');
    expect(ADD_LIST_TEXT.add(1)).toBe('Add 1 copy');
    expect(ADD_LIST_TEXT.add(4)).toBe('Add 4 copies');
  });

  it('SEARCH-065 (d): cards are counted by card, as the import notice counts them (two printings of one card are 1 card)', () => {
    expect(listTotals(build(kaiBase, kaiAlt, kaiAlt))).toEqual({ copies: 3, cards: 1 });
    expect(listTotals(build(kaiBase, ion))).toEqual({ copies: 2, cards: 2 });
  });

  it('SEARCH-065 (e) / SPEC-014 AC 23g: the discard question reads "Discard your list?" / "3 copies of 2 cards won\'t be added." with Keep adding and Discard', () => {
    expect(ADD_LIST_TEXT.discardTitle).toBe('Discard your list?');
    expect(ADD_LIST_TEXT.discardBody(3, 2)).toBe("3 copies of 2 cards won't be added.");
    expect([ADD_LIST_TEXT.keepAdding, ADD_LIST_TEXT.discard]).toEqual(['Keep adding', 'Discard']);
  });

  it('SEARCH-065 (b), (f) / SPEC-014 AC 23a, 23f: a result shows its printing label ("OGN-007a Alt Art") and "You own <n>"', () => {
    expect(printingLabel(kaiBase)).toBe('OGN-007');
    expect(printingLabel(kaiAlt)).toBe('OGN-007a Alt Art');
    expect(ADD_LIST_TEXT.owned(1)).toBe('You own 1');
  });
});

describe('H-1106 the list as an import (SPEC-003 IMP-082 (c): Add, no parsing, no review, the printing kept)', () => {
  it('IMP-082 (c) / IMP-047 / IMP-048: each line is a resolved entry with its printing; lines merge by card; nothing is left out or to pick', () => {
    const r = listToImport(build(ion, ion, kaiAlt, kaiBase, ion), catalog);
    expect(r.cards).toEqual({
      [ion.cardKey]: { quantity: 3, byPrinting: { [ion.printingId]: 3 } },
      [KAISA.card.cardKey]: { quantity: 2, byPrinting: { [kaiAlt.printingId]: 1, [kaiBase.printingId]: 1 } },
    });
    expect(r.copies).toBe(5);
    expect(r.cardCount).toBe(2);
    expect(r.leftOut).toEqual([]);
    expect(r.toPick).toEqual([]);
    expect(r.notes).toEqual([]);
    expect(r.catalogVersion).toBe(catalog.catalogVersion);
  });

  it('IMP-082 (c): an empty list is an empty import; a line whose printing left the catalog is skipped', () => {
    expect(listToImport([], catalog)).toMatchObject({ cards: {}, copies: 0, cardCount: 0 });
    const stray: AddList = [...build(gust), { printingId: 'gone', cardKey: 'gone', count: 2 }];
    expect(listToImport(stray, catalog).cards).toEqual({ [gust.cardKey]: { quantity: 1, byPrinting: { [gust.printingId]: 1 } } });
  });

  it('IMP-082 (c) / SPEC-003 AC 61: the prepared Add for the commit carries the import and the catalog; the notice counts read "3 copies of 2 cards"', () => {
    const prepared = preparedFromList(build(ion, ion, gust), catalog);
    expect(prepared.status).toBe('ok');
    expect(prepared.catalog).toBe(catalog);
    expect([prepared.resolved.copies, prepared.resolved.cardCount]).toEqual([3, 2]);
  });

  it('IMP-082 (c) / IMP-049 / SPEC-003 AC 63: committed as an Add, OGN-007a x2 lands on that printing (no unassigned copies) and adds to what is owned', () => {
    const before = {
      schemaVersion: 1 as const,
      updatedAt: '2026-12-09T00:00:00.000Z',
      catalogVersion: catalog.catalogVersion,
      cards: { [ion.cardKey]: { quantity: 1, byPrinting: { [ion.printingId]: 1 } } },
    };
    const after = addToCollection(before, listToImport(build(kaiAlt, kaiAlt, ion), catalog), '2026-12-09T01:00:00.000Z');
    expect(after.cards[KAISA.card.cardKey]).toEqual({ quantity: 2, byPrinting: { [kaiAlt.printingId]: 2 } });
    expect(after.cards[ion.cardKey]).toEqual({ quantity: 2, byPrinting: { [ion.printingId]: 2 } });
  });
});
