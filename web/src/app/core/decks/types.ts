/**
 * Browser-side shapes for the deck ownership engine (SPEC-005 v0.16, SPEC-008 v0.6)
 * and the parts of SPEC-001/002 it reads. Shapes only; copied from the specs' data contracts
 * because `web/` can't import from `services/`. Keep in sync with the specs and with
 * brain/05-Services/API Contracts.md ("Browser-side shared types").
 *
 * The stored records (SPEC-003 v0.8, SPEC-006, SPEC-007 v0.7 + SPEC-010 SYNC-016, SPEC-008 v0.3)
 * are defined once in `shared/storage/records.ts` (types and constants only, no side effects) and
 * re-exported here, so the stores and the engine share one shape.
 */

import type {
  CardKey,
  FormatId,
  IsoDate,
  IsoDateTime,
  DeckLock,
  NameLock,
  PrintingCode,
  PrintingId,
  StoredCollection,
  StoredPrintingCodes,
  StoredTags,
  TagId,
  TagTarget,
  UserDeck,
} from '../../shared/storage/records';
import type { PlacesView } from '../copies/types';
import type { OwnershipState } from './tile-ownership';

export type {
  CardKey,
  CollectionCard,
  DeckCard,
  DeckLock,
  DeckLockStore,
  DeckLockV1,
  DeckSource,
  DeckSourceFormat,
  FormatId,
  IsoDate,
  IsoDateTime,
  NameLock,
  PrintingCode,
  PrintingId,
  StoredCollection,
  StoredDeckLocks,
  StoredDeckLocksV1,
  StoredFolders,
  StoredNameLocks,
  StoredPrintingCodes,
  StoredTags,
  Tag,
  TagColour,
  TagId,
  TagTarget,
  TournamentDeckSource,
  UserDeck,
  UserDeckSource,
} from '../../shared/storage/records';

// ---- SPEC-001 0.5 (snapshot schemaVersion '0.3'; the fields the app reads) ----
export type CardCategory =
  'legend' | 'champion' | 'unit' | 'spell' | 'gear' | 'rune' | 'battlefield' | 'token' | 'unknown';

export type VariantKind =
  | 'base' | 'alt-art' | 'overnumbered' | 'special-alt' | 'ultimate'
  | 'showcase' | 'signature' | 'promo' | 'unknown';

export interface CardSet {
  code: string;
  /** Riot `longName`, e.g. 'Radiance' (CARD-020). */
  name: string;
  /** Riot set `size` (CARD-020); absent in test catalogs. */
  size?: number | null;
  setOrder: number;
  releaseStatus: 'released' | 'preview' | null;
  printingCount: number;
}

export interface PlayableCard {
  cardKey: CardKey;
  /** Canonical name (CARD-018): "<name>, <subtitle>" for champion units, else Riot's name. Show `displayName(card)`. */
  name: string;
  /**
   * H-1412: a Legend's `"<champion>, <name>"` (`Evelynn, Agony's Embrace`) when ingestion finds its champion, else null.
   * Screens show `displayName(card)` = `friendlyName || name`; lookups and search accept either. Absent in older test
   * catalogs (= null).
   */
  friendlyName?: string | null;
  /** Riot `name` and `subtitle` verbatim (CARD-019); CARD-039 reads them. Absent in older test catalogs. */
  riotName?: string;
  subtitle?: string | null;
  type: string;
  category: CardCategory;
  domains: string[] | null;
  isChampionUnit: boolean | null;
  championTag: string | null;
  isSignature: boolean | null;
  isPreview: boolean | null;
  /**
   * CARD-028: `cost` and `powerPips` are Riot's pip strings ('5C', 'CC'); `power` is the pip count when `energy` is a
   * number. `mightBonus` and `powerPips` are absent in older test catalogs.
   */
  stats: {
    energy: number | null;
    might: number | null;
    mightBonus?: number | null;
    cost: string | null;
    powerPips?: string | null;
    power: number | null;
  };
  keywords: string[];
  tags: string[];
  text: string;
  /** CARD-015 (H-1799): Riot's second text on 34 gear cards, verbatim. Absent in older test catalogs. */
  effect?: string | null;
  flavorText: string | null;
  /** printingSortKey order (CARD-070). */
  printingIds: PrintingId[];
  defaultPrintingId: PrintingId;
}

