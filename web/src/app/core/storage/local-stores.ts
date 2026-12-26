import {
  CardKey,
  CollectionStore,
  CollectionViewStateStore,
  DeckLockStore,
  DeckStore,
  FolderStore,
  WishlistStore,
  SharingStore,
  StoredSharing,
  EMPTY_SNAPSHOT_AT,
  IsoDateTime,
  LIMITS,
  PrintingCodeStore,
  StoredCollection,
  StoredDeckLocks,
  StoredDeckLocksV1,
  StoredFolders,
  StoredWishlist,
  StoredNameLocks,
  StoredPrintingCodes,
  StoredTags,
  StoredViewState,
  TagStore,
  UserDeck,
  FORMAT_IDS,
  deckCards,
} from '../../shared/storage/records';
import { RandomInt, TagsV2orV3, cryptoRandomInt, migrateTagIds } from '../../shared/storage/tag-id';
import { TEST_MARKER_PREFIX } from '../../shared/collection/test-data';
import { STAND_IN_CACHE_KEY, withoutTried } from '../../shared/prices/stand-in-cache';
import { KEY_PREFIX, KeyValueBackend } from './kv-backend';

/**
 * Browser adapters of the SPEC-003/006/007/008 store interfaces (IMP-053, DECK-090, COLL-070,
 * SHARE-060). Storage only: no business rules beyond the record checks the specs put on the store
 * (schema versions, never overwriting a newer or unreadable record, deck limits and conflicts).
 */

export const STORAGE_KEYS = {
  collection: `${KEY_PREFIX}collection`,
  collectionPrevious: `${KEY_PREFIX}collection.previous`,
  tags: `${KEY_PREFIX}tags`,
  locks: `${KEY_PREFIX}locks`,
  folders: `${KEY_PREFIX}folders`,
  wishlist: `${KEY_PREFIX}wishlist`,
  /** SPEC-018 FRND-040 / SYNC-172 (H-833): the hide settings (`state/sharing`). */
  sharing: `${KEY_PREFIX}sharing`,
  printingCodes: `${KEY_PREFIX}printingCodes`,
  viewState: `${KEY_PREFIX}viewState`,
  syncLog: `${KEY_PREFIX}syncLog`,
  deckPrefix: `${KEY_PREFIX}deck.`,
} as const;

/**
 * A record that is corrupt or has a newer `schemaVersion` than this app knows (COLL-071, DECK-091,
 * SHARE-061). It is never overwritten; callers show it read-only and sync leaves its area alone
 * (SYNC-033).
 */
export class UnreadableRecordError extends Error {
  constructor(
    readonly key: string,
    readonly reason: 'corrupt' | 'newer',
  ) {
    super(`Stored record ${key} could not be read (${reason})`);
    this.name = 'UnreadableRecordError';
  }
}

