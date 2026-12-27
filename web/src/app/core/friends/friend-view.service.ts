import { Injectable, effect, inject, signal, untracked, type Signal, type WritableSignal } from '@angular/core';
import { FRIEND_VIEW_MAX_AGE_MS, type FriendView, type FriendViewFailure } from '../../shared/friends/friend-view';
import type { FriendViewResult } from '../../shared/friends/friends';
import { SyncService } from '../sync/sync.service';

/** One friend's view on this page: the last view (kept while refreshing or after a failed refresh) and the state. */
export interface FriendViewState {
  readonly view: FriendView | null;
  /** A call is running (first load or Refresh). */
  readonly loading: boolean;
  /** The last call failed (FRND-067); the cached view, if any, stays shown except for `not-friends`. */
  readonly error: FriendViewFailure | null;
}

/** A call in flight. `quiet`: made for a tile on the friends list (FRND-077), so its failure shows nowhere. */
interface RunningCall {
  readonly quiet: boolean;
  run: Promise<void>;
}

const EMPTY: FriendViewState = { view: null, loading: false, error: null };

/**
 * H-939 FRND-023: the state a dropped view leaves (no view, no call, no error). A friend page that shows it opens the
 * view again, so a page that is open when its friend's edge goes asks `getFriendView` and shows FRND-067 (b).
 */
export function isEmptyState(s: FriendViewState): boolean {
  return !s.view && !s.loading && !s.error;
}

/** FRND-067: the callable's refusal or failure as the page's state. */
export function failureOf(r: Exclude<FriendViewResult, { ok: true }>): FriendViewFailure {
  if (r.reason === 'not-friends') return 'not-friends';
  if (r.reason === 'no-username') return 'no-username';
  if (r.reason === 'sharing-unreadable') return 'sharing-unreadable';
  return 'failed';
}

/**
 * SPEC-018 FRND-068 / FRND-069 (H-860): each friend's last `FriendView`, **in memory only** for the tab's session, keyed
 * by the friend's uid, so moving between that friend's Collection, Decks, a deck and Wishlist makes one call. Never
 * written to browser storage (not part of the SYNC-141 cache). Cleared on sign-out or an account switch, dropped on a
 * removal (FRND-023) and on `not-friends`; a reload starts empty. A view older than 10 minutes is fetched again when a
 * friend page opens; Refresh always fetches.
 *
 * H-865: the session restoring on a cold load (`sync.uid()` going from `null` to the uid) is not an account switch and
 * keeps every view and any call in flight; only uid A → another uid, or uid → `null`, clears.
 */
@Injectable({ providedIn: 'root' })
export class FriendViews {
  private readonly sync = inject(SyncService);
  private readonly cache = new Map<string, { view: FriendView; at: number }>();
  private readonly states = new Map<string, WritableSignal<FriendViewState>>();
  private readonly running = new Map<string, RunningCall>();
  /** Bumped per uid by every `drop()`: an answer to a call made before it is not kept (H-939). */
  private readonly drops = new Map<string, number>();
  /** Bumped by every `clear()`: an answer to a call made before it belongs to the account before and is not kept. */
  private epoch = 0;
  /** For tests: the clock. */
  now: () => number = () => Date.now();

  constructor() {
    // FRND-068: sign-out (uid → null) or another account signing in (uid A → uid B) clears every view. The first uid
    // arriving when the session restores (null → uid, H-865) is the same account the page has been loading for.
    let owner: string | null = null;
    effect(() => {
      const uid = this.sync.uid();
      untracked(() => {
        if (owner !== null && owner !== uid) this.clear();
        owner = uid;
      });
    });
  }

  /** The page's state for one friend (a signal that follows loads, refreshes and drops). */
  state(uid: string): Signal<FriendViewState> {
    return this.slot(uid).asReadonly();
  }

  /**
   * Opens a friend page: uses the cached view when it is younger than 10 minutes (FRND-068), else calls
   * `getFriendView`. `force` (Refresh, FRND-069) always calls. A call already running is shared; when that is a tile's
   * and it fails, the page makes its own (FRND-077 (e)).
   */
  open(uid: string, force = false): Promise<void> {
    const hit = this.cache.get(uid);
    if (!force && hit && this.now() - hit.at < FRIEND_VIEW_MAX_AGE_MS) {
      this.slot(uid).set({ view: hit.view, loading: false, error: null });
      return Promise.resolve();
    }
    const busy = this.running.get(uid);
    if (busy?.quiet) {
      const epoch = this.epoch;
      return busy.run.then(() => (this.epoch === epoch ? this.open(uid) : undefined));
    }
    return busy?.run ?? this.start(uid, false);
  }

