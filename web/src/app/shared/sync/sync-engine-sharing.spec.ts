import { FakeFirestore } from './testing/fakes';
import { Device, at } from './testing/device';
import { ReadOnlyAreaError } from './tracked-stores';
import { DAY_MS } from './sync-log';
import type { StoredSharing } from '../storage/records';
import { setHidden } from '@shared/sharing';

/**
 * SPEC-018 FRND-040 / SPEC-010 SYNC-172 (H-833): the `state/sharing` document is a state document like
 * `state/wishlist`: per-entry merge (newer `t` wins, ties to the cloud), tombstones `{ h: false, t }`, one debounced
 * `update()` with one FieldPath per changed entry, newer schema read-only, sign-out clear and account deletion.
 * Rules: `web/rules-tests/firestore.rules.test.ts`; adapter: `web/rules-tests/sharing-adapter.test.ts`.
 */
const ION = 'ion arc';
const GUST = 'gust';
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

/** A user hide / show, as `SharingService` does it: only hidden entries are kept locally. */
async function hide(d: Device, map: 'hiddenDecks' | 'hiddenFolders' | 'hiddenCards', keys: string[], on: boolean): Promise<void> {
  const cur = await d.sharing();
  const { maps } = setHidden(cur, map, keys, on, d.now);
  const live = (m: StoredSharing['hiddenCards']) => Object.fromEntries(Object.entries(m).filter(([, e]) => e.h));
  await d.saveSharing({
    ...cur,
    hiddenDecks: live(maps.hiddenDecks),
    hiddenFolders: live(maps.hiddenFolders),
    hiddenCards: live(maps.hiddenCards),
  });
}

