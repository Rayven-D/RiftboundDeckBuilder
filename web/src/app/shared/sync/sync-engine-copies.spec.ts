import { FakeFirestore } from './testing/fakes';
import { Device, at, card } from './testing/device';
import type { RepairInput, RepairOutput } from './sync-engine';
import { MESSAGES } from './sync-engine';
import type { UserDeck } from '../storage/records';

/**
 * SPEC-010 v0.22 (H-721): the `state/folders` document (SYNC-020), deck `copies` (SYNC-018 (a), (d)), per-deck locks
 * `d|<deckId>` (SYNC-017), the repair hook after a pull (SYNC-068 / SYNC-074, SPEC-015 COPY-065) and the write counts
 * of the copy actions (SYNC-127). ACs 94 to 97 as far as the in-memory remote can show them; the rules parts are in
 * `web/rules-tests/firestore.rules.test.ts`.
 */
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

const BINDER = 'f_Bnd001';
const BOX = 'f_Box001';
const ION = 'ion arc';
const P = 'OGN-012';
const REPAIR_NOTICE = 'Some copies were no longer in your collection, so they were taken out of folders and decks.';

/**
 * A test stand-in for SPEC-015's `repairPlacements` (the app wires the real one), for one card and printing:
 * folders first, then unlocked decks (least recently updated first), then locked decks; a locked deck that loses
 * copies is unlocked.
 */
function repairIonArc(input: RepairInput): RepairOutput | null {
  const owned = input.collection?.cards[ION]?.byPrinting[P] ?? 0;
  const folders = structuredClone(input.folders);
  let placed = 0;
  for (const cards of Object.values(folders?.placements ?? {})) placed += cards[ION]?.[P] ?? 0;
  for (const d of input.decks) placed += d.copies?.[ION]?.[P] ?? 0;
  let excess = placed - owned;
  if (excess <= 0) return null;
  let foldersChanged = false;
  for (const cards of Object.values(folders?.placements ?? {})) {
    const n = cards[ION]?.[P] ?? 0;
    const take = Math.min(n, excess);
    if (!take) continue;
    excess -= take;
    foldersChanged = true;
    if (n - take) cards[ION][P] = n - take;
    else delete cards[ION];
  }
  const locked = new Set((input.locks?.locks ?? []).map((l) => l.deckId));
  const order = [...input.decks]
    .filter((d) => (d.copies?.[ION]?.[P] ?? 0) > 0)
    .sort((a, b) => Number(locked.has(a.id)) - Number(locked.has(b.id)) || a.updatedAt.localeCompare(b.updatedAt));
  const decks: UserDeck[] = [];
  const unlocked: UserDeck[] = [];
  for (const d of order) {
    if (excess <= 0) break;
    const n = d.copies![ION][P];
    const take = Math.min(n, excess);
    excess -= take;
    const copies = structuredClone(d.copies!);
    if (n - take) copies[ION][P] = n - take;
    else delete copies[ION];
    decks.push({ ...d, copies });
    if (locked.has(d.id)) unlocked.push(d);
  }
  const notice = [REPAIR_NOTICE, ...unlocked.map((d) => `'${d.name}' is no longer locked.`)].join(' ');
  return {
    folders: foldersChanged ? folders : undefined,
    decks,
    locks: unlocked.length
      ? { ...input.locks!, locks: input.locks!.locks.filter((l) => !unlocked.some((u) => u.id === l.deckId)) }
      : undefined,
    notice,
  };
}

