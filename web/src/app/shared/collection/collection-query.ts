/**
 * The Collection list's query as pure functions (SPEC-014 SEARCH-061, SPEC-007 COLL-141, COLL-142; SPEC-018 FRND-058
 * (c)): what is searched, each tile's price, the tiles of a place that match, in order. No Angular, no storage. A
 * friend's Collection uses it; `collection-page.ts` still has its own copy of these steps.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { catalogId } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks';
import type { CopyPrice } from '../prices/prices';
import type { StoredTags } from '../storage/records';
import { type CardFilters, type CardSearchInput, type FilterGroup, NO_MATCH_FILTERS, matchItems } from '../search/card-search';
import {
  type CollectionSort,
  type CollectionTile,
  type CollectionView,
  distinctCards,
  isPriceSort,
  searchItems,
  sortTiles,
} from './collection-view';
import { type PriceRange, priceActive, priceMatches, tilePrice } from './price-filter';

/** SEARCH-061: the Collection host's base set. Without `tags` there is no Your tags group (SEARCH-036). */
export function collectionSearchInput(view: CollectionView, catalog: CollectionCatalogView, tags?: StoredTags): CardSearchInput {
  return {
    host: 'collection',
    items: searchItems(view, catalog),
    sets: catalog.sets,
    banStatus: view.banUnknown ? null : (key) => view.cards.get(key)?.ban.status ?? 'unknown',
    ...(tags && { tags }),
  };
}

/** PRICE-130: each tile's one-copy price, by entry id (CARD-087 (d): under the id the printing's price is kept). */
export function tilePrices(view: CollectionView, catalog: CollectionCatalogView, doc: TcgPriceDoc | null): ReadonlyMap<string, CopyPrice> {
  return new Map(
    view.tiles.map((t) => [
      t.entryId,
      tilePrice(
        doc,
        { kind: t.kind, printingId: t.printingId ? catalogId(catalog, t.cardKey, t.printingId) : t.printingId, mark: t.mark },
        view.cards.get(t.cardKey)?.card.defaultPrintingId,
      ),
    ]),
  );
}

/** COLL-142 (g): a price sort while prices aren't shown is the default order. */
export const shownSort = (sort: CollectionSort, pricesShown: boolean): CollectionSort =>
  isPriceSort(sort) && !pricesShown ? 'set' : sort;

/** What a query runs over. `prices` is null while prices aren't shown. */
export interface CollectionQueryBase {
  readonly input: CardSearchInput;
  readonly groups: readonly FilterGroup[];
  /** The tiles of the place shown, unfiltered. */
  readonly tiles: readonly CollectionTile[];
  readonly prices: ReadonlyMap<string, CopyPrice> | null;
}

export interface CollectionListQuery {
  readonly text: string;
  readonly filters: CardFilters;
  readonly price: PriceRange;
  readonly sort: CollectionSort;
}

/** Whether the price range filters: one is set and prices are shown (COLL-142 (g)). */
export const priceFilters = (base: Pick<CollectionQueryBase, 'prices'>, price: PriceRange): boolean =>
  base.prices !== null && priceActive(price);

/** The matching tiles of the place, in the chosen order (COLL-108, COLL-141, COLL-142 (d): the price is tested per tile). */
export function queryCollection(base: CollectionQueryBase, q: CollectionListQuery): CollectionTile[] {
  const ids = new Set(matchItems(base.input, base.groups, { ...q.filters, text: q.text }));
  const cents = (t: CollectionTile) => base.prices?.get(t.entryId)?.cents ?? null;
  const byPrice = priceFilters(base, q.price);
  return sortTiles(
    base.tiles.filter((t) => ids.has(t.entryId) && (!byPrice || priceMatches(cents(t), q.price))),
    shownSort(q.sort, base.prices !== null),
    cents,
  );
}

/** SEARCH-053: the phone sheet's "Show n cards", distinct cards as the count line. */
export const countCollection = (base: CollectionQueryBase, q: CollectionListQuery): number => distinctCards(queryCollection(base, q));

/** COPY-017: a place that holds nothing. */
export const emptyPlaceText = (folderName: string | null): string => (folderName === null ? 'No copies here.' : `Nothing in ${folderName} yet`);

/**
 * SEARCH-052, COPY-017: the no-match heading. With a filter on "No cards match these filters." (in a place: "No cards in
 * Card Inbox match these filters."), with only text "No cards match “zzz”.".
 */
export function noMatchText(q: { readonly text: string; readonly filtered: boolean; readonly place: string | null }): string {
  if (!q.filtered) return `No cards match “${q.text.trim()}”.`;
  return q.place === null ? NO_MATCH_FILTERS : `No cards in ${q.place} match these filters.`;
}
