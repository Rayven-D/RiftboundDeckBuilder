/**
 * SPEC-010 0.44 SYNC-189 (mark relabels), SYNC-190 (marks that can't be true), SYNC-118 / SYNC-124 (refused changes tried
 * again), ACs 29, 133 to 136; SPEC-015 0.11 COPY-109, ACs 40 to 42; SPEC-019 0.1.24 TRADE-106, AC 30 (H-1553, H-1559; all
 * *default, proposed*). Whole devices on the in-memory Firestore, with the app's own mark repair. An older build is
 * simulated as what it writes: documents or stored records without place marks. The account is the one of the H-1539
 * validation: Gust OGN-169/298 ×10 (f 5, p 1, fp 2): Folder A 3, Folder B 2, Compat Deck 3, Card Inbox 2.
 */
import { placeMarksStored } from '../../core/copies/place-marks';
import { repairAfterPull } from '../../core/copies/copies.service';
import type { MarkCounts } from '@shared/marks';
import { markedCount } from '@shared/marks';
import { Device } from './testing/device';
import { FakeFirestore } from './testing/fakes';
import { MESSAGES } from './sync-engine';
import { hasRelabels, hashPlacement, isRelabel } from './sync-log';
import { planSetMark, type MarkName, type MarkScope } from '../../core/copies/set-mark';

const A = 'f_aaaaaa';
const B = 'f_bbbbbb';
const D1 = '00000000-0000-4000-8000-0000000000d1';
const G = 'OGN-169/298';
const U = 'users/uA';
const BAD = "Some account data couldn't be read.";

const deckDoc = (name: string) => ({
  schemaVersion: 1,
  updatedAt: 1000,
  syncedAt: 1000,
  createdAt: 500,
  deletedAt: null,
  name,
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [
    { cardKey: 'gust', name: 'Gust', qty: 3 },
    { cardKey: 'charm', name: 'Charm', qty: 2 },
  ],
  sideboard: [],
  runes: [],
  battlefields: [],
  copies: { gust: { [G]: 3 }, charm: { u: 2 } },
});

/** The account as the build before place marks stored it. */
function seed(db: FakeFirestore): void {
  const meta = { schemaVersion: 1, updatedAt: 1000, syncedAt: 1000 };
  const folder = (name: string, createdAt: number) => ({ name, icon: 'binder', useForDecks: true, createdAt, updatedAt: 1000 });
  db.docs.set(U, { ...meta, createdAt: 500, lastClientVersion: 'test-1' });
  db.docs.set(`${U}/state/collection`, {
    ...meta,
    catalogVersion: 'cv',
    cards: {
      gust: { q: 10, t: 1000, p: { [G]: 10 }, m: { [G]: { f: 5, p: 1, fp: 2 } } },
      charm: { q: 4, t: 1000, p: {} },
    },
  });
  db.docs.set(`${U}/state/folders`, {
    ...meta,
    copiesMigratedAt: 900,
    folders: { [A]: folder('Folder A', 600), [B]: folder('Folder B', 700) },
    placements: { [`${A}|gust`]: { c: { [G]: 3 }, t: 1000 }, [`${B}|gust`]: { c: { [G]: 2 }, t: 1000 } },
  });
  db.docs.set(`${U}/state/locks`, { ...meta, locks: {} });
  db.docs.set(`${U}/decks/${D1}`, deckDoc('Compat Deck'));
}

const withRepair = (d: Device): Device => {
  d.repair = (i) => repairAfterPull(i, new Date(d.now).toISOString());
  return d;
};
const device = (db: FakeFirestore, now: number): Device => withRepair(new Device(db, { now }));

async function signIn(d: Device): Promise<void> {
  d.auth.nextSignIn = 'uA';
  await d.engine.signIn('google');
  await d.settle();
}

async function sync(d: Device, at?: number): Promise<void> {
  if (at !== undefined) d.now = at;
  await d.engine.syncNow();
  await d.settle();
}

/** A page reload; `before` changes the new page's connection first. */
async function reload(d: Device, before: (r: Device) => void = () => undefined): Promise<Device> {
  const r = withRepair(d.reload());
  before(r);
  await r.engine.start();
  await r.settle();
  return r;
}

/** What the app does after every load of its data (`Copies.settle`). */
const settleMarks = (d: Device) => d.stores.relabel.run((x) => placeMarksStored(x));

