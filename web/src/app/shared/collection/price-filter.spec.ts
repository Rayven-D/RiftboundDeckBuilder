/**
 * H-1733: the pure part of the Collection price sorts and price filter (SPEC-007 COLL-141, COLL-142; SPEC-021 PRICE-130).
 * The page, the tile chip and the panel are in pages/collection/collection-price.spec.ts.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { parseUrlQuery, sortFromStored, sortTiles, storedSort, type CollectionTile } from './collection-view';
import {
  NO_PRICE_RANGE,
  PRICE_STOPS,
  type PriceRange,
  handleText,
  moveHandle,
  nearestHandle,
  parsePriceParams,
  priceActive,
  priceChipText,
  priceMatches,
  priceParams,
  rangeText,
  tilePrice,
} from './price-filter';

const tile = (entryId: string, order: number, name = entryId, copies = 1) =>
  ({ entryId, order, name, copies }) as unknown as CollectionTile;
const range = (min: number | null, max: number | null, noPrice = false): PriceRange => ({ min, max, noPrice });
const parse = (q: string) => {
  const p = new URLSearchParams(q);
  return parsePriceParams((k) => p.get(k));
};

describe('COLL-141 / SPEC-007 AC 98: the two price sorts', () => {
  // Set order: OGN-012 $0.40, FOIL $1.10, OGN-012a $2.50, OGN-030 $5.57, UNL-T01 (no price).
  const tiles = [tile('base', 0, 'Ion', 4), tile('foil', 1), tile('alt', 2), tile('rush', 3), tile('token', 4)];
  const cents: Record<string, number | null> = { base: 40, foil: 110, alt: 250, rush: 557, token: null };
  const ids = (sort: 'price-asc' | 'price-desc', t = tiles) =>
    sortTiles(t, sort, (x) => cents[x.entryId] ?? null).map((x) => x.entryId);

  it('COLL-141 AC 98: low to high by one copy’s price (the ×4 tile first at $0.40), no price last', () => {
    expect(ids('price-asc')).toEqual(['base', 'foil', 'alt', 'rush', 'token']);
  });

  it('COLL-141 AC 98: high to low keeps the no-price tile last', () => {
    expect(ids('price-desc')).toEqual(['rush', 'alt', 'foil', 'base', 'token']);
  });

  it('COLL-141 (c) AC 98: ties and no-price tiles keep the default order in both sorts, never flipped', () => {
    cents['promo'] = 40;
    cents['token2'] = null;
    const all = [tiles[0], tile('promo', 0.5), ...tiles.slice(1), tile('token2', 5)];
    expect(ids('price-asc', all).slice(0, 2)).toEqual(['base', 'promo']);
    expect(ids('price-desc', all).slice(3, 5)).toEqual(['base', 'promo']);
    expect(ids('price-asc', all).slice(-2)).toEqual(['token', 'token2']);
    expect(ids('price-desc', all).slice(-2)).toEqual(['token', 'token2']);
  });

  it('COLL-141 (g): `sort=price-asc` / `price-desc` in the address and the remembered {field: "price", dir}', () => {
    for (const s of ['price-asc', 'price-desc'] as const) {
      expect(parseUrlQuery({ q: null, sort: s })).toEqual({ text: '', sort: s, ignored: 0 });
      expect(sortFromStored(storedSort(s))).toBe(s);
    }
    expect(storedSort('price-desc')).toEqual({ field: 'price', dir: 'desc' });
  });
});

describe('PRICE-130: the price a tile is sorted and filtered by', () => {
  const doc = { p: { 'OGN-012': { id: 1, n: 0.4, f: 1.1 }, 'OGN-030': { id: 3, n: 5.57 } } } as unknown as TcgPriceDoc;
  const t = (printingId: string | null, mark?: 'f') => ({ kind: printingId ? 'printing' : 'unassigned', printingId, mark }) as never;

  it('PRICE-130: the tile’s own mark kind, in whole cents; a foil tile with no Foil price takes the non-foil one', () => {
    expect(tilePrice(doc, t('OGN-012'), 'OGN-012').cents).toBe(40);
    expect(tilePrice(doc, t('OGN-012', 'f'), 'OGN-012').cents).toBe(110);
    expect(tilePrice(doc, t('OGN-030', 'f'), 'OGN-030').cents).toBe(557);
  });

  it('PRICE-130: copies with no printing take the default printing’s price; no price is null, never 0', () => {
    expect(tilePrice(doc, t(null), 'OGN-012').cents).toBe(40);
    expect(tilePrice(doc, t('UNL-T01'), 'UNL-T01').cents).toBeNull();
    expect(tilePrice(doc, t(null), undefined).cents).toBeNull();
    expect(tilePrice(null, t('OGN-012'), 'OGN-012').cents).toBeNull();
  });
});

describe('COLL-142 / SPEC-007 AC 99: the range and the toggle', () => {
  it('COLL-142 (a): 14 stops from $0 to $1,000', () => {
    expect(PRICE_STOPS).toHaveLength(14);
    expect(PRICE_STOPS[0]).toBe(0);
    expect(PRICE_STOPS[13]).toBe(100000);
  });

  it('COLL-142 (b), (d) AC 99: both ends inclusive ($5.00 shows in $1.00 to $5.00); no price only with the toggle', () => {
    const r = range(100, 500);
    expect([40, 100, 110, 250, 500, 557].map((c) => priceMatches(c, r))).toEqual([false, true, true, true, true, false]);
    expect(priceMatches(null, r)).toBe(false);
    expect(priceMatches(null, range(100, 500, true))).toBe(true);
    expect(priceMatches(null, NO_PRICE_RANGE)).toBe(true);
    expect(priceMatches(null, range(null, null, true))).toBe(true);
  });

  it('COLL-142 (c): a full range filters nothing, the toggle alone included', () => {
    expect(priceActive(NO_PRICE_RANGE)).toBe(false);
    expect(priceActive(range(null, null, true))).toBe(false);
    expect(priceActive(range(100, null))).toBe(true);
    expect(priceMatches(0, NO_PRICE_RANGE)).toBe(true);
  });

  it('COLL-142 AC 99: the range text and the chip text', () => {
    expect(rangeText(NO_PRICE_RANGE)).toBe('Any price');
    expect(rangeText(range(100, 500))).toBe('$1.00 to $5.00');
    expect(rangeText(range(null, 500))).toBe('Up to $5.00');
    expect(rangeText(range(100, null))).toBe('$1.00 or more');
    expect(priceChipText(range(100, 500))).toBe('Price: $1.00 to $5.00');
    expect(priceChipText(range(100, 500, true))).toBe('Price: $1.00 to $5.00 or no price info');
    expect(priceChipText(range(null, 500))).toBe('Price: up to $5.00');
    expect(priceChipText(range(100, null))).toBe('Price: $1.00 or more');
  });

  it('COLL-142 (a) AC 102: handles stay one stop apart; the ends mean no limit and say so', () => {
    expect(moveHandle(NO_PRICE_RANGE, 'low', 4)).toEqual(range(100, null));
    expect(moveHandle(range(null, 500), 'low', 99)).toEqual(range(200, 500));
    expect(moveHandle(range(100, null), 'high', 0)).toEqual(range(100, 200));
    expect(moveHandle(range(100, 500), 'low', 0)).toEqual(range(null, 500));
    expect(moveHandle(range(100, 500), 'high', 13)).toEqual(range(100, null));
    expect(handleText(NO_PRICE_RANGE, 'low')).toBe('No lower limit');
    expect(handleText(NO_PRICE_RANGE, 'high')).toBe('No upper limit');
    expect(handleText(range(100, 500), 'low')).toBe('$1.00');
  });

  it('COLL-142 (f) AC 102: a tap moves the nearest handle', () => {
    const r = range(100, 2000); // indexes 4 and 8
    expect(nearestHandle(r, 2)).toBe('low');
    expect(nearestHandle(r, 5)).toBe('low');
    expect(nearestHandle(r, 7)).toBe('high');
    expect(nearestHandle(r, 12)).toBe('high');
  });
});

describe('COLL-142 (e) / SPEC-007 AC 100: the price keys of the address', () => {
  it('COLL-142 AC 99 AC 100: written as dollars, only while a range is set', () => {
    expect(priceParams(range(100, 500))).toEqual([['priceMin', '1'], ['priceMax', '5']]);
    expect(priceParams(range(25, null, true))).toEqual([['priceMin', '0.25'], ['noPrice', '1']]);
    expect(priceParams(range(null, null, true))).toEqual([]);
    expect(parse('priceMin=0.25&noPrice=1')).toEqual({ range: range(25, null, true), ignored: 0 });
  });

  it('COLL-142 AC 100: a value that is not a stop, or a range upside down, is dropped and counted', () => {
    expect(parse('priceMin=3')).toEqual({ range: NO_PRICE_RANGE, ignored: 1 });
    expect(parse('priceMin=5&priceMax=1')).toEqual({ range: NO_PRICE_RANGE, ignored: 1 });
    expect(parse('priceMin=abc').ignored).toBe(1);
    expect(parse('priceMin=1&noPrice=2')).toEqual({ range: range(100, null), ignored: 1 });
  });

  it('COLL-142 AC 100: `noPrice=1` alone is no filter and no notice; the ends are no limit', () => {
    expect(parse('noPrice=1')).toEqual({ range: NO_PRICE_RANGE, ignored: 0 });
    expect(parse('priceMin=0&priceMax=1000')).toEqual({ range: NO_PRICE_RANGE, ignored: 0 });
  });
});
