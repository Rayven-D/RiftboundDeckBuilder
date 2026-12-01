import { FakeFirestore } from './testing/fakes';
import { Device, at } from './testing/device';
import { ReadOnlyAreaError } from './tracked-stores';
import type { StoredWishlist, WishlistEntry } from '../storage/records';

/**
 * SPEC-010 v0.23 (H-727): the `state/wishlist` document (SYNC-021): per-entry merge (SYNC-041, SYNC-060), the WISH-091
 * duplicate rule, write counts (SYNC-120, SYNC-126), a newer schema (SYNC-046, WISH-083) and the lifecycle (SYNC-091,
 * SYNC-095, SYNC-142). SPEC-010 AC 99 and SPEC-016 ACs 17–19 as far as the in-memory remote can show them; the rules
 * are in `web/rules-tests/firestore.rules.test.ts` (AC 98).
 */
const ION = 'ion arc';
const JINX = '00000000-0000-4000-8000-00000000000a';

async function signIn(d: Device, uid = 'uA'): Promise<void> {
  d.auth.nextSignIn = uid;
  await d.engine.signIn('google');
  await d.settle();
}

function spyRemote(d: Device): string[] {
  const calls: string[] = [];
  const pull = d.remote.pull.bind(d.remote);
  const push = d.remote.push.bind(d.remote);
  d.remote.pull = async (...a) => {
    calls.push('pull');
    return pull(...a);
  };
  d.remote.push = async (...a) => {
    calls.push('push');
    return push(...a);
  };
  return calls;
}

const entry = (d: Device, over: Partial<WishlistEntry> & Pick<WishlistEntry, 'id'>): WishlistEntry => {
  const iso = new Date(d.now).toISOString();
  return {
    cardKey: ION,
    printingId: 'OGN-012',
    anyPrinting: true,
    want: 1,
    fromDecks: {},
    createdAt: iso,
    updatedAt: iso,
    ...over,
  };
};
const withEntries = (w: StoredWishlist, entries: WishlistEntry[]): StoredWishlist => ({ ...w, entries });

