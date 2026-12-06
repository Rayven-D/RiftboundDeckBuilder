import { Injectable, computed, effect, inject, signal } from '@angular/core';
import type {
  AcceptTradeResult,
  EmptySide,
  TradeCallFailure,
  TradeCallResult,
  TradeHistoryCursor,
  TradeLine,
  TradeReceiptView,
  TradeResult,
  TradeRow,
  TradesRemote,
  Unsubscribe,
} from '../../shared/trades/trades';
import { awaitingCount, newTradeId } from '../../shared/trades/trades';
import { FriendsBadge } from '../friends/friends-badge';
import { FriendsService } from '../friends/friends.service';
import { SignInGate } from '../sync/sign-in-gate';
import { SyncService } from '../sync/sync.service';

/** A new trade (TRADE-061): lines relative to the caller. `tradeId`: keep the one a failed send returned, so a retry is idempotent. */
export interface NewTrade {
  friendUid: string;
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
  tradeId?: string;
}

/** A counter-offer (TRADE-062): lines relative to the caller, who becomes the proposer. */
export interface CounterOffer {
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
}

/** The trade an action is about, at the revision the screen shows (TRADE-060 (6)). */
export interface TradeRef {
  tradeId: string;
  expectedRevision: number;
}

/** open trades per friend uid (for the Remove friend dialog's extra line, FRND-022). */
export function openTradesPerFriend(rows: readonly TradeRow[], me: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of rows) {
    if (t.status !== 'pending') continue;
    for (const p of t.parties) if (p !== me) out.set(p, (out.get(p) ?? 0) + 1);
  }
  return out;
}

/**
 * SPEC-019 (H-880): trades in the browser, no screens (H-834 builds them on this service).
 *
 * - TRADE-110: while the gate is open and the user has a username, one listener on the open trades. It feeds `open`,
 *   the trades part of the Friends badge (`FriendsBadge.trades`, pending trades awaiting me) and
 *   `FriendsService.openTrades` (per friend). It stops on sign-out, on losing the username and when the gate closes.
 * - TRADE-103: when one of my trades leaves the open list as `accepted` (accepted by the friend, or on another device),
 *   one `syncNow()` runs if online with the gate open.
 * - TRADE-101 / TRADE-102: propose, counter and accept flush first and send nothing when that fails (`OFFLINE`,
 *   `NOT_SYNCED`); a successful accept runs `syncNow()` before it returns.
 * Calls never throw; failures come back as `TradeCallFailure` (TRADE-150 text: `tradeErrorText`).
 */
@Injectable({ providedIn: 'root' })
export class TradesService {
  private readonly sync = inject(SyncService);
  private readonly gate = inject(SignInGate);
  private readonly badge = inject(FriendsBadge);
  private readonly friends = inject(FriendsService);

  /** TRADE-110: my open trades, newest `updatedAt` first. */
  readonly open = signal<TradeRow[]>([]);
  /** The listener has reported once (TRADE-110a waits for it). */
  readonly loaded = signal(false);
  /** The listener failed; `retry()` restarts it. */
  readonly loadFailed = signal(false);
  /** The uid the listener runs for, or null (gate closed, no username, session not restored yet). */
  readonly me = computed(() => (this.gate.open() && !!this.sync.username() ? this.sync.uid() : null));
  /** TRADE-111 "Waiting for you". */
  readonly awaitingMe = computed(() => this.open().filter((t) => t.awaiting === this.me()));
  /** TRADE-111 "Waiting for friends". */
  readonly awaitingFriends = computed(() => this.open().filter((t) => t.awaiting !== this.me()));

  private readonly retries = signal(0);
  /** Trades this device accepted: their own `syncNow()` already ran (TRADE-102), so TRADE-103 skips them. */
  private readonly acceptedHere = new Set<string>();

  constructor() {
    effect((onCleanup) => {
      const uid = this.me();
      this.retries();
      if (!uid) return this.clear();
      let known: Set<string> | null = null;
      onCleanup(
        this.listen((remote) => [
          remote.watchOpen(
            uid,
            (rows) => {
              this.open.set(rows);
              this.loaded.set(true);
              this.loadFailed.set(false);
              this.badge.trades.set(awaitingCount(rows, uid));
              this.friends.openTrades.set(openTradesPerFriend(rows, uid));
              const ids = new Set(rows.map((r) => r.id));
              if (known) for (const id of known) if (!ids.has(id)) void this.leftOpen(remote, id);
              known = ids;
            },
            () => this.loadFailed.set(true),
          ),
        ]),
      );
    });
  }

  /** Restarts the listener after a failure. */
  retry(): void {
    this.loadFailed.set(false);
    this.retries.update((n) => n + 1);
  }

