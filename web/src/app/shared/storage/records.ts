/**
 * Stored record shapes of the browser stores, copied from the specs' data contracts:
 * SPEC-003 `StoredCollection` / `CollectionStore`, SPEC-006 `UserDeck` / `DeckStore`,
 * SPEC-007 `StoredTags` / `TagStore` (with SPEC-010 SYNC-016: `schemaVersion: 3`, short tag ids),
 * SPEC-007 `StoredPrintingCodes`, `StoredViewState`, SPEC-015 `StoredFolders` / `FolderStore` and `StoredDeckLocks` v3
 * (`DeckLock`, one per locked deck) / `DeckLockStore`; SPEC-008 v0.6 `StoredNameLocks` (v2, `NameLock`) is read only as
 * migration input (COPY-093).
 *
 * Pure types and small guards only: no Angular, no storage access.
 */
import type { CopyMarks, PlaceMarks } from '@shared/marks';
import type { SharingMaps } from '@shared/sharing';

export type CardKey = string;
export type PrintingId = string;
export type PrintingCode = string;
/** 'YYYY-MM-DD'. */
export type IsoDate = string;
/** ISO 8601 UTC. */
export type IsoDateTime = string;

// ---- SPEC-003 ----
export interface CollectionCard {
  quantity: number;
  byPrinting: Record<PrintingId, number>;
  /**
   * SPEC-003 0.28 IMP-083 (b), (c): foil and promo marks per copy key (`printingId` or `u`); absent = every copy unmarked.
   * Never displayed (RJ: "Not display for it yet"); `schemaVersion` stays 1 and nothing is migrated.
   */
  marks?: CopyMarks;
}

export interface StoredCollection {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
  catalogVersion: string;
  cards: Record<CardKey, CollectionCard>;
}

/** `updatedAt` of the empty Undo snapshot kept when an import commit had no collection before it (IMP-052). */
export const EMPTY_SNAPSHOT_AT = '1970-01-01T00:00:00.000Z';

export interface CollectionStore {
  load(): Promise<StoredCollection | null>;
  save(c: StoredCollection): Promise<void>;
  loadPrevious(): Promise<StoredCollection | null>;
}

// ---- SPEC-007 (+ SYNC-016) ----
/** `t_` + 6 characters from [0-9A-Za-z] (SYNC-016). Older ids are migrated on load. */
export type TagId = string;
export type TagColour = 'grey' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple';
export const TAG_COLOURS: readonly TagColour[] = [
  'grey',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
];
/**
 * `p:<printingId>` or `u:<cardKey>`. SPEC-007 writes this as the template literal
 * `` `p:${PrintingId}` | `u:${CardKey}` ``; it is kept as `string` here because sync merges and
 * validates keys read from untrusted documents (SYNC-013) before they are known to match.
 */
export type TagTarget = string;

export interface Tag {
  id: TagId;
  label: string;
  key: string;
  colour: TagColour | null;
  excludeFromDecks: boolean;
  createdAt: IsoDateTime;
}

export interface StoredTags {
  schemaVersion: 3;
  updatedAt: IsoDateTime;
  tags: Tag[];
  assignments: Record<TagTarget, TagId[]>;
}

export interface TagStore {
  load(): Promise<StoredTags | null>;
  save(t: StoredTags): Promise<void>;
}

export interface StoredPrintingCodes {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
  codes: Record<
    PrintingId,
    { code: PrintingCode; cardKey: CardKey; lastSeenCatalogVersion: string }
  >;
}

export interface PrintingCodeStore {
  load(): Promise<StoredPrintingCodes | null>;
  save(c: StoredPrintingCodes): Promise<void>;
}

/**
 * SPEC-007 `StoredViewState`. Only the tag filter is typed here: it is the one part another store
 * rewrites (SYNC-016 migration). The rest of `CollectionQuery` belongs to the Collection page (not built).
 */
export interface ViewQuery {
  tags: { ids: string[]; mode: 'any' | 'all' };
  [field: string]: unknown;
}
export interface StoredViewState {
  schemaVersion: 2;
  updatedAt: IsoDateTime;
  query: ViewQuery;
  savedViews?: { id: string; name: string; query: ViewQuery }[];
  /** SPEC-014 SEARCH-075 (H-1101): the set the Set checklist showed last. */
  checklistSet?: string;
}
export interface CollectionViewStateStore {
  load(): Promise<StoredViewState | null>;
  save(s: StoredViewState): Promise<void>;
}

