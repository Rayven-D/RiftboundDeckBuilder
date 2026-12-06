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

const EMPTY: FriendViewState = { view: null, loading: false, error: null };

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
 */
@Injectable({ providedIn: 'root' })
export class FriendViews {
  private readonly sync = inject(SyncService);
  private readonly cache = new Map<string, { view: FriendView; at: number }>();
  private readonly states = new Map<string, WritableSignal<FriendViewState>>();
  private readonly running = new Map<string, Promise<void>>();
  /** For tests: the clock. */
  now: () => number = () => Date.now();

  constructor() {
    // FRND-068: sign-out (or another account signing in) clears every view.
    let owner: string | null | undefined;
    effect(() => {
      const uid = this.sync.uid();
      untracked(() => {
        if (owner !== undefined && owner !== uid) this.clear();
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
   * `getFriendView`. `force` (Refresh, FRND-069) always calls. A call already running is shared.
   */
  open(uid: string, force = false): Promise<void> {
    const hit = this.cache.get(uid);
    if (!force && hit && this.now() - hit.at < FRIEND_VIEW_MAX_AGE_MS) {
      this.slot(uid).set({ view: hit.view, loading: false, error: null });
      return Promise.resolve();
    }
    const busy = this.running.get(uid);
    if (busy) return busy;
    const run = this.fetch(uid).finally(() => this.running.delete(uid));
    this.running.set(uid, run);
    return run;
  }

  /** FRND-023 / FRND-069: drops one friend's view (a removal, an accepted trade with them). */
  drop(uid: string): void {
    this.cache.delete(uid);
    this.states.get(uid)?.set(EMPTY);
  }

  /** FRND-068: sign-out. */
  clear(): void {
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

  private async fetch(uid: string): Promise<void> {
    const s = this.slot(uid);
    const kept = this.cache.get(uid)?.view ?? null;
    if (!this.sync.online()) {
      // FRND-067 (e) / brief §5.6: offline shows the cached view if there is one.
      s.set({ view: kept, loading: false, error: 'offline' });
      return;
    }
    s.set({ view: kept, loading: true, error: null });
    const owner = this.sync.uid();
    let r: FriendViewResult;
    try {
      const remote = await this.sync.friendsRemote();
      r = remote ? await remote.friendView(uid) : { ok: false, code: 'unknown' };
    } catch {
      r = { ok: false, code: 'unknown' };
    }
    if (this.sync.uid() !== owner) return; // signed out or switched while waiting: the answer is not for this user
    if (r.ok) {
      this.cache.set(uid, { view: r.view, at: this.now() });
      s.set({ view: r.view, loading: false, error: null });
      return;
    }
    const error = failureOf(r);
    if (error === 'not-friends') this.cache.delete(uid);
    s.set({ view: error === 'not-friends' || error === 'sharing-unreadable' ? null : kept, loading: false, error });
  }
}
