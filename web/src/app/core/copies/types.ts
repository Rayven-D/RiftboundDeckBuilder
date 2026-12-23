/**
 * SPEC-015 (Physical Copies and Folders) data contract: the computed shapes. The stored shapes (`CopyKey`,
 * `CopyCounts`, `Folder`, `StoredFolders`, `DeckLock`, `StoredDeckLocks` v3) live in `shared/storage/records`.
 */
import type { MarkCounts, PlaceMark } from '@shared/marks';
import type {
  CardKey,
  CopyKey,
  FolderId,
  IsoDateTime,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  TagId,
  UserDeck,
} from '../../shared/storage/records';
import type { CollectionCatalogView } from '../decks/types';

export type PlaceRef =
  | { kind: 'none' }
  | { kind: 'folder'; folderId: FolderId }
  | { kind: 'deck'; deckId: string };

/**
 * n copies of (cardKey, copyKey) from one place to another (COPY-020). A move **to** `none` lowers the source only:
 * Card Inbox is derived (COPY-003). In a removal (`planRemoval`, `repairPlacements`) the copies leave the collection
 * as well; the collection change is the caller's.
 */
export interface CopyMove {
  cardKey: CardKey;
  copyKey: CopyKey;
  /**
   * SPEC-015 0.10 COPY-108 (c) (H-1521): the mark kind of the copies that move (`n` = unmarked). Absent = taken from the
   * From place unmarked first, then foil only, promo only, foil and promo (COPY-108 (d), (f)); the engine resolves it.
   * Every move the engine returns carries one.
   */
  mark?: PlaceMark;
  count: number;
  from: PlaceRef;
  to: PlaceRef;
}

/**
 * COPY-034 input. Builder readings (*default, proposed*): `catalog` may be null (no card data yet): then take order
 * within a group falls back to `printingId` and unknown cards are not checked; `readOnlyDeckIds` are the decks that
 * can't be written (DECK-091, COPY-008): they hold but nothing moves into or out of them. `locks` null = the lock
 * store is unreadable (COPY-102: no deck counts as locked).
 */
export interface PlacesInput {
  collection: StoredCollection;
  tags: StoredTags;
  folders: StoredFolders;
  decks: readonly UserDeck[];
  locks: StoredDeckLocks | null;
  catalog: CollectionCatalogView | null;
  readOnlyDeckIds?: ReadonlySet<string>;
}

export interface CardPlaceRow {
  place: PlaceRef;
  copyKey: CopyKey;
  count: number;
  /** COPY-108 (a) (H-1521): the row's marked copies (Card Inbox: the remainder); absent = all unmarked. */
  marks?: MarkCounts;
  excluded: boolean;
  excludedByTagIds: TagId[];
}

/** One card, every place (COPY-070). Rows: Card Inbox, folders in folder order, decks in Decks list order. */
export interface CardPlaces {
  cardKey: CardKey;
  /** SPEC-003 quantity. */
  owned: number;
  rows: CardPlaceRow[];
  /** free(k). */
  free: number;
  /** Excluded copies in deck-allowed places (COPY-041). */
  excludedFree: number;
  inFoldersNotForDecks: number;
}

/** One deck, one card (SPEC-005 reads this). */
export interface DeckHolding {
  deckId: string;
  cardKey: CardKey;
  need: number;
  held: number;
  heldExcluded: number;
  missing: number;
  extra: number;
  heldByCopyKey: Record<CopyKey, number>;
  /** held + free (COPY-077). */
  availableTo: number;
  /** COPY-078: other decks holding copies of the card, Decks list order. */
  otherDecks: { deckId: string; deckName: string; holds: number; locked: boolean }[];
}

export interface DeckPlaces {
  complete: boolean;
  locked: boolean;
  /** The deck lock's `lockedAt` (never shown); null when unlocked. Not in the spec's shape. */
  lockedAt: IsoDateTime | null;
  cards: Record<CardKey, DeckHolding>;
}

export interface PlacesView {
  byCard: Record<CardKey, CardPlaces>;
  byDeck: Record<string, DeckPlaces>;
  folderCounts: Record<FolderId, { copies: number; cards: number; excludedCopies: number }>;
  noneCounts: { copies: number; cards: number };
  inDecksCounts: { copies: number; cards: number };
  /** The lock store could not be read (COPY-102). Not in the spec's shape. */
  locksIgnored: boolean;
}

export interface AutoFillResult {
  moves: CopyMove[];
  released: number;
  taken: number;
  shortBy: Record<CardKey, number>;
}

/** COPY-067 (v0.4): one deck of an import fill; `moves` are from Card Inbox or a folder into this deck. */
export interface ImportFillDeck {
  deckId: string;
  deckName: string;
  moves: CopyMove[];
  taken: number;
}

/** COPY-067: oldest `createdAt` first, only decks that take at least one copy. */
export interface ImportFillPlan {
  decks: ImportFillDeck[];
  taken: number;
}

export interface RemovalOption {
  place: PlaceRef;
  has: number;
  suggested: number;
  unlocksDeck: boolean;
}

export interface RemovalLine {
  cardKey: CardKey;
  copyKey: CopyKey;
  toRemove: number;
  options: RemovalOption[];
}

/** COPY-109 (H-1521): copies of one kind in one place relabelled as another kind; no copy moves. */
export interface MarkRelabel {
  cardKey: CardKey;
  copyKey: CopyKey;
  place: PlaceRef;
  from: PlaceMark;
  to: PlaceMark;
  count: number;
}

export interface RemovalPlan {
  /** Copies taken from Card Inbox at once (COPY-061); `to` is none (the copies leave the collection). */
  fromNone: CopyMove[];
  /** "Where should the rest come from?" lines (COPY-062); empty = the step is skipped. */
  lines: RemovalLine[];
  /** COPY-063: decks whose copies are re-keyed to the newly added printing of the same card (they keep their count). */
  reKeyed: CopyMove[];
}
