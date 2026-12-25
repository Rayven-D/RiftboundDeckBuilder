/**
 * SPEC-001 0.10.0 CARD-084 to CARD-093, ACs 24 to 36 (the app's side) and SPEC-021 0.4.0 PRICE-144 (H-1764): the stand-in
 * list joined to the committed card snapshot. The list is invented (`testing/stand-in-fixtures.ts`); no network.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { deckOwnership } from '../../core/decks';
import { codedPrintings, printingOf } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks/types';
import { withStandInPrices } from '../../core/prices/stand-in-prices';
import { buildCollectionView } from '../collection/collection-view';
import { STAND_IN_PICTURE_TEXT } from './stand-in-text';
import { makePrintingComparator } from '../collection/printing-sort';
import { NO_TAGS } from '../deck-detail/copies-fixtures';
import { printingLookup } from '../import/collection-commit';
import { withStandIns } from './stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, JARVAN_ID, ORIANNA, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from './testing/stand-in-fixtures';

const view = (doc = listDoc(), base = REAL) => withStandIns(base, doc).view;
const own = (catalog: CollectionCatalogView, cardKey: string, byPrinting: Record<string, number>) => {
  const quantity = Object.values(byPrinting).reduce((a, b) => a + b, 0);
  return {
    collection: { schemaVersion: 1 as const, updatedAt: '', catalogVersion: '', cards: { [cardKey]: { quantity, byPrinting } } },
    tags: NO_TAGS,
    printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} },
    catalog,
  };
};
const tilesOf = (catalog: CollectionCatalogView, cardKey: string, byPrinting: Record<string, number>) =>
  buildCollectionView({ ownership: own(catalog, cardKey, byPrinting), decks: [], locks: [], banData: null, today: '2026-12-25' }).tiles;

describe('SPEC-001 CARD-084, CARD-086: picture, variant and label of a stand-in (H-1764)', () => {
  it('CARD-084 / AC 24: RAD-171*/167 is an overnumbered signature pictured with RAD-171/167, with no rarity', () => {
    const p = view().printings['RAD-171*/167'];
    expect(p).toMatchObject({ cardKey: ORIANNA, imagePrintingId: 'RAD-171/167', rarity: null, standIn: true, setCode: 'RAD', collectorNumber: '171*/167' });
    expect(p.variant).toMatchObject({ kind: 'overnumbered', label: 'Overnumber, Signature' });
    expect(p.recordTypes).toEqual(['Overnumber', 'Signature']);
    expect(p.art).toEqual(REAL.printings['RAD-171/167'].art);
  });

  it("CARD-084 / AC 24: the Jarvan IV stand-in shows his default printing, as RAD-179/167 is another card's", () => {
    expect(view().printings[JARVAN_ID]).toMatchObject({ cardKey: JARVAN, imagePrintingId: 'RAD-155/167' });
    expect(view().printings['RAD-179*/167']).toMatchObject({ cardKey: APHELIOS, imagePrintingId: 'RAD-179/167' });
  });

  it('CARD-084 / AC 24, AC 36: base, Promo and Alt Art by the code; the promo flag wins over "a" but not over a signature', () => {
    const s = {
      ...ENTRIES,
      'SFD-R01a': { ...ENTRIES[R01], number: 'R01a' },
      'RAD-179*/167': { ...ENTRIES['RAD-179*/167'], promo: true as const },
    };
    const p = view(listDoc({ s })).printings;
    const kind = (id: string) => [p[id].variant.kind, p[id].variant.label];
    expect(p[R01].imagePrintingId).toBe(RUNE);
    expect(kind(R01)).toEqual(['base', 'Base']);
    expect(kind('SFD-R01a')).toEqual(['alt-art', 'Alt Art']);
    expect(kind('OGN-007b/298')).toEqual(['promo', 'Promo']);
    expect(kind('UNL-R01c')).toEqual(['promo', 'Promo']);
    expect(kind('OGN-276a/298')).toEqual(['promo', 'Promo']);
    expect(kind('RAD-164a/167')).toEqual(['promo', 'Promo']);
    expect(kind('RAD-179*/167')).toEqual(['overnumbered', 'Overnumber, Signature']);
    const { promo: _promo, ...unflagged } = ENTRIES['RAD-164a/167'];
    void _promo;
    expect(view(listDoc({ s: { 'RAD-164a/167': unflagged } })).printings['RAD-164a/167'].variant.label).toBe('Alt Art');
  });

  it('CARD-084 / AC 36: a promo battlefield has its Riot picture and stays landscape', () => {
    const p = view().printings;
    expect(p['OGN-276a/298']).toMatchObject({ imagePrintingId: 'OGN-276/298', orientation: 'landscape' });
    expect(p['RAD-164a/167']).toMatchObject({ imagePrintingId: 'RAD-164/167', orientation: 'landscape' });
  });

  it("CARD-084 / AC 24: every stand-in's picture is an address the snapshot already has", () => {
    const riot = new Set(Object.values(REAL.printings).map((p) => p.art.thumbnailUrl));
    const p = view().printings;
    for (const id of Object.keys(ENTRIES)) expect(riot.has(p[id].art.thumbnailUrl), id).toBe(true);
  });

  it('CARD-086 / AC 24: an owned stand-in tile is marked, for the label text; a Riot printing and an unassigned copy are not', () => {
    expect(STAND_IN_PICTURE_TEXT).toBe('Stand-in picture. This printing may look different.');
    const tiles = tilesOf(view(), FURY, { [RUNE]: 1, [R01]: 1 });
    expect(tiles.map((t) => [t.printingId, t.standInPicture ?? false])).toEqual([[RUNE, false], [R01, true]]);
    expect(tilesOf(view(), JARVAN, { [JARVAN_ID]: 1 })[0].printingLabel).toBe('RAD-179*/167 Overnumber, Signature');
  });
});

