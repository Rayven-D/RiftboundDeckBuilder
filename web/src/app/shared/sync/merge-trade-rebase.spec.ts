import type { StoredCollection, StoredDeckLocks, StoredFolders, StoredWishlist, UserDeck, WishlistEntry } from '../storage/records';
import { LocalSnapshot, MergeInput, deckToDoc, mergePulled } from './merge';
import { emptySyncLog, hashCard, hashPlacement, hashWishlistEntry } from './sync-log';
import type { CollectionDoc, FoldersDoc, PulledReceipt, StoredSyncLog, WishlistDoc } from './sync-types';
import { isShort } from './rebase';

/**
 * SPEC-019 section H (H-881): the merge's rebase of trade receipts (TRADE-106) for each item kind (card, placement,
 * deck copies, wishlist entry) and each case (a) to (d) (TRADE-109), the receipt bookkeeping (merged once, waiting for
 * its documents), and the unlock of a locked deck a trade left short (TRADE-107). Pure: `mergePulled()` only.
 */
const S = 5000; // the trade's stamp
const SYNCED = 6000; // the commit's server time: receipt and written documents
const NOW = 100_000;
const ION = 'ion arc';
const P = 'OGN-012';
const BINDER = 'f_Bnd001';
const PLACE = `${BINDER}|${ION}`;
const D1 = '0b7c0000-0000-4000-8000-000000000001';
const WISH = 'w_ionarc';
const ISO = (ms: number) => new Date(ms).toISOString();

const coll = (cards: StoredCollection['cards']): StoredCollection => ({ schemaVersion: 1, updatedAt: ISO(1000), catalogVersion: 'cv', cards });
const cdoc = (cards: CollectionDoc['cards'], syncedAt = SYNCED): CollectionDoc => ({ schemaVersion: 1, updatedAt: S, syncedAt, catalogVersion: 'cv', cards });
const folder = { id: BINDER, name: 'Binder', icon: 'binder' as const, useForDecks: true, createdAt: ISO(1000), updatedAt: ISO(1000) };
const folders = (c: Record<string, number> | null): StoredFolders => ({
  schemaVersion: 1,
  updatedAt: ISO(1000),
  folders: [folder],
  placements: c ? { [BINDER]: { [ION]: c } } : {},
  copiesMigratedAt: ISO(1000),
});
const fdoc = (c: Record<string, number>, t: number, syncedAt = SYNCED): FoldersDoc => ({
  schemaVersion: 1,
  updatedAt: S,
  syncedAt,
  folders: { [BINDER]: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: 1000, updatedAt: 1000 } },
  placements: { [PLACE]: { c, t } },
  copiesMigratedAt: 1000,
});
const entry = (want: number, updatedAt = 1000): WishlistEntry => ({
  id: WISH,
  cardKey: ION,
  printingId: P,
  anyPrinting: true,
  want,
  fromDecks: {},
  createdAt: ISO(1000),
  updatedAt: ISO(updatedAt),
});
const wishlist = (e: WishlistEntry | null): StoredWishlist => ({ schemaVersion: 1, updatedAt: ISO(1000), entries: e ? [e] : [] });
const wdoc = (want: number, updatedAt: number, syncedAt = SYNCED): WishlistDoc => ({
  schemaVersion: 1,
  updatedAt: S,
  syncedAt,
  entries: { [WISH]: { cardKey: ION, printingId: P, anyPrinting: true, want, fromDecks: {}, createdAt: 1000, updatedAt } },
});
const deck = (copies: number, over: Partial<UserDeck> = {}): UserDeck => ({
  schemaVersion: 1,
  id: D1,
  name: 'Jinx Aggro',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: ISO(1000),
  updatedAt: ISO(2000),
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [{ cardKey: ION, name: 'Ion Arc', qty: 2 }],
  sideboard: [],
  runes: [],
  battlefields: [],
  copies: { [ION]: { [P]: copies } },
  ...over,
});
const ddoc = (d: UserDeck, syncedAt = SYNCED) => ({ ...deckToDoc(d), syncedAt });