// ---- SPEC-006 ----
/** SPEC-006 v0.22 DECK-075: a deck stores one deck format, Standard or 2v2 (SPEC-002 LEGAL-F01; H-711 stores it, H-720 checks 2v2). */
export type FormatId = 'standard' | '2v2';
export const FORMAT_IDS: readonly FormatId[] = ['standard', '2v2'];
export type DeckSourceFormat =
  | 'riot-text'
  | 'plain-text'
  | 'piltover-code'
  | 'tts'
  | 'csv'
  | 'tournament'
  | 'manual';
export const DECK_SOURCE_FORMATS: readonly DeckSourceFormat[] = [
  'riot-text',
  'plain-text',
  'piltover-code',
  'tts',
  'csv',
  'tournament',
  'manual',
];

export interface DeckCard {
  cardKey: CardKey;
  name: string;
  qty: number;
}

export interface UserDeckSource {
  kind: 'user';
  text: string | null;
  url: string | null;
}

export interface TournamentDeckSource {
  kind: 'tournament';
  eventId: string;
  eventName: string;
  eventStartDate: IsoDate;
  eventEndDate: IsoDate;
  region: string;
  decklistId: string;
  publishedRank: number;
  placingLabel: string;
  pilot: string;
  sourceUrl: string;
  addedAt: IsoDateTime;
}

export type DeckSource = UserDeckSource | TournamentDeckSource;

export interface UserDeck {
  schemaVersion: 1;
  id: string;
  name: string;
  format: FormatId;
  source: DeckSource;
  sourceFormat: DeckSourceFormat;
  notes: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  catalogVersion: string;
  duplicatedFrom?: string;
  /** SPEC-006 v0.19 DECK-122: the last Save with a card change in the deck editor; absent = never edited. */
  cardsEditedAt?: IsoDateTime;
  /** SPEC-006 v0.20 DECK-143: set once by "New deck from this version"; at most one of this and `duplicatedFrom`. */
  forkedFrom?: DeckForkedFrom;
  /** SPEC-006 v0.19 DECK-137: the version history (reverse deltas); absent until the first version is recorded. */
  history?: DeckHistory;
  importRemovedLines?: string[];
  /** SPEC-015 COPY-101: the physical copies this deck holds, per card and copy key; absent = holds nothing. */
  copies?: CopyCounts;
  /**
   * SPEC-015 0.10 COPY-108 / SYNC-018 (h) (H-1521): the marked copies among `copies` (cardKey → copy key → f / p / fp);
   * absent = every held copy unmarked. Decks ignore it for every count and view (COPY-108 (d)).
   */
  copyMarks?: PlaceMarks;
  /** SPEC-015 COPY-101: the last copies-only change (a move, an auto-fill release); never moves `updatedAt`. */
  copiesUpdatedAt?: IsoDateTime;
  legend: DeckCard | null;
  champion: DeckCard | null;
  main: DeckCard[];
  sideboard: DeckCard[];
  runes: DeckCard[];
  battlefields: DeckCard[];
}

// ---- SPEC-006 section Q (v0.19 / v0.20): deck version history and fork (DECK-130…144) ----
/** The six deck zones (as `DeckZone` in core/decks). */
export type DeckZoneId = 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields';

/** DECK-137 (b): one (zone, cardKey) whose qty differs between version n (old) and n + 1 (new); 0 = absent. */
export interface DeckDeltaEntry {
  cardKey: CardKey;
  zone: DeckZoneId;
  oldQty: number;
  newQty: number;
  /** Canonical name, the display fallback (DECK-095). */
  name: string;
}

export type DeckVersionKind = 'imported' | 'added' | 'created' | 'duplicated' | 'forked' | 'baseline' | 'edit' | 'restore';

export interface DeckVersionMeta {
  /** 1, 2, 3 … per deck; keeps counting past the window (DECK-130, DECK-137 (a)). */
  n: number;
  savedAt: IsoDateTime;
  kind: DeckVersionKind;
  /** kind 'restore' (DECK-133). */
  restoredFrom?: number;
  /** kind 'forked' (DECK-143) and, as built, 'duplicated' (DECK-136): the original's name at that moment, ≤ 80. */
  fromName?: string;
}

/** DECK-137: the current version is the deck's own zones; `older` is newest first, at most 14 (window of 15). */
export interface DeckHistory {
  current: DeckVersionMeta;
  older: { meta: DeckVersionMeta; toNext: DeckDeltaEntry[] }[];
}

export interface DeckForkedFrom {
  deckId: string;
  version: number;
}

/** Zones that hold card lists, in SPEC-006 field order. */
export const DECK_LIST_ZONES = ['main', 'sideboard', 'runes', 'battlefields'] as const;

