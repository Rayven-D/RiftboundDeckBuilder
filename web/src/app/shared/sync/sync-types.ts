/**
 * SPEC-010 data contract (Accounts and Sync), as used by the pure sync functions and the engine.
 *
 * Timestamps: the spec's Firestore `Timestamp` is an adapter type. Inside the engine every timestamp is
 * `Ms` (milliseconds since the Unix epoch); the Firebase adapter converts to and from `Timestamp` and
 * writes `syncedAt` as the server timestamp (SYNC-011).
 */
import type {
  CardKey,
  CollectionCard,
  CopyCounts,
  CopyKey,
  DeckCard,
  DeckForkedFrom,
  DeckHistory,
  DeckSource,
  DeckSourceFormat,
  FolderIcon,
  FolderId,
  FormatId,
  PrintingId,
  StoredDeckLocks,
  StoredDeckLocksV1,
  StoredNameLocks,
  TagColour,
  TagId,
  TagTarget,
  WishlistEntryId,
} from '../storage/records';
import { type CopyMarks, type PlaceMarks, copyMarks } from '@shared/marks';
import type { HiddenEntry } from '@shared/sharing';
import type { TradeReceipt } from '@shared/trades';

export type Ms = number;

/** Every document type is at `schemaVersion: 1` (SPEC-010 SYNC-011). */
export const KNOWN_DOC_SCHEMA = 1;

// ---- Firestore documents (SYNC-010..018), engine form ----
export interface DocMeta {
  schemaVersion: number;
  updatedAt: Ms;
  syncedAt: Ms;
}
export interface AccountDoc extends DocMeta {
  createdAt: Ms;
  lastClientVersion: string;
  /**
   * v0.14 (SYNC-156): absent until the user chooses one; never set at creation. Normalized (SYNC-153, v0.15): NFC,
   * 1-20 code points, no emoji (allowed set in SYNC-153 (4)); the rules allow `size()` 1-80 on update only, checked
   * only when the request changes it (SYNC-112, H-206). A name saved under v0.14 may break the v0.15 client rules.
   * v0.27 (SYNC-168, SYNC-171): written only by the `claimUsername` callable and the migration; unique by its key.
   */
  username?: string;
  /**
   * v0.27 (SYNC-170): the old name the one-time migration released (set only by the script, removed by
   * `claimUsername`). With no `username` it opens the "Choose a new username" prompt at the account check.
   */
  usernameReleased?: string;
  /** SPEC-010 SYNC-187 (H-1513): the "Show TCGplayer prices" switch; absent or true = on, false = off. */
  showPrices?: boolean;
  /**
   * v0.39 (SYNC-188): the newest dated release the user dismissed the What's new dialog for, or the one the account was
   * created at (`0.0.X`, LOG-031 form, <= 16 characters). Absent on accounts created before it shipped.
   */
  lastSeenRelease?: string;
}
export interface CloudCard {
  q: number;
  t: Ms;
  p: Record<PrintingId, number>;
  /** SYNC-013 v0.31 (SPEC-003 IMP-083 `marks`): foil and promo counts per copy key; absent = all unmarked, never `{}`. */
  m?: CopyMarks;
}
export interface CollectionDoc extends DocMeta {
  catalogVersion: string;
  cards: Record<CardKey, CloudCard>;
}
export interface CloudTagLive {
  label: string;
  key: string;
  colour: TagColour | null;
  excludeFromDecks: boolean;
  createdAt: Ms;
  updatedAt: Ms;
}
export interface CloudTagTombstone {
  deleted: true;
  updatedAt: Ms;
}
export type CloudTag = CloudTagLive | CloudTagTombstone;
export interface CloudAssignment {
  a: TagId[];
  t: Ms;
}
export interface TagsDoc extends DocMeta {
  tags: Record<TagId, CloudTag>;
  assignments: Record<TagTarget, CloudAssignment>;
}
export interface CloudLock {
  lockedAt: Ms | null;
  updatedAt: Ms;
}
/**
 * SYNC-017: `locks` keys. v0.22 (v3): `d|<deckId>`, one per locked deck. Old shapes (`<deckId>|<cardKey>` of v0.18,
 * `<deckId>` before it) are copies-migration input only (COPY-093) and removed with `deleteField()` at the next lock
 * write once this device's record is v3.
 */
