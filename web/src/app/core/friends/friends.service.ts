import { Injectable, Injector, computed, effect, inject, signal } from '@angular/core';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { noticeOptions, type NoticeKind } from '../../shared/sync/notice';
import {
  FRIENDS_TEXT,
  sortFriends,
  sortRequests,
  type FriendCallResult,
  type FriendRequestRow,
  type FriendRow,
  type FriendsRemote,
  type Unsubscribe,
} from '../../shared/friends/friends';
import { SignInGate } from '../sync/sign-in-gate';
import { SyncService } from '../sync/sync.service';
import { FriendsBadge } from './friends-badge';
import { FriendViews } from './friend-view.service';
import { ListenerState } from './listener-state';

/** The outcome of a row action, for the page's focus and inline error (brief §4.2). */
export type RowActionResult = 'ok' | 'gone' | 'offline' | 'failed';

/**
 * SPEC-018 (H-832): friend requests and the friends list in the browser. Started by the (deferred) account menu, so
 * it runs on every page for the badge (FRND-003) without being in the initial bundle.
 *
 * - FRND-015: while the gate is open and the user has a username, two listeners: incoming and outgoing requests.
 *   They stop on sign-out, on losing the username and when the gate closes; offline they keep the last state.
 * - FRND-021: the friends-list listener runs only while a page asks for it (`watchList`).
 * - H-1882: an empty answer from the local cache never counts as "none"; only the server's does (`ListenerState`).
 * - FRND-010…014, FRND-022: every change is a callable; the notices are the spec's.
 */
@Injectable({ providedIn: 'root' })
export class FriendsService {
  private readonly sync = inject(SyncService);
  private readonly gate = inject(SignInGate);
  private readonly badge = inject(FriendsBadge);
  private readonly notices = injectNotices();
  /** H-860 FRND-023: a removal drops the cached view of that friend (resolved lazily: only friend pages need it). */
  private readonly injector = inject(Injector);

  readonly incoming = signal<FriendRequestRow[]>([]);
  readonly outgoing = signal<FriendRequestRow[]>([]);
  readonly friends = signal<FriendRow[]>([]);
  private readonly incomingState = new ListenerState(this.sync.online);
  private readonly outgoingState = new ListenerState(this.sync.online);
  private readonly listState = new ListenerState(this.sync.online);
  /** Both request listeners have something to show (rows, or the server's answer). */
  readonly requestsLoaded = computed(() => this.incomingState.loaded() && this.outgoingState.loaded());
  /** The friends list has something to show (rows, or the server's answer). */
  readonly listLoaded = this.listState.loaded.asReadonly();
  /** H-1882: the server has answered for the friends list; an empty list means "none yet" only then. */
  readonly listAnswered = this.listState.answered.asReadonly();
  /** A listener failed or the server didn't answer in time (brief §9 "Couldn't load your friends."); Try again restarts them. */
  readonly loadFailed = computed(() => this.incomingState.failed() || this.outgoingState.failed() || this.listState.failed());
  /**
   * SPEC-019 / FRND-022 hook for H-834: the number of open trades with each friend (uid → count), for the Remove
   * friend dialog's extra line. Empty until trades exist.
   */
  readonly openTrades = signal<ReadonlyMap<string, number>>(new Map());

  /** FRND-004: Friends needs a username. */
  readonly hasUsername = computed(() => !!this.sync.username());
  /** FRND-015: the uid the listeners run for, or null (gate closed, no username, session not restored yet). */
  private readonly activeUid = computed(() =>
    this.gate.open() && this.hasUsername() ? this.sync.uid() : null,
  );
  /** Try again is running for at least one listener. */
  readonly retrying = computed(() => this.incomingState.retrying() || this.outgoingState.retrying() || this.listState.retrying());
  private readonly listUsers = signal(0);
  /** FRND-021: the uid the friends-list listener runs for: only while a page shows the list. */
  private readonly listUid = computed(() => (this.listUsers() > 0 ? this.activeUid() : null));
  private readonly retries = signal(0);

  constructor() {
    // The uid each listener last started for: the same one again is Try again, another one starts from nothing.
    let requestsFor: string | null = null;
    let listFor: string | null = null;
    effect((onCleanup) => {
      const uid = this.activeUid();
      this.retries();
      this.badge.active.set(!!uid);
      const again = uid === requestsFor;
      requestsFor = uid;
      if (!again) this.clearRequests();
      if (!uid) return;
      for (const s of [this.incomingState, this.outgoingState]) {
        if (again) s.restart();
        else s.start();
      }
      onCleanup(
        this.listen(
          (remote) => [
            remote.watchIncoming(
              uid,
              (rows, fromServer) => {
                if (!this.incomingState.accept(rows.length, fromServer)) return;
                this.incoming.set(sortRequests(rows));
                this.badge.requests.set(rows.length);
              },
              () => this.incomingState.fail(),
            ),
            remote.watchOutgoing(
              uid,
              (rows, fromServer) => {
                if (this.outgoingState.accept(rows.length, fromServer)) this.outgoing.set(sortRequests(rows));
              },
              () => this.outgoingState.fail(),
            ),
          ],
          () => {
            this.incomingState.fail();
            this.outgoingState.fail();
          },
        ),
      );
    });
    effect((onCleanup) => {
      const uid = this.listUid();
      this.retries();
      const again = uid === listFor;
      listFor = uid;
      if (!again) {
        this.friends.set([]);
        this.listState.stop();
      }
      if (!uid) return;
      if (again) this.listState.restart();
      else this.listState.start();
      onCleanup(
        this.listen(
          (remote) => [
            remote.watchFriends(
              uid,
              (rows, fromServer) => {
                if (!this.listState.accept(rows.length, fromServer)) return;
                this.friends.set(sortFriends(rows));
                // H-939 FRND-023 / FRND-091: an edge gone (either side's removal, a deletion) drops that friend's view.
                // Only the server's list says so: the cache can hold part of it (H-1882).
                if (fromServer) this.injector.get(FriendViews).keepOnly(new Set(rows.map((r) => r.uid)));
              },
              () => this.listState.fail(),
            ),
          ],
          () => this.listState.fail(),
        ),
      );
    });
  }