describe('SPEC-001 CARD-085: a stand-in counts as its card and changes nothing else (H-1764)', () => {
  it('CARD-085 / AC 25: 2 OGN-007/298 and 1 SFD-R01 are 3 owned Fury Rune', () => {
    const o = deckOwnership(own(view(), FURY, { [RUNE]: 2, [R01]: 1 }), FURY);
    expect(o.owned).toBe(3);
    expect(o.entries.map((e) => [e.kind, e.printingId, e.count])).toEqual([['printing', RUNE, 2], ['printing', R01, 1]]);
  });

  it('CARD-085 / AC 25, AC 33: default printings, sets, their counts and catalogVersion are the snapshot’s; the snapshot itself is not changed', () => {
    const before = JSON.stringify(REAL);
    const v = view();
    expect(v.sets).toBe(REAL.sets);
    expect(v.catalogVersion).toBe(REAL.catalogVersion);
    expect(Object.keys(v.cards)).toEqual(Object.keys(REAL.cards));
    for (const [k, c] of Object.entries(v.cards)) expect(c.defaultPrintingId, k).toBe(REAL.cards[k].defaultPrintingId);
    for (const id of Object.keys(REAL.printings)) expect(v.printings[id], id).toBe(REAL.printings[id]);
    expect(v.riot).toBe(REAL);
    expect(JSON.stringify(REAL)).toBe(before);
  });

  it('CARD-092: with no list the catalog is the very same object', () => {
    expect(withStandIns(REAL, null)).toEqual({ view: REAL, prices: null });
    expect(withStandIns(REAL, null).view).toBe(REAL);
  });
});

