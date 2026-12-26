import type { StoredSyncLog, SyncLogStore } from '../../shared/sync/sync-types';
import { deckCards as deckEntries } from '../../shared/storage/records';
import type { UserDeck } from '../../shared/storage/records';
import type { LocalAdapters } from '../../shared/sync/sync-engine';
import {
  MarkRelabeler,
  SerialQueue,
  TrackedCollectionStore,
  TrackedDeckLockStore,
  TrackedDeckStore,
  TrackedFolderStore,
  TrackedTagStore,
  TrackedWishlistStore,
  TrackedSharingStore,
  TrackingContext,
} from '../../shared/sync/tracked-stores';
import { clearKeptDrafts } from '../../shared/deck-editor/kept-draft';
import { clearScanLists, sessionStore } from '../../shared/scan/scan-list';
import { KeyValueBackend } from './kv-backend';
import {
  LocalCollectionStore,
  LocalDeckLockStore,
  LocalDeckStore,
  LocalFolderStore,
  LocalPrintingCodeStore,
  LocalTagStore,
  LocalViewStateStore,
  LocalWishlistStore,
  LocalSharingStore,
  STORAGE_KEYS,
  clearLocalData,
} from './local-stores';

/** SYNC-030: the device-local sync log, behind its own store interface. Never synced (SYNC-019). */
export class LocalSyncLogStore implements SyncLogStore {
  constructor(private readonly backend: KeyValueBackend) {}

  load(): Promise<StoredSyncLog | null> {
    return Promise.resolve(this.peek());
  }

  /** Synchronous read, so the sign-in gate is decided at the first frame (SYNC-009). */
  peek(): StoredSyncLog | null {
    const raw = this.backend.get(STORAGE_KEYS.syncLog);
    if (raw === null) return null;
    try {
      const v = JSON.parse(raw) as StoredSyncLog;
      return v && v.schemaVersion === 1 ? v : null;
    } catch {
      return null; // a lost log is rebuilt by reconcile (SYNC-032)
    }
  }

  async save(s: StoredSyncLog): Promise<void> {
    this.backend.set(STORAGE_KEYS.syncLog, JSON.stringify(s));
  }
}

export interface BrowserStores {
  /** What features use (SYNC-130): stamping on every user save (SYNC-031). */
  collection: TrackedCollectionStore;
  tags: TrackedTagStore;
  decks: TrackedDeckStore;
  locks: TrackedDeckLockStore;
  /** SPEC-015 / SYNC-020: folders and their placements. */
  folders: TrackedFolderStore;
  /** SPEC-016 / SYNC-021: the wishlist (`state/wishlist`). */
  wishlist: TrackedWishlistStore;
  /** SPEC-018 FRND-040 / SYNC-172 (H-833): the hide settings (`state/sharing`). */
  sharing: TrackedSharingStore;
  /** SPEC-015 COPY-109 / SYNC-189 (H-1559): the app's own placing and repairing of marks; never a user change. */
  relabel: MarkRelabeler;
  printingCodes: LocalPrintingCodeStore;
  viewState: LocalViewStateStore;
  /** What the sync engine writes (exempt from stamping, SYNC-041). */
  raw: LocalAdapters;
  /** H-1749: whether the saved collection is test data, at once (`LocalCollectionStore.holdsTestCards`). */
  holdsTestCards(): boolean;
  /** H-1821: whether the saved folders can't be read, at once (`LocalFolderStore.unreadable`). */
  foldersUnreadable(): boolean;
  log: LocalSyncLogStore;
  queue: SerialQueue;
}

export interface BrowserStoreOptions {
  now: () => number;
  changed: () => void;
  readOnly: (area: string) => boolean;
}