type Doc = Record<string, unknown>;
/** A document as another client (an older build) or the server writes it: no place marks unless given. */
function write(db: FakeFirestore, path: string, change: (doc: Doc) => Doc): void {
  const next = change(structuredClone(db.get(`${U}/${path}`)));
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  db.docs.set(`${U}/${path}`, { ...next, syncedAt: db.tick() });
}
const placed = (over: Doc) => (d: Doc) => ({ ...d, placements: { ...(d['placements'] as object), ...over } });
const cardsSet = (over: Doc) => (d: Doc) => ({ ...d, cards: { ...(d['cards'] as object), ...over } });

const gust = (db: FakeFirestore, f: string) => db.get(`${U}/state/folders`).placements[`${f}|gust`];
const deck = (db: FakeFirestore) => db.get(`${U}/decks/${D1}`);
const cards = (db: FakeFirestore) => db.get(`${U}/state/collection`).cards;

/** COPY-108 (b) on the cloud's Gust: no place holds more marks than copies, and Card Inbox's counts are all ≥ 0. */
function expectInvariant(db: FakeFirestore): void {
  const places = [gust(db, A), gust(db, B), { c: deck(db).copies?.gust ?? {}, m: deck(db).copyMarks?.gust }] as {
    c: Record<string, number>;
    m?: Record<string, MarkCounts>;
  }[];
  const inbox: Required<MarkCounts> = { f: 0, p: 0, fp: 0, ...(cards(db).gust.m?.[G] ?? {}) };
  let copies: number = cards(db).gust.q;
  for (const p of places) {
    expect(markedCount(p.m?.[G])).toBeLessThanOrEqual(p.c[G] ?? 0);
    copies -= p.c[G] ?? 0;
    for (const k of ['f', 'p', 'fp'] as const) inbox[k] -= p.m?.[G]?.[k] ?? 0;
  }
  expect(Math.min(inbox.f, inbox.p, inbox.fp)).toBeGreaterThanOrEqual(0);
  expect(markedCount(inbox)).toBeLessThanOrEqual(copies);
}

/** Every device loads its data and syncs twice more, and nobody writes. */
async function expectQuiet(db: FakeFirestore, ...ds: Device[]): Promise<void> {
  db.resetCounts();
  for (let round = 0; round < 2; round++) {
    for (const d of ds) {
      await settleMarks(d);
      await d.advance(5000);
      await sync(d, d.now + 60_000);
    }
  }
  expect(db.writeLog).toEqual([]);
  for (const d of ds) expect(d.engine.pendingCount()).toBe(0);
}

let db: FakeFirestore;
beforeEach(() => {
  db = new FakeFirestore();
  db.serverTime = 4000;
  seed(db);
});