describe('SPEC-001 CARD-087, CARD-088: Riot adds the printing, or its number changes (H-1764)', () => {
  it('CARD-087 (a) / AC 27, AC 32: the snapshot gains SFD-R01: the same id is Riot’s printing, once, with no label', () => {
    const riot = riotPrinting(R01, FURY, RUNE);
    const v = view(listDoc(), catalogWith(riot));
    expect(v.printings[R01]).toBe(v.riot!.printings[R01]);
    expect(v.cards[FURY].printingIds.filter((id) => id === R01)).toHaveLength(1);
    expect(tilesOf(v, FURY, { [R01]: 2 })).toMatchObject([{ count: 2, printingId: R01 }]);
    expect(tilesOf(v, FURY, { [R01]: 2 })[0].standInPicture).toBeUndefined();
  });

  it('CARD-087 (a) / AC 32: Riot writes the id another way: a stored SFD-R01 reads as Riot’s SFD-R01/221, which alone is offered', () => {
    const v = view(listDoc(), catalogWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }));
    expect(printingOf(v, FURY, R01)).toMatchObject({ aliasOf: 'SFD-R01/221', publicCode: 'SFD-R01/221' });
    expect(v.printings[R01].standIn).toBeUndefined();
    expect(v.cards[FURY].printingIds).toContain('SFD-R01/221');
    expect(v.cards[FURY].printingIds).not.toContain(R01);
  });

  it('CARD-087 (c) / AC 27: Riot’s one signature of that card and set replaces the stand-in whatever its number', () => {
    const v = view(listDoc(), catalogWith(riotPrinting('RAD-176*/167', JARVAN, 'RAD-176/167')));
    expect(printingOf(v, JARVAN, JARVAN_ID)).toMatchObject({ aliasOf: 'RAD-176*/167', publicCode: 'RAD-176*/167' });
    expect(v.cards[JARVAN].printingIds).not.toContain(JARVAN_ID);
    expect(v.printings['RAD-179*/167']).toMatchObject({ standIn: true, cardKey: APHELIOS });
  });

  it('CARD-087 (c): two Riot signatures of the card in the set replace nothing', () => {
    const v = view(listDoc(), catalogWith(riotPrinting('RAD-176*/167', JARVAN, 'RAD-176/167'), riotPrinting('RAD-155*/167', JARVAN, 'RAD-155/167')));
    expect(v.printings[JARVAN_ID].standIn).toBe(true);
  });

  it('CARD-087 (b) / AC 27: Riot’s RAD-179*/167 for Aphelios replaces his stand-in; Jarvan IV’s stays', () => {
    const v = view(listDoc(), catalogWith(riotPrinting('RAD-179*/167', APHELIOS, 'RAD-179/167')));
    expect(v.printings['RAD-179*/167'].standIn).toBeUndefined();
    expect(v.printings[JARVAN_ID]).toMatchObject({ standIn: true, cardKey: JARVAN });
  });

  it('CARD-087 (d) / AC 27: Riot gives RAD-179*/167 to Jarvan IV: an Aphelios copy stored under that id still shows the Aphelios stand-in', () => {
    const v = view(listDoc(), catalogWith(riotPrinting('RAD-179*/167', JARVAN, 'RAD-176/167')));
    expect(printingOf(v, JARVAN, JARVAN_ID)).toMatchObject({ aliasOf: 'RAD-179*/167', cardKey: JARVAN });
    expect(printingOf(v, APHELIOS, 'RAD-179*/167')).toMatchObject({ printingId: 'RAD-179*/167!aphelios exalted', cardKey: APHELIOS, standIn: true });
    expect(tilesOf(v, APHELIOS, { 'RAD-179*/167': 1 })).toMatchObject([{ cardKey: APHELIOS, count: 1, standInPicture: true }]);
  });

  it('CARD-088 / AC 27: a renumbered id reads as its current entry through `was`, and only the current one is offered', () => {
    const s = { 'RAD-176*/167': { ...ENTRIES[JARVAN_ID], number: '176*/167' } };
    const v = view(listDoc({ s, was: { [JARVAN_ID]: 'RAD-176*/167' } }));
    expect(printingOf(v, JARVAN, JARVAN_ID)).toMatchObject({ aliasOf: 'RAD-176*/167', publicCode: 'RAD-176*/167', standIn: true });
    expect(v.cards[JARVAN].printingIds.filter((id) => v.printings[id].standIn)).toEqual(['RAD-176*/167']);
    expect(codedPrintings(v).some((p) => p.printingId === JARVAN_ID)).toBe(false);
  });

  it('CARD-082, CARD-088 / AC 31: SFD-R01 stays Fury Rune when another card takes R01; a stored "!" id with no entry reads as the plain one', () => {
    const s = { [R01]: { ...ENTRIES[R01], gone: true as const }, 'SFD-R01!body rune': { ...ENTRIES[R01], cardKey: 'body rune' } };
    const v = view(listDoc({ s }));
    expect(printingOf(v, FURY, R01)).toMatchObject({ cardKey: FURY, gone: true });
    expect(printingOf(v, 'body rune', 'SFD-R01!body rune')).toMatchObject({ cardKey: 'body rune', publicCode: R01 });
    expect(tilesOf(v, 'body rune', { 'SFD-R01!body rune': 1 })[0].printingLabel).not.toContain('!');
    expect(printingOf(view(), FURY, 'SFD-R01!fury rune')).toMatchObject({ aliasOf: R01 });
  });
});

