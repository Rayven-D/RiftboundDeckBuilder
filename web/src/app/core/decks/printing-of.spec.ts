/**
 * SPEC-001 CARD-082, CARD-087 (d), CARD-088, AC 32 (H-1764): one printing under an old and a new id adds up, and an id
 * Riot gave to another card is never read as that card's printing. Invented stand-in list on the committed card data.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { withStandIns } from '../../shared/cards/stand-ins';
import { APHELIOS, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../../shared/cards/testing/stand-in-fixtures';
import { NO_TAGS, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { ownedByYou } from '../../shared/friends/friend-view';
import { listToImport } from '../../shared/import/add-list';
import { copyKeyLabel } from '../../shared/import/removal-step';
import { collectionTotal, deckTotals, placeTotal } from '../../shared/prices/prices';
import type { StoredCollection, WishlistEntry } from '../../shared/storage/records';
import { pickSearchItems } from '../../shared/trades/trade-screen';
import { computePlaces } from '../copies/copies';
import { computeWishlistView, setPrinting } from '../wishlist/wishlist';
import { deckOwnership } from './deck-ownership';
import { catalogId, copiesOfPrinting, printingOf } from './printing-of';
import type { CollectionCatalogView } from './types';

const NEW = 'SFD-R01/221';
const SHARED = 'RAD-179*/167';
const T0 = '2026-12-25T10:00:00.000Z';
/** Riot adds SFD-R01 as `SFD-R01/221`. */
const renumbered = catalogWith({ ...riotPrinting(NEW, FURY, RUNE), collectorNumber: 'R01' });
const RENUMBERED = withStandIns(renumbered, listDoc()).view;
/** Riot gives Aphelios's id to Jarvan IV: with no list, and with it. */
const TAKEN = catalogWith(riotPrinting(SHARED, JARVAN, 'RAD-176/167'));
const TAKEN_LIST = withStandIns(TAKEN, listDoc()).view;

const collection = (cards: StoredCollection['cards']): StoredCollection => ({ schemaVersion: 1, updatedAt: T0, catalogVersion: '', cards });
const places = (c: StoredCollection, catalog: CollectionCatalogView) => computePlaces({ collection: c, tags: NO_TAGS, folders: ionFolders({}), decks: [], locks: null, catalog });
const entry = (id: string, cardKey: string, printingId: string, anyPrinting = false): WishlistEntry => ({ id, cardKey, printingId, anyPrinting, want: 1, fromDecks: {}, createdAt: T0, updatedAt: T0 });

describe('CARD-088 / AC 32: counts under an old and a new id of the same printing add up (H-1764)', () => {
  const three = collection({ [FURY]: { quantity: 4, byPrinting: { [R01]: 2, [NEW]: 1, [RUNE]: 1 } } });

  it('CARD-088 / AC 32: 2 under SFD-R01 and 1 under SFD-R01/221: the wishlist counts 3 for an entry on either id, 1 for OGN-007', () => {
    const wishlist = { schemaVersion: 1 as const, updatedAt: T0, entries: [entry('w_000001', FURY, R01), entry('w_000002', FURY, NEW), entry('w_000003', FURY, RUNE)] };
    const view = computeWishlistView({ wishlist, decks: [], places: places(three, RENUMBERED), catalog: RENUMBERED, banStatus: () => 'unknown' });
    expect(view.entries.map((e) => e.ownedThisPrinting)).toEqual([3, 3, 1]);
    expect(view.entries.map((e) => e.owned)).toEqual([4, 4, 4]);
  });

  it('CARD-088, FRND-056 / AC 32: "Owned by you" is 3 for a friend’s entry on either id; without the catalog the id alone', () => {
    const own = (printingId: string, catalog?: CollectionCatalogView) => ownedByYou({ cardKey: FURY, printingId, anyPrinting: false }, three, catalog);
    expect([own(R01, RENUMBERED), own(NEW, RENUMBERED), own(RUNE, RENUMBERED)]).toEqual([3, 3, 1]);
    expect([own(R01), own(NEW), own(RUNE)]).toEqual([2, 1, 1]);
  });

  it('CARD-091: with the list off a copy whose real printing isn’t known is not added to the default printing it looks like', () => {
    const off = withStandIns(REAL, listDoc({ enabled: false })).view;
    const count = (id: string) => copiesOfPrinting(off, FURY, { [R01]: 2, [RUNE]: 1 }, id);
    expect([count(R01), count(RUNE)]).toEqual([2, 1]);
  });

  it('CARD-088: for every printing Riot has now the number is the one stored under its id', () => {
    const view = withStandIns(REAL, listDoc()).view;
    for (const card of Object.values(REAL.cards)) {
      const byPrinting = Object.fromEntries(card.printingIds.map((id, i) => [id, i + 1]));
      for (const id of card.printingIds)
        for (const catalog of [null, REAL, view]) if (copiesOfPrinting(catalog, card.cardKey, byPrinting, id) !== byPrinting[id]) throw new Error(`count of ${id}`);
    }
    expect(copiesOfPrinting(REAL, FURY, {}, RUNE)).toBe(0);
  });
});