export interface LocksDoc extends DocMeta {
  locks: Record<string, CloudLock>;
}

/** Any lock record this build can read locally: v3 (SPEC-015), or v2 / v1 (SPEC-008) kept as migration input. */
export type AnyStoredLocks = StoredDeckLocks | StoredNameLocks | StoredDeckLocksV1;

/** SYNC-020: a live folder of `state/folders`. */
export interface CloudFolderLive {
  name: string;
  icon: FolderIcon;
  useForDecks: boolean;
  createdAt: Ms;
  updatedAt: Ms;
}
export interface CloudFolderTombstone {
  deleted: true;
  updatedAt: Ms;
}
export type CloudFolder = CloudFolderLive | CloudFolderTombstone;
export const isFolderTombstone = (f: CloudFolder): f is CloudFolderTombstone => 'deleted' in f;

/** SYNC-020: one card in one folder, key `<folderId>|<cardKey>`; `{ c: {}, t }` is the tombstone (taken out). */
export interface CloudPlacement {
  c: Record<CopyKey, number>;
  t: Ms;
  /** SYNC-020 v0.40 (SPEC-015 COPY-108, H-1521): the folder's marked copies of this card; absent = all unmarked, never `{}`. */
  m?: CopyMarks;
}
export interface FoldersDoc extends DocMeta {
  folders: Record<FolderId, CloudFolder>;
  placements: Record<string, CloudPlacement>;
  /** COPY-090: once set on any device, no device migrates again. */
  copiesMigratedAt: Ms | null;
}

/** SYNC-021 (v0.23): a live entry of `state/wishlist` (`createdAt` / `updatedAt` are timestamps in Firestore). */
export interface CloudWishlistEntryLive {
  cardKey: CardKey;
  printingId: PrintingId;
  anyPrinting: boolean;
  want: number;
  fromDecks: Record<string, number>;
  createdAt: Ms;
  updatedAt: Ms;
}
export interface CloudWishlistTombstone {
  deleted: true;
  updatedAt: Ms;
}
export type CloudWishlistEntry = CloudWishlistEntryLive | CloudWishlistTombstone;
export const isWishlistTombstone = (e: CloudWishlistEntry): e is CloudWishlistTombstone => 'deleted' in e;
export interface WishlistDoc extends DocMeta {
  entries: Record<WishlistEntryId, CloudWishlistEntry>;
}

/** SYNC-020: the placement key, `<folderId>|<cardKey>` (a folder id is 8 characters). */
export const placementKey = (folderId: FolderId, cardKey: CardKey): string => `${folderId}|${cardKey}`;
export const parsePlacementKey = (key: string): { folderId: FolderId; cardKey: CardKey } => ({
  folderId: key.slice(0, 8),
  cardKey: key.slice(9),
});
export interface DeckDocLive extends DocMeta {
  createdAt: Ms;
  deletedAt: null;
  name: string;
  format: FormatId;
  source: DeckSource;
  sourceFormat: DeckSourceFormat;
  notes: string;
  catalogVersion: string;
  duplicatedFrom?: string;
  /** SYNC-018 (a) v0.22: DECK-122, a timestamp in Firestore. */
  cardsEditedAt?: Ms;
  /** SYNC-018 (a) v0.22: DECK-143. */
  forkedFrom?: DeckForkedFrom;
  /** SYNC-018 (b) v0.22: DECK-137, stored as it is in the browser (`savedAt` stays an ISO string). */
  history?: DeckHistory;
  importRemovedLines?: string[];
  /** SYNC-018 (a) v0.22: SPEC-015 COPY-101, the copies this deck holds. */
  copies?: CopyCounts;
  /** SYNC-018 (h) v0.40 (SPEC-015 COPY-108, H-1521): the marked copies among `copies`; absent = none, never `{}`. */
  copyMarks?: PlaceMarks;
  /** SYNC-018 (a) v0.22: the last copies-only change, a timestamp in Firestore. */
  copiesUpdatedAt?: Ms;
  legend: DeckCard | null;
  champion: DeckCard | null;
  main: DeckCard[];
  sideboard: DeckCard[];
  runes: DeckCard[];
  battlefields: DeckCard[];
}
export interface DeckDocTombstone extends DocMeta {
  createdAt: Ms;
  deletedAt: Ms;
}
export type DeckDoc = DeckDocLive | DeckDocTombstone;