describe('SPEC-001 CARD-090 to CARD-092: gone, off, unusable (H-1764)', () => {
  it('CARD-090 / AC 28: a gone stand-in still shows with label and count, is not offered or looked up, and has no price', () => {
    const doc = listDoc({ s: { [R01]: { ...ENTRIES[R01], gone: true } } });
    const { view: v, prices } = withStandIns(REAL, doc);
    expect(tilesOf(v, FURY, { [R01]: 1 })).toMatchObject([{ printingId: R01, count: 1, standInPicture: true, kind: 'printing' }]);
    expect(v.cards[FURY].printingIds).not.toContain(R01);
    expect(printingLookup(v)('SFD', 'R01')).toEqual({ status: 'not-found' });
    expect(prices!.own[R01]).toBeUndefined();
    expect(view().cards[FURY].printingIds).toContain(R01); // back on the list: offered again
  });

  it('CARD-091 / AC 29: off: nothing is offered; an owned SFD-R01 still counts and shows as OGN-007/298, with no label and no price', () => {
    const { view: v, prices } = withStandIns(REAL, listDoc({ enabled: false }));
    expect(v.cards).toBe(REAL.cards);
    expect(printingLookup(v)('SFD', 'R01')).toEqual({ status: 'not-found' });
    const [t] = tilesOf(v, FURY, { [R01]: 2 });
    expect(t).toMatchObject({ printingId: R01, count: 2, kind: 'printing', thumbnailUrl: REAL.printings[RUNE].art.thumbnailUrl });
    expect(t.printingLabel).toContain(RUNE);
    expect(t.standInPicture).toBeUndefined();
    expect(prices).toEqual({ own: {}, same: {} });
  });

  it('CARD-092 / AC 30: with no list an owned SFD-R01 is a missing printing that counts for its card', () => {
    const o = deckOwnership(own(REAL, FURY, { [R01]: 1 }), FURY);
    expect(o.owned).toBe(1);
    expect(o.entries.map((e) => e.kind)).toEqual(['missing-printing']);
  });

  it('CARD-092 / AC 30, AC 35: an entry with an unknown card, an unknown set or a missing field is skipped alone', () => {
    const { number: _number, ...broken } = ENTRIES[R01];
    void _number;
    const s = {
      ...ENTRIES,
      'SFD-X1': { ...ENTRIES[R01], cardKey: 'no such card' },
      'SFD-X2': { ...ENTRIES[R01], cardKey: 'constructor' },
      'ZZZ-001': { ...ENTRIES[R01], set: 'ZZZ', number: '001' },
      'SFD-X3': broken as (typeof ENTRIES)[string],
      'SFD-X4': null as unknown as (typeof ENTRIES)[string],
    };
    const v = view(listDoc({ s, was: { old: 'nowhere' } }));
    for (const id of ['SFD-X1', 'SFD-X2', 'ZZZ-001', 'SFD-X3', 'SFD-X4', 'old']) expect(v.printings[id], id).toBeUndefined();
    expect(v.printings[R01].standIn).toBe(true);
  });
});

