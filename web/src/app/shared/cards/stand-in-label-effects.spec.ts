/**
 * SPEC-001 CARD-086 (e), AC 37 (H-1815): the stand-in label changes no price, count, sort, filter or stored record. The same
 * data goes twice through the functions the pages use, once as it is and once with `standIn` taken off every printing (so
 * no label), and must give the same answers. Invented stand-in list and prices on the committed card data. The same on the
 * rendered pages, with their stored records: pages/collection/collection-stand-ins.spec.ts.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { computePlaces } from '../../core/copies/copies';
import { catalogId } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks/types';
import { withStandInPrices } from '../../core/prices/stand-in-prices';
import { computeWishlistView } from '../../core/wishlist/wishlist';
import { type CollectionTile, PRICE_SORTS, SORTS, buildCollectionView, searchItems, sortTiles } from '../collection/collection-view';
import { priceMatches, tilePrice } from '../collection/price-filter';
import { NO_TAGS, ionFolders } from '../deck-detail/copies-fixtures';
import { collectionTotal, wishlistTotal } from '../prices/prices';
import { type CardSearchInput, emptyFilters, printingItems, searchCards, withGroupValues } from '../search/card-search';
import type { StoredCollection, StoredWishlist } from '../storage/records';
import { withStandIns } from './stand-ins';
import { FURY, R01, REAL, RUNE, listDoc } from './testing/stand-in-fixtures';

const T0 = '2026-12-25T10:00:00.000Z';
const B = 'OGN-007b/298';
const { view: LISTED, prices } = withStandIns(REAL, listDoc());
const PLAIN: CollectionCatalogView = {
  ...LISTED,
  printings: Object.fromEntries(Object.entries(LISTED.printings).map(([id, p]) => [id, { ...p, standIn: undefined }])),
};
const DOC: TcgPriceDoc = withStandInPrices(
  {
    schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD', buildAt: T0, syncedAt: T0,
    p: { [RUNE]: { id: 900007, n: 0.25 } },
    stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
  },
  prices,
)!;

/** 3 × SFD-R01 (1 of them foil), 2 × OGN-007b (promo stand-in), 2 × OGN-007. */
const COLLECTION: StoredCollection = {
  schemaVersion: 1,
  updatedAt: T0,
  catalogVersion: '',
  cards: { [FURY]: { quantity: 7, byPrinting: { [R01]: 3, [B]: 2, [RUNE]: 2 }, marks: { [R01]: { f: 1 } } } },
};
const WISHLIST: StoredWishlist = {
  schemaVersion: 1,
  updatedAt: T0,
  entries: [R01, B, RUNE].map((printingId, i) => ({ id: `w_00000${i}`, cardKey: FURY, printingId, anyPrinting: false, want: i + 1, fromDecks: {}, createdAt: T0, updatedAt: T0 })),
};

function outcome(catalog: CollectionCatalogView) {
  const view = buildCollectionView({
    ownership: { collection: COLLECTION, tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog },
    decks: [],
    locks: [],
    banData: null,
    today: '2026-12-25',
    splitMarks: true,
  });
  const defaultOf = (cardKey: string) => catalog.cards[cardKey]?.defaultPrintingId;
  const cents = (t: CollectionTile) =>
    tilePrice(DOC, { kind: t.kind, printingId: t.printingId && catalogId(catalog, t.cardKey, t.printingId), mark: t.mark }, defaultOf(t.cardKey)).cents;
  const ids = (tiles: readonly CollectionTile[]) => tiles.map((t) => t.entryId);
  /** Every Variant and Set option with its results, and some text searches. */
  const searched = (input: CardSearchInput) => {
    const run = (text: string, filters = emptyFilters()) => searchCards(input, { ...filters, text });
    return {
      options: Object.fromEntries(
        (['variant', 'set'] as const).map((id) => [
          id,
          Object.fromEntries((run('').groups.find((g) => g.id === id)?.options ?? []).map((o) => [o.label, [o.count, run('', withGroupValues(emptyFilters(), id, [o.value])).results]])),
        ]),
      ),
      text: Object.fromEntries(['fury rune', 'SFD-R01', 'OGN-007', 'stand-in'].map((q) => [q, run(q).results])),
    };
  };
  const base = { sets: catalog.sets, banStatus: null };
  const places = computePlaces({ collection: COLLECTION, tags: NO_TAGS, folders: ionFolders({}), decks: [], locks: null, catalog });
  const wishes = computeWishlistView({ wishlist: WISHLIST, decks: [], places, catalog, banStatus: () => 'unknown' }).entries;
  return {
    labelled: [view.tiles.filter((t) => t.standInPicture).length, wishes.filter((e) => e.standInPicture).length],
    rest: {
      totals: view.totals,
      counts: view.tiles.map((t) => [t.entryId, t.count]),
      prices: Object.fromEntries(view.tiles.map((t) => [t.entryId, cents(t)])),
      orders: Object.fromEntries([...SORTS, ...PRICE_SORTS].map((s) => [s.value, ids(sortTiles(view.tiles, s.value, cents))])),
      inPriceRange: ids(view.tiles.filter((t) => priceMatches(cents(t), { min: 26, max: 100, noPrice: false }))),
      total: collectionTotal(DOC, COLLECTION.cards, defaultOf, (k, c) => catalogId(catalog, k, c)),
      collectionSearch: searched({ ...base, host: 'collection', items: searchItems(view, catalog) }),
      addSearch: searched({ ...base, host: 'collection-add', items: printingItems(catalog) }),
      wishes: wishes.map((e) => ({ ...e, standInPicture: undefined })),
      wishTotal: wishlistTotal(DOC, WISHLIST.entries),
    },
  };
}

it('CARD-086 (e), COLL-145, WISH-086 / AC 37: with `standIn` taken off the same data, every price, count, order, filter and search result is the same; the stored records are untouched', () => {
  const stored = JSON.stringify([COLLECTION, WISHLIST]);
  const [labelled, plain] = [outcome(LISTED), outcome(PLAIN)];
  // The two runs do differ in the label.
  expect([labelled.labelled, plain.labelled]).toEqual([[3, 2], [0, 0]]);
  // And the answers compared are real ones.
  const [pRune, pR01, pFoil, pPromo] = [`p:${RUNE}`, `p:${R01}`, `p:${R01}~f`, `p:${B}`];
  const { rest } = labelled;
  expect(rest.prices).toEqual({ [pRune]: 25, [pR01]: 30, [pFoil]: 90, [pPromo]: 500 });
  expect(rest.orders['price-asc']).toEqual([pRune, pR01, pFoil, pPromo]);
  expect(rest.orders['price-desc']).toEqual([pPromo, pFoil, pR01, pRune]);
  expect(rest.inPriceRange).toEqual([pR01, pFoil]);
  expect(rest.total).toEqual({ cents: 2 * 25 + 2 * 30 + 90 + 2 * 500, noPrice: 0 });
  expect(rest.collectionSearch.options['variant']['Promo']).toEqual([1, [pPromo]]);
  expect(rest.collectionSearch.text['SFD-R01']).toEqual([pR01, pFoil]);
  expect(rest.collectionSearch.text['stand-in']).toEqual([]);
  expect(rest.addSearch.text['SFD-R01']).toEqual([R01]);
  expect(Object.keys(rest.collectionSearch.options['set'])).toHaveLength(2);

  expect(plain.rest).toEqual(rest);
  expect(JSON.stringify([COLLECTION, WISHLIST])).toBe(stored);
});