  /** FRND-021: keeps the friends-list listener running until the returned function is called. */
  watchList(): () => void {
    this.listUsers.update((n) => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.listUsers.update((n) => n - 1);
    };
  }

  /** Brief §9: Try again after a failed load restarts every listener; what already shows stays until they answer. */
  retry(): void {
    if (this.retrying()) return;
    this.retries.update((n) => n + 1);
  }

  /**
   * FRND-010…012: one `sendFriendRequest` call. The Add friend dialog shows a refusal under its field; on success
   * this shows the notice ("Request sent to {name}." or the crossed-request one) and returns the result.
   */
  async send(username: string): Promise<FriendCallResult> {
    const remote = await this.remote();
    if (!remote) return { ok: false, code: 'unknown' };
    const r = await remote.send(username);
    if (r.ok) {
      const name = r.name ?? username;
      this.notify(r.friendsNow ? FRIENDS_TEXT.crossed(name) : FRIENDS_TEXT.sent(name), 'success');
    }
    return r;
  }

  /** FRND-013: accept; notice "You're now friends with {name}.". */
  accept(row: FriendRequestRow): Promise<RowActionResult> {
    return this.rowAction((remote) => remote.accept(row.uid), (r) => FRIENDS_TEXT.accepted(r.name ?? row.name));
  }

  /** FRND-013: decline; the sender is not told. No notice for the one who acts (spec; brief §4.2 differs, OQ 15 (b)). */
  decline(row: FriendRequestRow): Promise<RowActionResult> {
    return this.rowAction((remote) => remote.decline(row.uid), null);
  }

  /** FRND-014: cancel an outgoing request; no notice (spec; brief §4.2 differs, OQ 15 (b)). */
  cancel(row: FriendRequestRow): Promise<RowActionResult> {
    return this.rowAction((remote) => remote.cancel(row.uid), null);
  }

  /** FRND-022: remove both edges; notice "{name} was removed from your friends.". Idempotent on the server. */
  async remove(friend: FriendRow): Promise<RowActionResult> {
    const r = await this.rowAction((remote) => remote.remove(friend.uid), () => FRIENDS_TEXT.removed(friend.username));
    if (r === 'ok') this.injector.get(FriendViews).drop(friend.uid); // H-860 FRND-023
    return r;
  }

  private async rowAction(
    run: (remote: FriendsRemote) => Promise<FriendCallResult>,
    success: ((r: { name?: string }) => string) | null,
  ): Promise<RowActionResult> {
    if (!this.sync.online()) return 'offline';
    const remote = await this.remote();
    if (!remote) return 'failed';
    const r = await run(remote);
    if (r.ok) {
      if (success) this.notify(success(r), 'success');
      return 'ok';
    }
    if (r.reason === 'no-request') {
      // FRND-013: the request was cancelled or accepted elsewhere; the listeners drop the row.
      this.notify(FRIENDS_TEXT.gone, 'info');
      return 'gone';
    }
    return r.code === 'unavailable' ? 'offline' : 'failed';
  }

  /** FRND-005 (b): the display name to the clipboard, notice "Username copied.". */
  async copyUsername(): Promise<void> {
    const name = this.sync.username();
    if (!name) return;
    try {
      await navigator.clipboard.writeText(name);
      this.notify(FRIENDS_TEXT.copied, 'success');
    } catch {
      this.notify(FRIENDS_TEXT.copyFailed, 'error');
    }
  }

  private notify(message: string, kind: NoticeKind): void {
    this.notices.open(message, 'OK', noticeOptions(kind));
  }

  private remote(): Promise<FriendsRemote | null> {
    return this.sync.friendsRemote().catch(() => null);
  }

  /** Starts listeners once the adapters are there (`failed` when they can't load); the returned cleanup stops them (also if they start later). */
  private listen(start: (remote: FriendsRemote) => Unsubscribe[], failed: () => void): () => void {
    let stopped = false;
    let stops: Unsubscribe[] = [];
    void this.remote().then((remote) => {
      if (stopped) return;
      if (!remote) return failed();
      stops = start(remote);
    });
    return () => {
      stopped = true;
      for (const stop of stops) stop();
      stops = [];
    };
  }

  private clearRequests(): void {
    this.incoming.set([]);
    this.outgoing.set([]);
    this.incomingState.stop();
    this.outgoingState.stop();
    this.badge.requests.set(0);
  }
}