describe('CARD-082: no text shows the part from "!" (H-1764)', () => {
  it('CARD-082, IMP-050: the removal step names a printing it can’t find by its code', () => {
    expect(copyKeyLabel({ catalog: REAL }, JARVAN, JARVAN_ID)).toBe('RAD-179*/167');
    expect(copyKeyLabel({ catalog: null }, JARVAN, JARVAN_ID)).toBe('RAD-179*/167');
    expect(copyKeyLabel({ catalog: REAL }, FURY, RUNE)).toBe(RUNE);
    expect(copyKeyLabel({ catalog: REAL }, FURY, 'u')).toBe('Printing not specified');
  });

  it('CARD-082, WISH-014: neither does the notice of two combined wishlist entries', () => {
    const wishlist = { schemaVersion: 1 as const, updatedAt: T0, entries: [entry('w_000001', JARVAN, JARVAN_ID), entry('w_000002', JARVAN, REAL.cards[JARVAN].defaultPrintingId, true)] };
    expect(setPrinting(wishlist, 'w_000002', JARVAN_ID, REAL, [], T0).notice).toBe('Combined with your other RAD-179*/167 entry.');
  });
});

describe('CARD-087 (d): Riot gives a stand-in’s id to another card: prices (H-1764)', () => {
  const doc: TcgPriceDoc = {
    schemaVersion: 1,
    enabled: true,
    source: 'tcgcsv',
    categoryId: 89,
    currency: 'USD',
    buildAt: T0,
    syncedAt: T0,
    p: { [SHARED]: { id: 900099, n: 99 }, [`${SHARED}!${APHELIOS}`]: { id: 900037, f: 5 } },
    stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
  };
  const c = collection({ [APHELIOS]: { quantity: 2, byPrinting: { [SHARED]: 2 } } });
  const totals = (catalog: CollectionCatalogView, prices: TcgPriceDoc) => {
    const def = (k: string) => catalog.cards[k]?.defaultPrintingId;
    const idOf = (k: string, id: string) => catalogId(catalog, k, id);
    const holdings = { [APHELIOS]: { need: 1, held: 1, missing: 0, heldByCopyKey: { [SHARED]: 1 } } };
    return [placeTotal(prices, places(c, catalog), { kind: 'master' }, def, idOf), collectionTotal(prices, c.cards, def, idOf), deckTotals(prices, holdings, def, idOf).collected];
  };

  it('CARD-087 (d), PRICE-065, PRICE-063: the first card’s copies total at their own price, not the other card’s', () => {
    expect(totals(TAKEN_LIST, doc)).toEqual([{ cents: 1000, noPrice: 0 }, { cents: 1000, noPrice: 0 }, { cents: 500, noPrice: 0 }]);
  });

  it('CARD-087 (d), CARD-092: with no list they have no price', () => {
    const riot = { ...doc, p: { [SHARED]: doc.p[SHARED] } };
    expect(totals(TAKEN, riot)).toEqual([{ cents: 0, noPrice: 2 }, { cents: 0, noPrice: 2 }, { cents: 0, noPrice: 1 }]);
  });
});

describe('CARD-088 (4): an id that is only another card’s reads as a missing printing (H-1764)', () => {
  it('CARD-088 (4), COLL-014: printingOf finds none and the collection has a missing printing; the other card has its own', () => {
    expect(printingOf(TAKEN, APHELIOS, SHARED)).toBeUndefined();
    expect(printingOf(TAKEN, JARVAN, SHARED)).toBe(TAKEN.printings[SHARED]);
    const c = collection({ [APHELIOS]: { quantity: 1, byPrinting: { [SHARED]: 1 } } });
    const o = deckOwnership({ collection: c, tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog: TAKEN }, APHELIOS);
    expect(o.owned).toBe(1);
    expect(o.entries).toMatchObject([{ kind: 'missing-printing', printingId: SHARED, count: 1 }]);
  });

  it('CARD-088 (4), IMP-082 (c): a list line never adds its copies to the other card', () => {
    const line = { printingId: SHARED, cardKey: APHELIOS, count: 2 };
    expect(listToImport([line], TAKEN).cards).toEqual({});
    expect(listToImport([line], TAKEN_LIST).cards).toEqual({ [APHELIOS]: { quantity: 2, byPrinting: { [`${SHARED}!${APHELIOS}`]: 2 } } });
  });

  it('CARD-088 (4), TRADE-012: a trade picker’s row is not searched by the other card’s printing', () => {
    const row = (cardKey: string) => pickSearchItems([{ cardKey, copyKey: SHARED, name: cardKey }], TAKEN)[0].printings.map((p) => p.printingId);
    expect(row(APHELIOS)).toEqual([]);
    expect(row(JARVAN)).toEqual([SHARED]);
  });

  it('CARD-087 (d), TRADE-012 (H-1770): with the list, that row is searched by its own printing', () => {
    const row = (cardKey: string) => pickSearchItems([{ cardKey, copyKey: SHARED, name: cardKey }], TAKEN_LIST)[0].printings;
    expect(row(APHELIOS)).toMatchObject([{ cardKey: APHELIOS, collectorNumber: '179*/167' }]);
    expect(row(JARVAN)).toMatchObject([{ cardKey: JARVAN, printingId: SHARED }]);
  });
});
