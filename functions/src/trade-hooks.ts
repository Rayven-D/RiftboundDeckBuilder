// SPEC-018 FRND-022, FRND-090, FRND-092 with SPEC-019 TRADE-130 / TRADE-131 (H-880): removing a friend and deleting
// an account close open trades. Written with the Admin SDK (TRADE-052). Logs only uids and counts.
import {
  FieldValue,
  getFirestore,
  Timestamp,
  type DocumentReference,
  type Firestore,
  type QueryDocumentSnapshot,
  type Transaction,
  type WriteBatch,
} from 'firebase-admin/firestore';
import { TRADE_RETENTION_MS, type CancelReason, type TradeDoc, type TradeHistoryEntry } from '../../shared/trades';

const openTrades = (db: Firestore, uid: string) =>
  db.collection('trades').where('parties', 'array-contains', uid).where('status', '==', 'pending');

/** TRADE-130 / TRADE-131: the fields that cancel an open trade for a server reason, with its `system` history entry. */
function cancelFields(trade: TradeDoc, reason: CancelReason, now: number): Record<string, unknown> {
  const entry: TradeHistoryEntry<Timestamp> = {
    revision: trade.revision,
    by: 'system',
    action: 'cancelled',
    at: Timestamp.fromMillis(now),
    reason,
  };
  return {
    status: 'cancelled',
    cancelReason: reason,
    awaiting: null,
    closedAt: FieldValue.serverTimestamp(),
    expireAt: Timestamp.fromMillis(now + TRADE_RETENTION_MS),
    updatedAt: FieldValue.serverTimestamp(),
    history: [...(trade.history ?? []), entry],
  };
}

/**
 * TRADE-130 (read part): the open trades between `a` and `b`, read in the remove-friend transaction (before its writes).
 */
export async function readOpenTradesBetween(tx: Transaction, db: Firestore, a: string, b: string): Promise<QueryDocumentSnapshot[]> {
  const snap = await tx.get(openTrades(db, a));
  return snap.docs.filter((d) => ((d.get('parties') as string[] | undefined) ?? []).includes(b));
}

/**
 * TRADE-130 (write part): cancels them with `cancelReason: 'unfriended'` in the same transaction as the edge removal.
 * Any later action on them is `TRADE_CLOSED`.
 */
export function cancelTradesInTx(tx: Transaction, open: readonly QueryDocumentSnapshot[], now = Date.now()): void {
  for (const d of open) tx.update(d.ref, cancelFields(d.data() as TradeDoc, 'unfriended', now));
}

/** Deletes or updates in batches of at most 400 operations. */
async function commitAll(db: Firestore, ops: ((b: WriteBatch) => void)[]): Promise<void> {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const op of ops.slice(i, i + 400)) op(batch);
    await batch.commit();
  }
}

/**
 * FRND-090 / SYNC-173 / TRADE-131: account deletion. Cancels the user's open trades (`accountDeleted`), deletes the
 * user's `tradeReceipts`, and in every trade that names the user removes their uid from `parties`, `initiator`,
 * `proposer`, `awaiting` and every `history[].by` (replaced by `'deleted'`), and sets their `partyNames` entry to
 * null. A trade with no party left is deleted. Idempotent: a second call finds nothing left to change.
 */
export async function cancelOpenTradesOf(uid: string): Promise<{ trades: number; receipts: number }> {
  const db = getFirestore();
  const now = Date.now();
  const [named, receipts] = await Promise.all([
    db.collection('trades').where('parties', 'array-contains', uid).get(),
    db.collection('users').doc(uid).collection('tradeReceipts').get(),
  ]);
  const ops: ((b: WriteBatch) => void)[] = [];
  for (const d of named.docs) {
    const trade = d.data() as TradeDoc;
    const parties = (trade.parties ?? []).filter((p) => p !== uid);
    const ref: DocumentReference = d.ref;
    if (!parties.length) {
      ops.push((b) => b.delete(ref));
      continue;
    }
    const closed = trade.status === 'pending' ? cancelFields(trade, 'accountDeleted', now) : {};
    const history = ((closed['history'] as TradeHistoryEntry[] | undefined) ?? trade.history ?? []).map((h) =>
      h.by === uid ? { ...h, by: 'deleted' } : h,
    );
    const anon = (v: string | null) => (v === uid ? 'deleted' : v);
    ops.push((b) =>
      b.update(ref, {
        ...closed,
        parties,
        initiator: anon(trade.initiator),
        proposer: anon(trade.proposer),
        awaiting: trade.status === 'pending' ? null : trade.awaiting === uid ? null : trade.awaiting,
        history,
        [`partyNames.${uid}`]: null,
        ...(trade.status === 'pending' ? {} : { updatedAt: FieldValue.serverTimestamp() }),
      }),
    );
  }
  for (const r of receipts.docs) ops.push((b) => b.delete(r.ref));
  await commitAll(db, ops);
  return { trades: named.size, receipts: receipts.size };
}
