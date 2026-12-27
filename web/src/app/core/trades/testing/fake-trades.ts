import type {
  AcceptTradeResult,
  TradeCallResult,
  TradeHistoryCursor,
  TradeLine,
  TradeReceiptView,
  TradeResult,
  TradeRow,
  TradesRemote,
  Unsubscribe,
} from '../../../shared/trades/trades';
import type { FakeSync } from '../../friends/testing/fake-friends';

type CallName = 'propose' | 'counter' | 'accept' | 'decline' | 'cancel';

/** H-834 tests: an in-memory `TradesRemote`. Push rows with `emitOpen` / `emitTrade`; calls are recorded and answered by `reply`. */
export class FakeTradesRemote implements TradesRemote {
  readonly openListeners: { uid: string; next: (rows: TradeRow[], fromServer: boolean) => void; error: () => void }[] = [];
  readonly tradeListeners: { id: string; next: (row: TradeRow | null, fromServer: boolean) => void; error: () => void }[] = [];
  /** H-1882: what a new `watchTrade` hears first: the server's answer, one from the local cache, or nothing yet. */
  tradeAnswer: 'server' | 'cache' | 'none' = 'server';
  readonly calls: { name: CallName; input: Record<string, unknown> }[] = [];
  readonly stored = new Map<string, TradeRow>();
  readonly receipts = new Map<string, TradeReceiptView>();
  /** History pages: each call returns the next page. */
  historyPages: { rows: TradeRow[]; more: boolean }[] = [{ rows: [], more: false }];
  historyCalls: (TradeHistoryCursor | null)[] = [];
  historyLimits: (number | undefined)[] = [];
  historyFails = false;
  /** Holds a call open until `release()` (double-press tests). */
  hold: Promise<void> | null = null;
  reply: (name: CallName, input: Record<string, unknown>) => TradeCallResult<unknown> = (name, input) => ({
    ok: true,
    value: { tradeId: input['tradeId'], revision: 1, status: name === 'decline' ? 'declined' : name === 'cancel' ? 'cancelled' : name === 'accept' ? 'accepted' : 'pending' },
  });

  watchOpen(uid: string, next: (rows: TradeRow[], fromServer: boolean) => void, error: () => void): Unsubscribe {
    const l = { uid, next, error };
    this.openListeners.push(l);
    return () => this.openListeners.splice(this.openListeners.indexOf(l), 1);
  }
  emitOpen(rows: TradeRow[], fromServer = true): void {
    for (const l of [...this.openListeners]) l.next(rows, fromServer);
  }
  watchTrade(id: string, next: (row: TradeRow | null, fromServer: boolean) => void, error: () => void): Unsubscribe {
    const l = { id, next, error };
    this.tradeListeners.push(l);
    if (this.tradeAnswer !== 'none') queueMicrotask(() => next(this.stored.get(id) ?? null, this.tradeAnswer === 'server'));
    return () => this.tradeListeners.splice(this.tradeListeners.indexOf(l), 1);
  }
  /** Stores the trade and tells its watchers. */
  emitTrade(row: TradeRow): void {
    this.stored.set(row.id, row);
    for (const l of [...this.tradeListeners]) if (l.id === row.id) l.next(row, true);
  }
  async getTrade(id: string): Promise<TradeRow | null> {
    return this.stored.get(id) ?? null;
  }
  async history(_uid: string, cursor: TradeHistoryCursor | null, limit?: number) {
    this.historyCalls.push(cursor);
    this.historyLimits.push(limit);
    if (this.historyFails) return null;
    const page = this.historyPages[this.historyCalls.length - 1] ?? { rows: [], more: false };
    return { rows: page.rows, cursor: page.more ? ({ __tradeHistoryCursor: true } as TradeHistoryCursor) : null };
  }
  async getReceipt(_uid: string, id: string): Promise<TradeReceiptView | null> {
    return this.receipts.get(id) ?? null;
  }
  private async call<T>(name: CallName, input: unknown): Promise<TradeCallResult<T>> {
    this.calls.push({ name, input: input as Record<string, unknown> });
    if (this.hold) await this.hold;
    return this.reply(name, input as Record<string, unknown>) as TradeCallResult<T>;
  }
  propose(input: unknown) {
    return this.call<TradeResult>('propose', input);
  }
  counter(input: unknown) {
    return this.call<TradeResult>('counter', input);
  }
  accept(input: unknown) {
    return this.call<AcceptTradeResult>('accept', input);
  }
  decline(input: unknown) {
    return this.call<TradeResult>('decline', input);
  }
  cancel(input: unknown) {
    return this.call<TradeResult>('cancel', input);
  }
}

/** The extra `SyncService` parts `TradesService` reads, added to the friends fake. */
export function withTrades(sync: FakeSync, remote: FakeTradesRemote, log: string[] = []) {
  return Object.assign(sync, {
    tradesRemote: async () => remote,
    flushForTrade: async (): Promise<'ok' | 'offline' | 'not-synced'> => {
      log.push('flush');
      return sync.online() ? 'ok' : 'offline';
    },
    syncNow: async () => {
      log.push('syncNow');
    },
  });
}

/** A trade row (times in ms) between `a` and `b`; override anything. */
export function tradeRow(over: Partial<TradeRow> & { id: string }): TradeRow {
  const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
  return {
    schemaVersion: 1,
    parties: ['uA', 'uB'],
    partyNames: { uA: 'Ari', uB: 'Bea' },
    initiator: 'uA',
    proposer: 'uA',
    awaiting: 'uB',
    status: 'pending',
    cancelReason: null,
    revision: 1,
    sending: [line('k1', 'p1', 2)],
    receiving: [line('k2', 'p2', 1)],
    emptySide: 'none',
    history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1_000, sending: [line('k1', 'p1', 2)], receiving: [line('k2', 'p2', 1)], emptySide: 'none' }],
    createdAt: 1_000,
    updatedAt: 1_000,
    closedAt: null,
    expireAt: null,
    ...over,
  };
}