describe('SPEC-010 v0.23 state/wishlist sync (H-727)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
  });

  async function twoDevices(): Promise<{ laptop: Device; phone: Device }> {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    const phone = new Device(db, { now: at('09:01') });
    await signIn(phone);
    return { laptop, phone };
  }

  it('SPEC-010 AC 99 / SYNC-041 / SYNC-060 per entry the newer updatedAt wins on both devices, with no extra write', async () => {
    const { laptop, phone } = await twoDevices();
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001', want: 1 })]));
    await laptop.engine.flush();
    await phone.engine.syncNow();
    expect((await phone.wishlist()).entries.map((e) => e.want)).toEqual([1]);

    laptop.now = at('10:00');
    const lw = await laptop.wishlist();
    await laptop.saveWishlist(withEntries(lw, [{ ...lw.entries[0], want: 3 }]));
    await laptop.engine.flush();
    phone.now = at('10:05');
    const pw = await phone.wishlist();
    await phone.saveWishlist(withEntries(pw, [{ ...pw.entries[0], want: 2 }]));
    await phone.engine.flush();
    laptop.now = at('10:06');
    db.resetCounts();
    await laptop.engine.syncNow();
    expect((await laptop.wishlist()).entries.map((e) => e.want)).toEqual([2]);
    expect((await phone.wishlist()).entries.map((e) => e.want)).toEqual([2]);
    expect(db.writes).toBe(0);
    expect(db.get('users/uA/state/wishlist').entries.w_ion001.want).toBe(2);
  });

  it('SPEC-010 AC 99 / SPEC-016 AC 17 / WISH-091 the same Add missing on two offline devices leaves one entry (Want 2), the newer a tombstone, stamped and pushed', async () => {
    const { laptop, phone } = await twoDevices();
    laptop.online = false;
    phone.online = false;
    laptop.now = at('10:00');
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_aaaaaa', want: 2, fromDecks: { [JINX]: 2 } })]));
    phone.now = at('10:02');
    await phone.saveWishlist(withEntries(await phone.wishlist(), [entry(phone, { id: 'w_bbbbbb', want: 2, fromDecks: { [JINX]: 2 } })]));
    laptop.online = true;
    phone.online = true;
    await laptop.engine.syncNow();
    phone.now = at('10:05');
    await phone.engine.syncNow();
    const merged = await phone.wishlist();
    expect(merged.entries.map((e) => [e.id, e.want, e.fromDecks])).toEqual([['w_aaaaaa', 2, { [JINX]: 2 }]]);
    const cloud = db.get('users/uA/state/wishlist').entries;
    expect(cloud.w_bbbbbb).toEqual({ deleted: true, updatedAt: expect.any(Number) });
    expect(cloud.w_aaaaaa.updatedAt).toBeGreaterThanOrEqual(at('10:05'));
    expect(phone.engine.pendingCount()).toBe(0);
    laptop.now = at('10:10');
    await laptop.engine.syncNow();
    expect((await laptop.wishlist()).entries.map((e) => [e.id, e.want])).toEqual([['w_aaaaaa', 2]]);
  });

  it('SPEC-016 AC 17 / WISH-091 Add cards (1) on one device and Add missing (2) on the other give Want 3', async () => {
    const { laptop, phone } = await twoDevices();
    laptop.online = false;
    phone.online = false;
    laptop.now = at('10:00');
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_aaaaaa', want: 1 })]));
    phone.now = at('10:02');
    await phone.saveWishlist(withEntries(await phone.wishlist(), [entry(phone, { id: 'w_bbbbbb', want: 2, fromDecks: { [JINX]: 2 } })]));
    laptop.online = true;
    phone.online = true;
    await laptop.engine.syncNow();
    phone.now = at('10:05');
    await phone.engine.syncNow();
    expect((await phone.wishlist()).entries.map((e) => [e.id, e.want, e.fromDecks])).toEqual([['w_aaaaaa', 3, { [JINX]: 2 }]]);
  });

  it('SPEC-010 AC 99 / SYNC-121 a stepper press is one debounced update() of state/wishlist (1 write, 0 reads); no sync starts at once', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001', want: 1 })]));
    await laptop.engine.flush();
    laptop.now += 5_000;
    db.resetCounts();
    const calls = spyRemote(laptop);
    const w = await laptop.wishlist();
    await laptop.saveWishlist(withEntries(w, [{ ...w.entries[0], want: 2, updatedAt: new Date(laptop.now).toISOString() }]));
    await laptop.settle();
    expect(calls).toEqual([]);
    await laptop.advance(2500);
    expect(calls).toEqual(['push']);
    expect(db.writeLog).toEqual([['users/uA/state/wishlist', 'update']]);
    expect(db.reads).toBe(0);
    expect(Object.keys(db.pushLog[0].wishlist!.entries)).toEqual(['w_ion001']);
  });

  it('SPEC-010 AC 99 / SYNC-126 an import commit that takes cards off the wishlist: one major-action pass writes state/collection and state/wishlist (2 writes)', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001', want: 3 })]));
    await laptop.engine.flush();
    laptop.now = at('09:30');
    db.resetCounts();
    const calls = spyRemote(laptop);
    // The commit's one local save: the collection, then the automatic update (WISH-070), then the major action.
    await laptop.setCard(ION, 3, { 'OGN-012': 3 });
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), []));
    laptop.engine.majorAction();
    await laptop.settle();
    expect(calls).toEqual(['pull', 'push']);
    expect(db.writeLog.map(([p]) => p).sort()).toEqual(['users/uA/state/collection', 'users/uA/state/wishlist']);
    expect(db.get('users/uA/state/wishlist').entries.w_ion001).toEqual({ deleted: true, updatedAt: expect.any(Number) });
  });

  it('SPEC-016 AC 18 / WISH-075 a pull of a collection change never counts the wishlist down; only the pulled wishlist changes it', async () => {
    const { laptop, phone } = await twoDevices();
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001', want: 2 })]));
    await laptop.engine.flush();
    phone.now = at('10:00');
    await phone.setCard(ION, 2, { 'OGN-012': 2 });
    await phone.engine.flush();
    laptop.now = at('10:05');
    await laptop.engine.syncNow();
    expect(await laptop.quantity(ION)).toBe(2);
    expect((await laptop.wishlist()).entries.map((e) => e.want)).toEqual([2]);
  });

  it('SPEC-010 AC 99 / SPEC-016 AC 19 / SYNC-046 / WISH-083 a cloud wishlist with schemaVersion 2 is read-only: nothing is written to it and the rest keeps syncing', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001', want: 1 })]));
    await laptop.engine.flush();
    db.docs.set('users/uA/state/wishlist', { ...db.get('users/uA/state/wishlist'), schemaVersion: 2, syncedAt: at('09:10') });
    laptop.now = at('09:20');
    await laptop.engine.syncNow();
    expect(laptop.engine.isReadOnly('wishlist')).toBe(true);
    const w = await laptop.wishlist();
    await expect(laptop.stores.wishlist.save(withEntries(w, []))).rejects.toBeInstanceOf(ReadOnlyAreaError);
    db.resetCounts();
    await laptop.setCard(ION, 1, { 'OGN-012': 1 });
    await laptop.engine.flush();
    expect(db.writeLog.map(([path]) => path)).toEqual(['users/uA/state/collection']);
    expect(db.get('users/uA/state/wishlist').schemaVersion).toBe(2);
  });

  it('SPEC-010 AC 99 / SYNC-091 / SYNC-142 / SYNC-096 sign-out clears the cached wishlist; Delete account removes state/wishlist', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.saveWishlist(withEntries(await laptop.wishlist(), [entry(laptop, { id: 'w_ion001' })]));
    await laptop.engine.flush();
    expect(db.get('users/uA/state/wishlist')).toBeDefined();
    db.resetCounts();
    await laptop.engine.signOut();
    expect(laptop.backend.keys().some((k) => k.endsWith('wishlist'))).toBe(false);
    expect(db.writes).toBe(0);

    const other = new Device(db, { now: at('09:30') });
    await signIn(other);
    expect((await other.wishlist()).entries.map((e) => e.id)).toEqual(['w_ion001']);
    expect(await other.engine.deleteAccount()).toBe('ok');
    expect(db.get('users/uA/state/wishlist')).toBeUndefined();
    expect(other.backend.keys().some((k) => k.endsWith('wishlist'))).toBe(false);
  });
});
