import { type NamedCard, displayName } from '../../core/cards/display-names';
import type { CollectionCatalogView } from '../../core/decks';
import type { SearchItem } from '../search/card-search';

/** SEARCH-060: the deck editor's two sorts, by name, or by the default printing's set and number, then name. */
export function sortEditorItems(items: SearchItem[], catalog: CollectionCatalogView, sort: string): SearchItem[] {
  const setKey = (k: string) => {
    const p = catalog.printings[catalog.cards[k].defaultPrintingId];
    return p ? `${p.setCode}\n${p.collectorNumber.padStart(6, '0')}` : '\uffff';
  };
  const byName = (a: { card: NamedCard }, b: { card: NamedCard }) => displayName(a.card).localeCompare(displayName(b.card));
  return sort === 'set' ? items.sort((a, b) => setKey(a.id).localeCompare(setKey(b.id)) || byName(a, b)) : items.sort(byName);
}