export const isDeckTombstone = (d: DeckDoc): d is DeckDocTombstone => d.deletedAt !== null;

/** SYNC-018 (d) / SYNC-060: a deck document's change time for latest wins, `max(updatedAt, copiesUpdatedAt)`. */
export const docChangeTime = (d: DeckDoc): Ms =>
  isDeckTombstone(d) ? d.updatedAt : Math.max(d.updatedAt, d.copiesUpdatedAt ?? -Infinity);
export const isTagTombstone = (t: CloudTag): t is CloudTagTombstone => 'deleted' in t;

// ---- Device-local sync log (SYNC-030..035) ----
export interface ItemStamp {
  t: Ms;
  deleted: boolean;
  /** Value hash (SYNC-032); '' for a tombstone. */
  h: string;
}
export interface LockStamp {
  t: Ms;
  unlocked: boolean;
  /** `lockedAt` of the live lock ('' when unlocked): lets reconcile see a re-lock (SYNC-032). */
  h: string;
}
export interface DeckTombstoneEntry {
  deletedAt: Ms;
  /** delete + 10 s, the SPEC-006 Undo window (SYNC-035). 0 for a tombstone pulled from the cloud. */
  pushAfter: Ms;
  /** The deck's `createdAt`, needed by the tombstone document (SYNC-018). */
  createdAt: Ms;
  /** Whether the deck was pending before the delete, so an Undo restores that (SYNC-035). */
  wasPending: boolean;
  /** SYNC-189 (H-1559): that waiting was only a mark relabel, so an Undo restores it as one. Absent = no. */
  wasRelabel?: boolean;
}
/**
 * SPEC-018 FRND-040 / SYNC-172 (H-833): `state/sharing`. Each map entry is `{ h, t }` (`h: false` = shown again, a
 * tombstone kept 30 days); the merge is per entry, newer `t` wins, ties to the cloud.
 */
export interface SharingDoc extends DocMeta {
  hiddenDecks: Record<string, HiddenEntry>;
  hiddenFolders: Record<string, HiddenEntry>;
  hiddenCards: Record<string, HiddenEntry>;
}

