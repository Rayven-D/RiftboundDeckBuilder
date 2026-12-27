/** SPEC-018 FRND-077 / AC 42 (H-1883): which friend views the tiles load, how many at once, and how often. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { FRIEND_VIEW_MAX_AGE_MS, type FriendView } from '../../shared/friends/friend-view';
import type { FriendViewResult } from '../../shared/friends/friends';
import { FriendTileLoads } from './friend-tile-loads';
import { FriendViews } from './friend-view.service';
import { FriendsService } from './friends.service';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, settle } from './testing/fake-friends';

@Component({ selector: 'app-test-blank', template: '' })
class Blank {}

const viewOf = (uid: string): FriendView => ({
  uid,
  username: uid,
  collection: {},
  folders: [],
  decks: [],
  wishlist: [],
  partial: false,
  asOf: '2026-12-25T00:00:00.000Z',
});
const uids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `f${String(from + i).padStart(2, '0')}`);

/** 30 friends f01 to f30; each `getFriendView` call waits until the test answers it. */
async function setup() {
  const remote = new FakeFriendsRemote();
  const calls: string[] = [];
  const waiting = new Map<string, (r: FriendViewResult) => void>();
  remote.friendView = (uid) => {
    calls.push(uid);
    return new Promise((resolve) => waiting.set(uid, resolve));
  };
  const sync = fakeSync(remote);
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: Blank }]), ...provideFakeFriends(sync)] });
  const flush = async () => {
    TestBed.tick();
    await settle();
  };
  const friends = TestBed.inject(FriendsService);
  friends.watchList();
  await flush();
  remote.emitFriends(uids(1, 30).map((uid) => ({ uid, username: uid })));
  const loads = TestBed.inject(FriendTileLoads);
  await flush();
  const answer = async (uid: string, ok = true) => {
    const resolve = waiting.get(uid)!;
    waiting.delete(uid);
    resolve(ok ? { ok: true, view: viewOf(uid) } : { ok: false, code: 'internal' });
    await flush();
  };
  const near = async (list: string[], on = true) => {
    for (const uid of list) loads.setNear(uid, on);
    await flush();
  };
  return { remote, calls, waiting, sync, flush, answer, near, views: TestBed.inject(FriendViews), router: TestBed.inject(Router) };
}

describe('SPEC-018 FRND-077 loading the friend tiles (H-1883)', () => {
  it('FRND-077 (a) / AC 42 only friends whose tile is near the screen are loaded; one that left before its turn is not', async () => {
    const t = await setup();
    expect(t.calls).toEqual([]);
    await t.near(uids(1, 5));
    await t.near(['f04'], false); // scrolled away while waiting for a free call
    for (const uid of ['f01', 'f02', 'f03', 'f05']) await t.answer(uid);
    expect(t.calls).toEqual(['f01', 'f02', 'f03', 'f05']);
    await t.near(['f04']); // scrolled back
    expect(t.calls).toEqual(['f01', 'f02', 'f03', 'f05', 'f04']);
  });

  it('FRND-077 (b) / AC 42 never more than 3 calls at once, in list order whatever order the tiles report', async () => {
    const t = await setup();
    await t.near(uids(1, 3));
    await t.near(['f09', 'f05', 'f07']);
    expect(t.calls).toEqual(['f01', 'f02', 'f03']);
    await t.answer('f02');
    expect(t.calls).toEqual(['f01', 'f02', 'f03', 'f05']);
    expect(t.waiting.size).toBe(3);
    await t.answer('f01', false); // a failure frees its place too
    await t.answer('f03');
    expect(t.calls.slice(4)).toEqual(['f07', 'f09']);
    expect(t.waiting.size).toBe(3);
  });

  it('FRND-077 (c), FRND-068 a view already held is used with no call, even when it is older than 10 minutes', async () => {
    const t = await setup();
    void t.views.open('f01'); // the friend's page
    await t.flush();
    await t.answer('f01');
    const at = Date.now();
    t.views.now = () => at + FRIEND_VIEW_MAX_AGE_MS * 6;
    await t.near(['f01', 'f02']);
    expect(t.calls).toEqual(['f01', 'f02']);
    expect(t.views.state('f01')().view?.uid).toBe('f01');
  });

  it('FRND-077 (d) / AC 42 one try per visit: scrolled away and back, and to the Trades tab and back, no second call; after leaving the friends pages, one', async () => {
    const t = await setup();
    await t.router.navigateByUrl('/friends');
    await t.near(['f01', 'f02']);
    await t.answer('f01', false);
    await t.answer('f02');
    await t.near(['f01', 'f02'], false);
    await t.near(['f01', 'f02']);
    await t.router.navigateByUrl('/friends/trades?with=f01');
    await t.near(['f01', 'f02'], false);
    await t.router.navigateByUrl('/friends');
    await t.near(['f01', 'f02']);
    expect(t.calls).toEqual(['f01', 'f02']);
    await t.near(['f01', 'f02'], false);
    await t.router.navigateByUrl('/friends/f02/collection');
    await t.router.navigateByUrl('/friends');
    await t.near(['f01', 'f02']);
    expect(t.calls).toEqual(['f01', 'f02', 'f01']); // f02's view is held
  });

  it('FRND-077 (d) offline: no call, and none when the device is back online in the same visit', async () => {
    const t = await setup();
    t.sync.online.set(false);
    await t.near(['f01']);
    t.sync.online.set(true);
    await t.near(['f01'], false);
    await t.near(['f01']);
    expect(t.calls).toEqual([]);
    expect(t.views.state('f01')()).toEqual({ view: null, loading: false, error: null });
  });

  it('FRND-077 (d) another account starts a new visit', async () => {
    const t = await setup();
    await t.near(['f01']);
    await t.answer('f01', false);
    t.sync.uid.set('uZ');
    await t.flush();
    t.remote.emitFriends([{ uid: 'f01', username: 'f01' }]);
    await t.near(['f01']);
    expect(t.calls).toEqual(['f01', 'f01']);
  });

  it('FRND-077 (e) a tile’s failure is not the page’s: no error is kept, and the friend’s page calls again', async () => {
    const t = await setup();
    await t.near(['f01']);
    await t.answer('f01', false);
    expect(t.views.state('f01')().error).toBeNull();
    void t.views.open('f01');
    await t.flush();
    expect(t.calls).toEqual(['f01', 'f01']);
    await t.answer('f01', false);
    expect(t.views.state('f01')().error).toBe('failed'); // its own failure shows
  });

  it('FRND-077 (e), FRND-068 the page opened while the tile’s call runs: it shares a good answer, and calls again after a failure', async () => {
    const t = await setup();
    await t.near(['f01', 'f02']);
    void t.views.open('f01');
    void t.views.open('f02');
    await t.answer('f01');
    expect(t.views.state('f01')().view?.uid).toBe('f01');
    await t.answer('f02', false);
    expect(t.views.state('f02')()).toMatchObject({ loading: true, error: null });
    expect(t.calls).toEqual(['f01', 'f02', 'f02']);
    await t.answer('f02');
    expect(t.views.state('f02')().view?.uid).toBe('f02');
  });

  it('FRND-023 (H-939) a friend removed while their tile loads: the late answer is not kept', async () => {
    const t = await setup();
    await t.near(['f01']);
    t.remote.emitFriends([{ uid: 'f02', username: 'f02' }]);
    await t.answer('f01');
    expect(t.views.state('f01')().view).toBeNull();
  });
});
