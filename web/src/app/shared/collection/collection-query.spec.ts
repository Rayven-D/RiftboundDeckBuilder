/** SPEC-018 FRND-058 (c), (f) (H-1880): the Collection query as pure functions (SPEC-007 COLL-141, COLL-142; SPEC-014 SEARCH-052, SEARCH-061). */
import type { CopyPrice } from '../prices/prices';
import { buildGroups, emptyFilters, withGroupValues } from '../search/card-search';
import {
  type CollectionQueryBase,
  collectionSearchInput,
  countCollection,
  emptyPlaceText,
  noMatchText,
  queryCollection,
  shownSort,
} from './collection-query';
import { buildCollectionView } from './collection-view';
import { NO_PRICE_RANGE } from './price-filter';
import { generateLargeSample } from './sample-data';

const sample = generateLargeSample(30);
const view = buildCollectionView({
  ownership: {
    collection: sample.collection,
    tags: { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} },
    printingCodes: sample.printingCodes,
    catalog: sample.catalog,
  },
  decks: [],
  locks: [],
  folders: sample.folders,
  banData: null,
  today: '2026-12-25',
});
const input = collectionSearchInput(view, sample.catalog);
const base: CollectionQueryBase = { input, groups: buildGroups(input), tiles: view.tiles, prices: null };
const query = { text: '', filters: emptyFilters(), price: NO_PRICE_RANGE, sort: 'set' } as const;

describe('collection-query', () => {
  it('FRND-058 (c): without tags there is no Your tags group', () => {
    expect(base.groups.map((g) => g.id)).toContain('set');
    expect(base.groups.map((g) => g.id)).not.toContain('tag');
  });

  it('FRND-058 (c): text and filters keep the place\'s matching tiles only', () => {
    expect(queryCollection(base, query)).toHaveLength(view.tiles.length);
    const gna = queryCollection(base, { ...query, filters: withGroupValues(emptyFilters(), 'set', ['GNA']) });
    expect(gna.length).toBeGreaterThan(0);
    expect(gna.length).toBeLessThan(view.tiles.length);
    expect(gna.every((t) => sample.catalog.printings[t.printingId!].setCode === 'GNA')).toBe(true);
    const one = view.tiles[0];
    const here = { ...base, tiles: view.tiles.filter((t) => t !== one) };
    expect(queryCollection(here, query)).not.toContain(one);
  });

  it('COLL-141, COLL-142: the price range and the price sorts read each tile\'s price, and do nothing while prices aren\'t shown', () => {
    const [a, b, c] = view.tiles;
    const cents = new Map([[a.entryId, 300], [b.entryId, 100]]);
    const prices = new Map(view.tiles.map((t) => [t.entryId, { cents: cents.get(t.entryId) ?? null } as CopyPrice]));
    const priced = { ...base, tiles: [a, b, c], prices };
    expect(queryCollection(priced, { ...query, sort: 'price-asc' }).slice(0, 2)).toEqual([b, a]);
    const upTo1 = { ...query, price: { min: null, max: 100, noPrice: false } };
    expect(queryCollection(priced, upTo1)).toEqual([b]);
    expect(queryCollection({ ...priced, prices: null }, upTo1)).toHaveLength(3);
    expect(shownSort('price-asc', false)).toBe('set');
    expect(shownSort('price-asc', true)).toBe('price-asc');
  });

  it('SEARCH-053: the count is of distinct cards', () => {
    expect(countCollection(base, query)).toBe(new Set(view.tiles.map((t) => t.cardKey)).size);
  });

  it('FRND-058 (f), SEARCH-052, COPY-017: the words of no match and of an empty place', () => {
    expect(noMatchText({ text: ' zzz ', filtered: false, place: null })).toBe('No cards match “zzz”.');
    expect(noMatchText({ text: 'zzz', filtered: true, place: null })).toBe('No cards match these filters.');
    expect(noMatchText({ text: '', filtered: true, place: 'Card Inbox' })).toBe('No cards in Card Inbox match these filters.');
    expect(emptyPlaceText('Binder')).toBe('Nothing in Binder yet');
    expect(emptyPlaceText(null)).toBe('No copies here.');
  });
});