export type StateDocName = 'collection' | 'tags' | 'locks' | 'folders' | 'wishlist' | 'sharing';
export interface StoredSyncLog {
  schemaVersion: 1;
  uid: string | null;
  sessionExpected: boolean;
  recordUpdatedAt: {
    collection: string | null;
    tags: string | null;
    locks: string | null;
    folders?: string | null;
    wishlist?: string | null;
    /** SYNC-172 (H-833). */
    sharing?: string | null;
  };
  knownDecks: Record<string, Ms>;
  rejected: string[];
  /**
   * SYNC-124 (H-1559): the `rejected` items whose document was too large, so the status keeps "This data is too large to
   * sync." after a reload. Read only together with `rejected`. Absent = none.
   */
  rejectedTooLarge?: string[];
  /**
   * SYNC-189 (H-1559): the pending items that wait only because the app placed, repaired or cleaned their foil and promo
   * marks, each as `<item ref>@<change time>`. The time is kept so that an edit by an older build, which doesn't know this
   * list, is never read as a relabel: an entry counts only while the item is pending with that very time. Device-local,
   * never synced. Absent in an older log = none.
   */
  relabels?: string[];
  /**
   * SYNC-040 cursors. SPEC-019 TRADE-105 (H-881): `receipts`, the third cursor, for `users/{uid}/tradeReceipts`
   * (absent in a log written before it: the next receipts query reads every receipt).
   */
  cursors: { state: Ms | null; decks: Ms | null; receipts?: Ms | null };
  lastFullSyncAt: Ms | null;
  lastSyncAt: Ms | null;
  clockOffsetMs: number | null;
  cards: Record<CardKey, ItemStamp>;
  tags: Record<TagId, ItemStamp>;
  assignments: Record<TagTarget, ItemStamp>;
  locks: Record<string, LockStamp>;
  /** SYNC-020 (v0.22): per folder id. Absent in a log written before v0.22 (filled by `cloneLog`). */
  folders?: Record<FolderId, ItemStamp>;
  /** SYNC-020 (v0.22): per placement key `<folderId>|<cardKey>`. */
  placements?: Record<string, ItemStamp>;
  /**
   * SYNC-020 / COPY-090: the cloud `state/folders` is known to hold a `copiesMigratedAt` (pulled, or pushed by this
   * device). Until then a local `copiesMigratedAt` is pending (`pending.copiesMigrated`).
   */
  copiesMigratedSynced?: boolean;
  /** SYNC-021 (v0.23): per wishlist entry id. Absent in a log written before v0.23 (filled by `cloneLog`). */
  wishlist?: Record<WishlistEntryId, ItemStamp>;
  /**
   * SYNC-172 (H-833): per hide setting, keyed `d:<deckId>`, `f:<folderId>` or `c:<cardKey>` (`sharingLogKey`). A live
   * stamp is a hidden item; a deleted stamp is the "shown again" tombstone (`{ h: false, t }` in the cloud). Absent in a
   * log written before H-833 (filled by `cloneLog`).
   */
  sharing?: Record<string, ItemStamp>;
  deckTombstones: Record<string, DeckTombstoneEntry>;
  /**
   * SPEC-019 TRADE-106 (H-881): device-local trade receipt bookkeeping, never synced. `pending`: receipts pulled but not
   * merged yet (`left` = the receipt's documents no pull has returned after its write yet); `merged`: tradeId → the
   * receipt's stamp S, so a receipt read again (a full read) is not applied twice. Absent in a log written before H-881.
   */
  receipts?: { pending: Record<string, PendingReceipt>; merged: Record<string, Ms> };
  pending: {
    account: boolean;
    cards: CardKey[];
    tags: TagId[];
    assignments: TagTarget[];
    locks: string[];
    decks: string[];
    /** SYNC-020 (v0.22). Absent in a log written before v0.22 (filled by `cloneLog`). */
    folders?: string[];
    placements?: string[];
    /** SYNC-020: the local `copiesMigratedAt` is not in the cloud yet. */
    copiesMigrated?: boolean;
    /** SYNC-021 (v0.23). Absent in a log written before v0.23 (filled by `cloneLog`). */
    wishlist?: string[];
    /** SYNC-172 (H-833). Absent in a log written before it (filled by `cloneLog`). */
    sharing?: string[];
    /** The next collection write is a Replace import: one `set()` of the whole map (SYNC-014). */
    collectionReplace?: boolean;
  };
  /**
   * Documents this device knows exist in the cloud: 'collection' | 'tags' | 'locks' | 'folders' | 'wishlist' | 'deck:<id>'.
   * Decides `set()` vs `update()` and whether a denied write was a create (SYNC-053).
   */
  cloudDocs: string[];
  /** deckId → the deck's `createdAt`, so a reconciled tombstone carries it (SYNC-018). */
  deckCreated?: Record<string, Ms>;
  /** This device's app build when it last synced: a change retries rejected items (SYNC-118) and updates the account once (SYNC-012). */
  lastBuild?: string | null;
  /**
   * v0.7 only: an interrupted first-sign-in upload. v0.8 never writes it (the first sign-in never uploads,
   * SYNC-048); a value left by an older build is ignored and dropped by the first-sign-in clear (SYNC-030).
   */
  uploadingUid?: string | null;
  /** Account deletion of this uid started on this device and is not finished (SYNC-096): sync is stopped, Delete can be retried. */
  deletingUid?: string | null;
  /**
   * SYNC-096: false when `deletingUid` is first recorded; true, and never back to false, once an attempt
   * removed (or may have removed, `'unconfirmed'`) a document. While false the account menu offers
   * Cancel deletion. Cleared with `deletingUid`.
   */
  deletingRemovedAny?: boolean;
  /**
   * SYNC-086 / SYNC-009: the linked uid when a lost session was detected. While it equals `uid` the sign-in
   * gate is closed, also at start-up. Cleared by a successful sign-in, by a restore of the linked uid that
   * passes the account check, and by every clear of the log.
   */
  sessionLostUid?: string | null;
  /**
   * v0.14 (SYNC-156): cache of `users/{uid}.username` for the header (SYNC-150), so it shows at once and offline.
   * Read with the account check and the full read, written after a username save (SYNC-155); cleared with the log.
   * `null` (or absent) = no username.
   */
  username?: string | null;
  /**
   * SYNC-187 (c) (H-1513): cache of `users/{uid}.showPrices` (absent or true = on), refreshed with the account check;
   * `showPricesPending` = a change made on this device not written yet (pushed at the next sync). Cleared with the log.
   */
  showPrices?: boolean;
  showPricesPending?: boolean;
  /**
   * v0.39 (SYNC-188 (b)): cache of `users/{uid}.lastSeenRelease` (What's new, SPEC-012 LOG-083). Read with the account
   * check and the first-sign-in read, set at once on a dismissal; cleared with the log. `null` (or absent) = none.
   */
  lastSeenRelease?: string | null;
  /** v0.39 (SYNC-188 (d)): the dismissal's `update()` has not reached the cloud yet (pushed with the next push). */
  lastSeenReleasePending?: boolean;
}

