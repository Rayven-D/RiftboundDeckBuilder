/**
 * SPEC-010 v0.14 engine side of the username (H-176): where it is stored and read (SYNC-156), the one-time prompt
 * trigger (SYNC-154, SYNC-048 case (a)) and saving (SYNC-155). ACs 71, 75, 76.
 */
import { FakeFirestore } from './testing/fakes';
import { Device, T0 } from './testing/device';
import { THEME_KEY } from '../theme/theme';

async function signIn(d: Device, uid = 'uA'): Promise<void> {
  d.auth.nextSignIn = uid;
  await d.engine.signIn('google');
  await d.settle();
}

async function reopen(d: Device): Promise<Device> {
  const r = d.reload();
  r.auth.uid = 'uA';
  await r.engine.start();
  await r.settle();
  return r;
}

const account = (extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  createdAt: T0,
  updatedAt: T0,
  syncedAt: T0,
  lastClientVersion: 'test-1',
  ...extra,
});

describe('SyncEngine username (SPEC-010 SYNC-154…156, H-176)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
    db.serverTime = T0;
  });

  it('AC 75 / SYNC-154 a first sign-in that creates the account asks for the prompt once; the account has no username', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    expect(laptop.accountCreated).toBe(1);
    expect(db.get('users/uA')).toBeDefined();
    expect('username' in db.get('users/uA')).toBe(false); // never set at creation (SYNC-156)
    expect(laptop.engine.username()).toBeNull();
    expect((await laptop.log()).username).toBeNull();
  });

  it('AC 75 / SYNC-154 an existing account signing in on a new device, or a pre-v0.14 account, gets no prompt', async () => {
    db.docs.set('users/uA', account());
    const phone = new Device(db);
    await signIn(phone);
    expect(phone.accountCreated).toBe(0);
    db.docs.set('users/uB', account({ username: 'RJ Smith' }));
    const tablet = new Device(db);
    await signIn(tablet, 'uB');
    expect(tablet.accountCreated).toBe(0);
  });

  it('AC 75 / SYNC-154 never again on its own: not after a reload or a later sign-in', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    expect(laptop.accountCreated).toBe(1);
    const reloaded = await reopen(laptop);
    expect(reloaded.accountCreated).toBe(0);
    await reloaded.engine.signOut();
    await signIn(reloaded);
    expect(reloaded.accountCreated).toBe(0);
  });

  it('AC 71 / SYNC-156 (b) the first sync reads the username into the sync log; a reload, also offline, has it at once', async () => {
    db.docs.set('users/uA', account({ username: 'RJ Smith' }));
    const phone = new Device(db);
    await signIn(phone);
    expect(phone.engine.username()).toBe('RJ Smith');
    expect((await phone.log()).username).toBe('RJ Smith');
    const offline = phone.reload();
    offline.remote.offline = true;
    offline.auth.uid = 'uA';
    expect(offline.stores.log.peek()?.username).toBe('RJ Smith'); // readable at the first frame
    await offline.engine.start();
    await offline.settle();
    expect(offline.engine.username()).toBe('RJ Smith');
  });

  it('AC 104 / SYNC-155 / SYNC-168 Save: exactly one claimUsername call and no client write or read; the log has the name', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    db.resetCounts();
    const pushesBefore = db.pushLog.length;
    expect(await laptop.engine.setUsername('RJ Smith')).toBe('ok');
    expect(laptop.remote.claimCalls).toEqual(['RJ Smith']);
    expect(db.writes).toBe(0); // the function writes, not the client (SYNC-171)
    expect(db.reads).toBe(0);
    expect(db.writeLog).toEqual([]);
    expect(db.get('usernames/rj smith')).toMatchObject({ uid: 'uA', name: 'RJ Smith' });
    expect(db.pushLog.length).toBe(pushesBefore); // not a push, not a pending item
    const doc = db.get('users/uA');
    expect(doc.username).toBe('RJ Smith');
    expect(doc.createdAt).toBe(T0); // update, not set
    expect(laptop.engine.username()).toBe('RJ Smith');
    expect((await laptop.log()).username).toBe('RJ Smith');
    expect((await laptop.log()).pending.account).toBe(false);
    expect(laptop.engine.pendingCount()).toBe(0);
  });

  it('AC 76 / SYNC-155 the other device shows the new name from its next account check (start-up), not live', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    const phone = new Device(db);
    await signIn(phone);
    await laptop.engine.setUsername('RJ Smith');
    expect(phone.engine.username()).toBeNull(); // not live
    const phoneAgain = await reopen(phone);
    expect(phoneAgain.engine.username()).toBe('RJ Smith');
  });

  it('AC 76 / SYNC-155 a failed write keeps nothing; offline is refused before any request', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    laptop.remote.failRules.push({ ref: 'username', code: 'unknown', once: true });
    expect(await laptop.engine.setUsername('RJ Smith')).toBe('failed');
    expect(db.get('users/uA').username).toBeUndefined();
    expect(laptop.engine.username()).toBeNull();
    laptop.online = false;
    db.resetCounts();
    expect(await laptop.engine.setUsername('RJ Smith')).toBe('offline');
    expect(db.writes).toBe(0);
  });

  it('AC 75 / SYNC-154 Save waits for the first sync: setUsername is "not-ready" until the gate opens', async () => {
    const laptop = new Device(db);
    laptop.auth.nextSignIn = 'uA';
    // Hold the full read, so the first-sign-in flow is still running when the user presses Save.
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const pull = laptop.remote.pull.bind(laptop.remote);
    laptop.remote.pull = async (...args) => {
      await held;
      return pull(...args);
    };
    const signingIn = laptop.engine.signIn('google');
    await new Promise((r) => setTimeout(r, 0));
    expect(await laptop.engine.setUsername('RJ Smith')).toBe('not-ready');
    release();
    await signingIn;
    await laptop.settle();
    expect(laptop.engine.gate()).toBe('open');
    expect(await laptop.engine.setUsername('RJ Smith')).toBe('ok');
  });

  it('AC 76 / SYNC-156 (b) / AC 78 sign-out clears the cached username with the log (the header shows Sign in) and keeps the theme', async () => {
    db.docs.set('users/uA', account({ username: 'RJ Smith' }));
    const laptop = new Device(db);
    laptop.backend.set(THEME_KEY, 'dark');
    await signIn(laptop);
    expect(laptop.engine.username()).toBe('RJ Smith');
    await laptop.engine.signOut();
    expect(laptop.engine.username()).toBeNull();
    expect(laptop.stores.log.peek()).toBeNull();
    expect(laptop.backend.get(THEME_KEY)).toBe('dark');
    expect(laptop.backend.keys().filter((k) => k.startsWith('rift.'))).toEqual([]);
  });

  it('AC 78 / SYNC-142 (4) another account signing in on a device that held uA clears the cache and keeps the theme', async () => {
    db.docs.set('users/uA', account({ username: 'RJ Smith' }));
    const laptop = new Device(db);
    laptop.backend.set(THEME_KEY, 'light');
    await signIn(laptop);
    await laptop.engine.signOut();
    await signIn(laptop, 'uB');
    expect(laptop.engine.username()).toBeNull(); // uB has none
    expect(laptop.backend.get(THEME_KEY)).toBe('light');
  });

  it('AC 78 / SYNC-096 account deletion deletes users/uA with its username and keeps the theme', async () => {
    const laptop = new Device(db);
    laptop.backend.set(THEME_KEY, 'dark');
    await signIn(laptop);
    await laptop.engine.setUsername('RJ Smith');
    expect(await laptop.engine.deleteAccount()).toBe('ok');
    expect(db.get('users/uA')).toBeUndefined();
    expect(laptop.engine.username()).toBeNull();
    expect(laptop.backend.get(THEME_KEY)).toBe('dark');
  });

  it('AC 76 / SYNC-100 the username is stored only in users/uA.username and StoredSyncLog.username; no theme field anywhere', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.setCard('hextech ray', 2);
    await laptop.engine.flush();
    await laptop.engine.setUsername('RJ Smith');
    const where = [...db.docs.entries()].filter(([, d]) => JSON.stringify(d).includes('RJ Smith')).map(([p]) => p);
    // v0.27 (SYNC-167): plus the index document the function writes
    expect(where.sort()).toEqual(['usernames/rj smith', 'users/uA']);
    const keys = laptop.backend.keys().filter((k) => (laptop.backend.get(k) ?? '').includes('RJ Smith'));
    expect(keys).toEqual(['rift.syncLog']);
    expect(JSON.stringify([...db.docs.values()])).not.toMatch(/theme/i);
    expect(JSON.stringify(await laptop.log())).not.toMatch(/theme/i);
  });

  it('AC 103 / SYNC-168 a name another account holds by key is name-taken: nothing written, the log keeps no name', async () => {
    db.docs.set('users/uA', account({ username: 'RJ Smith' }));
    db.docs.set('usernames/rj smith', { uid: 'uA', name: 'RJ Smith', syncedAt: T0 });
    const phone = new Device(db);
    await signIn(phone, 'uB');
    for (const name of ['rj smith', 'RJ SMITH']) expect(await phone.engine.setUsername(name)).toBe('name-taken');
    expect(db.get('users/uB').username).toBeUndefined();
    expect(phone.engine.username()).toBeNull();
    expect(await phone.engine.setUsername('R.J. Smith')).toBe('ok');
    expect(phone.engine.username()).toBe('R.J. Smith');
  });

  it('AC 104 / SYNC-168 (c) a rename frees the old key at once; a case change keeps the key', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.engine.setUsername('RJ Smith');
    await laptop.engine.setUsername('Rayven');
    expect(db.get('usernames/rj smith')).toBeUndefined();
    expect(db.get('usernames/rayven')).toMatchObject({ uid: 'uA', name: 'Rayven' });
    expect(await laptop.engine.setUsername('rayven')).toBe('ok');
    expect(db.get('usernames/rayven')).toMatchObject({ uid: 'uA', name: 'rayven' });
    expect(laptop.engine.username()).toBe('rayven');
  });

  it('AC 106 / SYNC-170 (g) a released name opens "Choose a new username" at start-up; again at the next start-up; never after a save', async () => {
    db.docs.set('users/uA', account({ usernameReleased: 'rj smith' }));
    const laptop = new Device(db);
    await signIn(laptop);
    expect(laptop.releasedPrompts).toEqual(['rj smith']);
    expect(laptop.accountCreated).toBe(0); // not the SYNC-154 new-account prompt
    expect(laptop.engine.username()).toBeNull(); // the account control reads Account
    // Not now: nothing is saved; the next start-up asks again
    const again = await reopen(laptop);
    expect(again.releasedPrompts).toEqual(['rj smith']);
    // a later pass in the same page load does not ask again
    await again.engine.syncNow();
    await again.settle();
    expect(again.releasedPrompts).toEqual(['rj smith']);
    // saving Bee removes usernameReleased; the next start-up does not ask
    expect(await again.engine.setUsername('Bee')).toBe('ok');
    expect('usernameReleased' in db.get('users/uA')).toBe(false);
    const third = await reopen(again);
    expect(third.releasedPrompts).toEqual([]);
    expect(third.engine.username()).toBe('Bee');
  });

  it('SYNC-170 (g) a sign-in in the same page load asks again; an account with a username and a stale usernameReleased is not asked', async () => {
    db.docs.set('users/uA', account({ usernameReleased: 'rj smith' }));
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.engine.signOut();
    await signIn(laptop);
    expect(laptop.releasedPrompts).toEqual(['rj smith', 'rj smith']);
    db.docs.set('users/uB', account({ username: 'Kai', usernameReleased: 'kai' }));
    const phone = new Device(db);
    await signIn(phone, 'uB');
    expect(phone.releasedPrompts).toEqual([]);
  });
});
