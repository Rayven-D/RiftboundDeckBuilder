/** SPEC-018 FRND-078 (d), FRND-081, FRND-082, FRND-084; SPEC-010 SYNC-192 (H-1892): the user's own displayed cards. */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ProfileCard } from '../../shared/friends/profile-cards';
import { RemoteError } from '../../shared/sync/sync-types';
import { ProfileCards } from './profile-cards.service';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, settle } from './testing/fake-friends';
import { FakeProfileCardsRemote } from './testing/fake-profile-cards';

const GUST: ProfileCard = { cardKey: 'gust', printingId: 'OGN-020' };
const ARC: ProfileCard = { cardKey: 'ion arc', printingId: 'OGN-012' };

describe('ProfileCards (SPEC-018 FRND-084, SPEC-010 SYNC-192)', () => {
  let remote: FakeProfileCardsRemote;

  function setup(opts: { username?: string | null; gateOpen?: boolean; online?: boolean } = {}) {
    const sync = fakeSync(new FakeFriendsRemote(), { username: opts.username, profileCards: remote });
    sync.online.set(opts.online ?? true);
    const gate = signal(opts.gateOpen ?? true);
    TestBed.configureTestingModule({ providers: provideFakeFriends(sync, gate) });
    return { svc: TestBed.inject(ProfileCards), sync, gate };
  }
  const flush = async () => {
    TestBed.tick();
    await settle();
    TestBed.tick();
  };
  /** A promise the test settles. */
  const later = () => {
    let done!: () => void;
    let fail!: (e: unknown) => void;
    const promise = new Promise<void>((res, rej) => {
      done = res;
      fail = rej;
    });
    return { promise, done, fail };
  };

  beforeEach(() => {
    remote = new FakeProfileCardsRemote().seed('uA', [GUST, ARC]);
  });

  it('SYNC-192 (f) nothing is read before a visit; one read per visit; the next visit reads again', async () => {
    const { svc } = setup();
    await flush();
    expect(remote.reads).toEqual([]);
    expect(svc.status()).toBe('idle');
    const end = svc.visit();
    await flush();
    expect(remote.reads).toEqual(['uA']);
    expect(svc.status()).toBe('ready');
    expect(svc.cards()).toEqual([GUST, ARC]);
    // A tab change: the old page goes and the new one comes in the same step.
    end();
    const endSecond = svc.visit();
    await flush();
    expect(remote.reads).toHaveLength(1);
    endSecond();
    endSecond(); // ending twice counts once
    await flush();
    expect(svc.status()).toBe('idle');
    expect(svc.cards()).toEqual([]);
    svc.visit();
    await flush();
    expect(remote.reads).toHaveLength(2);
  });

  it('FRND-078 (b) / SYNC-009 no username or a closed gate: no read', async () => {
    const { svc, sync, gate } = setup({ username: null });
    svc.visit();
    await flush();
    gate.set(false);
    sync.username.set('RJ Smith');
    await flush();
    expect(remote.reads).toEqual([]);
    gate.set(true);
    await flush();
    expect(remote.reads).toEqual(['uA']);
  });

  it('FRND-082 no document means no picks', async () => {
    remote.docs.clear();
    const { svc } = setup();
    svc.visit();
    await flush();
    expect(svc.status()).toBe('ready');
    expect(svc.cards()).toEqual([]);
  });

  it('FRND-082 (a) / FRND-078 (d) while the read is slow the status is loading, the menu entry stays and a save writes nothing', async () => {
    const slow = later();
    remote.onRead = () => slow.promise;
    const { svc } = setup();
    svc.visit();
    await flush();
    expect(svc.status()).toBe('loading');
    expect(svc.menuShown()).toBe(true);
    expect(await svc.save([GUST])).toBe('failed');
    expect(remote.writes).toEqual([]);
    slow.done();
    await flush();
    expect(svc.status()).toBe('ready');
  });

  it('FRND-082 (e) / AC 43 permission denied, and only that, takes the menu entry away, until the next visit', async () => {
    remote.onRead = async () => {
      throw new RemoteError('permission-denied');
    };
    const { svc, sync } = setup();
    const end = svc.visit();
    await flush();
    expect(svc.status()).toBe('refused');
    expect(svc.menuShown()).toBe(false);
    svc.retry();
    sync.online.set(false);
    await flush();
    sync.online.set(true);
    await flush();
    expect(remote.reads).toHaveLength(1);
    expect(svc.menuShown()).toBe(false);
    end();
    await flush();
    remote.onRead = async () => undefined;
    svc.visit();
    await flush();
    expect(svc.status()).toBe('ready');
    expect(svc.menuShown()).toBe(true);
  });

  for (const code of ['unconfirmed', 'offline', 'unauthenticated', 'quota', 'unknown'] as const) {
    it(`FRND-082 (b) / AC 43 a read that fails with ${code}: failed, the menu entry stays, no read by itself; Try again reads once`, async () => {
      remote.onRead = async () => {
        throw new RemoteError(code);
      };
      const { svc } = setup();
      svc.visit();
      await flush();
      await flush();
      expect(svc.status()).toBe('failed');
      expect(svc.menuShown()).toBe(true);
      expect(remote.reads).toHaveLength(1);
      expect(await svc.save([GUST])).toBe('failed');
      expect(remote.writes).toEqual([]);

      const slow = later();
      remote.onRead = () => slow.promise;
      svc.retry();
      svc.retry(); // a double press
      expect(svc.status()).toBe('failed');
      expect(svc.retrying()).toBe(true);
      slow.done();
      await flush();
      expect(remote.reads).toHaveLength(2);
      expect(svc.status()).toBe('ready');
      expect(svc.retrying()).toBe(false);
      expect(svc.cards()).toEqual([GUST, ARC]);
    });
  }

  it('FRND-082 (d) offline with the cards unknown: no read, and they load by themselves when back online', async () => {
    const { svc, sync } = setup({ online: false });
    svc.visit();
    await flush();
    expect(svc.status()).toBe('offline');
    expect(svc.menuShown()).toBe(true);
    expect(remote.reads).toEqual([]);
    sync.online.set(true);
    await flush();
    expect(svc.status()).toBe('ready');
    expect(remote.reads).toHaveLength(1);
  });

  it('FRND-082 (d) the network goes while reading, or after a failed read: offline, then read again when back', async () => {
    const slow = later();
    remote.onRead = () => slow.promise;
    const { svc, sync } = setup();
    svc.visit();
    await flush();
    sync.online.set(false);
    slow.fail(new RemoteError('offline'));
    await flush();
    expect(svc.status()).toBe('offline');
    remote.onRead = async () => {
      throw new RemoteError('unknown');
    };
    sync.online.set(true);
    await flush();
    expect(svc.status()).toBe('failed');
    sync.online.set(false);
    await flush();
    expect(svc.status()).toBe('offline');
    remote.onRead = async () => undefined;
    sync.online.set(true);
    await flush();
    expect(svc.status()).toBe('ready');
    expect(remote.reads).toHaveLength(3);
  });

  it('FRND-082 (c) offline with the cards known: they stay, a save says offline and writes nothing; back online it works without a new read', async () => {
    const { svc, sync } = setup();
    svc.visit();
    await flush();
    sync.online.set(false);
    await flush();
    expect(svc.status()).toBe('ready');
    expect(svc.cards()).toEqual([GUST, ARC]);
    expect(await svc.save([ARC])).toBe('offline');
    expect(remote.writes).toEqual([]);
    sync.online.set(true);
    await flush();
    expect(await svc.save([ARC])).toBe('ok');
    expect(remote.reads).toHaveLength(1);
  });

  it('FRND-081 (b) / AC 44 Save writes the cards in order, only their two ids, and they are then the saved ones; an empty save removes all', async () => {
    const { svc } = setup();
    svc.visit();
    await flush();
    expect(await svc.save([{ ...ARC, name: 'Ion Arc' } as ProfileCard, GUST])).toBe('ok');
    expect(remote.writes).toEqual([{ uid: 'uA', cards: [ARC, GUST] }]);
    expect(svc.cards()).toEqual([ARC, GUST]);
    expect(await svc.save([])).toBe('ok');
    expect(svc.cards()).toEqual([]);
    expect(svc.status()).toBe('ready');
  });

  it('FRND-081 (b) while a save runs saving is true and a second press writes nothing', async () => {
    const slow = later();
    remote.onWrite = () => slow.promise;
    const { svc } = setup();
    svc.visit();
    await flush();
    const first = svc.save([GUST]);
    expect(svc.saving()).toBe(true);
    expect(await svc.save([ARC])).toBe('failed');
    slow.done();
    expect(await first).toBe('ok');
    expect(svc.saving()).toBe(false);
    expect(remote.writes).toHaveLength(1);
  });

  for (const code of ['permission-denied', 'unconfirmed', 'unknown'] as const) {
    it(`FRND-081 (d) / FRND-082 (e) a save that fails with ${code}: failed, the saved cards and the menu entry stay, and saving again works`, async () => {
      remote.onWrite = async () => {
        throw new RemoteError(code);
      };
      const { svc } = setup();
      svc.visit();
      await flush();
      expect(await svc.save([ARC])).toBe('failed');
      expect(svc.cards()).toEqual([GUST, ARC]);
      expect(svc.status()).toBe('ready');
      expect(svc.menuShown()).toBe(true);
      expect(svc.saving()).toBe(false);
      remote.onWrite = async () => undefined;
      expect(await svc.save([ARC])).toBe('ok');
    });
  }

  it('SYNC-192 an account change clears the cards at once and reads the new account; a late answer for the old one is dropped', async () => {
    const { svc, sync } = setup();
    svc.visit();
    await flush();
    remote.seed('uB', [ARC]);
    const slow = later();
    remote.onRead = () => slow.promise;
    sync.uid.set('uB');
    expect(svc.cards()).toEqual([]); // before any effect has run
    expect(svc.status()).toBe('idle');
    await flush();
    expect(remote.reads).toEqual(['uA', 'uB']);
    sync.uid.set(null);
    await flush();
    slow.done();
    await flush();
    expect(svc.status()).toBe('idle');
    expect(svc.cards()).toEqual([]);
  });

  it('SYNC-192 a save still running when the account changes does not touch the new account', async () => {
    const slow = later();
    const { svc, sync } = setup();
    svc.visit();
    await flush();
    remote.seed('uB', [ARC]);
    remote.onWrite = () => slow.promise;
    const save = svc.save([GUST]);
    sync.uid.set('uB');
    await flush();
    expect(svc.saving()).toBe(false);
    slow.done();
    await save;
    expect(remote.writes.map((w) => w.uid)).toEqual(['uA']);
    expect(svc.cards()).toEqual([ARC]);
  });

  it('FRND-084 (c) a document of a newer schema is failed, not empty, so a save can not replace it', async () => {
    remote.docs.set('uA', { schemaVersion: 2, cards: [GUST] });
    const { svc } = setup();
    svc.visit();
    await flush();
    expect(svc.status()).toBe('failed');
    expect(await svc.save([])).toBe('failed');
    expect(remote.writes).toEqual([]);
  });
});