/** SPEC-019 TRADE-104 / TRADE-105 (H-881): a receipt as the pull returns it (times in ms). */
export type PulledReceipt = Pick<TradeReceipt<Ms>, 'tradeId' | 'stamp' | 'syncedAt' | 'docs' | 'deltas'>;
/** A pulled receipt not merged yet, with the documents still to be handled (TRADE-106). */
export interface PendingReceipt extends PulledReceipt {
  left: string[];
}

export interface SyncLogStore {
  load(): Promise<StoredSyncLog | null>;
  save(s: StoredSyncLog): Promise<void>;
}

// ---- Adapters (SYNC-130) ----
export type AccountCheck = 'ok' | 'deleted' | 'signed-out' | 'offline';

/** SPEC-010 SYNC-006; v0.37 (SYNC-176): `password` is email + password sign-in (Firebase's Email/Password provider). */
export type AuthProviderId = 'password' | 'email-link' | 'google';

export interface AuthProviderInfo {
  id: AuthProviderId;
  label: string;
}

/** SYNC-006 button labels. */
export const PROVIDER_LABELS: Readonly<Record<AuthProviderId, string>> = {
  password: 'Sign in with email and password',
  'email-link': 'Sign in with an email link',
  google: 'Continue with Google',
};

/** SYNC-006: the configured providers, known ids only, no duplicates, in configured order. */
export function enabledProviders(configured: readonly string[]): AuthProviderInfo[] {
  const ids = [...new Set(configured)].filter((id): id is AuthProviderId => id in PROVIDER_LABELS);
  return ids.map((id) => ({ id, label: PROVIDER_LABELS[id] }));
}

export interface AuthService {
  currentUid(): string | null;
  /** Waits for the persisted session to be restored at start-up (SYNC-004); null when there is none. */
  restore(): Promise<string | null>;
  providers(): AuthProviderInfo[];
  /**
   * Google: popup. Email link: completes a link already in the URL (see `sendEmailLink`); `email` is
   * needed only when the link is opened on a device that did not send it.
   */
  signIn(providerId: string, email?: string): Promise<{ uid: string } | 'cancelled'>;
  /**
   * SYNC-006 email link: sends the link; the sign-in completes when the user opens it. `returnTo` (H-145) is the
   * app path and query of the page sign-in started from (e.g. `/decks?import=1`, SYNC-159), sent as the continue URL;
   * anything that isn't an app path becomes `/` (`safeReturnPath`). Default `/`.
   */
  sendEmailLink(email: string, returnTo?: string): Promise<void>;
  /** True when the current URL is an email sign-in link waiting to be completed. */
  isEmailLinkReturn(): boolean;
  /**
   * SYNC-003 / SYNC-100 (H-141): the signed-in user's address exactly as Auth reports it on this device, for the
   * account menu's "Signed in as {email}"; null when there is none. Read at render time, never stored anywhere.
   */
  currentEmail(): string | null;
  signOut(): Promise<void>;
  /**
   * SYNC-177 / SYNC-178 (v0.37): signs in (or, with `create`, creates the account) with email and password. Rejects
   * with the Firebase error (its `code` picks the SYNC-179 text). The password is passed straight to Firebase Auth and
   * never kept (SYNC-176 (e)).
   */
  signInWithPassword(email: string, password: string, create: boolean): Promise<{ uid: string }>;
  /** SYNC-180 / SYNC-181 (v0.37): Firebase's password reset email for `email`. Rejects with the Firebase error. */
  sendPasswordReset(email: string): Promise<void>;
  /**
   * SYNC-184 (v0.38): whether the signed-in account has a password (Auth `accounts:lookup` reports `passwordUpdatedAt`).
   * null when unknown: signed out, offline, or the call failed.
   */
  hasPassword(): Promise<boolean | null>;
  /**
   * SYNC-185 (v0.38): sets the signed-in user's password (`updatePassword`). 'needs-recent-sign-in' on
   * `auth/requires-recent-login`; other Firebase errors reject as they are.
   */
  setPassword(password: string): Promise<'ok' | 'needs-recent-sign-in'>;
  /** SYNC-096 step 1. */
  needsRecentSignIn(): boolean;
  /**
   * SYNC-095 (H-143): true only when Google is enabled (SYNC-006) and the user has a Google identity, so
   * `reauthenticate()` can use a popup; false = a fresh sign-in is needed (the delete dialog's sign-in-first state).
   */
  canReauthenticate(): boolean;
  /** 'needs-sign-in': the provider cannot re-authenticate here (email link); the user signs out and in again. */
  reauthenticate(): Promise<'ok' | 'cancelled' | 'needs-sign-in'>;
  checkAccount(): Promise<AccountCheck>;
  deleteUser(): Promise<'ok' | 'needs-recent-sign-in'>;
}

