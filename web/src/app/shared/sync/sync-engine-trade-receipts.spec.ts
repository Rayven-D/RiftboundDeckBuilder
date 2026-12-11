import { FakeFirestore } from './testing/fakes';
import { Device, at, card } from './testing/device';
import type { PullResult } from './sync-types';
import type { TradeDeltas } from '@shared/trades';

/**
 * SPEC-019 section H (H-881) in the sync engine, against the in-memory Firestore: the receipts pull with its own cursor
 * after the state and deck queries (TRADE-105), the rebase in a real pull / merge / push pass (TRADE-106; ACs 11 to 13)
 * and the unlock notice of a locked deck a trade left short (TRADE-107). The server's accept is simulated here the way
 * `acceptTrade` writes (one commit time for every document and the receipt, items stamped S); the real transaction
 * is tested on the emulators in functions/test/trade-rebase.test.ts.
 */
const ION = 'ion arc';
const RUSH = 'lightning rush';
const JINX = '00000000-0000-4000-8000-00000000000a';

async function signIn(d: Device, uid = 'uB'): Promise<void> {
  d.auth.nextSignIn = uid;
  await d.engine.signIn('google');
  await d.settle();
}

/** Records every pull's result. */
function spyPulls(d: Device): PullResult[] {
  const out: PullResult[] = [];
  const pull = d.remote.pull.bind(d.remote);
  d.remote.pull = async (...a) => {
    const r = await pull(...a);
    out.push(structuredClone(r));
    return r;
  };
  return out;
}

/**
 * What `acceptTrade` writes for one user (TRADE-095, TRADE-097): changed cards stamped S in `state/collection`, a deck's
 * `copies` with `copiesUpdatedAt` = S, and the receipt, all with the same commit time `syncedAt`.
 */
function serverAccept(
  db: FakeFirestore,
  uid: string,
  a: { at: number; stamp: number; cards?: Record<string, { q: number; p: Record<string, number> }>; decks?: Record<string, Record<string, Record<string, number>>>; deltas: Partial<TradeDeltas>; tradeId?: string },
): number {
  db.serverTime = a.at;
  const synced = db.tick();
  const docs: string[] = [];
  if (a.cards) {
    const path = `users/${uid}/state/collection`;
    const cur = db.get(path);
    const cards = { ...cur.cards };
    for (const [k, c] of Object.entries(a.cards)) cards[k] = { q: c.q, t: a.stamp, p: c.p };
    db.docs.set(path, { ...cur, cards, updatedAt: a.stamp, syncedAt: synced });
    docs.push('collection');
  }
  for (const [id, copies] of Object.entries(a.decks ?? {})) {
    const path = `users/${uid}/decks/${id}`;
    db.docs.set(path, { ...db.get(path), copies, copiesUpdatedAt: a.stamp, syncedAt: synced });
    docs.push(`deck:${id}`);
  }
  const tradeId = a.tradeId ?? 'trade1';
  db.docs.set(`users/${uid}/tradeReceipts/${tradeId}`, {
    schemaVersion: 1,
    tradeId,
    revision: 2,
    stamp: a.stamp,
    syncedAt: synced,
    docs,
    deltas: { cards: {}, placements: {}, decks: {}, wishlist: {}, ...a.deltas },
    sent: [],
    received: [],
    taken: [],
    wishlistRemoved: 0,
    decksShort: [],
  });
  return synced;
}

const cloudCard = (db: FakeFirestore, uid: string, k: string) => db.get(`users/${uid}/state/collection`)?.cards?.[k];

