/**
 * H-1513: SPEC-010 SYNC-187 "Show TCGplayer prices" in the engine: on by default, stored as `users/{uid}.showPrices`
 * (an update of that one field), read with the account check into the sync log, applied at once, pushed later when
 * made offline, cleared with the log on sign-out. SPEC-021 AC 19.
 */
import { FakeFirestore } from './testing/fakes';
import { Device, T0 } from './testing/device';

async function signIn(d: Device, uid = 'uA'): Promise<void> {
  d.auth.nextSignIn = uid;
  await d.engine.signIn('google');
  await d.settle();
}

describe('SyncEngine SYNC-187 Show TCGplayer prices (H-1513)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
    db.serverTime = T0;
  });

  it('SYNC-187 (a), (b) / SPEC-010 AC 132 / PRICE-080 / AC 19: a new account has the switch on and no showPrices field', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    expect(laptop.engine.showPrices()).toBe(true);
    expect('showPrices' in db.get('users/uA')).toBe(false);
  });

  it('SYNC-187 (b), (d) / SPEC-010 AC 132 / AC 19: turning it off applies at once and writes showPrices false with an update (createdAt kept)', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.engine.setShowPrices(false);
    expect(laptop.engine.showPrices()).toBe(false);
    expect(laptop.remote.showPricesCalls).toEqual([false]);
    const doc = db.get('users/uA');
    expect(doc.showPrices).toBe(false);
    expect(doc.createdAt).toBe(T0);
    expect((await laptop.log()).showPrices).toBe(false);
    expect((await laptop.log()).showPricesPending).toBeUndefined();
  });

  it('SYNC-187 (c), (d) / SPEC-010 AC 132 / AC 19: a second device reads it with the account check; a reload has it at once, also offline', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.engine.setShowPrices(false);
    const phone = new Device(db);
    await signIn(phone);
    expect(phone.engine.showPrices()).toBe(false);
    const offline = phone.reload();
    offline.remote.offline = true;
    offline.auth.uid = 'uA';
    expect(offline.stores.log.peek()?.showPrices).toBe(false); // readable at the first frame
  });

  it('SYNC-187 (e): offline the switch still works; the change is written at the next sync', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    laptop.online = false;
    laptop.remote.offline = true;
    await laptop.engine.setShowPrices(false);
    expect(laptop.engine.showPrices()).toBe(false);
    expect('showPrices' in db.get('users/uA')).toBe(false);
    expect((await laptop.log()).showPricesPending).toBe(true);
    laptop.online = true;
    laptop.remote.offline = false;
    await laptop.engine.syncNow();
    await laptop.settle();
    expect(db.get('users/uA').showPrices).toBe(false);
    expect((await laptop.log()).showPricesPending).toBeUndefined();
  });

  it('SYNC-187 (c): a change not written yet is not overwritten by the account read; on again clears the field to true', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    laptop.remote.offline = true;
    laptop.online = false;
    await laptop.engine.setShowPrices(false);
    laptop.remote.offline = false;
    laptop.online = true;
    await laptop.engine.syncNow();
    await laptop.settle();
    expect(laptop.engine.showPrices()).toBe(false);
    await laptop.engine.setShowPrices(true);
    expect(db.get('users/uA').showPrices).toBe(true);
    expect(laptop.engine.showPrices()).toBe(true);
  });

  it('SYNC-187 (c) / SYNC-091: sign-out clears the cached switch with the log (signed out, prices show, PRICE-082)', async () => {
    const laptop = new Device(db);
    await signIn(laptop);
    await laptop.engine.setShowPrices(false);
    await laptop.engine.signOut();
    await laptop.settle();
    expect(laptop.stores.log.peek()?.showPrices).toBeUndefined();
    expect(laptop.engine.showPrices()).toBe(true);
  });
});