/** DECK-092 limits and the store-full case (DECK-093). */
export class DeckStoreError extends Error {
  constructor(readonly code: 'DECK_LIMIT' | 'DECK_TOO_LARGE' | 'STORAGE_FULL' | 'NOT_FOUND' | 'EXISTS') {
    super(code);
    this.name = 'DeckStoreError';
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readJson(backend: KeyValueBackend, key: string): unknown {
  const raw = backend.get(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new UnreadableRecordError(key, 'corrupt');
  }
}

/** Reads a record with `schemaVersion` in `known`; null when absent; throws when newer or corrupt. */
function readVersioned<T>(
  backend: KeyValueBackend,
  key: string,
  known: readonly number[],
  shapeOk: (v: Record<string, unknown>) => boolean,
): T | null {
  const v = readJson(backend, key);
  if (v === null) return null;
  if (!isObject(v) || typeof v['schemaVersion'] !== 'number') throw new UnreadableRecordError(key, 'corrupt');
  const version = v['schemaVersion'];
  if (version > Math.max(...known)) throw new UnreadableRecordError(key, 'newer');
  if (!known.includes(version) || !shapeOk(v)) throw new UnreadableRecordError(key, 'corrupt');
  return v as T;
}

/** Refuses to overwrite a record that is unreadable or newer (COLL-071, DECK-091, SHARE-061). */
function assertOverwritable(check: () => unknown): void {
  check();
}

const collectionShape = (v: Record<string, unknown>) =>
  typeof v['updatedAt'] === 'string' && typeof v['catalogVersion'] === 'string' && isObject(v['cards']);

export class LocalCollectionStore implements CollectionStore {
  constructor(private readonly backend: KeyValueBackend) {}

  async load(): Promise<StoredCollection | null> {
    return readVersioned<StoredCollection>(this.backend, STORAGE_KEYS.collection, [1], collectionShape);
  }

  /**
   * H-1749: whether the saved collection is test data (SPEC-013), answered at once from the saved text, without
   * parsing it. For the first frame only: `isTestCollection(await load())` is the real answer.
   */
  holdsTestCards(): boolean {
    const text = this.backend.get(STORAGE_KEYS.collection);
    return !!text && text.includes(`"catalogVersion":"${TEST_MARKER_PREFIX}`) && !text.includes('"cards":{}');
  }

  async loadPrevious(): Promise<StoredCollection | null> {
    try {
      return readVersioned<StoredCollection>(this.backend, STORAGE_KEYS.collectionPrevious, [1], collectionShape);
    } catch {
      return null;
    }
  }

  /**
   * `snapshotPrevious` keeps the record being replaced for the import Undo (IMP-052); a plain edit
   * leaves the Undo snapshot alone. With no record yet, the snapshot is an empty collection stamped
   * `EMPTY_SNAPSHOT_AT`, so undoing the first import restores the empty state (SPEC-007 AC 27).
   */
  async save(c: StoredCollection, opts: { snapshotPrevious?: boolean } = {}): Promise<void> {
    const current = await this.load();
    if (opts.snapshotPrevious) {
      const previous: StoredCollection = current ?? {
        schemaVersion: 1,
        updatedAt: EMPTY_SNAPSHOT_AT,
        catalogVersion: c.catalogVersion,
        cards: {},
      };
      this.backend.set(STORAGE_KEYS.collectionPrevious, JSON.stringify(previous));
    }
    this.backend.set(STORAGE_KEYS.collection, JSON.stringify(c));
  }

  /** IMP-075 (b): the snapshot is spent once an Undo used it. */
  async clearPrevious(): Promise<void> {
    this.backend.remove(STORAGE_KEYS.collectionPrevious);
  }
}

const tagsShape = (v: Record<string, unknown>) =>
  typeof v['updatedAt'] === 'string' && Array.isArray(v['tags']) && isObject(v['assignments']);

/**
 * SPEC-007 `TagStore`. On load, a version-2 record (or one with long ids) is migrated to short ids
 * (SYNC-016, `schemaVersion: 3`) and saved together with the rewritten view state.
 */
export class LocalTagStore implements TagStore {
  constructor(
    private readonly backend: KeyValueBackend,
    private readonly viewState: LocalViewStateStore,
    private readonly now: () => number = Date.now,
    /** Ids a new short id must not reuse besides the record's own (tag tombstones, SYNC-016). */
    private readonly takenIds: () => ReadonlySet<string> = () => new Set(),
    private readonly random: RandomInt = cryptoRandomInt,
  ) {}

  async load(): Promise<StoredTags | null> {
    const raw = readVersioned<TagsV2orV3>(this.backend, STORAGE_KEYS.tags, [2, 3], tagsShape);
    if (!raw) return null;
    let view: StoredViewState | null;
    try {
      view = await this.viewState.load();
    } catch {
      view = null; // an unreadable view state is left alone (COLL-071)
    }
    const m = migrateTagIds(raw, view, this.takenIds(), this.random);
    if (!m.changed) return m.tags;
    // The migration is a change of the record, so it gets a new updatedAt: reconcile (SYNC-032) then
    // stamps the new ids and tombstones the old ones.
    const tags: StoredTags = { ...m.tags, updatedAt: new Date(this.now()).toISOString() };
    this.backend.set(STORAGE_KEYS.tags, JSON.stringify(tags));
    if (m.view && m.view !== view) await this.viewState.save(m.view);
    return tags;
  }

  async save(t: StoredTags): Promise<void> {
    assertOverwritable(() => readVersioned(this.backend, STORAGE_KEYS.tags, [2, 3], tagsShape));
    this.backend.set(STORAGE_KEYS.tags, JSON.stringify(t));
  }
}

export class LocalPrintingCodeStore implements PrintingCodeStore {
  constructor(private readonly backend: KeyValueBackend) {}

  async load(): Promise<StoredPrintingCodes | null> {
    return readVersioned(this.backend, STORAGE_KEYS.printingCodes, [1], (v) => isObject(v['codes']));
  }

  async save(c: StoredPrintingCodes): Promise<void> {
    assertOverwritable(() => this.load());
    this.backend.set(STORAGE_KEYS.printingCodes, JSON.stringify(c));
  }
}

export class LocalViewStateStore implements CollectionViewStateStore {
  constructor(private readonly backend: KeyValueBackend) {}

  async load(): Promise<StoredViewState | null> {
    const v = readVersioned<StoredViewState | (Omit<StoredViewState, 'schemaVersion'> & { schemaVersion: 1 })>(
      this.backend,
      STORAGE_KEYS.viewState,
      [1, 2],
      (r) => isObject(r['query']),
    );
    if (!v) return null;
    if (v.schemaVersion === 1) {
      // COLL-071: view 'printings' became 'entries'.
      const fix = (q: StoredViewState['query']) => (q['view'] === 'printings' ? { ...q, view: 'entries' } : q);
      return {
        ...v,
        schemaVersion: 2,
        query: fix(v.query),
        ...(v.savedViews ? { savedViews: v.savedViews.map((s) => ({ ...s, query: fix(s.query) })) } : {}),
      };
    }
    return v;
  }

  async save(s: StoredViewState): Promise<void> {
    this.backend.set(STORAGE_KEYS.viewState, JSON.stringify(s));
  }
}

const deckShape = (v: Record<string, unknown>) =>
  typeof v['id'] === 'string' &&
  typeof v['name'] === 'string' &&
  typeof v['updatedAt'] === 'string' &&
  Array.isArray(v['main']) &&
  Array.isArray(v['sideboard']) &&
  Array.isArray(v['runes']) &&
  Array.isArray(v['battlefields']);

/**
 * SPEC-006 AC 61 / DECK-075 (v0.22): a deck stored before v0.22 has no `format` and reads as `'standard'`, with no
 * migration (nothing is written). A stored value that is not an offered format reads the same way.
 */
function withFormat(d: UserDeck): UserDeck {
  return FORMAT_IDS.includes(d.format) ? d : { ...d, format: 'standard' };
}

/** DECK-092 size check of one deck. */
export function deckTooLarge(d: UserDeck): boolean {
  const cards = deckCards(d);
  const copies = cards.reduce((s, c) => s + c.qty, 0);
  return cards.length > LIMITS.maxDeckEntries || copies > LIMITS.maxDeckCopies;
}

/** SPEC-006 `DeckStore`: one key per deck, so each write is atomic per deck (DECK-093). */
export class LocalDeckStore implements DeckStore {
  constructor(private readonly backend: KeyValueBackend) {}

  private key(id: string): string {
    return `${STORAGE_KEYS.deckPrefix}${id}`;
  }

  private ids(): string[] {
    return this.backend
      .keys()
      .filter((k) => k.startsWith(STORAGE_KEYS.deckPrefix))
      .map((k) => k.slice(STORAGE_KEYS.deckPrefix.length));
  }

  /** Readable decks. Newer or corrupt records are left out here and listed by `unreadableIds()`. */
  async list(): Promise<UserDeck[]> {
    const out: UserDeck[] = [];
    for (const id of this.ids()) {
      try {
        const d = await this.get(id);
        if (d) out.push(d);
      } catch {
        // shown read-only by the Decks page (DECK-091); never synced (SYNC-033)
      }
    }
    return out;
  }

  async unreadableIds(): Promise<string[]> {
    const out: string[] = [];
    for (const id of this.ids()) {
      try {
        await this.get(id);
      } catch {
        out.push(id);
      }
    }
    return out;
  }

  /**
   * DECK-091 / OWN-064 (H-060): records with a **newer** `schemaVersion` that still have the version-1 deck fields
   * (id, name, zones, `updatedAt`), so the Decks page can show them read-only with ownership. Corrupt records and
   * newer ones without those fields are left out. Read only: nothing is migrated or written.
   */
  async newerDecks(): Promise<UserDeck[]> {
    const out: UserDeck[] = [];
    for (const id of this.ids()) {
      let v: unknown;
      try {
        v = readJson(this.backend, this.key(id));
      } catch {
        continue;
      }
      if (!isObject(v) || typeof v['schemaVersion'] !== 'number' || v['schemaVersion'] <= 1) continue;
      if (!deckShape(v) || !isObject(v['source']) || typeof v['createdAt'] !== 'string') continue;
      out.push(withFormat(v as unknown as UserDeck));
    }
    return out;
  }

  async get(id: string): Promise<UserDeck | null> {
    const d = readVersioned<UserDeck>(this.backend, this.key(id), [1], deckShape);
    return d && withFormat(d);
  }

  async create(deck: UserDeck): Promise<void> {
    if (this.backend.get(this.key(deck.id)) !== null) throw new DeckStoreError('EXISTS');
    if (this.ids().length >= LIMITS.maxDecks) throw new DeckStoreError('DECK_LIMIT');
    this.write(deck);
  }

  async update(deck: UserDeck, basedOnUpdatedAt: IsoDateTime): Promise<'ok' | 'conflict'> {
    const stored = await this.get(deck.id); // throws for a newer record: never overwritten
    if (!stored) throw new DeckStoreError('NOT_FOUND');
    if (stored.updatedAt !== basedOnUpdatedAt) return 'conflict'; // DECK-094
    this.write(deck);
    return 'ok';
  }

  async delete(id: string): Promise<UserDeck | null> {
    const stored = await this.get(id);
    if (stored) this.backend.remove(this.key(id));
    return stored;
  }

  /** Sync-engine write (SYNC-041): replaces or creates the record without the conflict check. */
  async put(deck: UserDeck): Promise<void> {
    this.write(deck);
  }

  private write(deck: UserDeck): void {
    if (deckTooLarge(deck)) throw new DeckStoreError('DECK_TOO_LARGE');
    try {
      this.backend.set(this.key(deck.id), JSON.stringify(deck));
    } catch {
      throw new DeckStoreError('STORAGE_FULL');
    }
  }
}

const locksShape = (v: Record<string, unknown>) => typeof v['updatedAt'] === 'string' && Array.isArray(v['locks']);

/**
 * Each stored deck's counted card names (a deck lock is an orphan when its deck is missing, COPY-057); `null` = keep
 * that deck's lock (a deletion still inside its Undo window, SYNC-035, COPY-055).
 */
export type DeckCardKeys = () => Promise<ReadonlyMap<string, ReadonlySet<CardKey> | null>>;

/** Any lock record this build can read: v3 (SPEC-015), or v2 / v1 (SPEC-008) kept as copies-migration input (COPY-093). */
export type AnyStoredLocks = StoredDeckLocks | StoredNameLocks | StoredDeckLocksV1;

/**
 * The deck locks a v1 or v2 record stands for **before** the copies migration (COPY-093 reading, never written): a v1
 * lock locks its deck; a v2 deck is locked when every counted name has a name lock (`lockedAt` = the latest). The
 * migration (`migrateToCopies`) then decides which decks stay locked and writes v3.
 */
export function legacyDeckLocks(rec: StoredNameLocks | StoredDeckLocksV1, names: ReadonlyMap<string, ReadonlySet<CardKey> | null>): StoredDeckLocks {
  const byDeck = new Map<string, { lockedAt: string; keys: Set<CardKey> }>();
  for (const l of rec.locks as { deckId: string; cardKey?: CardKey; lockedAt: string }[]) {
    const e = byDeck.get(l.deckId) ?? { lockedAt: l.lockedAt, keys: new Set<CardKey>() };
    if (l.lockedAt > e.lockedAt) e.lockedAt = l.lockedAt;
    if (l.cardKey !== undefined) e.keys.add(l.cardKey);
    byDeck.set(l.deckId, e);
  }
  const locks = [...byDeck]
    .filter(([deckId, e]) => {
      if (rec.schemaVersion === 1) return true;
      const n = names.get(deckId);
      if (n === null) return true; // a deletion inside its Undo window keeps its lock (COPY-055, SYNC-035)
      return !!n && n.size > 0 && [...n].every((k) => e.keys.has(k));
    })
    .map(([deckId, e]) => ({ deckId, lockedAt: e.lockedAt }));
  return { schemaVersion: 3, updatedAt: rec.updatedAt, locks };
}

/**
 * SPEC-015 `DeckLockStore` (`schemaVersion: 3`, one `DeckLock` per locked deck, COPY-057, COPY-102). A save drops locks
 * whose deck is not in the deck store (COPY-057) and keeps one per deck. A v1 or v2 record (SPEC-008) is never
 * overwritten by a user save before the copies migration has run: `load()` reads it as `legacyDeckLocks` and
 * `loadRaw()` hands it to the migration (COPY-090, COPY-093), which writes v3. A newer or corrupt record throws and is
 * never overwritten (COPY-102).
 */
export class LocalDeckLockStore implements DeckLockStore {
  constructor(
    private readonly backend: KeyValueBackend,
    private readonly deckCards: DeckCardKeys,
  ) {}

  /** The record as stored (v1, v2 or v3); null when absent; throws when newer or corrupt. */
  async loadRaw(): Promise<AnyStoredLocks | null> {
    return readVersioned<AnyStoredLocks>(this.backend, STORAGE_KEYS.locks, [1, 2, 3], locksShape);
  }

  async load(): Promise<StoredDeckLocks | null> {
    const rec = await this.loadRaw();
    if (!rec || rec.schemaVersion === 3) return rec;
    return legacyDeckLocks(rec, await this.deckCards());
  }

  async save(l: StoredDeckLocks): Promise<void> {
    assertOverwritable(() => readVersioned(this.backend, STORAGE_KEYS.locks, [1, 2, 3], locksShape));
    const names = await this.deckCards();
    const seen = new Set<string>();
    const locks = l.locks.filter((x) => {
      if (!names.has(x.deckId) || seen.has(x.deckId)) return false;
      seen.add(x.deckId);
      return true;
    });
    this.backend.set(STORAGE_KEYS.locks, JSON.stringify({ schemaVersion: 3, updatedAt: l.updatedAt, locks }));
  }

  /** Sync-engine write (SYNC-041): the record as merged, any readable version, no orphan check. */
  async putRaw(l: AnyStoredLocks): Promise<void> {
    this.backend.set(STORAGE_KEYS.locks, JSON.stringify(l));
  }
}

const foldersShape = (v: Record<string, unknown>) =>
  typeof v['updatedAt'] === 'string' &&
  Array.isArray(v['folders']) &&
  isObject(v['placements']) &&
  (v['copiesMigratedAt'] === null || typeof v['copiesMigratedAt'] === 'string');

/**
 * SPEC-015 `FolderStore` (`StoredFolders`, `schemaVersion: 1`, COPY-100). A newer or damaged record throws on load and
 * is never overwritten (COPY-104). Card Inbox is not stored (COPY-003).
 */
export class LocalFolderStore implements FolderStore {
  constructor(private readonly backend: KeyValueBackend) {}

  private read(): StoredFolders | null {
    return readVersioned<StoredFolders>(this.backend, STORAGE_KEYS.folders, [1], foldersShape);
  }

  async load(): Promise<StoredFolders | null> {
    return this.read();
  }

  /** H-1821: whether `load()` would throw, answered at once, for the first frame of Collection. */
  unreadable(): boolean {
    try {
      this.read();
      return false;
    } catch {
      return true;
    }
  }

  async save(f: StoredFolders): Promise<void> {
    assertOverwritable(() => this.read());
    this.backend.set(STORAGE_KEYS.folders, JSON.stringify(f));
  }
}

const wishlistShape = (v: Record<string, unknown>) => typeof v['updatedAt'] === 'string' && Array.isArray(v['entries']);

/**
 * SPEC-016 `WishlistStore` (`StoredWishlist`, `schemaVersion: 1`, WISH-090). A newer or damaged record throws on load
 * and is never overwritten (WISH-083).
 */
export class LocalWishlistStore implements WishlistStore {
  constructor(private readonly backend: KeyValueBackend) {}

  async load(): Promise<StoredWishlist | null> {
    return readVersioned<StoredWishlist>(this.backend, STORAGE_KEYS.wishlist, [1], wishlistShape);
  }

  async save(w: StoredWishlist): Promise<void> {
    assertOverwritable(() => readVersioned(this.backend, STORAGE_KEYS.wishlist, [1], wishlistShape));
    this.backend.set(STORAGE_KEYS.wishlist, JSON.stringify(w));
  }
}

const sharingShape = (v: Record<string, unknown>) =>
  typeof v['updatedAt'] === 'string' &&
  ['hiddenDecks', 'hiddenFolders', 'hiddenCards'].every((k) => !!v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]));