describe('SPEC-019 TRADE-105 / TRADE-106 receipts in the sync engine (H-881)', () => {
  let db: FakeFirestore;
  let bea: Device;
  beforeEach(async () => {
    db = new FakeFirestore();
    bea = new Device(db, { now: at('09:00') });
    await signIn(bea);
    await bea.setCard(RUSH, 2, { 'OGN-030': 2 });
    await bea.advance(3000); // pushed: Lightning Rush 2 in the cloud, nothing pending
  });

  it('AC 11 / TRADE-104 / TRADE-105 / TRADE-106 (a): an import made offline before the accept and the trade both survive (Ion Arc ends at 5)', async () => {
    bea.online = false;
    bea.remote.offline = true;
    bea.now = at('09:05');
    await bea.setCard(ION, 1, { 'OGN-012': 1 }); // pending, stamped before S
    await bea.advance(3000);
    expect(bea.engine.pendingCount()).toBe(1);

    const S = at('09:10');
    serverAccept(db, 'uB', {
      at: S,
      stamp: S,
      cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } }, [RUSH]: { q: 1, p: { 'OGN-030': 1 } } },
      deltas: { cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } }, [RUSH]: { q: -1, p: { 'OGN-030': -1 } } } },
    });

    bea.online = true;
    bea.remote.offline = false;
    bea.now = at('09:11');
    const pulls = spyPulls(bea);
    await bea.engine.syncNow();
    await bea.settle();

    // The receipt arrives in the same pull as the state document the trade wrote (TRADE-105).
    expect(pulls[0].collection?.cards[ION]).toEqual({ q: 4, t: S, p: { 'OGN-012': 4 } });
    expect(pulls[0].receipts?.map((r) => r.tradeId)).toEqual(['trade1']);
    // 1 (import) + 4 (trade): stamped newer than S, pushed; the cloud ends at 5. Lightning Rush keeps the trade's 1.
    expect(await bea.stores.collection.load().then((c) => c?.cards[ION])).toEqual({ quantity: 5, byPrinting: { 'OGN-012': 5 } });
    expect(cloudCard(db, 'uB', ION)).toMatchObject({ q: 5, p: { 'OGN-012': 5 } });
    expect(cloudCard(db, 'uB', ION).t).toBeGreaterThan(S);
    expect(cloudCard(db, 'uB', RUSH)).toEqual({ q: 1, t: S, p: { 'OGN-030': 1 } });
    expect(bea.engine.pendingCount()).toBe(0);
    const log = await bea.log();
    expect(log.receipts?.merged).toEqual({ trade1: S });
    expect(log.cursors.receipts).toBe(pulls[0].cursors.receipts);
  });

  it('AC 12 / TRADE-106 (c): a blind push over the accept (no pull, under 60 s) is rebased at the next pull (Lightning Rush ends at 0)', async () => {
    bea.now = at('09:10');
    await bea.engine.syncNow(); // pulled at 09:10:00
    await bea.settle();
    const S = at('09:10') + 5_000;
    serverAccept(db, 'uB', {
      at: S,
      stamp: S,
      cards: { [RUSH]: { q: 1, p: { 'OGN-030': 1 } }, [ION]: { q: 4, p: { 'OGN-012': 4 } } },
      deltas: { cards: { [RUSH]: { q: -1, p: { 'OGN-030': -1 } }, [ION]: { q: 4, p: { 'OGN-012': 4 } } } },
    });
    bea.now = at('09:10') + 10_000; // 10 s after the pull, 5 s after S
    await bea.setCard(RUSH, 1, { 'OGN-030': 1 }); // deletes 1 (2 → 1) without seeing the trade
    const pulls = spyPulls(bea);
    await bea.advance(3000); // the debounced flush: no pull (< 60 s), blind push of q 1 over the trade's q 1
    expect(pulls).toEqual([]);
    expect(cloudCard(db, 'uB', RUSH).t).toBeGreaterThan(S); // the device's own push
    expect(bea.engine.pendingCount()).toBe(0);

    await bea.engine.syncNow();
    await bea.settle();
    expect(pulls[0].receipts?.map((r) => r.tradeId)).toEqual(['trade1']);
    // 1 + (−1) = 0: a tombstone, pending, pushed. The cloud ends at 0. Ion Arc takes the trade's 4 (case (b)).
    expect(await bea.quantity(RUSH)).toBe(0);
    expect(cloudCard(db, 'uB', RUSH)).toMatchObject({ q: 0 });
    expect(await bea.quantity(ION)).toBe(4);
    expect(cloudCard(db, 'uB', ION)).toEqual({ q: 4, t: S, p: { 'OGN-012': 4 } });
    expect(bea.engine.pendingCount()).toBe(0);
  });

  it('AC 13 / TRADE-106 (b): a device with nothing pending takes the cloud values, marks the receipt merged and pushes nothing', async () => {
    const S = at('09:10');
    serverAccept(db, 'uB', {
      at: S,
      stamp: S,
      cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } }, [RUSH]: { q: 1, p: { 'OGN-030': 1 } } },
      deltas: { cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } }, [RUSH]: { q: -1, p: { 'OGN-030': -1 } } } },
    });
    bea.now = at('09:11');
    db.resetCounts();
    await bea.engine.syncNow();
    await bea.settle();
    expect(await bea.quantity(ION)).toBe(4);
    expect(await bea.quantity(RUSH)).toBe(1);
    expect((await bea.log()).receipts?.merged).toEqual({ trade1: S });
    expect(db.writes).toBe(0);
    expect(bea.engine.pendingCount()).toBe(0);
  });

  it('TRADE-105 a pull that returned no state or deck document skips the receipts query (2 reads); the receipts cursor is kept', async () => {
    bea.now = at('09:20');
    await bea.engine.syncNow();
    await bea.settle();
    const before = (await bea.log()).cursors.receipts;
    const pulls = spyPulls(bea);
    db.resetCounts();
    bea.now = at('09:21');
    await bea.engine.syncNow();
    await bea.settle();
    expect(pulls[0].receipts).toBeUndefined();
    expect(db.reads).toBe(2);
    expect((await bea.log()).cursors.receipts).toBe(before);
  });

  it('TRADE-105 the receipts query reads only receipts after the cursor; a full read reads every receipt and applies none twice', async () => {
    const S = at('09:10');
    serverAccept(db, 'uB', { at: S, stamp: S, cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } } }, deltas: { cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } } } } });
    bea.now = at('09:11');
    await bea.engine.syncNow();
    await bea.settle();
    await bea.setCard(ION, 6, { 'OGN-012': 6 });
    await bea.advance(3000); // pushed: the next pull returns the collection, so the receipts query runs again
    const pulls = spyPulls(bea);
    await bea.engine.syncNow();
    await bea.settle();
    expect(pulls[0].receipts).toEqual([]);
    // A full read (30 days later) reads the receipt again; it is already merged, so 6 stays 6.
    bea.now = at('09:11', 24);
    const log = await bea.log();
    await bea.stores.log.save({ ...log, lastSyncAt: bea.now - 31 * 86_400_000 });
    await bea.engine.syncNow();
    await bea.settle();
    expect(pulls.at(-1)?.receipts?.map((r) => r.tradeId)).toEqual(['trade1']);
    expect(await bea.quantity(ION)).toBe(6);
  });
});