export interface Printing {
  printingId: PrintingId;
  cardKey: CardKey;
  setCode: string;
  collectorNumber: string;
  publicCode: string | null;
  rarity: string | null;
  /** CARD-040: `label` is Riot's `recordType` joined by ", " (e.g. "Overnumber, Signature"). */
  variant: { kind: VariantKind; label: string | null; evidence: string | null };
  /** Riot's `recordTypes`, verbatim (CARD-040); the variant chip reads these (COLL-135 (k)). Absent in older fixtures. */
  recordTypes?: string[];
  /**
   * CARD-055/056: absolute links to Riot's media host (`card_image_mockup`, the full card face); null when the snapshot
   * has no media base (missing-image placeholder). `illustrationUrl` is the art-only image, stored but not shown.
   */
  art: { thumbnailUrl: string | null; fullUrl: string | null; illustrationUrl?: string | null; artist: string | null };
  // H-1764 (CARD-084 to CARD-093, `shared/cards/stand-ins.ts`): only on printings joined from the stand-in list.
  /** A stand-in: Riot has no such printing; its picture is a Riot printing's (`imagePrintingId`), so it has the CARD-086 label. */
  standIn?: true;
  imagePrintingId?: PrintingId;
  /** CARD-090: shown where owned, never offered. */
  gone?: true;
  /** CARD-093: a special set's display name, and its rank after every Riot `setOrder`. */
  setName?: string;
  setRank?: number;
  /** COLL-140 (2): foil only, whatever its kind. */
  foilOnly?: true;
  /** CARD-088: this id is only kept for stored copies and reads as the printing named here. */
  aliasOf?: PrintingId;
  /** CARD-091: it reads so because the list is off (the copy's own printing isn't known then). */
  aliasOff?: true;
}

// ---- SPEC-002 v0.8 (ban data and the legality fields the deck tile reads; the engine is core/legality) ----
export type RegionId = string;
export type BanKind = 'card' | 'battlefield' | 'legend';
export interface BanEntry {
  name: string;
  kind: BanKind;
}
export interface BanWave {
  id: string;
  name: string;
  announced: IsoDate;
  /** Inclusive (LEGAL-B02). */
  effective: IsoDate;
  sourceUrl: string;
  add: BanEntry[];
  remove: BanEntry[];
  notes?: string;
  /**
   * SPEC-002 v0.8 LEGAL-B11 (d), LEGAL-F05: `announced` / `effective` are placeholders (the 2v2 snapshot wave). They
   * still order the waves, but are never shown: `banStatus` gives `waveName: null, bannedSince: null` for its names.
   */
  datesArePlaceholder?: boolean;
}
export interface BanList {
  /** `'standard'` or `'2v2'` (SPEC-002 v0.8 LEGAL-F01, LEGAL-B11). */
  format: FormatId | (string & {});
  region: RegionId;
  /** `unverified`: the 2v2 list, of which only the full list is a Rules Hub reading (LEGAL-B11). */
  status: 'verified' | 'conflict' | 'unverified';
  /** SPEC-002 v0.8 LEGAL-F05: an `asOf` before this date is `unknown` (not evaluated); absent = covers every date. */
  coveredFrom?: IsoDate;
  waves: BanWave[];
}
export interface BanListFile {
  schemaVersion: 1;
  dataVersion: string;
  lastVerified: IsoDate;
  lists: BanList[];
}
/**
 * SPEC-002 LEGAL-B10. v0.8 (LEGAL-F05): `banned` by a wave with `datesArePlaceholder` has `waveName: null` and
 * `bannedSince: null` (show "Banned" with no date); `unknown` = the list does not cover `asOf` (2v2 before 2026-11-23).
 */