describe('SPEC-001 CARD-089: looking a code up (H-1764)', () => {
  it('CARD-089 / AC 26, AC 34: the lookups of the ACs', () => {
    const look = printingLookup(view());
    expect(look('RAD', '179/167')).toEqual({ status: 'found', cardKey: APHELIOS, printingId: 'RAD-179/167' });
    expect(look('RAD', '179*/167')).toEqual({
      status: 'ambiguous',
      choices: [{ cardKey: APHELIOS, printingId: 'RAD-179*/167' }, { cardKey: JARVAN, printingId: JARVAN_ID }],
    });
    expect(look('RAD', '171*/167')).toEqual({ status: 'found', cardKey: ORIANNA, printingId: 'RAD-171*/167' });
    expect(look('RAD', '176*/167')).toEqual({ status: 'found', cardKey: JARVAN, printingId: 'RAD-176/167', variantUnmapped: true });
    expect(look('SFD', 'R01')).toEqual({ status: 'found', cardKey: FURY, printingId: R01 });
    expect(look('T1S', '004*/005')).toEqual({ status: 'found', cardKey: 'abandon', printingId: 'T1S-004/005', variantUnmapped: true });
  });
});

describe('SPEC-001 CARD-093: special sets (H-1764, H-1769)', () => {
  it('CARD-093 / AC 33: each is a showcase labelled with its set’s name, pictured with its card’s default printing', () => {
    const p = view().printings;
    for (const [id, name] of [['SGN-001/003', 'Secret Garden'], ['T1A-001/005', 'T1 Player Bundle'], ['T1S-001/005', 'T1 Signature Edition'], ['KDA-001*/005', 'K/DA Couture']]) {
      expect(p[id].variant, id).toMatchObject({ kind: 'showcase', label: name });
      expect(p[id].recordTypes, id).toEqual([name]);
      expect(p[id].imagePrintingId, id).toBe(REAL.cards[p[id].cardKey].defaultPrintingId);
      expect(p[id].standIn, id).toBe(true);
    }
  });

  it('CARD-093 / AC 33: they sort after every Riot printing, in the order SGN, T1A, T1S, KDA', () => {
    const v = view();
    const sorted = Object.values(v.printings).filter((p) => !p.aliasOf).sort(makePrintingComparator(v.sets));
    expect(sorted.slice(-6).map((p) => p.printingId)).toEqual(['SGN-001/003', 'T1A-001/005', 'T1S-001/005', 'T1S-004/005', 'KDA-001*/005', 'KDA-005/005']);
  });
});

describe('SPEC-021 PRICE-144: the stand-ins’ prices (H-1764)', () => {
  const DOC = { schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD', buildAt: '', syncedAt: '', p: { [RUNE]: { id: 900007, n: 0.4 } }, stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 } } as TcgPriceDoc;

  it('PRICE-144: a stand-in has its entry’s price and product; Riot’s prices stay; the document is not changed', () => {
    const before = JSON.stringify(DOC);
    const p = withStandInPrices(DOC, withStandIns(REAL, listDoc()).prices)!.p;
    expect(p[R01]).toEqual({ id: 900033, n: 0.3, f: 0.9 });
    expect(p['T1S-001/005']).toEqual({ id: 900043, f: 5 });
    expect(p[RUNE]).toEqual({ id: 900007, n: 0.4 });
    expect(JSON.stringify(DOC)).toBe(before);
  });

  it('PRICE-144, CARD-087: a replaced id has the price of the Riot printing it reads as, none when that has none', () => {
    const riotId = 'SFD-R01/221';
    const { prices } = withStandIns(catalogWith({ ...riotPrinting(riotId, FURY, RUNE), collectorNumber: 'R01' }), listDoc());
    expect(withStandInPrices(DOC, prices)!.p[R01]).toBeUndefined();
    expect(withStandInPrices({ ...DOC, p: { ...DOC.p, [riotId]: { id: 900999, n: 1.5 } } }, prices)!.p[R01]).toEqual({ id: 900999, n: 1.5 });
  });

  it('PRICE-144: with no list, or no price document, nothing is added', () => {
    expect(withStandInPrices(DOC, null)).toBe(DOC);
    expect(withStandInPrices(null, withStandIns(REAL, listDoc()).prices)).toBeNull();
  });
});
