/**
 * SPEC-014 SEARCH-070 for a card list whose query lives in the address only (SPEC-018 FRND-058 (b)): `q`, `sort`, the
 * filter keys and, where the list has it, the price range (SPEC-007 COLL-142 (e)). Pure: no Angular, no storage.
 */
import { NO_PRICE_RANGE, PRICE_PARAM_KEYS, type PriceRange, parsePriceParams, priceParams } from '../collection/price-filter';
import type { AddressCodec } from './address-state';
import { FILTER_PARAM_KEYS } from './card-search';

export interface CardQuery<S extends string> {
  readonly text: string;
  readonly sort: S;
  /**
   * The filter keys as the address has them (`filterRecord`), read against the groups when they are used. So a filter in
   * a link survives until its group is there (the ban list comes after the cards).
   */
  readonly filters: Readonly<Record<string, string>>;
  readonly price: PriceRange;
}

export function cardQueryCodec<S extends string>(o: {
  readonly parseSort: (raw: string | null) => S;
  readonly defaultSort: S;
  /** The list has the price filter. */
  readonly price?: boolean;
}): AddressCodec<CardQuery<S>> {
  return {
    keys: ['q', 'sort', ...FILTER_PARAM_KEYS, ...(o.price ? PRICE_PARAM_KEYS : [])],
    parse: (get) => {
      const filters: Record<string, string> = {};
      for (const k of FILTER_PARAM_KEYS) {
        const v = get(k);
        if (v !== null) filters[k] = v;
      }
      return {
        text: get('q') ?? '',
        sort: o.parseSort(get('sort')),
        filters,
        price: o.price ? parsePriceParams(get).range : NO_PRICE_RANGE,
      };
    },
    params: (q) => [
      ...(q.text.trim() ? [['q', q.text] as const] : []),
      ...(q.sort === o.defaultSort ? [] : [['sort', q.sort] as const]),
      ...Object.entries(q.filters),
      ...(o.price ? priceParams(q.price) : []),
    ],
  };
}