describe('SPEC-019 TRADE-107 a locked deck a trade left short is unlocked, with the COPY-065 line (H-881)', () => {
  it('TRADE-107 the deck was locked offline (the server had not heard of it); the trade took a copy; the pull unlocks it and says so', async () => {
    const db = new FakeFirestore();
    const ari = new Device(db, { now: at('09:00') });
    await signIn(ari, 'uA');
    await ari.setCard(ION, 2, { 'OGN-012': 2 });
    await ari.createDeck('Jinx Aggro', [card(ION, 2)], JINX);
    await ari.setDeckCopies(JINX, { [ION]: { 'OGN-012': 2 } });
    await ari.advance(3000);
    expect(ari.engine.pendingCount()).toBe(0);

    ari.online = false;
    ari.remote.offline = true;
    ari.now = at('09:05');
    await ari.lock(JINX); // pending: the server takes copies from unlocked decks only
    await ari.advance(3000);
    const S = at('09:10');
    serverAccept(db, 'uA', {
      at: S,
      stamp: S,
      cards: { [ION]: { q: 1, p: { 'OGN-012': 1 } } },
      decks: { [JINX]: { [ION]: { 'OGN-012': 1 } } },
      deltas: { cards: { [ION]: { q: -1, p: { 'OGN-012': -1 } } }, decks: { [JINX]: { [ION]: { 'OGN-012': -1 } } } },
    });
    ari.online = true;
    ari.remote.offline = false;
    ari.now = at('09:11');
    await ari.engine.syncNow();
    await ari.settle();
    expect(await ari.lockedIds()).toEqual([]);
    expect(ari.notices).toContain("'Jinx Aggro' is no longer locked.");
    expect((await ari.stores.decks.get(JINX))?.copies).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(db.get('users/uA/state/locks')?.locks?.[`d|${JINX}`]?.lockedAt ?? null).toBeNull();
  });
});