export type RemoteErrorCode =
  | 'offline'
  | 'quota'
  | 'permission-denied'
  | 'not-found'
  | 'too-large'
  | 'unauthenticated'
  | 'unknown'
  /** The write was sent but not confirmed in time; it may still land. Kept pending and confirmed by the next pull. */
  | 'unconfirmed';

export class RemoteError extends Error {
  constructor(
    readonly code: RemoteErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'RemoteError';
  }
}

export interface PullResult {
  /** Present only when requested (account check) or on a full read; null = the document is missing. */
  account?: AccountDoc | null;
  collection?: CollectionDoc;
  tags?: TagsDoc;
  locks?: LocksDoc;
  folders?: FoldersDoc;
  wishlist?: WishlistDoc;
  /** SYNC-172 (H-833). */
  sharing?: SharingDoc;
  decks: Record<string, DeckDoc>;
  /**
   * SPEC-019 TRADE-105 (H-881): the trade receipts with `syncedAt` after the `receipts` cursor (every receipt on a full
   * read), queried only after the state and deck queries returned, and only when they returned a document. Absent when
   * the query was skipped.
   */
  receipts?: PulledReceipt[];
  cursors: StoredSyncLog['cursors'];
}

/** Firestore writes of one push (SYNC-043). Timestamps in ms; the adapter adds `syncedAt`. */
export interface PushChanges {
  /**
   * SYNC-012: the create carries `lastClientVersion` (and v0.39 `lastSeenRelease` when there is a dated release); an
   * `update()` carries `lastClientVersion` when the build changed and / or `lastSeenRelease` after a What's new
   * dismissal (SYNC-188 (d)), with `updatedAt` and `syncedAt`, nothing else.
   */
  account?: { create: boolean; createdAt: Ms; updatedAt: Ms; lastClientVersion?: string; lastSeenRelease?: string };
  collection?: {
    /** `set()` of the whole document (Replace import or first write), else `update()` by FieldPath. */
    replace: boolean;
    updatedAt: Ms;
    cards: CollectionDoc['cards'];
    purge: CardKey[];
    catalogVersion: string;
  };
  tags?: {
    replace: boolean;
    updatedAt: Ms;
    tags: TagsDoc['tags'];
    assignments: TagsDoc['assignments'];
    purgeTags: string[];
    purgeAssignments: string[];
  };
  locks?: { replace: boolean; updatedAt: Ms; locks: LocksDoc['locks']; purge: string[] };
  /** SYNC-020: one `update()` by FieldPath per changed folder or placement (or one `set()` for the first write). */
  folders?: {
    replace: boolean;
    updatedAt: Ms;
    folders: FoldersDoc['folders'];
    placements: FoldersDoc['placements'];
    purgeFolders: string[];
    purgePlacements: string[];
    /** Written only when set locally (never unset: COPY-090); `undefined` = leave the cloud field as it is. */
    copiesMigratedAt?: Ms;
  };
  /** SYNC-021: one `update()` by FieldPath per changed entry (or one `set()` for the first write). */
  wishlist?: {
    replace: boolean;
    updatedAt: Ms;
    entries: WishlistDoc['entries'];
    purge: string[];
  };
  /**
   * SYNC-172 (H-833): one `update()` with one FieldPath per changed entry of the three maps (or one `set()` of all
   * three for the first write); expired tombstones are removed with `deleteField()`.
   */
  sharing?: {
    replace: boolean;
    updatedAt: Ms;
    hiddenDecks: SharingDoc['hiddenDecks'];
    hiddenFolders: SharingDoc['hiddenFolders'];
    hiddenCards: SharingDoc['hiddenCards'];
    purgeDecks: string[];
    purgeFolders: string[];
    purgeCards: string[];
  };
  /** One `set()` each, without merge (SYNC-018). */
  decks?: Record<string, DeckDoc>;
  hardDelete?: string[];
}