describe('SPEC-010 v0.22 copies, folders and per-deck locks (H-721)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
    db.serverTime = at('09:00');
  });

  async function laptopWithBinder(): Promise<Device> {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.setCard(ION, 3, { [P]: 3 });
    await laptop.addFolder(BINDER, 'Binder');
    await laptop.addFolder(BOX, 'Box');
    await laptop.place(BINDER, ION, { [P]: 2 });
    await laptop.engine.flush();
    return laptop;
  }

  it('SYNC-020 a folders save reaches another device: folders, placements and nothing else', async () => {
    const laptop = await laptopWithBinder();
    const doc = db.get('users/uA/state/folders');
    expect(Object.keys(doc.folders).sort()).toEqual([BINDER, BOX]);
    expect(doc.placements).toEqual({ [`${BINDER}|${ION}`]: { c: { [P]: 2 }, t: expect.any(Number) } });
    expect(doc.copiesMigratedAt).toBeNull();
    const phone = new Device(db, { now: at('09:30') });
    await signIn(phone);
    const f = await phone.folders();
    expect(f.folders.map((x) => x.name).sort()).toEqual(['Binder', 'Box']);
    expect(f.placements).toEqual({ [BINDER]: { [ION]: { [P]: 2 } } });
    expect(phone.engine.pendingCount()).toBe(0);
    expect(laptop.engine.pendingCount()).toBe(0);
  });

  it('SYNC-127 / SPEC-010 AC 97 folder -> folder: one update() of state/folders with two placement entries, debounced 2 s', async () => {
    const laptop = await laptopWithBinder();
    laptop.now += 5_000; // pulled 5 s ago: the debounced push needs no pull first (SYNC-043)
    db.resetCounts();
    const calls = spyRemote(laptop);
    const f = await laptop.folders();
    await laptop.saveFolders({ placements: { ...f.placements, [BINDER]: { [ION]: { [P]: 1 } }, [BOX]: { [ION]: { [P]: 1 } } } });
    await laptop.settle();
    expect(calls).toEqual([]);
    await laptop.advance(2500);
    expect(calls).toEqual(['push']);
    expect(db.writeLog).toEqual([['users/uA/state/folders', 'update']]);
    expect(Object.keys(db.pushLog[0].folders!.placements).sort()).toEqual([`${BINDER}|${ION}`, `${BOX}|${ION}`]);
  });

  it('SYNC-127 / SPEC-010 AC 97 / AC 94 a Save that takes 1 copy from the Binder: 2 writes (the deck, state/folders) in one major-action pass; from Card Inbox only: 1 write', async () => {
    const laptop = await laptopWithBinder();
    const deck = await laptop.createDeck('Kennen Tempo', [card(ION, 3)]);
    laptop.engine.majorAction();
    await laptop.settle();
    db.resetCounts();
    const calls = spyRemote(laptop);
    await laptop.setDeckCopies(deck.id, { [ION]: { [P]: 1 } });
    await laptop.place(BINDER, ION, { [P]: 1 });
    laptop.engine.majorAction();
    await laptop.settle();
    expect(calls).toEqual(['pull', 'push']);
    expect(db.writeLog.map(([p]) => p).sort()).toEqual([`users/uA/decks/${deck.id}`, 'users/uA/state/folders']);

    db.resetCounts();
    calls.length = 0;
    await laptop.setDeckCopies(deck.id, { [ION]: { [P]: 2 } }); // the third copy is in Card Inbox
    laptop.engine.majorAction();
    await laptop.settle();
    expect(calls).toEqual(['pull', 'push']);
    expect(db.writeLog).toEqual([[`users/uA/decks/${deck.id}`, 'set']]);
  });

  it('SYNC-018 (d) / SYNC-127 a copies-only change sets copiesUpdatedAt and keeps updatedAt; it round-trips to the other device', async () => {
    const laptop = await laptopWithBinder();
    const deck = await laptop.createDeck('Kennen Tempo', [card(ION, 3)]);
    await laptop.engine.flush();
    laptop.now = at('09:20');
    await laptop.setDeckCopies(deck.id, { [ION]: { [P]: 1, u: 1 } });
    const saved = (await laptop.stores.decks.get(deck.id))!;
    expect(saved.updatedAt).toBe(deck.updatedAt);
    expect(saved.copiesUpdatedAt).toBe(new Date(at('09:20')).toISOString());
    await laptop.engine.flush();
    const doc = db.get(`users/uA/decks/${deck.id}`);
    expect(doc.copies).toEqual({ [ION]: { [P]: 1, u: 1 } });
    expect(doc.copiesUpdatedAt).toBe(at('09:20'));
    const phone = new Device(db, { now: at('09:30') });
    await signIn(phone);
    expect(await phone.stores.decks.get(deck.id)).toEqual(saved);
  });

  it('SYNC-127 / SPEC-010 AC 97 / COPY-017 a folder delete is one update() tombstoning the folder and its placements', async () => {
    const laptop = await laptopWithBinder();
    db.resetCounts();
    await laptop.deleteFolder(BINDER);
    laptop.engine.majorAction();
    await laptop.settle();
    expect(db.writeLog).toEqual([['users/uA/state/folders', 'update']]);
    expect(db.pushLog[0].folders).toMatchObject({
      folders: { [BINDER]: { deleted: true } },
      placements: { [`${BINDER}|${ION}`]: { c: {} } },
    });
  });

  it('SPEC-010 AC 97 / SYNC-119 / SYNC-124 6,001 live placements: the write is not sent and the status says "This data is too large to sync."', async () => {
    const laptop = await laptopWithBinder();
    db.resetCounts();
    const f = await laptop.folders();
    const cards: Record<string, Record<string, number>> = {};
    for (let i = 0; i <= 6000; i++) cards[`card ${i}`] = { u: 1 };
    await laptop.saveFolders({ placements: { ...f.placements, [BOX]: cards } });
    await laptop.engine.flush();
    expect(db.pushLog.filter((p) => p.folders)).toEqual([]);
    expect(laptop.status).toMatchObject({ kind: 'error', message: MESSAGES.tooLarge });
  });

  it('SPEC-010 AC 95 / SYNC-068 / SYNC-074 the repair after a pull: Kennen Tempo loses 2, Riven Aggro keeps its 2 and stays locked; one notice; pushed in the same pass; the other device ends the same', async () => {
    const laptop = await laptopWithBinder();
    laptop.repair = repairIonArc;
    laptop.now = at('09:05', 20);
    const kennen = await laptop.createDeck('Kennen Tempo', [card(ION, 3)]);
    await laptop.setDeckCopies(kennen.id, { [ION]: { [P]: 1 } });
    await laptop.place(BINDER, ION, { [P]: 2 });
    laptop.now = at('09:10');
    const riven = await laptop.createDeck('Riven Aggro', [card(ION, 2)]);
    await laptop.engine.flush();
    const phone = new Device(db, { now: at('09:30') });
    phone.repair = repairIonArc;
    await signIn(phone);

    // The laptop moves the 2 from the Binder into Kennen Tempo (3) and syncs.
    laptop.now = at('10:00');
    await laptop.setDeckCopies(kennen.id, { [ION]: { [P]: 3 } });
    await laptop.place(BINDER, ION, {});
    laptop.engine.majorAction();
    await laptop.settle();
    // The phone, not synced since, moves the same 2 into Riven Aggro and locks it.
    phone.remote.offline = true;
    phone.now = at('10:05');
    await phone.setDeckCopies(riven.id, { [ION]: { [P]: 2 } });
    await phone.place(BINDER, ION, {});
    await phone.lock(riven.id);
    phone.remote.offline = false;
    const calls = spyRemote(phone);
    const before = phone.notices.length;
    phone.now = at('10:10');
    phone.engine.majorAction();
    await phone.settle();

    expect(calls).toEqual(['pull', 'push']); // the repair is pushed in the same pass, no extra pull
    expect(phone.notices.slice(before)).toEqual([REPAIR_NOTICE]);
    expect((await phone.stores.decks.get(kennen.id))!.copies).toEqual({ [ION]: { [P]: 1 } });
    expect((await phone.stores.decks.get(riven.id))!.copies).toEqual({ [ION]: { [P]: 2 } });
    expect(await phone.lockedIds()).toEqual([riven.id]);
    expect(phone.engine.pendingCount()).toBe(0);

    laptop.now = at('10:20');
    await laptop.engine.syncNow();
    await laptop.settle();
    expect((await laptop.stores.decks.get(kennen.id))!.copies).toEqual({ [ION]: { [P]: 1 } });
    expect((await laptop.stores.decks.get(riven.id))!.copies).toEqual({ [ION]: { [P]: 2 } });
    expect(await laptop.lockedIds()).toEqual([riven.id]);
    expect((await laptop.folders()).placements[BINDER]).toBeUndefined();
  });

  it('SPEC-010 AC 95 a repair that takes from a locked deck unlocks it (an unlock tombstone) and names it in the notice; nothing over-counted: no notice, no write', async () => {
    const laptop = await laptopWithBinder();
    laptop.repair = repairIonArc;
    const riven = await laptop.createDeck('Riven Aggro', [card(ION, 2)]);
    await laptop.place(BINDER, ION, {});
    await laptop.setDeckCopies(riven.id, { [ION]: { [P]: 2 } });
    await laptop.lock(riven.id);
    await laptop.engine.flush();
    db.resetCounts();
    const before = laptop.notices.length;
    await laptop.engine.syncNow();
    expect(laptop.notices.slice(before)).toEqual([]);
    expect(db.writes).toBe(0);

    // Another device lowers the collection to 1 copy.
    const phone = new Device(db, { now: at('09:30') });
    await signIn(phone);
    phone.now = at('10:00');
    await phone.setCard(ION, 1, { [P]: 1 });
    await phone.engine.flush();
    laptop.now = at('10:10');
    await laptop.engine.syncNow();
    await laptop.settle();
    expect(laptop.notices.slice(before)).toEqual([`${REPAIR_NOTICE} 'Riven Aggro' is no longer locked.`]);
    expect(await laptop.lockedIds()).toEqual([]);
    expect(db.get('users/uA/state/locks').locks[`d|${riven.id}`]).toMatchObject({ lockedAt: null });
    expect(db.get(`users/uA/decks/${riven.id}`).copies).toEqual({ [ION]: { [P]: 1 } });
  });

  it('SPEC-010 AC 96 / COPY-090 the migration pass: one locks update() with `d|<deckId>` and deleteField() of both v0.18 keys, the deck copies and a new state/folders with copiesMigratedAt; a second device then holds the v3 lock', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await laptop.setCard('hextech ray', 3);
    await laptop.setCard('gust', 2);
    const deck = await laptop.createDeck('Kennen Tempo', [card('hextech ray', 3), card('gust', 2)]);
    await laptop.engine.flush();
    // A v0.18 build left name locks in the cloud.
    db.docs.set('users/uA/state/locks', {
      schemaVersion: 1,
      updatedAt: at('08:00'),
      syncedAt: db.tick(),
      locks: {
        [`${deck.id}|hextech ray`]: { lockedAt: at('08:00'), updatedAt: at('08:00') },
        [`${deck.id}|gust`]: { lockedAt: at('08:00'), updatedAt: at('08:00') },
      },
    });
    laptop.now = at('09:10');
    await laptop.engine.syncNow();
    const raw = await laptop.stores.locks.loadRaw();
    expect(raw?.schemaVersion).toBe(2); // migration input, kept as v2
    expect(await laptop.lockedIds()).toEqual([deck.id]); // read as a locked deck (every name locked)

    // The copies migration (SPEC-015 COPY-090, run by the app): deck copies, v3 locks, folders with copiesMigratedAt.
    laptop.now = at('09:20');
    db.resetCounts();
    const calls = spyRemote(laptop);
    await laptop.setDeckCopies(deck.id, { 'hextech ray': { u: 3 }, gust: { u: 2 } });
    await laptop.stores.locks.save({ schemaVersion: 3, updatedAt: new Date(laptop.now).toISOString(), locks: [{ deckId: deck.id, lockedAt: new Date(at('08:00')).toISOString() }] });
    await laptop.saveFolders({ copiesMigratedAt: new Date(laptop.now).toISOString() });
    laptop.engine.majorAction();
    await laptop.settle();
    expect(calls).toEqual(['pull', 'push']);
    const push = db.pushLog[0];
    expect(Object.keys(push.locks!.locks)).toEqual([`d|${deck.id}`]);
    expect(push.locks!.purge.sort()).toEqual([`${deck.id}|gust`, `${deck.id}|hextech ray`]);
    expect(push.folders).toMatchObject({ copiesMigratedAt: at('09:20') });
    expect(db.writeLog.map(([p]) => p).sort()).toEqual([`users/uA/decks/${deck.id}`, 'users/uA/state/folders', 'users/uA/state/locks']);
    expect(Object.keys(db.get('users/uA/state/locks').locks)).toEqual([`d|${deck.id}`]);

    const phone = new Device(db, { now: at('09:30') });
    await signIn(phone);
    expect((await phone.folders()).copiesMigratedAt).toBe(new Date(at('09:20')).toISOString());
    expect((await phone.stores.locks.loadRaw())?.schemaVersion).toBe(3);
    expect(await phone.lockedIds()).toEqual([deck.id]);
  });

  it('SPEC-010 AC 96 / SYNC-017 a stale device writes a v0.18 key later: ignored, and removed at the next lock write', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    const a = await laptop.createDeck('A', [card('gust', 1)]);
    const b = await laptop.createDeck('B', [card('gust', 1)]);
    await laptop.saveFolders({ copiesMigratedAt: new Date(laptop.now).toISOString() });
    await laptop.lock(a.id);
    await laptop.engine.flush();
    const doc = db.get('users/uA/state/locks');
    doc.locks[`${b.id}|gust`] = { lockedAt: at('09:05'), updatedAt: at('09:05') };
    doc.syncedAt = db.tick();
    laptop.now = at('09:10');
    db.resetCounts();
    await laptop.engine.syncNow();
    expect(await laptop.lockedIds()).toEqual([a.id]);
    expect(db.writes).toBe(0);
    await laptop.lock(b.id);
    laptop.engine.majorAction();
    await laptop.settle();
    expect(db.pushLog[0].locks!.purge).toEqual([`${b.id}|gust`]);
    expect(Object.keys(db.get('users/uA/state/locks').locks).sort()).toEqual([`d|${a.id}`, `d|${b.id}`].sort());
  });

  it('SYNC-091 / SYNC-096 sign-out clears the local folders record; account deletion removes state/folders', async () => {
    const laptop = await laptopWithBinder();
    expect(laptop.backend.keys().some((k) => k.endsWith('folders'))).toBe(true);
    expect(await laptop.engine.deleteAccount()).toBe('ok');
    expect(db.get('users/uA/state/folders')).toBeUndefined();
    expect(laptop.backend.keys().some((k) => k.endsWith('folders'))).toBe(false);
    const other = await laptopWithBinder();
    await other.engine.signOut();
    expect(other.backend.keys().some((k) => k.endsWith('folders'))).toBe(false);
  });
});