  /** FRND-077: loads the view for a tile, unless one of any age is held. A failure leaves the state as it was. */
  preload(uid: string): Promise<void> {
    if (this.cache.has(uid)) return Promise.resolve();
    return this.running.get(uid)?.run ?? this.start(uid, true);
  }

  private start(uid: string, quiet: boolean): Promise<void> {
    const call: RunningCall = { quiet, run: Promise.resolve() };
    call.run = this.fetch(uid, quiet).finally(() => {
      if (this.running.get(uid) === call) this.running.delete(uid);
    });
    this.running.set(uid, call);
    return call.run;
  }

  /** FRND-023 / FRND-069: drops one friend's view (a removal, an accepted trade with them). */
  drop(uid: string): void {
    this.drops.set(uid, (this.drops.get(uid) ?? 0) + 1);
    this.running.delete(uid); // the next open makes a new call
    this.cache.delete(uid);
    this.states.get(uid)?.set(EMPTY);
  }

  /**
   * H-939 FRND-023 / FRND-091: the live friends list (`friendUids`) is the truth. Every cached view of someone not on
   * it is dropped, whatever removed the edge (my Remove friend, theirs, or their account deletion), including a loss
   * that happened while no listener ran. An open friend page then opens the view again and shows FRND-067 (b).
   */
  keepOnly(friendUids: ReadonlySet<string>): void {
    for (const uid of [...this.cache.keys()]) if (!friendUids.has(uid)) this.drop(uid);
    // A tile's call may have read the friend's data just before the edge went: its answer isn't kept either.
    for (const [uid, call] of [...this.running]) if (call.quiet && !friendUids.has(uid)) this.drop(uid);
  }

  /** FRND-068: sign-out or an account switch. */
  clear(): void {
    this.epoch++;
    this.running.clear(); // a call for the account before is not shared with the next one
    this.cache.clear();
    for (const s of this.states.values()) s.set(EMPTY);
  }

  private slot(uid: string): WritableSignal<FriendViewState> {
    let s = this.states.get(uid);
    if (!s) {
      const hit = this.cache.get(uid);
      s = signal<FriendViewState>(hit ? { view: hit.view, loading: false, error: null } : EMPTY);
      this.states.set(uid, s);
    }
    return s;
  }

  private async fetch(uid: string, quiet: boolean): Promise<void> {
    const s = this.slot(uid);
    const kept = this.cache.get(uid)?.view ?? null;
    if (!this.sync.online()) {
      if (quiet) return;
      // FRND-067 (e) / brief §5.6: offline shows the cached view if there is one.
      s.set({ view: kept, loading: false, error: 'offline' });
      return;
    }
    // FRND-074 (c): a failure stays on screen (with its Try again button) until the new answer.
    const old = s();
    const before = old.error;
    s.set({ view: kept, loading: true, error: before === 'failed' || before === 'sharing-unreadable' ? before : null });
    const epoch = this.epoch;
    const drops = this.drops.get(uid) ?? 0;
    let r: FriendViewResult;
    try {
      const remote = await this.sync.friendsRemote();
      r = remote ? await remote.friendView(uid) : { ok: false, code: 'unknown' };
    } catch {
      r = { ok: false, code: 'unknown' };
    }
    // Signed out or switched account while waiting (`clear()` ran): the answer is not for this user, never stored.
    if (this.epoch !== epoch) return;
    // Dropped while waiting (H-939: the edge went): the answer may be from before; the page has opened the view again.
    if ((this.drops.get(uid) ?? 0) !== drops) return;
    if (r.ok) {
      this.cache.set(uid, { view: r.view, at: this.now() });
      s.set({ view: r.view, loading: false, error: null });
      return;
    }
    if (quiet) {
      s.set(old);
      return;
    }
    const error = failureOf(r);
    if (error === 'not-friends') this.cache.delete(uid);
    s.set({ view: error === 'not-friends' || error === 'sharing-unreadable' ? null : kept, loading: false, error });
  }
}
