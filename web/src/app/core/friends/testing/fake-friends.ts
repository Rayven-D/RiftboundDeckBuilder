import { signal } from '@angular/core';
import type { Provider } from '@angular/core';
import type {
  FriendCallResult,
  FriendRequestRow,
  FriendRow,
  FriendsRemote,
  FriendViewResult,
  ListenerNext,
  Unsubscribe,
} from '../../../shared/friends/friends';
import { SignInGate } from '../../sync/sign-in-gate';
import { SyncService } from '../../sync/sync.service';
import { FakeProfileCardsRemote } from './fake-profile-cards';

interface Listener<T> {
  uid: string;
  next: ListenerNext<T>;
  error: () => void;
}

/** H-832 tests: an in-memory `FriendsRemote`. Push rows with `emit*` (the server's answer; `fromServer` false
 * for one from the local cache, H-1882); calls are recorded and answered by `reply`. */
export class FakeFriendsRemote implements FriendsRemote {
  readonly incoming: Listener<FriendRequestRow>[] = [];
  readonly outgoing: Listener<FriendRequestRow>[] = [];
  readonly friendLists: Listener<FriendRow>[] = [];
  readonly calls: { name: string; arg: string }[] = [];
  reply: (name: string, arg: string) => FriendCallResult = () => ({ ok: true });

  private add<T>(list: Listener<T>[], l: Listener<T>): Unsubscribe {
    list.push(l);
    return () => {
      const i = list.indexOf(l);
      if (i >= 0) list.splice(i, 1);
    };
  }

  watchIncoming(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe {
    return this.add(this.incoming, { uid, next, error });
  }
  watchOutgoing(uid: string, next: ListenerNext<FriendRequestRow>, error: () => void): Unsubscribe {
    return this.add(this.outgoing, { uid, next, error });
  }
  watchFriends(uid: string, next: ListenerNext<FriendRow>, error: () => void): Unsubscribe {
    return this.add(this.friendLists, { uid, next, error });
  }

  emitIncoming(rows: FriendRequestRow[], fromServer = true): void {
    for (const l of this.incoming) l.next(rows, fromServer);
  }
  emitOutgoing(rows: FriendRequestRow[], fromServer = true): void {
    for (const l of this.outgoing) l.next(rows, fromServer);
  }
  emitFriends(rows: FriendRow[], fromServer = true): void {
    for (const l of this.friendLists) l.next(rows, fromServer);
  }

  private async call(name: string, arg: string): Promise<FriendCallResult> {
    this.calls.push({ name, arg });
    return this.reply(name, arg);
  }
  send(username: string) {
    return this.call('send', username);
  }
  accept(fromUid: string) {
    return this.call('accept', fromUid);
  }
  decline(fromUid: string) {
    return this.call('decline', fromUid);
  }
  cancel(toUid: string) {
    return this.call('cancel', toUid);
  }
  remove(friendUid: string) {
    return this.call('remove', friendUid);
  }
  /** H-860: answered by `viewReply` (recorded in `calls` as 'friendView'). */
  viewReply: (friendUid: string) => FriendViewResult = () => ({ ok: false, code: 'unknown' });
  async friendView(friendUid: string): Promise<FriendViewResult> {
    this.calls.push({ name: 'friendView', arg: friendUid });
    return this.viewReply(friendUid);
  }
}

/** The parts of `SyncService` the friends side reads, as plain signals. */
export function fakeSync(
  remote: FakeFriendsRemote,
  opts: { username?: string | null; uid?: string | null; profileCards?: FakeProfileCardsRemote } = {},
) {
  const profileCards = opts.profileCards ?? new FakeProfileCardsRemote();
  return {
    username: signal<string | null>(opts.username === undefined ? 'RJ Smith' : opts.username),
    uid: signal<string | null>(opts.uid === undefined ? 'uA' : opts.uid),
    online: signal(true),
    accountReady: signal(true),
    friendsRemote: async () => remote,
    /** H-1892: no saved cards unless the test passes its own `profileCards`. */
    profileCardsRemote: async () => profileCards,
    openAddUsername: async () => undefined,
    // SYNC-187 / PRICE-080 (H-1513): signed in, prices on; no price document (PRICE-101: prices stay off, no read error).
    signedIn: signal(true),
    showPrices: signal(true),
    readPriceDoc: async (): Promise<unknown> => null,
  };
}

export type FakeSync = ReturnType<typeof fakeSync>;

/** Providers: the fake sync side and a gate whose `open` the test controls. */
export function provideFakeFriends(sync: FakeSync, gateOpen = signal(true)): Provider[] {
  return [
    { provide: SyncService, useValue: sync },
    { provide: SignInGate, useValue: { open: gateOpen, state: signal('open') } },
  ];
}

/** Lets the listener start (`friendsRemote()` resolves) and effects run. */
export const settle = () => new Promise((r) => setTimeout(r));