describe('SPEC-010 AC 133 / SPEC-015 ACs 40, 41: a relabel is sent and never beats a real edit (SYNC-189, COPY-109)', () => {
  it('AC 133 / AC 40: the conversion sends m and copyMarks; every t, updatedAt and copiesUpdatedAt stays; syncedAt is new; nothing is pending', async () => {
    const b = device(db, 5000);
    await signIn(b);
    const stored = await b.folders();
    expect(stored.placementMarks).toEqual({ [A]: { gust: { [G]: { f: 3 } } }, [B]: { gust: { [G]: { f: 2 } } } });
    const log = await b.log();
    expect([...log.pending.placements!].sort()).toEqual([`${A}|gust`, `${B}|gust`]);
    expect(isRelabel(log, 'placements', `${A}|gust`)).toBe(true);
    expect(isRelabel(log, 'decks', D1)).toBe(true);
    const d = (await b.stores.decks.get(D1))!;
    expect([d.updatedAt, d.copiesUpdatedAt, d.copyMarks]).toEqual([new Date(1000).toISOString(), undefined, { gust: { [G]: { p: 1 } } }]);

    await sync(b, 15_000);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 1000, m: { [G]: { f: 3 } } });
    expect(gust(db, B)).toEqual({ c: { [G]: 2 }, t: 1000, m: { [G]: { f: 2 } } });
    expect(deck(db)).toMatchObject({ updatedAt: 1000, copyMarks: { gust: { [G]: { p: 1 } } } });
    expect('copiesUpdatedAt' in deck(db)).toBe(false);
    expect(deck(db).syncedAt).toBeGreaterThan(1000);
    expect(db.get(`${U}/state/folders`).syncedAt).toBeGreaterThan(1000);
    expect((await b.folders()).updatedAt).toBe(stored.updatedAt); // the record keeps its updatedAt
    expect(b.engine.pendingCount()).toBe(0);
    expect((await b.log()).relabels).toEqual([]);
    expectInvariant(db);
    // Another device receives both and has nothing to write.
    const a = device(db, 20_000);
    await signIn(a);
    expect(a.engine.pendingCount()).toBe(0);
    await expectQuiet(db, a, b);
  });

  it("AC 40: data already on the device is relabelled with no new time; the user's own move afterwards stamps both placements", async () => {
    const b = new Device(db, { now: 5000 }); // no repair after the pull: the data was there before this build
    await signIn(b);
    const before = await b.folders();
    expect(await settleMarks(b)).toBe(true);
    const f = await b.folders();
    expect(f.updatedAt).toBe(before.updatedAt);
    expect(f.placements).toEqual(before.placements);
    let log = await b.log();
    expect([log.placements![`${A}|gust`].t, log.placements![`${B}|gust`].t, log.knownDecks[D1]]).toEqual([1000, 1000, 1000]);
    expect((await b.stores.decks.list()).map((d) => [d.updatedAt, d.copiesUpdatedAt])).toEqual([[new Date(1000).toISOString(), undefined]]);
    expect([...log.pending.placements!, ...log.pending.decks].length).toBe(3); // two placements and the deck wait
    expect(await settleMarks(b)).toBe(false); // a second run writes nothing

    b.now = 6000;
    await b.saveFolders({
      placements: { [A]: { gust: { [G]: 2 } }, [B]: { gust: { [G]: 3 } } },
      placementMarks: { [A]: { gust: { [G]: { f: 2 } } }, [B]: { gust: { [G]: { f: 3 } } } },
    });
    log = await b.log();
    expect([log.placements![`${A}|gust`].t, log.placements![`${B}|gust`].t]).toEqual([6000, 6000]);
    expect(isRelabel(log, 'placements', `${A}|gust`)).toBe(false); // a user change now
    expect(isRelabel(log, 'decks', D1)).toBe(true);
  });

  it('AC 133 / SYNC-189 (b): a push with a relabel pulls first, even 10 s after the last pull; one without a relabel does not', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b);
    const calls: string[] = [];
    const pull = b.remote.pull.bind(b.remote);
    b.remote.pull = async (...x) => (calls.push('pull'), pull(...x));
    const push = b.remote.push.bind(b.remote);
    b.remote.push = async (...x) => (calls.push('push'), push(...x));
    b.now += 5000;
    await b.addFolder('f_cccccc', 'Folder C');
    await b.advance(3000);
    expect(calls).toEqual(['push']); // an ordinary save inside 60 s
    await sync(b, b.now + 1000); // the last pull
    calls.length = 0;
    await b.stores.relabel.run(({ folders }) => ({ folders: { ...folders!, placementMarks: { ...folders!.placementMarks, [A]: { gust: { [G]: { f: 2, p: 1 } } } } } }));
    await b.advance(3000);
    expect(calls).toEqual(['pull', 'push']);
    expect(gust(db, A)).toMatchObject({ t: 1000 });
  });

  it('AC 41 (a): an offline deck edit made at 3000 by an older build reaches the cloud after the conversion of 5000 and stays, its marks placed again with that time', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000);
    write(db, `decks/${D1}`, (d) => ({ ...d, updatedAt: 3000, copies: { gust: { [G]: 3 }, charm: { u: 3 } }, copyMarks: undefined }));
    await sync(b, 80_000);
    expect(deck(db)).toMatchObject({ copies: { gust: { [G]: 3 }, charm: { u: 3 } }, updatedAt: 3000, copyMarks: { gust: { [G]: { p: 1 } } } });
    expect('copiesUpdatedAt' in deck(db)).toBe(false);
    expect((await b.stores.decks.get(D1))!.copies).toEqual({ gust: { [G]: 3 }, charm: { u: 3 } });
    expectInvariant(db);
    await expectQuiet(db, b);
  });

  it("AC 133: an edit that reached the cloud before B's pass is not overwritten by B's waiting relabel", async () => {
    const b = device(db, 5000);
    await signIn(b); // relabels made, not sent
    expect(hasRelabels(await b.log())).toBe(true);
    write(db, `decks/${D1}`, (d) => ({ ...d, updatedAt: 3000, name: 'Renamed offline' }));
    await b.engine.flush(); // the tab is hidden right after the last pull
    await b.settle();
    expect(deck(db)).toMatchObject({ name: 'Renamed offline', copyMarks: { gust: { [G]: { p: 1 } } } });
    expect(b.engine.pendingCount()).toBe(0);
  });

  it('AC 41 (b): an offline folder move made at 3000 by an older build stays; owned stays 10 and every mark is placed', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000);
    write(db, 'state/folders', placed({ [`${A}|gust`]: { c: { [G]: 2 }, t: 3000 }, [`${B}|gust`]: { c: { [G]: 3 }, t: 3000 } }));
    await sync(b, 80_000);
    expect([gust(db, A).c, gust(db, B).c, gust(db, A).t, gust(db, B).t]).toEqual([{ [G]: 2 }, { [G]: 3 }, 3000, 3000]);
    expect(cards(db).gust.q).toBe(10);
    expectInvariant(db);
    expect((await b.folders()).placements).toEqual({ [A]: { gust: { [G]: 2 } }, [B]: { gust: { [G]: 3 } } });
    await expectQuiet(db, b);
  });

  it("AC 133 / AC 41: two devices of this build: A's offline edit at 3000 wins on both, and after one more sync neither writes", async () => {
    const a = device(db, 2000);
    await signIn(a);
    a.remote.offline = true;
    a.now = 3000;
    await a.setDeckCopies(D1, { gust: { [G]: 3 }, charm: { u: 3 } });
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000);
    a.remote.offline = false;
    await sync(a, 16_000);
    await sync(b, 17_000);
    await sync(a, 18_000);
    for (const d of [a, b]) expect((await d.stores.decks.get(D1))!.copies).toEqual({ gust: { [G]: 3 }, charm: { u: 3 } });
    expect(deck(db).copiesUpdatedAt).toBe(3000);
    expectInvariant(db);
    await expectQuiet(db, a, b);
  });
});