/**
 * SPEC-018 FRND-040 / SPEC-010 SYNC-172 (H-833) `SharingStore` (`StoredSharing`, `schemaVersion: 1`). A newer or
 * damaged record throws on load and is never overwritten (as every state record).
 */
export class LocalSharingStore implements SharingStore {
  constructor(private readonly backend: KeyValueBackend) {}

  async load(): Promise<StoredSharing | null> {
    return readVersioned<StoredSharing>(this.backend, STORAGE_KEYS.sharing, [1], sharingShape);
  }

  async save(s: StoredSharing): Promise<void> {
    assertOverwritable(() => readVersioned(this.backend, STORAGE_KEYS.sharing, [1], sharingShape));
    this.backend.set(STORAGE_KEYS.sharing, JSON.stringify(s));
  }
}

/** Removes every Rift Builder record from this browser, and the stand-in list's retry list (SYNC-091 sign-out, SYNC-096 step 4). */
export function clearLocalData(backend: KeyValueBackend): void {
  for (const k of backend.keys()) if (k.startsWith(KEY_PREFIX)) backend.remove(k);
  const list = backend.get(STAND_IN_CACHE_KEY);
  if (list === null) return;
  backend.remove(STAND_IN_CACHE_KEY); // first, so a full storage has room for the shorter one
  const kept = withoutTried(list) && list;
  if (kept) backend.set(STAND_IN_CACHE_KEY, kept);
}
