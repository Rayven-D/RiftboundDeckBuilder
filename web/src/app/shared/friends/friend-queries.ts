/**
 * SPEC-018 FRND-058 (b) to (e) (H-1880, H-1881): what the search, filters and sorts of a friend's Collection, Decks and
 * Wishlist offer, and how they read from the address. They are your own pages' without the parts the friend's view does
 * not carry (FRND-057: tags, source, dates, "Needed for"). Pure: no Angular, no storage; nothing here is ever saved.
 */
import type { AddressCodec } from '../search/address-state';
import { cardQueryCodec } from '../search/card-query-address';
import { type CollectionSort, parseUrlQuery } from '../collection/collection-view';
import { DECK_SORTS, type DeckListEntry, type DeckListQuery, deckQueryParams, parseDeckQuery } from '../deck/deck-list';
import { WISHLIST_SORTS, type WishlistSort, parseWishSort } from '../wishlist/wishlist-page-view';

/** (c): the Collection's keys, with the price range. */
export const FRIEND_COLLECTION_QUERY = cardQueryCodec<CollectionSort>({
  parseSort: (raw) => parseUrlQuery({ sort: raw }).sort,
  defaultSort: 'set',
  price: true,
});

/** (e): without the Deck sort. */
export const FRIEND_WISH_SORTS = WISHLIST_SORTS.filter((s) => s.value !== 'deck');

export const FRIEND_WISH_QUERY = cardQueryCodec<WishlistSort>({
  parseSort: (raw) => (raw === 'deck' ? 'recent' : parseWishSort(raw)),
  defaultSort: 'recent',
});

/** (d): without "Date added". "Last updated" stays: it is the order the view sends (FRND-052). */
export const FRIEND_DECK_SORTS = DECK_SORTS.filter((s) => s.value !== 'added');

/** (d): your own Decks' keys; a `source` or `sort=added` in a link is not read. */
export const FRIEND_DECK_QUERY: AddressCodec<DeckListQuery> = {
  keys: ['q', 'own', 'lock', 'legality', 'source', 'sort'],
  parse: (get) => {
    const sort = get('sort');
    return parseDeckQuery({
      q: get('q'),
      own: get('own'),
      lock: get('lock'),
      legality: get('legality'),
      sort: sort === 'added' ? null : sort,
    }).query;
  },
  params: (q) =>
    Object.entries({ ...deckQueryParams(q), source: null }).flatMap(([k, v]) => (v === null ? [] : [[k, v] as const])),
};

/**
 * (d), FRND-053 (b): a deck with hidden cards has no legality verdict, so it matches none of the three legality filters
 * (as a 2v2 deck, OWN-155 (d)). The verdict worked out from the visible cards alone would give away that some are missing.
 */
export function withoutHiddenVerdicts(entries: readonly DeckListEntry[], hiddenCount: (deckId: string) => number): DeckListEntry[] {
  return entries.map((e) => (hiddenCount(e.deck.id) > 0 ? { ...e, summary: { ...e.summary, legalityShown: false } } : e));
}
