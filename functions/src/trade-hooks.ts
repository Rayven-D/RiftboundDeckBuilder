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

/** Runs `task` for every item, at most 10 at a time. */
async function forEachOf<T>(items: readonly T[], task: (item: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < items.length; i += 10) await Promise.all(items.slice(i, i + 10).map(task));
}

/** TRADE-131 for one trade: cancels it when it is still open and takes `uid` out of it. Skips one that no longer names them. */
async function leaveTrade(db: Firestore, ref: DocumentReference, uid: string, now: number): Promise<void> {
  await db.runTransaction(async (tx) => {
    // Read again here: the other party may have accepted it, or left it too, since the list was read.
    const trade = (await tx.get(ref)).data() as TradeDoc | undefined;
    if (!trade?.parties?.includes(uid)) return;
    const parties = trade.parties.filter((p) => p !== uid);
    if (!parties.length) {
      tx.delete(ref);
      return;
    }
    const closed = trade.status === 'pending' ? cancelFields(trade, 'accountDeleted', now) : {};
    const history = ((closed['history'] as TradeHistoryEntry[] | undefined) ?? trade.history ?? []).map((h) =>
      h.by === uid ? { ...h, by: 'deleted' } : h,
    );
    const anon = (v: string | null) => (v === uid ? 'deleted' : v);
    tx.update(ref, {
      ...closed,
      parties,
      initiator: anon(trade.initiator),
      proposer: anon(trade.proposer),
      awaiting: trade.status === 'pending' ? null : trade.awaiting === uid ? null : trade.awaiting,
      history,
      [`partyNames.${uid}`]: null,
      ...(trade.status === 'pending' ? {} : { updatedAt: FieldValue.serverTimestamp() }),
    });
  });
}

/**
 * FRND-090 / SYNC-173 / TRADE-131: account deletion. Cancels the user's open trades (`accountDeleted`), deletes the
 * user's `tradeReceipts`, and in every trade that names the user removes their uid from `parties`, `initiator`,
 * `proposer`, `awaiting` and every `history[].by` (replaced by `'deleted'`), and sets their `partyNames` entry to
 * null. A trade with no party left is deleted. Each trade has its own transaction. Idempotent: a second call finds
 * nothing left to change.
 */
export async function cancelOpenTradesOf(uid: string): Promise<{ trades: number; receipts: number }> {
  const db = getFirestore();
  const now = Date.now();
  const named = await db.collection('trades').where('parties', 'array-contains', uid).get();
  await forEachOf(named.docs, (d) => leaveTrade(db, d.ref, uid, now));
  const receipts = await db.collection('users').doc(uid).collection('tradeReceipts').get();
  for (let i = 0; i < receipts.docs.length; i += 400) {
    const batch = db.batch();
    for (const r of receipts.docs.slice(i, i + 400)) batch.delete(r.ref);
    await batch.commit();
  }
  return { trades: named.size, receipts: receipts.size };
}