describe('SPEC-010 AC 134: ties, separate conversions and a push in flight (SYNC-189 (b) to (d))', () => {
  it('AC 134: two devices that convert before either syncs end the same, and in the second round nobody writes', async () => {
    const [a, b] = [device(db, 5000), device(db, 5100)];
    await signIn(a);
    await signIn(b);
    await sync(a);
    await sync(b);
    expect((await a.folders()).placementMarks).toEqual((await b.folders()).placementMarks);
    expect((await a.stores.decks.get(D1))!.copyMarks).toEqual((await b.stores.decks.get(D1))!.copyMarks);
    expectInvariant(db);
    await expectQuiet(db, a, b);
  });

  it('AC 134: on a tie the cloud copy wins; when its marks break COPY-108 (b), a new relabel with that t goes out in the same pass', async () => {
    const b = device(db, 5000);
    await signIn(b); // relabels with t 1000 wait
    write(db, 'state/folders', placed({ [`${A}|gust`]: { c: { [G]: 3 }, t: 1000, m: { [G]: { fp: 3 } } } })); // the collection has 2 fp
    let pulls = 0;
    const pull = b.remote.pull.bind(b.remote);
    b.remote.pull = async (...x) => (pulls++, pull(...x));
    await sync(b, 15_000);
    expect(pulls).toBe(1);
    expect(gust(db, A).t).toBe(1000);
    expect(gust(db, A).m[G].fp).toBe(2); // the repair started from the cloud's marks, not from B's f 3
    expectInvariant(db);
    expect(b.engine.pendingCount()).toBe(0);
    await expectQuiet(db, b);
  });

  it('AC 134: a relabel made with the same t while a push runs stays pending, as a relabel', async () => {
    const b = device(db, 5000);
    await signIn(b);
    const push = b.remote.push.bind(b.remote);
    b.remote.push = async (uid, ch) => {
      const r = await push(uid, ch);
      b.remote.push = push;
      await b.stores.relabel.run(({ folders }) => ({ folders: { ...folders!, placementMarks: { ...folders!.placementMarks, [A]: { gust: { [G]: { f: 2, p: 1 } } } } } }));
      return r;
    };
    await sync(b, 15_000);
    expect(gust(db, A).m).toEqual({ [G]: { f: 3 } }); // sent before the relabel
    const log = await b.log();
    expect(log.placements![`${A}|gust`]).toEqual({ t: 1000, deleted: false, h: hashPlacement({ [G]: 3 }, { [G]: { f: 2, p: 1 } }) });
    expect(log.pending.placements).toEqual([`${A}|gust`]); // the other placement and the deck are done
    expect(log.pending.decks).toEqual([]);
    expect(isRelabel(log, 'placements', `${A}|gust`)).toBe(true);
    // The next push sends the new marks (the pull before it brings nothing: this device's own write is not returned).
    log.cursors.state = db.get(`${U}/state/folders`).syncedAt;
    await b.stores.log.save(log);
    b.repair = null;
    await sync(b, 16_000);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 1000, m: { [G]: { f: 2, p: 1 } } });
    expect(b.engine.pendingCount()).toBe(0);
  });

  it('AC 134: the tab closes between the log save and the record save: made again at the next start, with no new change time', async () => {
    const b = new Device(db, { now: 5000 });
    await signIn(b);
    const save = b.stores.raw.folders.save.bind(b.stores.raw.folders);
    b.stores.raw.folders.save = () => Promise.reject(new Error('tab closed'));
    await expect(settleMarks(b)).rejects.toThrow('tab closed');
    b.stores.raw.folders.save = save;
    expect((await b.stores.raw.folders.load())!.placementMarks).toBeUndefined();
    const r = await reload(b);
    await settleMarks(r);
    await sync(r, 20_000);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 1000, m: { [G]: { f: 3 } } });
    expect(deck(db).updatedAt).toBe(1000);
    expectInvariant(db);
    await expectQuiet(db, r);
  });
});