/** Outcome per document ref: 'account' | 'collection' | 'tags' | 'locks' | 'folders' | 'wishlist' | 'deck:<id>' | 'delete:<id>'. */
export type PushOutcome = Record<string, 'ok' | RemoteErrorCode>;

/**
 * SYNC-096 step 2 result. On failure, `removedAny` says whether this attempt removed (or may have
 * removed: a delete that timed out, `'unconfirmed'`) any document. A failed deck-list read deletes
 * nothing, so it reports `removedAny: false`.
 */
export type DeleteAllResult = 'ok' | { remaining: number; removedAny: boolean };

export interface RemoteStore {
  /**
   * `cursors` null = full read (SYNC-045). `withAccount` adds the account `get` (SYNC-053). Throws
   * `RemoteError` when the reads fail.
   */
  pull(uid: string, cursors: StoredSyncLog['cursors'] | null, opts?: { withAccount?: boolean }): Promise<PullResult>;
  /** The account check alone (`get users/{uid}`, 1 read, SYNC-053). Throws `RemoteError`. */
  getAccount(uid: string): Promise<AccountDoc | null>;
  /**
   * v0.27 (SYNC-168): one call of the `claimUsername` callable, which claims the name's key and writes `username` on
   * `users/{uid}` (v0.14 to v0.26: a client `update()`). `'name-taken'` = another account holds the key. Needs the
   * network: not a pending item. Never throws: failures come back as a code.
   */
  setUsername(uid: string, username: string): Promise<'ok' | 'name-taken' | RemoteErrorCode>;
  /** SYNC-187 (b) (H-1513): one `update()` of `users/{uid}.showPrices` (with the meta fields). Never throws. */
  setShowPrices?(uid: string, on: boolean): Promise<'ok' | RemoteErrorCode>;
  /** Never throws for a single document: each document's result is in the outcome (SYNC-043, SYNC-118). */
  push(uid: string, changes: PushChanges): Promise<PushOutcome>;
  /** SYNC-096 step 2: account document first, then every deck, then the state documents (v0.22: `folders`; v0.23: `wishlist`). */
  deleteAll(uid: string): Promise<DeleteAllResult>;
}

// ---- Status (SYNC-084) ----
/** `refused` (SYNC-118): the error is only that refused changes wait, so Offline comes before it. */
export type SyncStatus =
  | { kind: 'signed-out' }
  | { kind: 'synced'; at: Ms; pendingCount: number }
  | { kind: 'syncing'; pendingCount: number }
  | { kind: 'offline'; pendingCount: number }
  | { kind: 'paused'; pendingCount: number }
  | { kind: 'error'; message: string; pendingCount: number; refused?: true };

/** SYNC-013: a live cloud card `{ q, p, m? }` as the local `CollectionCard` (`marks` only when `m` is there). */
export function cardFromCloud(c: Pick<CloudCard, 'q' | 'p' | 'm'>): CollectionCard {
  const marks = copyMarks(c.m);
  return { quantity: c.q, byPrinting: { ...c.p }, ...(marks ? { marks } : {}) };
}

/** SYNC-013: a local card as the cloud card stamped `t`; `m` only when the card has marks (never `{}`). */
export function cardToCloud(c: CollectionCard, t: Ms): CloudCard {
  const m = copyMarks(c.marks);
  return { q: c.quantity, t, p: { ...c.byPrinting }, ...(m ? { m } : {}) };
}
