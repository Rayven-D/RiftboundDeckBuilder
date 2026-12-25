/**
 * SPEC-019 (H-880): the Firebase side of trades. The open-trades listener (TRADE-110) and the single-trade read
 * (TRADE-103) read what firestore.rules allows (TRADE-160); every change goes through a callable (TRADE-061…065).
 * Reached only through `createFirebaseAdapters`, so `firebase` stays in the lazy chunk.
 */
import {
  Firestore,
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit as limitTo,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { httpsCallable, type Functions } from 'firebase/functions';
import {
  ACCEPT_TRADE,
  CANCEL_TRADE,
  COUNTER_TRADE,
  DECLINE_TRADE,
  PROPOSE_TRADE,
  type AcceptTradeResult,
  type CounterTradeInput,
  type ProposeTradeInput,
  type TradeActionInput,
  type TradeErrorDetails,
  type TradeHistoryEntry,
  type TradeResult,
} from '@shared/trades';
import type {
  TradeCallFailure,
  TradeCallResult,
  TradeHistoryCursor,
  TradeReceiptView,
  TradeRow,
  TradesRemote,
  Unsubscribe,
} from '../../../shared/trades/trades';

/** The accept transaction reads both users' data; give it more time than a single write. */
const CALL_TIMEOUT_MS = 30_000;

/** A callable failure as the port's result (`code` without the `functions/` prefix; `details` as sent). */
export function tradeCallFailure(e: unknown): TradeCallFailure {
  const err = e as { code?: unknown; details?: unknown } | null;
  const code = typeof err?.code === 'string' ? err.code.replace(/^functions\//, '') : 'unknown';
  const details = err?.details as Partial<TradeErrorDetails> | null | undefined;
  return { ok: false, code, details: typeof details?.reason === 'string' ? (details as TradeErrorDetails) : null };
}

const ms = (t: unknown): number => (t instanceof Timestamp ? t.toMillis() : typeof t === 'number' ? t : 0);
const msOrNull = (t: unknown): number | null => (t === null || t === undefined ? null : ms(t));

/** A stored trade (TRADE-050) with every time in ms. */
export function tradeRow(id: string, d: DocumentData): TradeRow {
  const history = (Array.isArray(d['history']) ? d['history'] : []) as TradeHistoryEntry[];
  return {
    id,
    schemaVersion: 1,
    parties: Array.isArray(d['parties']) ? d['parties'] : [],
    partyNames: d['partyNames'] ?? {},
    initiator: d['initiator'],
    proposer: d['proposer'],
    awaiting: d['awaiting'] ?? null,
    status: d['status'],
    cancelReason: d['cancelReason'] ?? null,
    revision: d['revision'],
    sending: d['sending'] ?? [],
    receiving: d['receiving'] ?? [],
    emptySide: d['emptySide'] ?? 'none',
    history: history.map((h) => ({ ...h, at: ms(h.at) })),
    createdAt: ms(d['createdAt']),
    updatedAt: ms(d['updatedAt']),
    closedAt: msOrNull(d['closedAt']),
    expireAt: msOrNull(d['expireAt']),
  };
}

export class FirestoreTradesRemote implements TradesRemote {
  constructor(
    private readonly db: Firestore,
    private readonly functions: Functions | null,
  ) {}

  /** TRADE-110: one listener; the composite index `parties CONTAINS, status ASC, updatedAt DESC` serves it (TRADE-161).
   *  H-1882: metadata changes are included, so the server's confirmation of a cached answer is reported too. */
  watchOpen(uid: string, next: (rows: TradeRow[], fromServer: boolean) => void, error: () => void): Unsubscribe {
    return onSnapshot(
      query(
        collection(this.db, 'trades'),
        where('parties', 'array-contains', uid),
        where('status', '==', 'pending'),
        orderBy('updatedAt', 'desc'),
      ),
      { includeMetadataChanges: true },
      (snap) =>
        next(
          snap.docs.map((d) => tradeRow(d.id, d.data())),
          !snap.metadata.fromCache,
        ),
      () => error(),
    );
  }

  async getTrade(tradeId: string): Promise<TradeRow | null> {
    try {
      const snap = await getDoc(doc(this.db, 'trades', tradeId));
      return snap.exists() ? tradeRow(snap.id, snap.data()) : null;
    } catch {
      return null;
    }
  }

  // ---- H-834 (the trade screens) ----

  /** TRADE-115: the trade screen watches its trade; a read the rules refuse (no longer a party) reports null. */
  watchTrade(tradeId: string, next: (row: TradeRow | null, fromServer: boolean) => void, error: () => void): Unsubscribe {
    return onSnapshot(
      doc(this.db, 'trades', tradeId),
      { includeMetadataChanges: true },
      (snap) => next(snap.exists() ? tradeRow(snap.id, snap.data()) : null, !snap.metadata.fromCache),
      (e) => ((e as { code?: string }).code === 'permission-denied' ? next(null, true) : error()),
    );
  }

  /**
   * TRADE-111 History, served by the index `parties CONTAINS, status ASC, closedAt DESC` (TRADE-161). H-1882: with the
   * server out of reach `getDocs` answers from the local cache; an empty one is a failed read, not an empty History.
   */
  async history(uid: string, cursor: TradeHistoryCursor | null, limit: number): Promise<{ rows: TradeRow[]; cursor: TradeHistoryCursor | null } | null> {
    try {
      const after = cursor as unknown as QueryDocumentSnapshot | null;
      const snap = await getDocs(
        query(
          collection(this.db, 'trades'),
          where('parties', 'array-contains', uid),
          where('status', 'in', ['accepted', 'declined', 'cancelled']),
          orderBy('closedAt', 'desc'),
          ...(after ? [startAfter(after)] : []),
          limitTo(limit),
        ),
      );
      if (snap.empty && snap.metadata.fromCache) return null;
      const last = snap.docs.length === limit ? snap.docs[snap.docs.length - 1] : null;
      return { rows: snap.docs.map((d) => tradeRow(d.id, d.data())), cursor: last as unknown as TradeHistoryCursor | null };
    } catch {
      return null;
    }
  }

  /** TRADE-114: `users/{uid}/tradeReceipts/{tradeId}` (owner-only, TRADE-160); the display part only. */
  async getReceipt(uid: string, tradeId: string): Promise<TradeReceiptView | null> {
    try {
      const snap = await getDoc(doc(this.db, 'users', uid, 'tradeReceipts', tradeId));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        tradeId,
        revision: d['revision'] ?? 0,
        stamp: d['stamp'] ?? 0,
        sent: d['sent'] ?? [],
        received: d['received'] ?? [],
        taken: d['taken'] ?? [],
        wishlistRemoved: d['wishlistRemoved'] ?? 0,
        decksShort: d['decksShort'] ?? [],
      };
    } catch {
      return null;
    }
  }

  propose(input: ProposeTradeInput): Promise<TradeCallResult<TradeResult>> {
    return this.call(PROPOSE_TRADE, input);
  }

  counter(input: CounterTradeInput): Promise<TradeCallResult<TradeResult>> {
    return this.call(COUNTER_TRADE, input);
  }

  accept(input: TradeActionInput): Promise<TradeCallResult<AcceptTradeResult>> {
    return this.call(ACCEPT_TRADE, input);
  }

  decline(input: TradeActionInput): Promise<TradeCallResult<TradeResult>> {
    return this.call(DECLINE_TRADE, input);
  }

  cancel(input: TradeActionInput): Promise<TradeCallResult<TradeResult>> {
    return this.call(CANCEL_TRADE, input);
  }

  private async call<T>(name: string, data: unknown): Promise<TradeCallResult<T>> {
    if (!this.functions) return { ok: false, code: 'unknown', details: null };
    try {
      const fn = httpsCallable<unknown, T>(this.functions, name, { timeout: CALL_TIMEOUT_MS });
      return { ok: true, value: (await fn(data)).data };
    } catch (e) {
      return tradeCallFailure(e);
    }
  }
}