describe("SPEC-010 AC 136 / SPEC-015 AC 42: marks that can't be true never hide copies and are cleaned (SYNC-190)", () => {
  it('AC 136: a fresh device shows the deck and the folder; after its first push the cloud is mended with every count and time unchanged', async () => {
    write(db, `decks/${D1}`, (d) => ({ ...d, copies: { gust: { [G]: 1 } }, copyMarks: { gust: { [G]: { p: 1, fp: 2 } } } }));
    write(db, 'state/folders', placed({ [`${A}|gust`]: { c: { [G]: 1 }, t: 1000, m: { [G]: { f: 3 } } } }));
    const d = device(db, 5000);
    await signIn(d);
    expect((await d.stores.decks.get(D1))!.copies).toEqual({ gust: { [G]: 1 } });
    expect((await d.folders()).placements[A]).toEqual({ gust: { [G]: 1 } });
    expect(d.status).not.toMatchObject({ kind: 'error' });
    await sync(d, 15_000);
    expect(d.status).toMatchObject({ kind: 'synced', pendingCount: 0 });
    expect(deck(db)).toMatchObject({ copies: { gust: { [G]: 1 } }, updatedAt: 1000 });
    expect(gust(db, A)).toMatchObject({ c: { [G]: 1 }, t: 1000 });
    expectInvariant(db);
    await expectQuiet(db, d);
  });

  it('AC 136: a card keeps its good marks and its copies; a deck with a count of -1 is still skipped with the message', async () => {
    const good = { q: 4, t: 1000, p: { a: 2, b: 1 } };
    write(db, 'state/collection', cardsSet({ charm: { ...good, m: { a: { f: 1 }, b: { f: 5 }, zz: { f: 1 } } }, gust: { q: 10, t: 1000, p: { [G]: 10 }, m: 'x' } }));
    const d = device(db, 5000);
    await signIn(d);
    const c = (await d.stores.collection.load())!.cards;
    expect(c['charm']).toEqual({ quantity: 4, byPrinting: { a: 2, b: 1 }, marks: { a: { f: 1 } } });
    expect(c['gust']).toEqual({ quantity: 10, byPrinting: { [G]: 10 } });
    await sync(d, 15_000);
    expect(cards(db)).toEqual({ charm: { ...good, m: { a: { f: 1 } } }, gust: { q: 10, t: 1000, p: { [G]: 10 } } });
    expect(d.status).toMatchObject({ kind: 'synced' });

    write(db, `decks/${D1}`, (x) => ({ ...x, updatedAt: 9000, copies: { gust: { [G]: -1 } } }));
    await sync(d, 90_000);
    expect(d.status).toMatchObject({ kind: 'error', message: BAD });
  });

  it('AC 42: an older tab moves 2 Gust from Folder A to Folder B in the same browser: storage and cloud are cleaned, the move and its time stay', async () => {
    const d = device(db, 5000);
    await signIn(d);
    await sync(d, 15_000);
    // The older tab: new counts, the marks it doesn't know left as they are; its log hashes the counts alone.
    const t = 20_000;
    const f = (await d.stores.raw.folders.load())!;
    expect(f.placementMarks![A]['gust'][G]).toEqual({ f: 3 });
    await d.stores.raw.folders.save({ ...f, updatedAt: new Date(t).toISOString(), placements: { [A]: { gust: { [G]: 1 } }, [B]: { gust: { [G]: 4 } } } });
    const log = await d.log();
    log.placements![`${A}|gust`] = { t, deleted: false, h: hashPlacement({ [G]: 1 }) };
    log.placements![`${B}|gust`] = { t, deleted: false, h: hashPlacement({ [G]: 4 }) };
    log.recordUpdatedAt.folders = new Date(t).toISOString();
    log.pending.placements = [`${A}|gust`, `${B}|gust`];
    await d.stores.log.save(log);

    d.now = 30_000;
    const r = await reload(d);
    await settleMarks(r);
    await r.advance(5000);
    const stored = (await r.stores.raw.folders.load())!;
    expect(stored.placements).toEqual({ [A]: { gust: { [G]: 1 } }, [B]: { gust: { [G]: 4 } } });
    expect(markedCount(stored.placementMarks?.[A]?.['gust']?.[G])).toBeLessThanOrEqual(1);
    expect(markedCount(stored.placementMarks?.[B]?.['gust']?.[G])).toBeLessThanOrEqual(4);
    expect([gust(db, A).c, gust(db, A).t, gust(db, B).c, gust(db, B).t]).toEqual([{ [G]: 1 }, t, { [G]: 4 }, t]);
    expect(cards(db).gust.m).toEqual({ [G]: { f: 5, p: 1, fp: 2 } });
    expectInvariant(db);
    const fresh = device(db, 40_000);
    await signIn(fresh);
    expect((await fresh.folders()).placements[A]).toEqual({ gust: { [G]: 1 } });
    expect(fresh.status).not.toMatchObject({ message: BAD });
    await expectQuiet(db, r, fresh);
  });

  it("AC 42: the same for a deck's copyMarks, and a stale entry goes from storage and cloud even when there is nothing to place", async () => {
    write(db, 'state/collection', cardsSet({ gust: { q: 10, t: 1000, p: { [G]: 10 } } })); // no marks at all
    const d = device(db, 5000);
    await signIn(d);
    await sync(d, 15_000);
    const stale = { gust: { [G]: { f: 9 } } };
    await d.stores.raw.decks.put({ ...(await d.stores.raw.decks.get(D1))!, copyMarks: stale });
    await d.stores.raw.folders.save({ ...(await d.stores.raw.folders.load())!, placementMarks: { [A]: stale } });
    write(db, `decks/${D1}`, (x) => ({ ...x, copyMarks: stale }));
    write(db, 'state/folders', placed({ [`${A}|gust`]: { c: { [G]: 3 }, t: 1000, m: stale.gust } }));
    await settleMarks(d);
    expect('copyMarks' in (await d.stores.raw.decks.get(D1))!).toBe(false);
    expect('placementMarks' in (await d.stores.raw.folders.load())!).toBe(false);
    await sync(d, 90_000);
    expect('copyMarks' in deck(db)).toBe(false);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 1000 });
    expect(deck(db).updatedAt).toBe(1000);
    await expectQuiet(db, d);
  });

  it("SPEC-019 AC 30 rebase: a waiting relabel is not an edit (TRADE-106): the trade's count stays and the marks are placed again", async () => {
    const d = device(db, 2000);
    await signIn(d); // the relabel of Folder A (3 copies, t 1000) waits
    expect(isRelabel(await d.log(), 'placements', `${A}|gust`)).toBe(true);
    // Another device edited it to 2 copies (3000), then a trade took 1 (stamp 4000).
    write(db, 'state/folders', placed({ [`${A}|gust`]: { c: { [G]: 1 }, t: 4000 } }));
    write(db, 'state/collection', cardsSet({ gust: { q: 9, t: 4000, p: { [G]: 9 }, m: { [G]: { f: 5, p: 1, fp: 2 } } } }));
    db.docs.set(`${U}/tradeReceipts/trade1`, {
      schemaVersion: 1,
      tradeId: 'trade1',
      revision: 1,
      stamp: 4000,
      syncedAt: db.tick(),
      docs: ['collection', 'folders'],
      deltas: { cards: { gust: { q: -1, p: { [G]: -1 } } }, placements: { [`${A}|gust`]: { [G]: -1 } }, decks: {}, wishlist: {} },
    });
    await sync(d, 70_000);
    expect((await d.folders()).placements[A]).toEqual({ gust: { [G]: 1 } });
    expect(gust(db, A)).toMatchObject({ c: { [G]: 1 }, t: 4000 });
    expect(cards(db).gust.q).toBe(9);
    expectInvariant(db);
    await expectQuiet(db, d);
  });
});