export type BanStatus =
  | { status: 'banned'; waveId: string; waveName: string | null; bannedSince: IsoDate | null }
  | { status: 'upcoming'; waveId: string; waveName: string; announced: IsoDate; effective: IsoDate }
  | { status: 'not-banned' }
  | { status: 'unknown' };
/** The `LegalityResult` fields `summarizeDeck` reads; a full SPEC-002 `LegalityResult` fits. */
export interface LegalityVerdict {
  verdict: 'legal' | 'illegal' | 'incomplete';
  asOf: IsoDate;
}
/** The `FormatDef` field `summarizeDeck` reads (LEGAL-R08). */
export interface FormatName {
  id: FormatId;
  name: string;
}

// ---- SPEC-005 v0.5 (ownership input and per-card ownership) ----
export interface CollectionCatalogView {
  catalogVersion: string;
  sets: CardSet[];
  cards: Record<CardKey, PlayableCard>;
  printings: Record<PrintingId, Printing>;
  /** H-1764: the snapshot's own catalog when this one also holds stand-ins (legality and the scanner read Riot only). */
  riot?: CollectionCatalogView;
}
export interface DeckOwnershipInput {
  collection: StoredCollection;
  tags: StoredTags;
  printingCodes: StoredPrintingCodes;
  catalog: CollectionCatalogView;
}
export type EntryKind = 'printing' | 'unassigned' | 'missing-printing';
export interface DeckOwnershipEntry {
  entryId: TagTarget;
  kind: EntryKind;
  printingId: PrintingId | null;
  printingCode: PrintingCode | null;
  count: number;
  excluded: boolean;
  excludedByTagIds: TagId[];
}
export interface DeckOwnership {
  cardKey: CardKey;
  owned: number;
  ownedForDecks: number;
  ownedExcluded: number;
  /** printingSortKey order; unassigned, then missing-printing entries at the default printing. */
  entries: DeckOwnershipEntry[];
}

// ---- SPEC-006 (zones) ----
export type DeckZone = 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields';

// ---- SPEC-008 v0.6 (card-name locks, SHARE-080…095) ----
export interface SharedPoolInput {
  /** Every deck in the DeckStore (SHARE-005). */
  decks: readonly UserDeck[];
  /** null = lock store unreadable → all locks ignored (SHARE-061). */
  locks: readonly NameLock[] | null;
  ownership: DeckOwnershipInput;
}
export interface CardUse {
  deckId: string;
  deckName: string;
  need: number;
  /** v0.6: this deck has a name lock on the card (not the deck lock). */
  locked: boolean;
  /** need when locked, else 0 (SHARE-031). */
  hold: number;
  /** The name lock's `lockedAt` (lock order, SHARE-030; never shown); null when not locked. Not in the spec's shape. */
  lockedAt: IsoDateTime | null;
}
export interface CardPool {
  cardKey: CardKey;
  /** The card's name as the first deck using it stores it (for the SHARE-088 lines). Not in the spec's shape. */
  cardName: string;
  ownedForDecks: number;
  ownedExcluded: number;
  /** Σ hold over name locks; ≤ ownedForDecks (SHARE-031). */
  heldTotal: number;
  /** ownedForDecks − heldTotal: the copies no lock holds (SHARE-087). */
  free: number;
  /** Every user of the card, SHARE-015 order. */
  uses: CardUse[];
}
export interface DeckLockState {
  deckId: string;
  /** Every counted cardKey has a name lock (SHARE-083). */
  locked: boolean;
  /** The latest name `lockedAt` of a locked deck, else null; internal, never shown. */
  lockedAt: IsoDateTime | null;
  /** Counted cardKeys with a name lock, deck order (partly locked: some, not all). */
  lockedNames: CardKey[];
  /** SHARE-014. */
  complete: boolean;
}
export interface SharedPool {
  locksIgnored: boolean;
  /**
   * SPEC-015 / SPEC-005 OWN-140, OWN-141: set when the pool was built from the physical-copies `PlacesView`
   * (`computeCopiesPool`): then `available(D, k)` = held(D, k), the copies D holds, and a deck is locked by its
   * `DeckLock` (COPY-050). Absent = the SPEC-008 shared pool (kept for its own tests only).
   */
  places?: PlacesView;
  byCard: Record<CardKey, CardPool>;
  byDeck: Record<string, DeckLockState>;
}
export interface CardAvailability {
  deckId: string;
  cardKey: CardKey;
  ownedForDecks: number;
  ownedExcluded: number;
  lockedByOthers: number;
  available: number;
  need: number;
  /** H when this deck has a name lock on the card, null otherwise. */
  heldByThisDeck: number | null;
  /** This deck has a name lock on the card (drives the lock icon, SHARE-094). */
  nameLocked: boolean;
  /** SHARE-015 order, without this deck. */
  otherUses: CardUse[];
}
export type LockFailure =
  | 'already-locked'
  | 'no-cards'
  | 'incomplete'
  | 'ownership-unavailable'
  | 'locks-unreadable'
  | 'read-only';
