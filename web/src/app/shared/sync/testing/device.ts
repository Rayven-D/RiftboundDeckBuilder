/**
 * Test-only: one simulated browser ("laptop", "phone") with its own storage, clock, timers, engine
 * and connection to a shared `FakeFirestore`.
 */
import { MemoryBackend } from '../../../core/storage/kv-backend';
import { BrowserStores, createBrowserStores } from '../../../core/storage/browser-stores';
import type {
  CopyCounts,
  DeckCard,
  DeckLock,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  StoredWishlist,
  StoredSharing,
  UserDeck,
} from '../../storage/records';
import { emptySyncLog } from '../sync-log';
import { RepairInput, RepairOutput, SyncEngine } from '../sync-engine';
import type { NoticeKind } from '../notice';
import type { StoredSyncLog, SyncStatus } from '../sync-types';
import { FakeAuth, FakeFirestore, FakeRemote } from './fakes';

export const T0 = Date.UTC(2026, 10, 23, 12);
export const at = (hhmm: string, day = 23, month = 10): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return Date.UTC(2026, month, day, h, m);
};

let deckSeq = 0;
export const deckId = (n?: number): string =>
  `00000000-0000-4000-8000-${String(n ?? ++deckSeq).padStart(12, '0')}`;

export class Device {
  readonly backend = new MemoryBackend();
  readonly remote: FakeRemote;
  readonly auth = new FakeAuth();
  readonly stores: BrowserStores;
  readonly engine: SyncEngine;
  readonly notices: string[] = [];
  /** H-116: each notice with the kind the engine sent it as (same order as `notices`). */
  readonly noticeKinds: { message: string; kind: NoticeKind }[] = [];
  online = true;
  now: number;
  adaptersLoaded = 0;
  status: SyncStatus = { kind: 'signed-out' };
  /** H-145: each `leaveSignInLink` call, with the Firestore reads and notices that had happened by then. */
  readonly linkLeaves: { reads: number; notices: number }[] = [];
  /** H-145: what `leaveSignInLink` does (the app navigates; a test may make it fail). */
  onLeaveLink: () => Promise<void> = async () => undefined;
  /** H-145: set to make the lazy adapter load fail (the `firebase` chunk didn't load). */
  adapterError: unknown = null;
  /** SYNC-154 (H-176): how often the engine asked for the username prompt: a first sign-in that created the account. */
  accountCreated = 0;
  /** SYNC-184 (v0.38): each onSessionOpened `how`, in order. */
  sessionsOpened: string[] = [];
  /** SYNC-170 (g) (H-831): each "Choose a new username" prompt the engine asked for, with the released name. */
  readonly releasedPrompts: string[] = [];
  /** SPEC-012 LOG-084 (b) (H-1507): how often a `syncNow` pass ended with a session. */
  sessionsSynced = 0;
  /** SYNC-123: developer warnings the engine logged (instead of the console). */
  readonly warnings: string[] = [];
  /** SYNC-068 / COPY-065: the repair the engine runs after each merge (the app wires SPEC-015's `repairPlacements`). */
  repair: ((input: RepairInput) => RepairOutput | null) | null = null;
  private timers: { fn: () => void; at: number; id: number }[] = [];
  private timerSeq = 0;

  constructor(
    readonly db: FakeFirestore,
    opts: { now?: number; appVersion?: string; newestRelease?: string | null } = {},
  ) {
    this.now = opts.now ?? T0;
    this.remote = new FakeRemote(db);
    let engine: SyncEngine | null = null;
    this.stores = createBrowserStores(this.backend, {
      now: () => this.now,
      changed: () => engine?.scheduleChange(),
      readOnly: (area) => engine?.isReadOnly(area) ?? false,
    });
    engine = new SyncEngine({
      local: this.stores.raw,
      log: this.stores.log,
      queue: this.stores.queue,
      adapters: async () => {
        if (this.adapterError) throw this.adapterError;
        this.adaptersLoaded++;
        return { auth: this.auth, remote: this.remote };
      },
      now: () => this.now,
      appVersion: opts.appVersion ?? 'test-1',
      newestRelease: opts.newestRelease ?? null, // SYNC-188 (c): none unless a test gives one
      onSessionSynced: () => this.sessionsSynced++,
      isOnline: () => this.online,
      notify: (message, kind) => {
        this.notices.push(message);
        this.noticeKinds.push({ message, kind });
      },
      onStatus: (s) => (this.status = s),
      onAccountCreated: () => this.accountCreated++,
      onSessionOpened: (how) => this.sessionsOpened.push(how), // SYNC-184 (v0.38)
      onUsernameReleased: (old) => this.releasedPrompts.push(old),
      warn: (m) => this.warnings.push(m),
      repairAfterPull: (input) => this.repair?.(input) ?? null,
      leaveSignInLink: () => {
        this.linkLeaves.push({ reads: this.db.reads, notices: this.notices.length });
        return this.onLeaveLink();
      },
      setTimer: (fn, ms) => {
        const id = ++this.timerSeq;
        this.timers.push({ fn, at: this.now + ms, id });
        return id;
      },
      clearTimer: (h) => (this.timers = this.timers.filter((t) => t.id !== h)),
    });
    this.engine = engine;
  }