describe('SPEC-010 AC 135 / AC 29: refused changes are tried again and the status says so (SYNC-118, SYNC-124)', () => {
  const REFUSED = "Some data couldn't be synced: decks (Compat Deck).";
  let d: Device;
  const tries = () => db.pushLog.filter((c) => c.decks?.[D1]).length;
  const refuse = (r: Device) => (r.remote.failRules = [{ ref: `deck:${D1}`, code: 'permission-denied' }]);
  beforeEach(async () => {
    d = device(db, 5000);
    refuse(d);
    await signIn(d);
    await sync(d, 15_000); // the converted deck is refused, the folders go through
  });

  it('AC 135: the status names the deck with 1 change waiting, also after another document syncs and after a reload', async () => {
    expect(d.status).toMatchObject({ kind: 'error', message: REFUSED, pendingCount: 1 });
    await d.setCard('charm', 5);
    await d.advance(3000);
    expect(cards(db).charm.q).toBe(5);
    expect(d.status).toMatchObject({ kind: 'error', message: REFUSED, pendingCount: 1 });
    const r = await reload(d, refuse);
    expect(r.status).toMatchObject({ kind: 'error', message: REFUSED, pendingCount: 1 });
  });

  it('AC 135 (run 3d): once the rules allow it, a pressed Sync now writes the deck and the status reads Synced', async () => {
    d.remote.failRules = [];
    await sync(d, 20_000); // not pressed (back online, around a trade, visible again): still waiting
    expect('copyMarks' in deck(db)).toBe(false);
    d.now = 21_000;
    await d.engine.syncNow({ retryRejected: true });
    await d.settle();
    expect(deck(db).copyMarks).toEqual({ gust: { [G]: { p: 1 } } });
    expect(d.status).toEqual({ kind: 'synced', at: 21_000, pendingCount: 0 });
    expect((await d.log()).rejected).toEqual([]);
  });

  it('AC 135 (run 3d): a page reload writes it with the first sync, with no press', async () => {
    const r = await reload(d);
    expect(deck(db).copyMarks).toEqual({ gust: { [G]: { p: 1 } } });
    expect(r.status).toMatchObject({ kind: 'synced', pendingCount: 0 });
  });

  it('AC 135: while the rules still refuse it: 1 try per page load, none for edits, hiding, going online or a lock, 1 per press', async () => {
    db.resetCounts();
    const r = await reload(d, refuse);
    expect(tries()).toBe(1);
    const other = await r.createDeck('Other');
    await r.advance(3000);
    await r.editDeck(other.id, { notes: 'x' });
    await r.advance(3000);
    await r.engine.flush(); // hidden
    r.remote.offline = true;
    await sync(r, r.now + 1000);
    r.remote.offline = false;
    await sync(r, r.now + 1000); // back online
    await r.lock(other.id);
    r.engine.majorAction();
    await r.settle();
    expect(tries()).toBe(1);
    await r.engine.syncNow({ retryRejected: true });
    await r.settle();
    expect(tries()).toBe(2);
    expect(r.status).toMatchObject({ kind: 'error', message: REFUSED });
    expect((await r.log()).rejected).toEqual([`decks:${D1}`]);
    await r.advance(120_000);
    expect(tries()).toBe(2);
  });

  it('AC 135: a page that loads offline tries in the first pass that reaches the push', async () => {
    const r = await reload(d, (x) => (x.remote.offline = true));
    expect('copyMarks' in deck(db)).toBe(false);
    r.remote.offline = false;
    await sync(r, r.now + 1000);
    expect(deck(db).copyMarks).toEqual({ gust: { [G]: { p: 1 } } });
    expect(r.status).toMatchObject({ kind: 'synced', pendingCount: 0 });
  });

  it('AC 29 / SYNC-124: a document that is too large keeps its own text after a reload and is tried again on Sync now', async () => {
    const large = (r: Device) => (r.remote.failRules = [{ ref: `deck:${D1}`, code: 'too-large' }]);
    large(d);
    await d.engine.syncNow({ retryRejected: true });
    await d.settle();
    expect(d.status).toMatchObject({ kind: 'error', message: MESSAGES.tooLarge, pendingCount: 1 });
    const r = await reload(d, large);
    expect(r.status).toMatchObject({ kind: 'error', message: MESSAGES.tooLarge });
    r.remote.failRules = [];
    await r.engine.syncNow({ retryRejected: true });
    await r.settle();
    expect(r.status).toMatchObject({ kind: 'synced', pendingCount: 0 });
  });
});

