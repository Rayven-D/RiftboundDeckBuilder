/**
 * SPEC-016 (Wishlist) data contract: the computed shapes. The stored shapes (`WishlistEntryId`, `WishlistEntry`,
 * `StoredWishlist`, `WishlistStore`) live in `shared/storage/records`.
 */
import type { CardKey, WishlistEntry, WishlistEntryId, StoredWishlist, UserDeck } from '../../shared/storage/records';
import type { CardPlaces, PlacesView } from '../copies/types';
import type { BanStatus, CollectionCatalogView } from '../decks/types';

export interface WishlistInput {
  wishlist: StoredWishlist;
  decks: readonly UserDeck[];
  /** H-758: ids of deck records that exist but aren't in `decks` (can't be read here); their `fromDecks` keys stay. */
  keptDeckIds?: readonly string[];
  places: PlacesView;
  catalog: CollectionCatalogView;
  /** Standard, global, today (SPEC-002 `banStatus`); 'unknown' while ban data is not loaded (WISH-084). */
  banStatus: (cardKey: CardKey) => BanStatus | 'unknown';
}

/** WISH-060, WISH-061. */
export interface NeededFor {
  deckId: string;
  deckName: string;
  needs: number;
}

export interface WishlistEntryView {
  entry: WishlistEntry;
  /** null = the card is no longer in the card data (WISH-082 (b)). */
  cardName: string | null;
  /** SPEC-007 COLL-101 (e), or "Printing no longer found: <id>" (WISH-082 (c)). */
  printingLabel: string;
  imageUrl: string | null;
  /** COLL-135: `variant.kind` of the printing whose art the tile shows (ribbon "AA" / "ON"); absent = none. */
  variantKind?: string | null;
  /** COLL-135 (k): that printing's `recordTypes`. */
  variantRecordTypes?: readonly string[] | null;
  /** WISH-086 / SPEC-001 CARD-086: the entry's own printing is a stand-in, so its picture has the stand-in label. */
  standInPicture?: true;
  /** Σ fromDecks ≥ 1. */
  deckLinked: boolean;
  /** Live, Decks list order. */
  neededFor: NeededFor[];
  /** "Needed for Jinx Aggro" | "Needed for 2 decks" | null. */
  chipText: string | null;
  owned: number;
  ownedThisPrinting: number | null;
  places: CardPlaces | null;
  ban: BanStatus | 'unknown';
}

export interface WishlistView {
  entries: WishlistEntryView[];
  cardCount: number;
  copiesWanted: number;
}

/** WISH-051…054. */
export interface AddMissingResult {
  /** `entryId` null = a new entry. */
  changes: { entryId: WishlistEntryId | null; cardKey: CardKey; added: number }[];
  addedCopies: number;
  addedCards: number;
  /** Σ min(missing, free). */
  coveredByFree: number;
  skippedUnknown: number;
  didNotFit: number;
}

/** WISH-070…073. */
export interface ArrivalResult {
  /** `after` 0 = removed. */
  changes: { entryId: WishlistEntryId; before: number; after: number }[];
  /** e in the WISH-074 sentence. */
  removedCount: number;
}

/**
 * What an action did, per entry: the value before and right after it (null = absent). Undo puts back `before` for each
 * entry still equal to `after` (WISH-042, WISH-054 (a), WISH-076). Device-local; never synced (SYNC-019).
 */
export type WishlistUndo = { id: WishlistEntryId; before: WishlistEntry | null; after: WishlistEntry | null }[];