  /** TRADE-061 / TRADE-101. The result carries the `tradeId` used, so a failed send can be retried with it. */
  async propose(t: NewTrade): Promise<TradeCallResult<TradeResult> & { tradeId: string }> {
    const tradeId = t.tradeId ?? newTradeId();
    const r = await this.withFlush((remote) =>
      remote.propose({ tradeId, friendUid: t.friendUid, sending: t.sending, receiving: t.receiving, emptySide: t.emptySide }),
    );
    return { ...r, tradeId };
  }

  /** TRADE-062 / TRADE-101. */
  counter(ref: TradeRef, offer: CounterOffer): Promise<TradeCallResult<TradeResult>> {
    return this.withFlush((remote) => remote.counter({ ...ref, ...offer }));
  }

  /** TRADE-063 / TRADE-101 / TRADE-102: flush, accept, then `syncNow()` before returning. */
  async accept(ref: TradeRef): Promise<TradeCallResult<AcceptTradeResult>> {
    const r = await this.withFlush((remote) => remote.accept(ref));
    if (r.ok) {
      this.acceptedHere.add(ref.tradeId);
      await this.sync.syncNow().catch(() => undefined);
    }
    return r;
  }

  /** TRADE-064. Needs the network; no flush (nothing moves). */
  decline(ref: TradeRef): Promise<TradeCallResult<TradeResult>> {
    return this.online((remote) => remote.decline(ref));
  }

  /** TRADE-065. Needs the network; no flush (nothing moves). */
  cancel(ref: TradeRef): Promise<TradeCallResult<TradeResult>> {
    return this.online((remote) => remote.cancel(ref));
  }

  /** One trade, read once (for a trade screen opened from a link; the open ones are in `open`). */
  async get(tradeId: string): Promise<TradeRow | null> {
    const remote = await this.remote();
    return remote ? remote.getTrade(tradeId) : null;
  }

  // ---- H-834 (the trade screens) ----

  /** TRADE-115: watches one trade (the trade screen); the returned function stops it. */
  watch(tradeId: string, next: (row: TradeRow | null) => void, error: () => void): () => void {
    return this.listen((remote) => [remote.watchTrade(tradeId, next, error)]);
  }

  /** TRADE-111 History: one page of 20 closed trades after `cursor` (null = the newest); null when the read failed. */
  async history(cursor: TradeHistoryCursor | null, limit = 20): Promise<{ rows: TradeRow[]; cursor: TradeHistoryCursor | null } | null> {
    const uid = this.me();
    const remote = await this.remote();
    return uid && remote ? remote.history(uid, cursor, limit) : null;
  }

  /** TRADE-114: my receipt of an accepted trade (own places only). */
  async receipt(tradeId: string): Promise<TradeReceiptView | null> {
    const uid = this.me();
    const remote = await this.remote();
    return uid && remote ? remote.getReceipt(uid, tradeId) : null;
  }

  private async withFlush<T>(run: (remote: TradesRemote) => Promise<TradeCallResult<T>>): Promise<TradeCallResult<T>> {
    const flushed = await this.sync.flushForTrade();
    if (flushed === 'offline') return failure('OFFLINE');
    if (flushed === 'not-synced') return failure('NOT_SYNCED');
    const remote = await this.remote();
    if (!remote) return { ok: false, code: 'unknown', details: null };
    return run(remote);
  }

  private async online<T>(run: (remote: TradesRemote) => Promise<TradeCallResult<T>>): Promise<TradeCallResult<T>> {
    if (!this.sync.online()) return failure('OFFLINE');
    const remote = await this.remote();
    if (!remote) return { ok: false, code: 'unknown', details: null };
    return run(remote);
  }

  /** TRADE-103: a trade left the open list; if it was accepted (not by this device), sync once. */
  private async leftOpen(remote: TradesRemote, tradeId: string): Promise<void> {
    if (this.acceptedHere.has(tradeId)) return;
    const t = await remote.getTrade(tradeId);
    if (t?.status !== 'accepted') return;
    if (!this.sync.online() || !this.gate.open() || !this.me()) return;
    await this.sync.syncNow().catch(() => undefined);
  }

  private remote(): Promise<TradesRemote | null> {
    return this.sync.tradesRemote().catch(() => null);
  }

  /** Starts listeners once the adapters are there; the returned cleanup stops them (also if they start later). */
  private listen(start: (remote: TradesRemote) => Unsubscribe[]): () => void {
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

  private clear(): void {
    this.open.set([]);
    this.loaded.set(false);
    this.badge.trades.set(0);
    this.friends.openTrades.set(new Map());
  }
}

const failure = (client: 'OFFLINE' | 'NOT_SYNCED'): TradeCallFailure => ({ ok: false, code: 'client', details: null, client });