export interface DeckStore {
  list(): Promise<UserDeck[]>;
  get(id: string): Promise<UserDeck | null>;
  create(deck: UserDeck): Promise<void>;
  update(deck: UserDeck, basedOnUpdatedAt: IsoDateTime): Promise<'ok' | 'conflict'>;
  delete(id: string): Promise<UserDeck | null>;
}

// ---- SPEC-015 (physical copies and folders, COPY-100…107) ----
/** A printing of the card, or `u` for its unassigned copies (COPY-002, SPEC-007 COLL-002). */
export type CopyKey = PrintingId | 'u';
/** cardKey → copy key → copies (integers ≥ 1; absent = 0, COPY-004). */
export type CopyCounts = Record<CardKey, Record<CopyKey, number>>;
/** `f_` + 6 characters [0-9A-Za-z] (COPY-100, like `TagId`). */
export type FolderId = string;
export type FolderIcon = 'binder' | 'box' | 'topLoader';
export const FOLDER_ICONS: readonly FolderIcon[] = ['binder', 'box', 'topLoader'];
export const FOLDER_ID_PATTERN = /^f_[0-9A-Za-z]{6}$/;

export interface Folder {
  id: FolderId;
  /** Trimmed, 1..40 characters (COPY-010); duplicates allowed (COPY-011). */
  name: string;
  icon: FolderIcon;
  /** "Use cards in this folder for decks", default true (COPY-010). */
  useForDecks: boolean;
  /** Folder order (COPY-014). */
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** COPY-100. Card Inbox is never stored: it is the remainder (COPY-003). */
export interface StoredFolders {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
  /** At most 100 (COPY-016). */
  folders: Folder[];
  placements: Record<FolderId, CopyCounts>;
  /**
   * SPEC-015 0.10 COPY-108 / SYNC-020 `m` (H-1521): each folder's marked copies (cardKey → copy key → f / p / fp);
   * absent = none marked. Card Inbox's marks are the remainder, never stored.
   */
  placementMarks?: Record<FolderId, PlaceMarks>;
  /** COPY-090: set once by the copies migration; a device that sees it set never migrates. */
  copiesMigratedAt: IsoDateTime | null;
}

export interface FolderStore {
  load(): Promise<StoredFolders | null>;
  save(f: StoredFolders): Promise<void>;
}

// ---- SPEC-016 (Wishlist, WISH-010…016, WISH-090) ----
/** `w_` + 6 characters [0-9A-Za-z], unique per account (like `TagId`, `FolderId`). */
export type WishlistEntryId = string;
export const WISHLIST_ENTRY_ID_PATTERN = /^w_[0-9A-Za-z]{6}$/;

/** WISH-010: one wanted card printing with a count. */
export interface WishlistEntry {
  id: WishlistEntryId;
  cardKey: CardKey;
  /** The default printing for an Any entry (WISH-011, WISH-012). */
  printingId: PrintingId;
  /** true = any printing counts; false = only `printingId` (WISH-012, WISH-013). */
  anyPrinting: boolean;
  /** Integer 1..99 (WISH-015). */
  want: number;
  /** deckId → copies added by Add missing; Σ ≤ want (WISH-016, WISH-043). Never shown. */
  fromDecks: Record<string, number>;
  /** Recently added sort; merge winner (WISH-014, WISH-091). */
  createdAt: IsoDateTime;
  /** Per-entry merge (WISH-090). */
  updatedAt: IsoDateTime;
}

/** WISH-090: the wishlist record (cloud `state/wishlist`, SYNC-021). At most 2,000 entries (WISH-015). */
export interface StoredWishlist {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
  entries: WishlistEntry[];
}

/** WISH-090: the store interface (as SYNC-130). A newer or damaged record throws on load and is never overwritten. */
export interface WishlistStore {
  load(): Promise<StoredWishlist | null>;
  save(w: StoredWishlist): Promise<void>;
}

// ---- SPEC-018 (Friends and Visibility, FRND-040…047; SPEC-010 SYNC-172), H-833 ----
/**
 * FRND-040: the local copy of `state/sharing`. The maps hold only hidden items (`h: true`); "shown again" is a
 * tombstone in the sync log (`{ h: false, t }` in the cloud), so an item missing here is visible (FRND-041). The
 * helpers in `@shared/sharing` (`isDeckHidden`, `isCardHidden`, …) read this record and the cloud document alike.
 */
export interface StoredSharing extends SharingMaps {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
}

/** SYNC-172: the store interface (as SYNC-130). A newer or damaged record throws on load and is never overwritten. */
export interface SharingStore {
  load(): Promise<StoredSharing | null>;
  save(s: StoredSharing): Promise<void>;
}

/** COPY-057: one lock per locked deck. */
export interface DeckLock {
  deckId: string;
  /** Lock order in the migration (COPY-091) and the repair (COPY-065) only; never shown. */
  lockedAt: IsoDateTime;
}

/** COPY-102 lock store v3: at most one `DeckLock` per deck. */
export interface StoredDeckLocks {
  schemaVersion: 3;
  updatedAt: IsoDateTime;
  locks: DeckLock[];
}

/** SPEC-010 SYNC-017 v0.22: the `state/locks` map key of a v3 deck lock, `d|<deckId>`. */
export const deckLockKey = (deckId: string): string => `d|${deckId}`;

/**
 * SYNC-017: sorts a `state/locks` key by shape. `d|<deckId>` is v3 (starts with `d|`); a v0.18 key has its pipe at
 * index 36 (`<deckId>|<cardKey>`); a pre-v0.18 key has no pipe (`<deckId>`).
 */
export function parseLockKey(key: string): { shape: 'v3'; deckId: string } | { shape: 'v2'; deckId: string; cardKey: CardKey } | { shape: 'v1'; deckId: string } {
  if (key.startsWith('d|')) return { shape: 'v3', deckId: key.slice(2) };
  const i = key.indexOf('|');
  return i < 0 ? { shape: 'v1', deckId: key } : { shape: 'v2', deckId: key.slice(0, i), cardKey: key.slice(i + 1) };
}

// ---- SPEC-008 v0.6 (card-name locks; migration input only since SPEC-015, COPY-093) ----
/** One card name locked in one deck (SHARE-080). Read only by the copies migration (COPY-091, COPY-093). */
export interface NameLock {
  deckId: string;
  cardKey: CardKey;
  /** Lock order key (SHARE-030); never displayed. */
  lockedAt: IsoDateTime;
}

/** The v2 record (SPEC-008 v0.6): one lock per deck and card name. Never written since SPEC-015 (COPY-102). */
export interface StoredNameLocks {
  schemaVersion: 2;
  updatedAt: IsoDateTime;
  locks: NameLock[];
}

/** The v1 record (SPEC-008 v0.5): one lock per deck. Read only as migration input (COPY-093: every name locked). */
export interface DeckLockV1 {
  deckId: string;
  lockedAt: IsoDateTime;
}
export interface StoredDeckLocksV1 {
  schemaVersion: 1;
  updatedAt: IsoDateTime;
  locks: DeckLockV1[];
}

/** SPEC-010 SYNC-017 v0.18: the `state/locks` map key of a name lock, `<deckId>|<cardKey>` (migration input only). */
export const nameLockKey = (deckId: string, cardKey: CardKey): string => `${deckId}|${cardKey}`;

/**
 * The parts of a `state/locks` map key; `cardKey` null for a key of the old (v1) shape, keyed by `deckId` alone
 * (SYNC-017 migration). The deck id never contains `|` (a UUID), so the first `|` separates the parts.
 */
export function parseNameLockKey(key: string): { deckId: string; cardKey: CardKey | null } {
  const i = key.indexOf('|');
  return i < 0 ? { deckId: key, cardKey: null } : { deckId: key.slice(0, i), cardKey: key.slice(i + 1) };
}

export interface DeckLockStore {
  load(): Promise<StoredDeckLocks | null>;
  save(l: StoredDeckLocks): Promise<void>;
}

// ---- Limits used by stores and sync validation ----
export const LIMITS = {
  /** COLL-022 */
  maxTags: 200,
  maxTagsPerTarget: 20,
  maxTagLabel: 40,
  /** DECK-070, DECK-073, DECK-092 */
  maxDecks: 200,
  maxDeckName: 80,
  maxDeckNotes: 4000,
  maxDeckEntries: 150,
  maxDeckCopies: 300,
  maxDeckQty: 999,
  /** SYNC-013 */
  maxCardQuantity: 9999,
  /** COPY-016, COPY-010 */
  maxFolders: 100,
  maxFolderName: 40,
} as const;

/** Lowercase UUID, as SYNC-111 requires for a deck document id. */
export const DECK_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Every `DeckCard` of a deck (legend, champion, lists). */
export function deckCards(d: Pick<UserDeck, 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields'>): DeckCard[] {
  const out: DeckCard[] = [];
  if (d.legend) out.push(d.legend);
  if (d.champion) out.push(d.champion);
  for (const z of DECK_LIST_ZONES) out.push(...d[z]);
  return out;
}