/**
 * SPEC-003 0.40 IMP-083 (m3), (m4) (H-1641, H-1765): the in-app mark change (the Collection Foil copies and Promo copies
 * controls, written as `Copies.setMark` writes it) is a user change: new change times, sent like any edit, read by a
 * second device; unlike COPY-109's relabel above it is never a relabel.
 */
describe('SPEC-003 0.39 IMP-083 (m3), (m4), (m7): an in-app foil change syncs as a user change; marks sync as before (H-1641, H-1652)', () => {
  /** What `Copies.setMark` writes, through the device's own stores (catalog not needed: one printing). */
  async function setMark(d: Device, scope: MarkScope, mark: MarkName, n: number): Promise<void> {
    const input = {
      collection: await d.collection(),
      tags: (await d.stores.tags.load())!,
      folders: await d.folders(),
      decks: await d.stores.decks.list(),
      locks: await d.stores.locks.load(),
      catalog: null,
    };
    const plan = planSetMark(input, 'gust', G, scope, mark, n, false, new Date(d.now).toISOString());
    if (!plan || plan === 'refused') throw new Error(`no plan: ${plan}`);
    for (const x of plan.decks) expect(await d.stores.decks.update(x, x.updatedAt)).toBe('ok');
    if (plan.folders) await d.stores.folders.save(plan.folders);
    await d.stores.collection.save(plan.collection);
  }

  it('IMP-083 (m3), (m4): Master from 7 to 9 foil (f 5 to 7): card and placement get new t, they are pending as user changes (not relabels), the cloud gets them, a second device pulls the same marks', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000); // the conversion's relabels go out first
    expect(cards(db).gust.t).toBe(1000);

    b.now = 20_000;
    await setMark(b, { kind: 'master' }, 'foil', 9); // f 5 and fp 2 are 7 foil already; 9 marks the two unmarked copies
    const log = await b.log();
    expect(log.pending.cards).toContain('gust');
    expect(isRelabel(log, 'cards', 'gust')).toBe(false);
    await sync(b, 25_000);
    expect(cards(db).gust.t).toBe(20_000); // a new change time (IMP-083 (m3)); the relabel above kept 1000
    expect(cards(db).gust.q).toBe(10);
    expect(cards(db).gust.p).toEqual({ [G]: 10 });
    expect(cards(db).gust.m[G]).toMatchObject({ f: 7, p: 1, fp: 2 });
    const changedPlaces = [gust(db, A), gust(db, B)].filter((p) => p.t === 20_000);
    for (const p of changedPlaces) expect(p.c).toEqual(p === gust(db, A) ? { [G]: 3 } : { [G]: 2 }); // no copy moved
    expectInvariant(db);
    expect(b.engine.pendingCount()).toBe(0);

    const c = device(db, 30_000);
    await signIn(c);
    expect((await c.collection()).cards['gust'].marks?.[G]).toMatchObject({ f: 7, p: 1, fp: 2 });
    const [fc, fb] = [await c.folders(), await b.folders()];
    expect([fc.placements, fc.placementMarks]).toEqual([fb.placements, fb.placementMarks]);
    await expectQuiet(db, b, c);
  });

  it('IMP-083 (m3): a single folder (Folder A, 3 foil of 3) lowered to 1: its placement goes up with new t and m f 1, Card Inbox and Folder B untouched', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000);
    const before = { inbox: cards(db).gust.m[G], b: gust(db, B) };
    b.now = 20_000;
    await setMark(b, { kind: 'folder', folderId: A }, 'foil', 1);
    await sync(b, 25_000);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 20_000, m: { [G]: { f: 1 } } });
    expect(gust(db, B)).toEqual(before.b);
    expect(cards(db).gust.m[G].f).toBe(before.inbox.f - 2); // the collection's total drops by the 2 unmarked in Folder A
    expectInvariant(db);
  });

  it('IMP-083 (m1), (m3) (0.40): Folder A (3 foil of 3) set to 2 promo: its placement goes up with new t and m f 1, fp 2, still 3 foil; a second device pulls the same marks', async () => {
    const b = device(db, 5000);
    await signIn(b);
    await sync(b, 15_000);
    const before = cards(db).gust.m[G];
    b.now = 20_000;
    await setMark(b, { kind: 'folder', folderId: A }, 'promo', 2);
    expect(isRelabel(await b.log(), 'cards', 'gust')).toBe(false);
    await sync(b, 25_000);
    expect(gust(db, A)).toEqual({ c: { [G]: 3 }, t: 20_000, m: { [G]: { f: 1, fp: 2 } } });
    expect(cards(db).gust.t).toBe(20_000);
    expect(cards(db).gust.q).toBe(10);
    expect(cards(db).gust.m[G]).toEqual({ f: before.f - 2, p: before.p, fp: before.fp + 2 });
    expectInvariant(db);

    const c = device(db, 30_000);
    await signIn(c);
    expect((await c.collection()).cards['gust'].marks?.[G]).toEqual({ f: before.f - 2, p: before.p, fp: before.fp + 2 });
    await expectQuiet(db, b, c);
  });
});