describe('SPEC-010 SYNC-172 / SPEC-018 FRND-040 state/sharing sync (H-833)', () => {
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

  it('FRND-040 / SYNC-172 the first hide creates state/sharing with one set() holding exactly the three maps', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    db.resetCounts();
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    expect(db.writeLog).toEqual([['users/uA/state/sharing', 'set']]);
    const doc = db.get('users/uA/state/sharing');
    expect(Object.keys(doc).sort()).toEqual(['hiddenCards', 'hiddenDecks', 'hiddenFolders', 'schemaVersion', 'syncedAt', 'updatedAt']);
    expect(doc.hiddenCards).toEqual({ [ION]: { h: true, t: expect.any(Number) } });
    expect(doc.hiddenDecks).toEqual({});
    expect(doc.hiddenFolders).toEqual({});
  });

  it('FRND-040 / FRND-044 / FRND-047 (d) / SYNC-121 a hide is one debounced update() (1 write, 0 reads) with one FieldPath per changed entry; not a major action', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    laptop.now += 5_000;
    db.resetCounts();
    const calls = spyRemote(laptop);
    await hide(laptop, 'hiddenCards', [ION, GUST], true); // Ion Arc already hidden: only Gust changes
    await laptop.settle();
    expect(calls).toEqual([]);
    await laptop.advance(2500);
    expect(calls).toEqual(['push']);
    expect(db.writeLog).toEqual([['users/uA/state/sharing', 'update']]);
    expect(db.reads).toBe(0);
    const pushed = db.pushLog[0].sharing!;
    expect(pushed.replace).toBe(false);
    expect(Object.keys(pushed.hiddenCards)).toEqual([GUST]);
    expect(pushed.hiddenDecks).toEqual({});
    expect(pushed.hiddenFolders).toEqual({});
  });

  it('FRND-040 / SYNC-034 showing again writes the tombstone { h: false, t } (kept, not deleted)', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenDecks', [JINX], true);
    await laptop.engine.flush();
    laptop.now = at('09:10');
    await hide(laptop, 'hiddenDecks', [JINX], false);
    await laptop.engine.flush();
    expect(db.get('users/uA/state/sharing').hiddenDecks[JINX]).toEqual({ h: false, t: expect.any(Number) });
    expect((await laptop.sharing()).hiddenDecks).toEqual({});
    expect(laptop.engine.pendingCount()).toBe(0);
  });

  it('FRND-040 / SYNC-119 a tombstone older than 30 days is removed with deleteField() by the next write', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    await hide(laptop, 'hiddenCards', [ION], false);
    await laptop.engine.flush();
    laptop.now += 31 * DAY_MS;
    await hide(laptop, 'hiddenCards', [GUST], true);
    await laptop.engine.flush();
    const doc = db.get('users/uA/state/sharing');
    expect(doc.hiddenCards).toEqual({ [GUST]: { h: true, t: expect.any(Number) } });
  });

  it('SPEC-018 AC 13 / FRND-040 / SYNC-060 hidden on the laptop at 10:00 and shown on the phone at 10:05: after both sync it is shown (newer t)', async () => {
    const { laptop, phone } = await twoDevices();
    laptop.online = false;
    phone.online = false;
    laptop.now = at('10:00');
    await hide(laptop, 'hiddenDecks', [JINX], true);
    // The phone had it hidden before (synced earlier is not needed: a show of a never-hidden item writes nothing),
    // so it hides and shows it locally, the show at 10:05.
    phone.now = at('10:04');
    await hide(phone, 'hiddenDecks', [JINX], true);
    phone.now = at('10:05');
    await hide(phone, 'hiddenDecks', [JINX], false);
    laptop.online = true;
    phone.online = true;
    laptop.now = at('10:06');
    await laptop.engine.syncNow();
    phone.now = at('10:07');
    await phone.engine.syncNow();
    laptop.now = at('10:08');
    await laptop.engine.syncNow();
    expect((await laptop.sharing()).hiddenDecks).toEqual({});
    expect((await phone.sharing()).hiddenDecks).toEqual({});
    expect(db.get('users/uA/state/sharing').hiddenDecks[JINX].h).toBe(false);
  });

  it('FRND-040 / SYNC-061 per entry: a newer hide on one device and an older one elsewhere both end hidden; each card keeps its own winner', async () => {
    const { laptop, phone } = await twoDevices();
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    await phone.engine.syncNow();
    expect(Object.keys((await phone.sharing()).hiddenCards)).toEqual([ION]);

    laptop.now = at('10:00');
    await hide(laptop, 'hiddenCards', [GUST], true);
    await laptop.engine.flush();
    phone.now = at('10:05');
    await hide(phone, 'hiddenCards', [ION], false);
    await phone.engine.flush();
    laptop.now = at('10:06');
    db.resetCounts();
    await laptop.engine.syncNow();
    expect(Object.keys((await laptop.sharing()).hiddenCards)).toEqual([GUST]);
    expect(db.writes).toBe(0);
    phone.now = at('10:07');
    await phone.engine.syncNow();
    expect(Object.keys((await phone.sharing()).hiddenCards)).toEqual([GUST]);
  });

  it('SYNC-046 a cloud sharing document with schemaVersion 2 is read-only: nothing is written to it and the rest keeps syncing', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    db.docs.set('users/uA/state/sharing', { ...db.get('users/uA/state/sharing'), schemaVersion: 2, syncedAt: at('09:10') });
    laptop.now = at('09:20');
    await laptop.engine.syncNow();
    expect(laptop.engine.isReadOnly('sharing')).toBe(true);
    await expect(laptop.stores.sharing.save(await laptop.sharing())).rejects.toBeInstanceOf(ReadOnlyAreaError);
    db.resetCounts();
    await laptop.setCard(ION, 1, { 'OGN-012': 1 });
    await laptop.engine.flush();
    expect(db.writeLog.map(([path]) => path)).toEqual(['users/uA/state/collection']);
    expect(db.get('users/uA/state/sharing').schemaVersion).toBe(2);
  });

  it('SYNC-172 / SYNC-091 / SYNC-096 sign-out clears the cached sharing record; Delete account removes state/sharing', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenFolders', ['f_abc123'], true);
    await laptop.engine.flush();
    expect(db.get('users/uA/state/sharing')).toBeDefined();
    db.resetCounts();
    await laptop.engine.signOut();
    expect(laptop.backend.keys().some((k) => k.endsWith('sharing'))).toBe(false);
    expect(db.writes).toBe(0);

    const other = new Device(db, { now: at('09:30') });
    await signIn(other);
    expect(Object.keys((await other.sharing()).hiddenFolders)).toEqual(['f_abc123']);
    expect(await other.engine.deleteAccount()).toBe('ok');
    expect(db.get('users/uA/state/sharing')).toBeUndefined();
    expect(other.backend.keys().some((k) => k.endsWith('sharing'))).toBe(false);
  });

  it('SYNC-047 an invalid pulled entry is skipped; the valid ones still merge', async () => {
    const laptop = new Device(db, { now: at('09:00') });
    await signIn(laptop);
    await hide(laptop, 'hiddenCards', [ION], true);
    await laptop.engine.flush();
    const doc = db.get('users/uA/state/sharing');
    db.docs.set('users/uA/state/sharing', {
      ...doc,
      hiddenDecks: { 'not-a-uuid': { h: true, t: at('09:05') } },
      hiddenCards: { ...doc.hiddenCards, [GUST]: { h: 'yes', t: at('09:05') } },
      hiddenFolders: { f_abc123: { h: true, t: at('09:05') } },
      syncedAt: at('09:06'),
    });
    const phone = new Device(db, { now: at('09:10') });
    await signIn(phone);
    const s = await phone.sharing();
    expect(Object.keys(s.hiddenCards)).toEqual([ION]);
    expect(Object.keys(s.hiddenFolders)).toEqual(['f_abc123']);
    expect(s.hiddenDecks).toEqual({});
  });
});