/** Wires the browser stores, the sync log and their tracked (stamping) wrappers over one backend. */
export function createBrowserStores(backend: KeyValueBackend, opts: BrowserStoreOptions): BrowserStores {
  const queue = new SerialQueue();
  const log = new LocalSyncLogStore(backend);
  const viewState = new LocalViewStateStore(backend);
  const rawDecks = new LocalDeckStore(backend);
  // COPY-057: a deck lock is an orphan when its deck is not in the store; a read-only (newer) deck still is (DECK-091).
  const allDecks = async (): Promise<UserDeck[]> => [...(await rawDecks.list()), ...(await rawDecks.newerDecks())];
  // SYNC-035 / COPY-055: a deck deleted on this device whose 10 s Undo window is still open keeps its lock (null): nothing
  // is dropped or stamped for it until the window ends, and an Undo restores it as it was.
  const heldDeletions = (): string[] => {
    try {
      const raw = backend.get(STORAGE_KEYS.syncLog);
      const log = raw ? (JSON.parse(raw) as StoredSyncLog) : null;
      const now = opts.now();
      return Object.entries(log?.deckTombstones ?? {})
        .filter(([id, t]) => t.pushAfter > now && log!.pending.decks.includes(id))
        .map(([id]) => id);
    } catch {
      return [];
    }
  };
  const deckCardKeys = async () => {
    const m = new Map<string, ReadonlySet<string> | null>(
      (await allDecks()).map((d) => [d.id, new Set(deckEntries(d).map((c) => c.cardKey))] as const),
    );
    for (const id of heldDeletions()) if (!m.has(id)) m.set(id, null);
    return m;
  };
  const takenTagIds = () => {
    // Short ids must not reuse a tag tombstone's id (SYNC-016).
    try {
      const raw = backend.get(STORAGE_KEYS.syncLog);
      return new Set(raw ? Object.keys((JSON.parse(raw) as StoredSyncLog).tags ?? {}) : []);
    } catch {
      return new Set<string>();
    }
  };
  const rawTags = new LocalTagStore(backend, viewState, opts.now, takenTagIds);
  const rawCollection = new LocalCollectionStore(backend);
  // v0.22: a v1 / v2 record is no longer converted on load; the copies migration does it (COPY-090, COPY-093).
  const rawLocks = new LocalDeckLockStore(backend, deckCardKeys);
  const rawFolders = new LocalFolderStore(backend);
  const rawWishlist = new LocalWishlistStore(backend);
  const rawSharing = new LocalSharingStore(backend);
  const ctx: TrackingContext = { log, queue, now: opts.now, changed: opts.changed, readOnly: opts.readOnly };

  return {
    collection: new TrackedCollectionStore(rawCollection, ctx),
    tags: new TrackedTagStore(rawTags, ctx),
    decks: new TrackedDeckStore(rawDecks, ctx),
    locks: new TrackedDeckLockStore(rawLocks, ctx, deckCardKeys),
    folders: new TrackedFolderStore(rawFolders, ctx),
    wishlist: new TrackedWishlistStore(rawWishlist, ctx),
    sharing: new TrackedSharingStore(rawSharing, ctx),
    relabel: new MarkRelabeler({ collection: rawCollection, folders: rawFolders, decks: rawDecks }, ctx),
    printingCodes: new LocalPrintingCodeStore(backend),
    viewState,
    log,
    queue,
    holdsTestCards: () => rawCollection.holdsTestCards(),
    foldersUnreadable: () => rawFolders.unreadable(),
    raw: {
      collection: rawCollection,
      tags: rawTags,
      locks: rawLocks,
      folders: rawFolders,
      wishlist: rawWishlist,
      sharing: rawSharing,
      decks: rawDecks,
      // SYNC-091 / SCAN-063 (H-1229): sign-out also drops the Scan cards session list (session storage); the chime
      // and camera choices (`device-scan-chime`, `device-scan-camera`) are device settings outside `rift.` and stay, like the theme (SYNC-141 (d)).
      clearAll: async () => {
        clearScanLists(sessionStore());
        clearKeptDrafts(sessionStore()); // DECK-166 (H-1829)
        await clearLocalData(backend);
      },
    },
  };
}

