import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PROFILE_CARDS_MAX, readProfileCards, type ProfileCard } from '../../shared/friends/profile-cards';
import { RemoteError } from '../../shared/sync/sync-types';
import { SignInGate } from '../sync/sign-in-gate';
import { SyncService } from '../sync/sync.service';

/**
 * - `idle`: no visit to the Friends page, no username or not signed in.
 * - `loading`: the first read is running.
 * - `ready`: `cards()` is what is saved (empty = no picks).
 * - `offline`: not known and the device is offline; read by itself once it is back online.
 * - `failed`: not known; `retry()` reads again.
 * - `refused`: the server doesn't allow it (the rules are not live yet); until the next visit.
 */
export type ProfileCardsStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'failed' | 'refused';

interface Own {
  readonly uid: string | null;
  readonly status: ProfileCardsStatus;
  readonly cards: readonly ProfileCard[];
  /** `retry()` is running; the status stays `failed` until the answer. */
  readonly retrying: boolean;
  readonly saving: boolean;
}

const NONE: Own = { uid: null, status: 'idle', cards: [], retrying: false, saving: false };

/**
 * SPEC-018 FRND-080 to FRND-084, SPEC-010 SYNC-192 (H-1892): the user's own displayed cards. Not part of sync: one read
 * per visit to the Friends page, one write per Save, in memory only.
 */
@Injectable({ providedIn: 'root' })
export class ProfileCards {
  private readonly sync = inject(SyncService);
  private readonly gate = inject(SignInGate);

  private readonly visits = signal(0);
  /** Whose cards are needed now, or null. */
  private readonly uid = computed(() =>
    this.visits() > 0 && this.gate.open() && !!this.sync.username() ? this.sync.uid() : null,
  );
  /** Every change makes a new object, so an answer belongs here only while the object it started from is still set. */
  private readonly own = signal<Own>(NONE);
  /** Never another account's cards, not even until the effect below has run. */
  private readonly current = computed(() => (this.own().uid === this.uid() ? this.own() : NONE));

  readonly status = computed(() => this.current().status);
  /** The saved cards, in order. Only meaningful while `status()` is `ready`. */
  readonly cards = computed(() => this.current().cards);
  readonly retrying = computed(() => this.current().retrying);
  readonly saving = computed(() => this.current().saving);
  /** FRND-078 (d): only a refusal by the server takes the menu entry away, never a slow or missing network. */
  readonly menuShown = computed(() => this.status() !== 'refused');

  constructor() {
    effect(() => {
      const uid = this.uid();
      const online = this.sync.online();
      untracked(() => {
        if (this.own().uid !== uid) this.own.set({ ...NONE, uid });
        const { status, retrying } = this.own();
        if (!uid) return;
        if (online && (status === 'idle' || status === 'offline')) void this.read(uid, false);
        else if (!online && (status === 'idle' || (status === 'failed' && !retrying))) this.own.set({ ...NONE, uid, status: 'offline' });
      });
    });
  }

  /**
   * One visit to the Friends page: reads the cards once. Call the returned function when the visit ends.
   * Call it from `FriendsGate`, not `FriendsPage`: the router swaps the gate in one step when the tab changes, so
   * Friends and Trades stay one visit.
   */
  visit(): () => void {
    this.visits.update((n) => n + 1);
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.visits.update((n) => n - 1);
    };
  }

  /** FRND-082 (b): Try again after `failed`. */
  retry(): void {
    const own = this.current();
    if (own.uid && own.status === 'failed' && !own.retrying) void this.read(own.uid, true);
  }

  /**
   * FRND-081 (b): saves all places at once, in order (empty = no picks). Anything but `ok` leaves `cards()` as it was.
   * A refused save is `failed` like any other and doesn't take the menu entry away (FRND-082 (e)).
   */
  async save(cards: readonly ProfileCard[]): Promise<'ok' | 'offline' | 'failed'> {
    const own = this.current();
    // Not `ready`: a save would replace cards the user can't see.
    if (!own.uid || own.status !== 'ready' || own.saving) return 'failed';
    if (!this.sync.online()) return 'offline';
    const next = cards.map(({ cardKey, printingId }) => ({ cardKey, printingId }));
    const running: Own = { ...own, saving: true };
    this.own.set(running);
    let saved = false;
    try {
      const remote = await this.sync.profileCardsRemote();
      if (remote) {
        await remote.write(own.uid, next);
        saved = true;
      }
    } catch {
      // Reported by the result.
    }
    if (this.own() === running) this.own.set(saved ? { ...own, cards: next } : own);
    if (saved) return 'ok';
    return this.sync.online() ? 'failed' : 'offline';
  }

  private async read(uid: string, again: boolean): Promise<void> {
    const running: Own = { ...NONE, uid, status: again ? 'failed' : 'loading', retrying: again };
    this.own.set(running);
    let status: ProfileCardsStatus = 'failed';
    let cards: readonly ProfileCard[] = [];
    try {
      const remote = await this.sync.profileCardsRemote();
      if (remote) {
        const doc = await remote.read(uid);
        // A document this version can't read stays `failed`: a save would replace it.
        const known = doc === null ? [] : readProfileCards(doc);
        if (known) {
          cards = known.slice(0, PROFILE_CARDS_MAX);
          status = 'ready';
        }
      }
    } catch (e) {
      if (e instanceof RemoteError && e.code === 'permission-denied') status = 'refused';
    }
    if (this.own() !== running) return; // the visit ended or the account changed
    if (status === 'failed' && !this.sync.online()) status = 'offline';
    this.own.set({ ...NONE, uid, status, cards });
  }
}