const receipt = (over: Partial<PulledReceipt> = {}): PulledReceipt => ({
  tradeId: 'trade1',
  stamp: S,
  syncedAt: SYNCED,
  docs: ['collection', 'folders', 'wishlist', `deck:${D1}`],
  deltas: {
    cards: { [ION]: { q: 4, p: { [P]: 4 } } },
    placements: { [PLACE]: { [P]: -1 } },
    decks: { [D1]: { [ION]: { [P]: -1 } } },
    wishlist: { [WISH]: { want: -1, removed: false } },
  },
  ...over,
});
const local = (over: Partial<LocalSnapshot> = {}): LocalSnapshot => ({
  collection: null,
  tags: null,
  locks: null,
  decks: [],
  unreadableDecks: [],
  ...over,
});
const merge = (over: Partial<MergeInput>) =>
  mergePulled({
    local: local(),
    log: emptySyncLog(),
    pulled: { decks: {}, fullRead: false, receipts: [receipt()] },
    absentMeansDeleted: false,
    now: NOW,
    ...over,
  });
const pending = (log: StoredSyncLog) => log.pending;

describe('TRADE-106 / TRADE-109 the merge rebases a card (state/collection)', () => {
  const mine = { quantity: 1, byPrinting: { [P]: 1 } };
  const logWith = (t: number, v = mine, isPending = false) => {
    const log = emptySyncLog();
    log.cards[ION] = { t, deleted: false, h: hashCard(v) };
    if (isPending) log.pending.cards = [ION];
    return log;
  };

  it('TRADE-106 (a) / AC 11 card: an import pending before S becomes q 5 / p 5, stamped after S and pending', () => {
    const r = merge({
      local: local({ collection: coll({ [ION]: mine }) }),
      log: logWith(S - 100, mine, true),
      pulled: { collection: cdoc({ [ION]: { q: 4, t: S, p: { [P]: 4 } } }), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(r.collection!.cards[ION]).toEqual({ quantity: 5, byPrinting: { [P]: 5 } });
    expect(r.log.cards[ION].t).toBeGreaterThan(S);
    expect(pending(r.log).cards).toEqual([ION]);
  });

  it('TRADE-106 (b) / AC 13 card: nothing pending and the cloud carries S → the cloud value, nothing pending', () => {
    const r = merge({
      local: local({ collection: coll({}) }),
      log: emptySyncLog(),
      pulled: { collection: cdoc({ [ION]: { q: 4, t: S, p: { [P]: 4 } } }), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(r.collection!.cards[ION]).toEqual({ quantity: 4, byPrinting: { [P]: 4 } });
    expect(pending(r.log).cards).toEqual([]);
  });

  it("TRADE-106 (c) card: the cloud is this device's blind push over the trade → its value ⊕ delta, pending", () => {
    const r = merge({
      local: local({ collection: coll({ [ION]: mine }) }),
      log: logWith(7000),
      pulled: { collection: cdoc({ [ION]: { q: 1, t: 7000, p: { [P]: 1 } } }, 7001), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(r.collection!.cards[ION]).toEqual({ quantity: 5, byPrinting: { [P]: 5 } });
    expect(pending(r.log).cards).toEqual([ION]);
    expect(r.log.cards[ION].t).toBe(NOW);
  });

  it('TRADE-106 (d) card: another device wrote it after S → the normal merge takes its value', () => {
    const r = merge({
      local: local({ collection: coll({ [ION]: mine }) }),
      log: logWith(S - 100),
      pulled: { collection: cdoc({ [ION]: { q: 9, t: 7000, p: { [P]: 9 } } }, 7001), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(r.collection!.cards[ION]).toEqual({ quantity: 9, byPrinting: { [P]: 9 } });
    expect(pending(r.log).cards).toEqual([]);
  });
});

describe('TRADE-106 / TRADE-109 the merge rebases a placement (state/folders)', () => {
  const logWith = (t: number, c: Record<string, number>, isPending = false) => {
    const log = emptySyncLog();
    log.folders = { [BINDER]: { t: 1000, deleted: false, h: 'x' } };
    log.placements = { [PLACE]: { t, deleted: false, h: hashPlacement(c) } };
    if (isPending) log.pending.placements = [PLACE];
    return log;
  };
  const placed = (r: ReturnType<typeof merge>) => r.folders?.placements[BINDER]?.[ION];

  it('TRADE-106 (a) placement: a pending move (2 here) keeps the trade taking 1 → 1, pending', () => {
    const r = merge({
      local: local({ folders: folders({ [P]: 2 }) }),
      log: logWith(S - 100, { [P]: 2 }, true),
      pulled: { folders: fdoc({}, S), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(placed(r)).toEqual({ [P]: 1 });
    expect(pending(r.log).placements).toEqual([PLACE]);
  });

  it('TRADE-106 (b) placement: the cloud carries S → the cloud value, nothing pending', () => {
    const r = merge({
      local: local({ folders: folders({ [P]: 2 }) }),
      log: logWith(S - 100, { [P]: 2 }),
      pulled: { folders: fdoc({ [P]: 1 }, S), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(placed(r)).toEqual({ [P]: 1 });
    expect(pending(r.log).placements).toEqual([]);
  });

  it("TRADE-106 (c) placement: this device's own push over the trade → its value ⊕ delta, pending", () => {
    const r = merge({
      local: local({ folders: folders({ [P]: 2 }) }),
      log: logWith(7000, { [P]: 2 }),
      pulled: { folders: fdoc({ [P]: 2 }, 7000, 7001), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(placed(r)).toEqual({ [P]: 1 });
    expect(pending(r.log).placements).toEqual([PLACE]);
  });

  it('TRADE-106 (d) placement: another device wrote it after S → its value', () => {
    const r = merge({
      local: local({ folders: folders({ [P]: 2 }) }),
      log: logWith(S - 100, { [P]: 2 }),
      pulled: { folders: fdoc({ [P]: 5 }, 7000, 7001), decks: {}, fullRead: false, receipts: [receipt()] },
    });
    expect(placed(r)).toEqual({ [P]: 5 });
    expect(pending(r.log).placements).toEqual([]);
  });
});

describe('TRADE-106 / TRADE-109 the merge rebases deck copies (decks/{id})', () => {
  const logWith = (known: number, isPending = false) => {
    const log = emptySyncLog();
    log.knownDecks[D1] = known;
    log.cloudDocs = [`deck:${D1}`];
    if (isPending) log.pending.decks = [D1];
    return log;
  };
  const trade = (d: UserDeck) => ddoc({ ...d, copies: { [ION]: { [P]: 1 } }, copiesUpdatedAt: ISO(S) });

  it('TRADE-106 (a) deck: a pending edit (notes) keeps its edit and gets the trade’s −1 copy, pending', () => {
    const mineDeck = deck(2, { notes: 'mine', updatedAt: ISO(3000) });
    const r = merge({
      local: local({ decks: [mineDeck] }),
      log: logWith(3000, true),
      pulled: { decks: { [D1]: trade(deck(2)) }, fullRead: false, receipts: [receipt()] },
    });
    const put = r.decksPut.find((d) => d.id === D1)!;
    expect(put.notes).toBe('mine');
    expect(put.copies).toEqual({ [ION]: { [P]: 1 } });
    expect(put.updatedAt).toBe(ISO(3000)); // a copies-only change keeps updatedAt (SYNC-018 (d))
    expect(Date.parse(put.copiesUpdatedAt!)).toBe(NOW);
    expect(r.log.knownDecks[D1]).toBe(NOW);
    expect(pending(r.log).decks).toEqual([D1]);
  });

  it('TRADE-106 (b) deck: nothing pending and copiesUpdatedAt = S → the cloud deck', () => {
    const r = merge({
      local: local({ decks: [deck(2)] }),
      log: logWith(2000),
      pulled: { decks: { [D1]: trade(deck(2)) }, fullRead: false, receipts: [receipt()] },
    });
    expect(r.decksPut.find((d) => d.id === D1)!.copies).toEqual({ [ION]: { [P]: 1 } });
    expect(pending(r.log).decks).toEqual([]);
  });

  it("TRADE-106 (c) deck: its change time equals knownDecks (this device's push over the trade) → rebased, pending", () => {
    const pushed = deck(2, { copiesUpdatedAt: ISO(7000) });
    const r = merge({
      local: local({ decks: [pushed] }),
      log: logWith(7000),
      pulled: { decks: { [D1]: ddoc(pushed, 7001) }, fullRead: false, receipts: [receipt()] },
    });
    expect(r.decksPut.find((d) => d.id === D1)!.copies).toEqual({ [ION]: { [P]: 1 } });
    expect(pending(r.log).decks).toEqual([D1]);
  });

  it('TRADE-106 (d) deck: another device wrote it after S → the cloud deck', () => {
    const theirs = deck(2, { notes: 'theirs', updatedAt: ISO(7000) });
    const r = merge({
      local: local({ decks: [deck(2)] }),
      log: logWith(2000),
      pulled: { decks: { [D1]: ddoc(theirs, 7001) }, fullRead: false, receipts: [receipt()] },
    });
    const put = r.decksPut.find((d) => d.id === D1)!;
    expect(put.notes).toBe('theirs');
    expect(put.copies).toEqual({ [ION]: { [P]: 2 } });
    expect(pending(r.log).decks).toEqual([]);
  });

  it('TRADE-106 (a) a deck deleted on this device stays deleted (its tombstone is re-stamped and still wins)', () => {
    const log = logWith(3000, true);
    log.deckTombstones[D1] = { deletedAt: 3000, pushAfter: 0, createdAt: 1000, wasPending: false };
    const r = merge({ local: local({ decks: [] }), log, pulled: { decks: { [D1]: trade(deck(2)) }, fullRead: false, receipts: [receipt()] } });
    expect(r.decksPut).toEqual([]);
    expect(r.log.deckTombstones[D1].deletedAt).toBe(NOW);
    expect(pending(r.log).decks).toEqual([D1]);
  });
});

describe('TRADE-106 / TRADE-109 the merge rebases a wishlist entry (state/wishlist)', () => {
  const logWith = (t: number, e: WishlistEntry, isPending = false) => {
    const log = emptySyncLog();
    log.wishlist = { [WISH]: { t, deleted: false, h: hashWishlistEntry(e) } };
    if (isPending) log.pending.wishlist = [WISH];
    return log;
  };
  const want = (r: ReturnType<typeof merge>) => r.wishlist?.entries.find((e) => e.id === WISH)?.want;

  it('TRADE-106 (a) wishlist: a pending raise to 3 and the trade’s −1 → 2, pending', () => {
    const mine = entry(3, S - 100);
    const r = merge({ local: local({ wishlist: wishlist(mine) }), log: logWith(S - 100, mine, true), pulled: { wishlist: wdoc(1, S), decks: {}, fullRead: false, receipts: [receipt()] } });
    expect(want(r)).toBe(2);
    expect(pending(r.log).wishlist).toEqual([WISH]);
  });

  it('TRADE-106 (a) wishlist: want ≤ 0 is a tombstone; a local tombstone stays deleted', () => {
    const mine = entry(1, S - 100);
    const r = merge({ local: local({ wishlist: wishlist(mine) }), log: logWith(S - 100, mine, true), pulled: { wishlist: wdoc(1, S), decks: {}, fullRead: false, receipts: [receipt({ deltas: { ...receipt().deltas, wishlist: { [WISH]: { want: -1, removed: true } } } })] } });
    expect(want(r)).toBeUndefined();
    expect(r.log.wishlist?.[WISH].deleted).toBe(true);
    const gone = emptySyncLog();
    gone.wishlist = { [WISH]: { t: S - 100, deleted: true, h: '' } };
    gone.pending.wishlist = [WISH];
    const r2 = merge({ local: local({ wishlist: wishlist(null) }), log: gone, pulled: { wishlist: wdoc(1, S), decks: {}, fullRead: false, receipts: [receipt()] } });
    expect(want(r2)).toBeUndefined();
    expect(r2.log.wishlist?.[WISH]).toEqual({ t: NOW, deleted: true, h: '' });
  });

  it('TRADE-106 (b) wishlist: the cloud carries S → the cloud value', () => {
    const mine = entry(2);
    const r = merge({ local: local({ wishlist: wishlist(mine) }), log: logWith(1000, mine), pulled: { wishlist: wdoc(1, S), decks: {}, fullRead: false, receipts: [receipt()] } });
    expect(want(r)).toBe(1);
    expect(pending(r.log).wishlist).toEqual([]);
  });

  it("TRADE-106 (c) wishlist: this device's own push over the trade → its value ⊕ delta, pending", () => {
    const mine = entry(3, 7000);
    const r = merge({ local: local({ wishlist: wishlist(mine) }), log: logWith(7000, mine), pulled: { wishlist: wdoc(3, 7000, 7001), decks: {}, fullRead: false, receipts: [receipt()] } });
    expect(want(r)).toBe(2);
    expect(pending(r.log).wishlist).toEqual([WISH]);
  });

  it('TRADE-106 (d) wishlist: another device wrote it after S → its value', () => {
    const mine = entry(2);
    const r = merge({ local: local({ wishlist: wishlist(mine) }), log: logWith(1000, mine), pulled: { wishlist: wdoc(5, 7000, 7001), decks: {}, fullRead: false, receipts: [receipt()] } });
    expect(want(r)).toBe(5);
    expect(pending(r.log).wishlist).toEqual([]);
  });
});

describe('TRADE-105 / TRADE-106 receipt bookkeeping in the device-local log', () => {
  const mine = { quantity: 1, byPrinting: { [P]: 1 } };
  const base = () => {
    const log = emptySyncLog();
    log.cards[ION] = { t: S - 100, deleted: false, h: hashCard(mine) };
    log.pending.cards = [ION];
    return log;
  };
  const only = (docs: string[]) => receipt({ docs });

  it('TRADE-106 a receipt is marked merged once every document it wrote was handled, and is never applied twice', () => {
    const pulled = { collection: cdoc({ [ION]: { q: 4, t: S, p: { [P]: 4 } } }), decks: {}, fullRead: false, receipts: [only(['collection'])] };
    const r1 = merge({ local: local({ collection: coll({ [ION]: mine }) }), log: base(), pulled });
    expect(r1.log.receipts).toEqual({ pending: {}, merged: { trade1: S } });
    // The same receipt read again (a full read) adds nothing: the card stays at 5.
    const r2 = merge({ local: local({ collection: r1.collection! }), log: r1.log, pulled: { ...pulled, fullRead: true } });
    expect(r2.collection?.cards[ION] ?? r1.collection!.cards[ION]).toEqual({ quantity: 5, byPrinting: { [P]: 5 } });
  });

  it('TRADE-105 a receipt that arrives before its document’s write (the write landed between the queries) waits for the next pull', () => {
    const stale = cdoc({ [ION]: { q: 0, t: 1000, p: {} } }, 4000); // syncedAt before the trade's commit
    const r1 = merge({ local: local({ collection: coll({ [ION]: mine }) }), log: base(), pulled: { collection: stale, decks: {}, fullRead: false, receipts: [only(['collection'])] } });
    expect(r1.log.receipts?.pending['trade1'].left).toEqual(['collection']);
    expect(r1.collection?.cards[ION] ?? mine).toEqual(mine); // nothing added yet
    r1.log.cursors = { state: 4000, decks: 0, receipts: SYNCED };
    const r2 = merge({
      local: local({ collection: r1.collection ?? coll({ [ION]: mine }) }),
      log: r1.log,
      pulled: { collection: cdoc({ [ION]: { q: 4, t: S, p: { [P]: 4 } } }), decks: {}, fullRead: false },
    });
    expect(r2.collection!.cards[ION]).toEqual({ quantity: 5, byPrinting: { [P]: 5 } });
    expect(r2.log.receipts).toEqual({ pending: {}, merged: { trade1: S } });
  });

  it('TRADE-106 a document this device pulled before it knew the receipt (cursor past the write; a log from before H-881) gets no delta', () => {
    const log = base();
    log.cursors = { state: SYNCED, decks: SYNCED };
    const r = merge({ local: local({ collection: coll({ [ION]: mine }) }), log, pulled: { decks: {}, fullRead: false, receipts: [only(['collection'])] } });
    expect(r.collection).toBeUndefined();
    expect(r.log.receipts).toEqual({ pending: {}, merged: { trade1: S } });
  });

  it('TRADE-108 (b) a receipt older than 365 days falls back to the normal merge (bookkeeping dropped)', () => {
    const log = base();
    log.receipts = { pending: { old: { ...only(['collection']), tradeId: 'old', stamp: 1, left: ['collection'] } }, merged: { older: 1 } };
    const r = merge({ local: local({ collection: coll({ [ION]: mine }) }), log, pulled: { decks: {}, fullRead: false }, now: 400 * 86_400_000 });
    expect(r.log.receipts).toEqual({ pending: {}, merged: {} });
  });
});

describe('TRADE-107 a locked deck a rebase leaves short is unlocked', () => {
  const locks = (ids: string[]): StoredDeckLocks => ({ schemaVersion: 3, updatedAt: ISO(1000), locks: ids.map((deckId) => ({ deckId, lockedAt: ISO(1500) })) });

  it('TRADE-107 a deck locked on this device (the server had not heard of the lock) that the trade took a copy from is unlocked and named', () => {
    const log = emptySyncLog();
    log.knownDecks[D1] = 2000;
    log.locks[`d|${D1}`] = { t: 4000, unlocked: false, h: ISO(1500) };
    log.pending.locks = [`d|${D1}`];
    const traded = ddoc({ ...deck(2), copies: { [ION]: { [P]: 1 } }, copiesUpdatedAt: ISO(S) });
    const r = merge({ local: local({ decks: [deck(2)], locks: locks([D1]) }), log, pulled: { decks: { [D1]: traded }, fullRead: false, receipts: [receipt()] } });
    expect((r.locks as StoredDeckLocks).locks).toEqual([]);
    expect(r.log.locks[`d|${D1}`]).toMatchObject({ unlocked: true, h: '' });
    expect(r.log.locks[`d|${D1}`].t).toBeGreaterThan(4000);
    expect(r.log.pending.locks).toEqual([`d|${D1}`]);
    expect(r.rebaseUnlocked).toEqual(['Jinx Aggro']);
  });

  it('TRADE-107 a locked deck that still holds what it needs keeps its lock; an unlocked deck left short stays unlocked', () => {
    const full = deck(3, { main: [{ cardKey: ION, name: 'Ion Arc', qty: 2 }] });
    const log = emptySyncLog();
    log.knownDecks[D1] = 2000;
    const traded = ddoc({ ...full, copies: { [ION]: { [P]: 2 } }, copiesUpdatedAt: ISO(S) });
    const r = merge({ local: local({ decks: [full], locks: locks([D1]) }), log, pulled: { decks: { [D1]: traded }, fullRead: false, receipts: [receipt()] } });
    expect(r.locks).toBeUndefined();
    expect(r.rebaseUnlocked).toBeUndefined();
    expect(isShort({ ...full, copies: { [ION]: { [P]: 1 } } })).toBe(true);
  });
});
