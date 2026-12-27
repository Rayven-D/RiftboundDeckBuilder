import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FriendsBadge } from './friends-badge';
import { FriendViews } from './friend-view.service';
import { FriendsService } from './friends.service';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, settle } from './testing/fake-friends';

describe('FriendsService (SPEC-018, H-832)', () => {
  let remote: FakeFriendsRemote;
  let notices: string[];

  function setup(opts: { username?: string | null; uid?: string | null; gateOpen?: boolean } = {}) {
    remote = new FakeFriendsRemote();
    notices = [];
    const sync = fakeSync(remote, opts);
    const gate = signal(opts.gateOpen ?? true);
    TestBed.configureTestingModule({ providers: provideFakeFriends(sync, gate) });
    const snack = TestBed.inject(MatSnackBar);
    vi.spyOn(snack, 'open').mockImplementation((m: string) => {
      notices.push(m);
      return { onAction: () => ({ subscribe: () => undefined }) } as never;
    });
    const service = TestBed.inject(FriendsService);
    return { service, sync, gate, badge: TestBed.inject(FriendsBadge) };
  }

  it('FRND-015 with the gate open and a username, two request listeners run for the uid', async () => {
    const { service } = setup();
    TestBed.tick();
    await settle();
    expect(remote.incoming.map((l) => l.uid)).toEqual(['uA']);
    expect(remote.outgoing.map((l) => l.uid)).toEqual(['uA']);
    remote.emitIncoming([
      { uid: 'uB', name: 'Zoë', createdAt: 1 },
      { uid: 'uC', name: 'Kai', createdAt: 2 },
    ]);
    remote.emitOutgoing([]);
    expect(service.incoming().map((r) => r.name)).toEqual(['Kai', 'Zoë']);
    expect(service.requestsLoaded()).toBe(true);
  });

  it('FRND-004 / AC 6 without a username no listener runs and the badge is not shown', async () => {
    const { badge } = setup({ username: null });
    TestBed.tick();
    await settle();
    expect(remote.incoming.length).toBe(0);
    expect(remote.outgoing.length).toBe(0);
    expect(badge.active()).toBe(false);
  });

  it('FRND-003 (d) / AC 7 the badge counts incoming requests plus trades awaiting me; outgoing never counts', async () => {
    const { badge } = setup();
    TestBed.tick();
    await settle();
    remote.emitIncoming([
      { uid: 'uB', name: 'Zoë', createdAt: 1 },
      { uid: 'uC', name: 'Kai', createdAt: 2 },
    ]);
    remote.emitOutgoing([{ uid: 'uD', name: 'Dee', createdAt: 3 }]);
    badge.trades.set(1); // SPEC-019 (H-834) sets this
    expect(badge.count()).toBe(3);
    remote.emitIncoming([{ uid: 'uC', name: 'Kai', createdAt: 2 }]);
    expect(badge.count()).toBe(2);
  });

  it('FRND-003 (d) / FRND-015 the listeners stop and the badge clears when the gate closes (sign-out)', async () => {
    const { gate, badge } = setup();
    TestBed.tick();
    await settle();
    remote.emitIncoming([{ uid: 'uB', name: 'Zoë', createdAt: 1 }]);
    expect(badge.count()).toBe(1);
    gate.set(false);
    TestBed.tick();
    expect(remote.incoming.length).toBe(0);
    expect(badge.count()).toBe(0);
  });

  it('FRND-021 the friends-list listener runs only while a page watches it', async () => {
    const { service } = setup();
    TestBed.tick();
    await settle();
    expect(remote.friendLists.length).toBe(0);
    const release = service.watchList();
    TestBed.tick();
    await settle();
    expect(remote.friendLists.length).toBe(1);
    remote.emitFriends([
      { uid: 'uB', username: 'Zoë' },
      { uid: 'uC', username: 'ana' },
    ]);
    expect(service.friends().map((f) => f.username)).toEqual(['ana', 'Zoë']);
    release();
    TestBed.tick();
    expect(remote.friendLists.length).toBe(0);
  });

  it('FRND-015 / FRND-021 (a) (H-1882) empty answers from the cache are ignored: nothing counts as loaded; rows from the cache show and count on the badge', async () => {
    const { service, badge } = setup();
    service.watchList();
    TestBed.tick();
    await settle();
    remote.emitIncoming([], false);
    remote.emitOutgoing([], false);
    remote.emitFriends([], false);
    expect([service.requestsLoaded(), service.listLoaded(), service.listAnswered()]).toEqual([false, false, false]);
    remote.emitIncoming([{ uid: 'uB', name: 'Zoë', createdAt: 1 }], false);
    remote.emitFriends([{ uid: 'uC', username: 'Kai' }], false);
    expect(badge.count()).toBe(1);
    expect(service.friends().map((f) => f.username)).toEqual(['Kai']);
    expect([service.listLoaded(), service.listAnswered()]).toEqual([true, false]);
    remote.emitFriends([]);
    expect([service.friends().length, service.listAnswered()]).toEqual([0, true]);
  });

  it('FRND-021 (d) / FRND-074 (c) (H-1882) Try again starts new listeners once, keeps the rows and the failure until the server answers', async () => {
    const { service } = setup();
    service.watchList();
    TestBed.tick();
    await settle();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uC', username: 'Kai' }], false);
    remote.friendLists[0].error();
    expect(service.loadFailed()).toBe(true);
    const old = remote.friendLists[0];
    service.retry();
    TestBed.tick();
    await settle();
    expect(remote.friendLists).toHaveLength(1);
    expect(remote.friendLists[0]).not.toBe(old);
    expect(service.loadFailed()).toBe(true);
    expect(service.friends()).toHaveLength(1);
    const running = remote.friendLists[0];
    service.retry(); // a second press while it runs does nothing
    TestBed.tick();
    await settle();
    expect(remote.friendLists[0]).toBe(running);
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uC', username: 'Kai' }]);
    expect(service.loadFailed()).toBe(false);
  });

  it('FRND-010 / FRND-012 send shows "Request sent to {name}." or the crossed-request notice', async () => {
    const { service } = setup();
    remote.reply = () => ({ ok: true, name: 'Zoë' });
    expect((await service.send('zoë')).ok).toBe(true);
    expect(notices).toEqual(['Request sent to Zoë.']);
    remote.reply = () => ({ ok: true, name: 'Kai', friendsNow: true });
    await service.send('kai');
    expect(notices[1]).toBe("Kai already asked: you're friends.");
  });

  it('FRND-010 a refusal is returned to the dialog and shows no notice', async () => {
    const { service } = setup();
    remote.reply = () => ({ ok: false, code: 'not-found', reason: 'no-such-user' });
    const r = await service.send('zoe');
    expect(r.ok).toBe(false);
    expect(notices).toEqual([]);
  });

  it('FRND-013 accept: "You\'re now friends with {name}."; decline and cancel: no notice', async () => {
    const { service } = setup();
    remote.reply = () => ({ ok: true, name: 'RJ Smith' });
    expect(await service.accept({ uid: 'uA', name: 'RJ Smith', createdAt: 1 })).toBe('ok');
    expect(notices).toEqual(["You're now friends with RJ Smith."]);
    expect(await service.decline({ uid: 'uC', name: 'Kai', createdAt: 1 })).toBe('ok');
    expect(await service.cancel({ uid: 'uC', name: 'Kai', createdAt: 1 })).toBe('ok');
    expect(notices.length).toBe(1);
    expect(remote.calls.map((c) => c.name)).toEqual(['accept', 'decline', 'cancel']);
  });

  it('FRND-013 / AC 5 a request already gone: "This request is no longer there."', async () => {
    const { service } = setup();
    remote.reply = () => ({ ok: false, code: 'not-found', reason: 'no-request' });
    expect(await service.accept({ uid: 'uC', name: 'Kai', createdAt: 1 })).toBe('gone');
    expect(notices).toEqual(['This request is no longer there.']);
  });

  it('FRND-022 remove: "{name} was removed from your friends."', async () => {
    const { service } = setup();
    expect(await service.remove({ uid: 'uB', username: 'Zoë' })).toBe('ok');
    expect(notices).toEqual(['Zoë was removed from your friends.']);
    expect(remote.calls).toEqual([{ name: 'remove', arg: 'uB' }]);
  });

  describe('H-939 FRND-023 / FRND-091: the friends list losing an edge drops that friend’s cached view', () => {
    /** The list listener running, with views of Zoë (uB) and Kai (uC) cached. */
    async function withViews() {
      const ctx = setup();
      const views = TestBed.inject(FriendViews);
      remote.viewReply = (uid) => ({ ok: true, view: { username: uid === 'uB' ? 'Zoë' : 'Kai' } as never });
      ctx.service.watchList();
      TestBed.tick();
      await settle();
      remote.emitFriends([
        { uid: 'uB', username: 'Zoë' },
        { uid: 'uC', username: 'Kai' },
      ]);
      await views.open('uB');
      await views.open('uC');
      return { ...ctx, views, calls: () => remote.calls.filter((c) => c.name === 'friendView').map((c) => c.arg) };
    }

    it('FRND-023 removal by the other side: the edge goes, the view is dropped, the next open calls getFriendView and gets FRND-067 (b)', async () => {
      const { views, calls } = await withViews();
      expect(views.state('uB')().view).not.toBeNull();
      remote.emitFriends([{ uid: 'uC', username: 'Kai' }]); // Zoë removed me
      expect(views.state('uB')()).toEqual({ view: null, loading: false, error: null });
      expect(views.state('uC')().view).not.toBeNull(); // Kai is still a friend: kept
      remote.viewReply = () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' });
      await views.open('uB');
      expect(calls()).toEqual(['uB', 'uC', 'uB']);
      expect(views.state('uB')()).toEqual({ view: null, loading: false, error: 'not-friends' });
      await views.open('uC'); // still cached: no call
      expect(calls()).toEqual(['uB', 'uC', 'uB']);
    });

    it('FRND-091 deletion: every edge of the deleted friend is gone from the list; the cached view is never shown again', async () => {
      const { views } = await withViews();
      remote.emitFriends([]);
      expect(views.state('uB')().view).toBeNull();
      expect(views.state('uC')().view).toBeNull();
    });

    it('FRND-023 a loss while no listener ran: the first list after the listener starts again drops the view', async () => {
      const { service, views } = await withViews();
      service.retry(); // the list listener restarts (as when a friend page opens later)
      TestBed.tick();
      await settle();
      expect(views.state('uB')().view).not.toBeNull();
      remote.emitFriends([{ uid: 'uC', username: 'Kai' }]);
      expect(views.state('uB')().view).toBeNull();
    });

    it('FRND-023 a getFriendView answer that was on its way when the edge went is not kept', async () => {
      const { views } = await withViews();
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      const answer = remote.friendView.bind(remote);
      remote.friendView = async (u: string) => {
        const r = await answer(u);
        await held;
        return r;
      };
      const refresh = views.open('uB', true);
      await settle();
      expect(views.state('uB')().loading).toBe(true);
      remote.emitFriends([{ uid: 'uC', username: 'Kai' }]); // the edge goes while the call runs
      release();
      await refresh;
      expect(views.state('uB')()).toEqual({ view: null, loading: false, error: null });
    });
  });

  it('SYNC-081 offline: row actions make no call', async () => {
    const { service, sync } = setup();
    sync.online.set(false);
    expect(await service.remove({ uid: 'uB', username: 'Zoë' })).toBe('offline');
    expect(remote.calls).toEqual([]);
  });
});