export type LockCheck = { ok: true } | { ok: false; reason: LockFailure; cardsShort?: number };
export type NameLockFailure =
  | 'already-locked'
  | 'read-only'
  | 'locks-unreadable'
  | 'ownership-unavailable'
  | 'not-in-deck'
  | 'not-full';
/** SHARE-081: first failing check wins; `available` (capped at need) and `need` only with `not-full`. */
export type NameLockCheck =
  | { ok: true }
  | { ok: false; reason: NameLockFailure; available?: number; need?: number };
/** One name lock SHARE-090 drops (SHARE-087…091). */
export interface LockLoss {
  deckId: string;
  deckName: string;
  cardKey: CardKey;
  cardName: string;
  /** hold(D, k) lost = the deck's need of that name. */
  copies: number;
  /** The deck was locked and stops being so (SHARE-083). */
  deckUnlocks: boolean;
}

// ---- SPEC-005 v0.5 ----
export type CollectionOwnership =
  | { status: 'ok'; input: DeckOwnershipInput; shared: SharedPool }
  | {
      status: 'unavailable';
      /**
       * The stored deck locks (OWN-065, COPY-050): a deck with a lock here keeps its lock state while
       * ownership is unavailable. null = lock store unreadable (COPY-102); omitted = no lock known.
       */
      locks?: readonly (DeckLock | NameLock)[] | null;
    };

export type CardBan = BanStatus | { status: 'unknown' };

export interface OwnedPrintingRow {
  kind: EntryKind;
  printingId: PrintingId | null;
  printingCode: PrintingCode | null;
  variantLabel: string | null;
  count: number;
  excludedByTagIds: TagId[];
  excludedByTagNames: string[];
}

export interface OwnershipCard {
  cardKey: CardKey;
  zone: DeckZone;
  name: string;
  required: number;
  allocated: number;
  fill: number;
  state: OwnershipState;
  /** '' when ownership is unavailable (OWN-062/063: no count labels). */
  label: string;
  /** OWN-033 v0.42 (H-1212, idea B B5): a split card's deck total ("1 of 2 in this deck"), shown on the label's second
   *  line; null (or absent) otherwise. */
  labelTotal?: string | null;
  sharedLabel: string | null;
  cardRequired: number;
  ownedForDecks: number;
  ownedExcluded: number;
  lockedByOthers: number;
  available: number;
  heldByThisDeck: number | null;
  /** SHARE-094 / OWN-121: this deck has a name lock on the card (the tile and row lock icon). */
  nameLocked: boolean;
  otherUses: CardUse[];
  extra: number;
  allocationByZone: Partial<Record<DeckZone, { allocated: number; required: number }>>;
  printingsOwned: OwnedPrintingRow[];
  excludedPrintings: OwnedPrintingRow[];
  banStatus: CardBan;
  card: PlayableCard | null;
  imageUrl: string | null;
  /** COLL-135 / OWN-164: `variant.kind` of the default printing whose art the tile shows; absent = none. */
  variantKind?: string | null;
  /** COLL-135 (k): that printing's `recordTypes`. */
  variantRecordTypes?: readonly string[] | null;
  flags: ('unknown-card' | 'preview')[];
}

