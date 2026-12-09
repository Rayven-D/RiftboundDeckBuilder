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

/** The outcome of a row action, for the page's focus and inline error (brief §4.2). */
export type RowActionResult = 'ok' | 'gone' | 'offline' | 'failed';

/**
 * SPEC-018 (H-832): friend requests and the friends list in the browser. Started by the (deferred) account menu, so
 * it runs on every page for the badge (FRND-003) without being in the initial bundle.
 *
 * - FRND-015: while the gate is open and the user has a username, two listeners: incoming and outgoing requests.
 *   They stop on sign-out, on losing the username and when the gate closes; offline they keep the last state.
 * - FRND-021: the friends-list listener runs only while a page asks for it (`watchList`).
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
  /** Both request listeners have reported once. */
  readonly requestsLoaded = signal(false);
  /** The friends-list listener has reported once. */
  readonly listLoaded = signal(false);
  /** A listener failed (brief §9 "Couldn't load your friends."); Try again restarts them. */
  readonly loadFailed = signal(false);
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
  private readonly listUsers = signal(0);
  private readonly retries = signal(0);

  constructor() {
    effect((onCleanup) => {
      const uid = this.activeUid();
      this.retries();
      this.badge.active.set(!!uid);
      if (!uid) return this.clearRequests();
      let ins = false;
      let outs = false;
      const loaded = () => this.requestsLoaded.set(ins && outs);
      onCleanup(
        this.listen((remote) => [
          remote.watchIncoming(
            uid,
            (rows) => {
              ins = true;
              this.incoming.set(sortRequests(rows));
              this.badge.requests.set(rows.length);
              loaded();
            },
            () => this.loadFailed.set(true),
          ),
          remote.watchOutgoing(
            uid,
            (rows) => {
              outs = true;
              this.outgoing.set(sortRequests(rows));
              loaded();
            },
            () => this.loadFailed.set(true),
          ),
        ]),
      );
    });
    effect((onCleanup) => {
      const uid = this.listUsers() > 0 ? this.activeUid() : null;
      this.retries();
      if (!uid) {
        this.friends.set([]);
        this.listLoaded.set(false);
        return;
      }
      onCleanup(
        this.listen((remote) => [
          remote.watchFriends(
            uid,
            (rows) => {
              this.friends.set(sortFriends(rows));
              this.listLoaded.set(true);
              // H-939 FRND-023 / FRND-091: an edge gone (either side's removal, a deletion) drops that friend's view.
              this.injector.get(FriendViews).keepOnly(new Set(rows.map((r) => r.uid)));
            },
            () => this.loadFailed.set(true),
          ),
        ]),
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

  /** Brief §9: Try again after a failed load restarts every listener. */
  retry(): void {
    this.loadFailed.set(false);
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

  /** Starts listeners once the adapters are there; the returned cleanup stops them (also if they start later). */
  private listen(start: (remote: FriendsRemote) => Unsubscribe[]): () => void {
    let stopped = false;
    let stops: Unsubscribe[] = [];
    void this.remote().then((remote) => {
      if (stopped) return;
      if (!remote) {
        this.loadFailed.set(true);
        return;
      }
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
    this.requestsLoaded.set(false);
    this.badge.requests.set(0);
  }
}