  /** Moves the clock and runs due timers (debounced pushes), then waits for sync to finish. */
  async advance(ms: number): Promise<void> {
    const target = this.now + ms;
    for (;;) {
      const due = this.timers.filter((t) => t.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.timers = this.timers.filter((t) => t !== due);
      this.now = Math.max(this.now, due.at);
      due.fn();
      await this.settle();
    }
    this.now = target;
  }

  async settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
      await this.engine.idle();
      await this.stores.queue.run(async () => undefined);
    }
  }

  /** A fresh page load on this device: same storage, new engine (SYNC-082). */
  reload(opts: { appVersion?: string; newestRelease?: string | null } = {}): Device {
    const d = new Device(this.db, { now: this.now, appVersion: opts.appVersion, newestRelease: opts.newestRelease });
    for (const [k, v] of this.backend.data) d.backend.data.set(k, v);
    d.auth.uid = this.auth.uid;
    d.auth.nextSignIn = this.auth.nextSignIn;
    d.remote.offline = this.remote.offline;
    d.repair = this.repair;
    return d;
  }

  async log(): Promise<StoredSyncLog> {
    return (await this.stores.log.load()) ?? emptySyncLog();
  }

  // ---- user actions through the tracked (feature) stores ----
  async collection(): Promise<StoredCollection> {
    return (
      (await this.stores.collection.load()) ?? {
        schemaVersion: 1,
        updatedAt: new Date(this.now).toISOString(),
        catalogVersion: '0.2+2026-11-20T18:04:00Z',
        cards: {},
      }
    );
  }

  async setCard(cardKey: string, quantity: number, byPrinting: Record<string, number> = {}): Promise<void> {
    const c = await this.collection();
    const cards = { ...c.cards };
    if (quantity === 0) delete cards[cardKey];
    else cards[cardKey] = { quantity, byPrinting };
    await this.stores.collection.save({ ...c, updatedAt: new Date(this.now).toISOString(), cards });
  }

  async replaceCollection(cards: StoredCollection['cards']): Promise<void> {
    const c = await this.collection();
    await this.stores.collection.save(
      { ...c, updatedAt: new Date(this.now).toISOString(), cards },
      { snapshotPrevious: true, replace: true },
    );
  }

  async quantity(cardKey: string): Promise<number> {
    return (await this.stores.collection.load())?.cards[cardKey]?.quantity ?? 0;
  }

  async tags(): Promise<StoredTags> {
    return (
      (await this.stores.tags.load()) ?? {
        schemaVersion: 3,
        updatedAt: new Date(this.now).toISOString(),
        tags: [],
        assignments: {},
      }
    );
  }

  async addTag(id: string, label: string, opts: { excludeFromDecks?: boolean } = {}): Promise<void> {
    const t = await this.tags();
    await this.stores.tags.save({
      ...t,
      updatedAt: new Date(this.now).toISOString(),
      tags: [
        ...t.tags,
        {
          id,
          label,
          key: label.toLowerCase(),
          colour: null,
          excludeFromDecks: !!opts.excludeFromDecks,
          createdAt: new Date(this.now).toISOString(),
        },
      ],
    });
  }

  async deleteTag(id: string): Promise<void> {
    const t = await this.tags();
    const assignments = Object.fromEntries(
      Object.entries(t.assignments).map(([k, ids]) => [k, ids.filter((x) => x !== id)]),
    );
    await this.stores.tags.save({
      ...t,
      updatedAt: new Date(this.now).toISOString(),
      tags: t.tags.filter((x) => x.id !== id),
      assignments,
    });
  }

  async assign(target: string, ids: string[]): Promise<void> {
    const t = await this.tags();
    const assignments = { ...t.assignments, [target]: ids };
    if (!ids.length) delete assignments[target];
    await this.stores.tags.save({ ...t, updatedAt: new Date(this.now).toISOString(), assignments });
  }

  async createDeck(name: string, main: DeckCard[] = [], id = deckId()): Promise<UserDeck> {
    const iso = new Date(this.now).toISOString();
    const deck: UserDeck = {
      schemaVersion: 1,
      id,
      name,
      format: 'standard',
      source: { kind: 'user', text: null, url: null },
      sourceFormat: 'plain-text',
      notes: '',
      createdAt: iso,
      updatedAt: iso,
      catalogVersion: '0.2+2026-11-20T18:04:00Z',
      legend: null,
      champion: null,
      main,
      sideboard: [],
      runes: [],
      battlefields: [],
    };
    await this.stores.decks.create(deck);
    return (await this.stores.decks.get(id))!;
  }

  async editDeck(id: string, change: Partial<UserDeck>): Promise<void> {
    const d = (await this.stores.decks.get(id))!;
    const r = await this.stores.decks.update({ ...d, ...change }, d.updatedAt);
    if (r !== 'ok') throw new Error('conflict');
  }

  private async locksRecord(): Promise<StoredDeckLocks> {
    return (await this.stores.locks.load()) ?? { schemaVersion: 3, updatedAt: '', locks: [] };
  }

  private async saveLocks(locks: DeckLock[]): Promise<void> {
    await this.stores.locks.save({ schemaVersion: 3, updatedAt: new Date(this.now).toISOString(), locks });
  }

  /** The deck lock (SPEC-015 COPY-050, one per deck, v3). */
  async lock(deckId: string): Promise<void> {
    const l = await this.locksRecord();
    const rest = l.locks.filter((x) => x.deckId !== deckId);
    await this.saveLocks([...rest, { deckId, lockedAt: new Date(this.now).toISOString() }]);
  }

  async unlock(deckId: string): Promise<void> {
    const l = await this.locksRecord();
    await this.saveLocks(l.locks.filter((x) => x.deckId !== deckId));
  }

  /** Locked decks, in stored order. */
  async lockedIds(): Promise<string[]> {
    return ((await this.stores.locks.load())?.locks ?? []).map((l) => l.deckId);
  }

  // ---- SPEC-015 folders and copies (SYNC-020, SYNC-018 v0.22) ----
  async folders(): Promise<StoredFolders> {
    return (
      (await this.stores.folders.load()) ?? {
        schemaVersion: 1,
        updatedAt: new Date(this.now).toISOString(),
        folders: [],
        placements: {},
        copiesMigratedAt: null,
      }
    );
  }

  async saveFolders(change: Partial<StoredFolders>): Promise<void> {
    const f = await this.folders();
    await this.stores.folders.save({ ...f, ...change, updatedAt: new Date(this.now).toISOString() });
  }

  async addFolder(id: string, name: string): Promise<void> {
    const f = await this.folders();
    const iso = new Date(this.now).toISOString();
    await this.saveFolders({
      folders: [...f.folders, { id, name, icon: 'binder', useForDecks: true, createdAt: iso, updatedAt: iso }],
    });
  }

  /** Sets `placements[folderId][cardKey]` (an empty map takes the card out). */
  async place(folderId: string, cardKey: string, counts: Record<string, number>): Promise<void> {
    const f = await this.folders();
    const placements = structuredClone(f.placements);
    const cards = (placements[folderId] ??= {});
    if (Object.keys(counts).length) cards[cardKey] = counts;
    else delete cards[cardKey];
    if (!Object.keys(cards).length) delete placements[folderId];
    await this.saveFolders({ placements });
  }

  /** A folder delete (COPY-017): the folder and its placements go in one save. */
  async deleteFolder(id: string): Promise<void> {
    const f = await this.folders();
    const placements = structuredClone(f.placements);
    delete placements[id];
    await this.saveFolders({ folders: f.folders.filter((x) => x.id !== id), placements });
  }

  /** A copies-only change of a deck (COPY-101): `copies` set, nothing else. */
  async setDeckCopies(id: string, copies: CopyCounts): Promise<void> {
    await this.editDeck(id, { copies });
  }

  // ---- SPEC-016 wishlist (SYNC-021, v0.23) ----
  async wishlist(): Promise<StoredWishlist> {
    return (await this.stores.wishlist.load()) ?? { schemaVersion: 1, updatedAt: new Date(this.now).toISOString(), entries: [] };
  }

  /** A user save of the wishlist (one action), stamped at this device's clock. */
  async saveWishlist(w: StoredWishlist): Promise<void> {
    await this.stores.wishlist.save({ ...w, updatedAt: new Date(this.now).toISOString() });
  }
  // ---- SPEC-018 sharing (SYNC-172, H-833) ----
  async sharing(): Promise<StoredSharing> {
    return (
      (await this.stores.sharing.load()) ?? {
        schemaVersion: 1,
        updatedAt: new Date(this.now).toISOString(),
        hiddenDecks: {},
        hiddenFolders: {},
        hiddenCards: {},
      }
    );
  }

  /** A user save of the hide settings (one action), stamped at this device's clock. */
  async saveSharing(s: StoredSharing): Promise<void> {
    await this.stores.sharing.save({ ...s, updatedAt: new Date(this.now).toISOString() });
  }


  async deckNames(): Promise<string[]> {
    return (await this.stores.decks.list()).map((d) => d.name).sort();
  }
}

export const card = (cardKey: string, qty: number): DeckCard => ({ cardKey, name: cardKey, qty });