export interface ZoneSection {
  zone: DeckZone;
  cards: OwnershipCard[];
  required: number;
  allocated: number;
}

export interface MissingLine {
  zone: DeckZone;
  cardKey: CardKey;
  name: string;
  missing: number;
}

export interface DeckOwnershipView {
  deckId: string;
  asOf: IsoDate;
  catalogVersion: string | null;
  ownershipAvailable: boolean;
  locksIgnored: boolean;
  /**
   * SPEC-008 state; null = no lock or lock store unreadable. With ownership unavailable a stored
   * lock still gives the SHARE-053 state (OWN-065 (a)): locked when every counted name has a stored name lock.
   */
  lock: DeckLockState | null;
  sections: ZoneSection[];
  summary: {
    copiesRequired: number;
    copiesAvailable: number;
    cardsTotal: number;
    cardsFullyAvailable: number;
    copiesExcludedRelevant: number;
    /**
     * A / R exact, 0..1 (OWN-100, OWN-101 (e)); null when R = 0 or ownership is unavailable
     * (OWN-101 (c)). In a locked deck A is the copies locked in (OWN-100 (c)).
     */
    completionFill: number | null;
    /**
     * OWN-101 (b): 0 when A = 0, 100 when A = R, else min(99, max(1, floor(100·A/R))); null as
     * `completionFill`. The deck tile and the Deck detail header both read this (OWN-010 (f)).
     */
    completionPercent: number | null;
  };
  missing: MissingLine[];
  missingText: string;
}

/** SHARE-051 group; `unavailable` (rule 0) = ownership unavailable (SHARE-053, OWN-065). */
export type OwnershipFilter = 'ready' | 'partial' | 'none' | 'locked' | 'unavailable';

export interface DeckTileSummary {
  deckId: string;
  name: string;
  /** OWN-003 as plain text (title, dates), for tooltips. */
  sourceLine: string;
  /** OWN-003 v0.42 (idea B): the first line and the muted dates line (null for a user deck). */
  sourceTitle: string;
  sourceDates: string | null;
  legalityVerdict: 'legal' | 'illegal' | 'incomplete';
  legalityLabel: string;
  /** OWN-155 (H-780): false for a 2v2 deck, whose verdict and Rule check are hidden for now (no tile line, matches no legality filter). */
  legalityShown: boolean;
  ownershipLine: string;
  ownershipFilter: OwnershipFilter;
  lockBadge: string | null;
  updatedAt: IsoDateTime;
  // SPEC-005 v0.9 (OWN-100…104); all from the same DeckOwnershipView, never stored (OWN-026, OWN-073).
  /** The deck's Legend card (OWN-100 (a)); null = no Legend, unknown card or catalog not loaded (OWN-100 (d)). */
  legend: { name: string; imageUrl: string | null } | null;
  /** = view.summary.completionFill (OWN-100 (b)). */
  completionFill: number | null;
  /** = view.summary.completionPercent (OWN-101). */
  completionPercent: number | null;
  /** OWN-103: distinct cardKeys banned / upcoming, earliest upcoming `effective`; null = ban data not loaded. */
  bans: DeckTileBans | null;
  /** OWN-104: `source.pilot` verbatim for a tournament deck, else null. */
  pilot: string | null;
  /** DECK-091: the record has a newer `schemaVersion` than this app knows (OWN-002 "Read-only" tag). */
  readOnly: boolean;
  /** OWN-124 (H-711): a tournament copy saved with a card change (`cardsEditedAt` set) shows the "Edited" chip. */
  edited?: boolean;
}

/** OWN-103 ban flag counts on a deck tile. */
export interface DeckTileBans {
  banned: number;
  upcoming: number;
  /** Earliest `effective` among the upcoming bans; null when `upcoming` is 0. */
  upcomingFrom: IsoDate | null;
}
