/**
 * SPEC-020 SCAN-054, SCAN-061 (H-1229): the picker's "None of these" search, one result per printing, matching a card
 * name or a printing code exactly as SEARCH-010 and SEARCH-015 do (the same `matchItems` over `printingItems`, the
 * collection add search's base set), in the base set's order (name, then printing order).
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { emptyFilters, matchItems, printingItems, type CardSearchInput } from '../search/card-search';
import type { ScanCatalog, ScanPrinting } from './scan-catalog';

/** SEARCH-065: results are shown 60 at a time, then "Show more cards". */
export const SCAN_SEARCH_PAGE = 60;

export type ScanSearch = (query: string) => ScanPrinting[];

export function makeScanSearch(catalog: CollectionCatalogView, scan: ScanCatalog): ScanSearch {
  const input: CardSearchInput = { host: 'collection-add', items: printingItems(catalog), sets: catalog.sets, banStatus: null };
  const filters = emptyFilters();
  return (query) => {
    const text = query.trim();
    if (!text) return [];
    const ids = new Set(matchItems(input, [], { ...filters, text }));
    return input.items.filter((i) => ids.has(i.id)).flatMap((i) => scan.byId.get(i.id) ?? []);
  };
}
