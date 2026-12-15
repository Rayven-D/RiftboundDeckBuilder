/**
 * SPEC-010 v0.39 SYNC-188 (H-1507): the account's `lastSeenRelease` in the engine: set in the first-sign-in create,
 * cached in the sync log, one `update()` per What's new dismissal, never lowered, pending offline. AC 129, and the
 * engine side of SPEC-012 LOG-083, LOG-085, LOG-089 (ACs 15, 16, 18, 23).
 */
import { FakeFirestore } from './testing/fakes';
import { Device, T0 } from './testing/device';
import { emptySyncLog } from './sync-log';

const NEWEST = '0.0.7';

const account = (extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  createdAt: T0,
  updatedAt: T0,
  syncedAt: T0,
  lastClientVersion: 'test-1',
  ...extra,
});

async function signIn(d: Device, uid = 'uA'): Promise<void> {
  d.auth.nextSignIn = uid;
  await d.engine.signIn('google');
  await d.settle();
}

async function reopen(d: Device, newestRelease: string | null = NEWEST): Promise<Device> {
  const r = d.reload({ newestRelease });
  r.auth.uid = 'uA';
  await r.engine.start();
  await r.settle();
  return r;
}

describe('SyncEngine lastSeenRelease (SPEC-010 SYNC-188, H-1507)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
    db.serverTime = T0;
  });

  it("AC 129 / SYNC-188 (c) / LOG-085 (AC 16) the first-sign-in create holds lastSeenRelease '0.0.7'; no other write is made for it", async () => {
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7');
    expect(db.writeLog).toEqual([['users/uA', 'set']]);
    expect(laptop.engine.lastSeenRelease()).toBe('0.0.7');
    expect((await laptop.log()).lastSeenReleasePending).toBeUndefined();
  });

  it('AC 16 / LOG-085 a new account is not due on the next load either (the account check reads 0.0.7, nothing is written)', async () => {
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    db.resetCounts();
    const again = await reopen(laptop);
    expect(again.engine.lastSeenRelease()).toBe('0.0.7');
    expect(db.writes).toBe(0);
  });

  it('SYNC-188 (c) / LOG-085 with no dated release in the file the create leaves the field out', async () => {
    const laptop = new Device(db, { newestRelease: null });
    await signIn(laptop);
    expect('lastSeenRelease' in db.get('users/uA')).toBe(false);
    expect(laptop.engine.lastSeenRelease()).toBeNull();
  });

  it("SYNC-188 (b) an existing account signing in on a device: the cache reads the account's value and nothing is written", async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const phone = new Device(db, { newestRelease: NEWEST });
    await signIn(phone);
    expect(phone.engine.lastSeenRelease()).toBe('0.0.6');
    expect(db.writes).toBe(0);
    expect(phone.sessionsSynced).toBeGreaterThan(0); // LOG-084 (b): the service is told the account check is done
  });

  it('SYNC-188 (b) / LOG-084 (c) a stored value not in the 0.0.X form counts as missing; an account without one reads null', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.07' }));
    const phone = new Device(db, { newestRelease: NEWEST });
    await signIn(phone);
    expect(phone.engine.lastSeenRelease()).toBeNull();
    db.docs.set('users/uB', account());
    const tablet = new Device(db, { newestRelease: NEWEST });
    await signIn(tablet, 'uB');
    expect(tablet.engine.lastSeenRelease()).toBeNull();
  });

  it("AC 129 / AC 18 / LOG-089 a dismissal: exactly one update() of users/uA with lastSeenRelease '0.0.7', updatedAt and syncedAt only; the cache reads 0.0.7 before the write returns", async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6', username: 'RJ' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    db.resetCounts();
    let cacheWhenWritten: string | null | undefined;
    const push = laptop.remote.push.bind(laptop.remote);
    laptop.remote.push = async (uid, ch) => {
      cacheWhenWritten = (await laptop.log()).lastSeenRelease;
      return push(uid, ch);
    };
    await laptop.engine.markReleaseSeen('0.0.7');
    expect((await laptop.log()).lastSeenRelease).toBe('0.0.7');
    await laptop.settle();
    expect(cacheWhenWritten).toBe('0.0.7');
    expect(db.writeLog).toEqual([['users/uA', 'update']]);
    expect(Object.keys(db.pushLog[0].account!).sort()).toEqual(['create', 'createdAt', 'lastSeenRelease', 'updatedAt']);
    expect(db.pushLog[0].account!.create).toBe(false);
    const doc = db.get('users/uA');
    expect(doc.lastSeenRelease).toBe('0.0.7');
    expect(doc.username).toBe('RJ'); // no other user field touched
    expect(doc.lastClientVersion).toBe('test-1');
    expect((await laptop.log()).lastSeenReleasePending).toBeUndefined();
  });

  it('AC 18 / LOG-089 a second dismissal of the same release writes nothing', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    db.resetCounts();
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    expect(db.writes).toBe(0);
  });

  it("AC 129 / AC 15 / SYNC-188 (d) the account holds '0.0.9' (a newer build elsewhere): no write lowers it", async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.9' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    db.resetCounts();
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    expect(db.writes).toBe(0);
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.9');
    expect(laptop.engine.lastSeenRelease()).toBe('0.0.9');
  });

  it('AC 129 / AC 18 offline: the cache reads 0.0.7 and is pending; a reload keeps it; back online the next push writes 0.0.7', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    db.resetCounts();
    laptop.online = false;
    laptop.remote.offline = true;
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    expect(db.writes).toBe(0);
    expect((await laptop.log()).lastSeenRelease).toBe('0.0.7');
    expect((await laptop.log()).lastSeenReleasePending).toBe(true);
    expect(laptop.engine.pendingCount()).toBe(0); // not a user change in the status count
    // A reload while still offline: the cache is used.
    const again = await reopen(laptop);
    expect(again.engine.lastSeenRelease()).toBe('0.0.7');
    // Back online: the account check keeps the pending value (the cloud's 0.0.6 is older) and the push writes it.
    again.online = true;
    again.remote.offline = false;
    await again.engine.syncNow();
    await again.settle();
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7');
    expect(db.writeLog).toEqual([['users/uA', 'update']]);
    expect((await again.log()).lastSeenReleasePending).toBeUndefined();
  });

  it('SYNC-188 (d) a failed write stays pending and is pushed with the next push', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    laptop.remote.failRules = [{ ref: 'account', code: 'unknown', once: true }];
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.6');
    expect((await laptop.log()).lastSeenReleasePending).toBe(true);
    expect(laptop.engine.lastSeenRelease()).toBe('0.0.7');
    await laptop.engine.syncNow();
    await laptop.settle();
    expect(db.get('users/uA').lastSeenRelease).toBe('0.0.7');
  });

  it('SYNC-188 (d) a pending dismissal shares the one update() with a changed build', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    laptop.online = false;
    laptop.remote.offline = true;
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    const next = laptop.reload({ appVersion: 'test-2', newestRelease: NEWEST });
    next.auth.uid = 'uA';
    next.online = true;
    next.remote.offline = false;
    db.resetCounts();
    await next.engine.start();
    await next.settle();
    expect(db.writeLog).toEqual([['users/uA', 'update']]);
    expect(db.pushLog[0].account).toMatchObject({ lastClientVersion: 'test-2', lastSeenRelease: '0.0.7' });
  });

  it('AC 23 / LOG-083 dismissed on the laptop: the phone reads 0.0.7 at its account check', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    const phone = new Device(db, { newestRelease: NEWEST });
    await signIn(phone);
    expect(phone.engine.lastSeenRelease()).toBe('0.0.6');
    await signIn(laptop);
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    const phoneAgain = await reopen(phone);
    expect(phoneAgain.engine.lastSeenRelease()).toBe('0.0.7');
  });

  it('SYNC-188 (b) the cache is cleared with the log at sign-out', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    await laptop.engine.signOut();
    expect(laptop.engine.lastSeenRelease()).toBeNull();
    expect((await laptop.log()).lastSeenRelease ?? null).toBeNull();
    expect(laptop.engine.accountUid()).toBeNull();
  });

  it('LOG-082 / SYNC-188 (d) the stored log was cleared elsewhere (a sign-out in another tab): a dismissal saves nothing over it', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    await laptop.stores.log.save(emptySyncLog());
    db.resetCounts();
    const save = vi.spyOn(laptop.stores.log, 'save');
    await laptop.engine.markReleaseSeen('0.0.7');
    await laptop.settle();
    expect(save).not.toHaveBeenCalled();
    expect((await laptop.log()).lastSeenRelease).toBeNull();
    expect(db.writes).toBe(0);
  });

  it('LOG-082 signed out: a dismissal writes nothing and the engine names no account', async () => {
    const d = new Device(db, { newestRelease: NEWEST });
    await d.engine.start();
    await d.engine.markReleaseSeen('0.0.7');
    expect((await d.log()).lastSeenRelease ?? null).toBeNull();
    expect(d.engine.accountUid()).toBeNull();
    expect(db.writes).toBe(0);
  });

  it('LOG-084 (b) a start-up whose session restore could not run (offline): the linked uid and the cached value still count, and a dismissal is kept pending', async () => {
    db.docs.set('users/uA', account({ lastSeenRelease: '0.0.6' }));
    const laptop = new Device(db, { newestRelease: NEWEST });
    await signIn(laptop);
    const next = laptop.reload({ newestRelease: NEWEST });
    next.adapterError = new Error('chunk failed');
    await next.engine.start().catch(() => next.engine.startFailed());
    expect(next.engine.accountUid()).toBe('uA');
    expect(next.engine.lastSeenRelease()).toBe('0.0.6');
    db.resetCounts();
    await next.engine.markReleaseSeen('0.0.7');
    expect((await next.log()).lastSeenRelease).toBe('0.0.7');
    expect((await next.log()).lastSeenReleasePending).toBe(true);
    expect(db.writes).toBe(0);
  });
});
