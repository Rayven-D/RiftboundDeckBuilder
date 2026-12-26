// SPEC-019 Trades 0.1.4 (H-880): the five trade callables (TRADE-060…068) and the accept transaction (TRADE-090…099).
// `trades/{tradeId}` and `users/{uid}/tradeReceipts/{tradeId}` are written only here and in trade-hooks.ts (Admin SDK,
// TRADE-052); clients only read them (firestore.rules, TRADE-160). The accept also writes both users' existing
// `state/collection`, `state/folders`, `state/wishlist` and `decks/{deckId}` documents (TRADE-095).
// Never logs card, deck or folder content (only uids and counts).
import {
  FieldPath,
  FieldValue,
  getFirestore,
  Timestamp,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { printingIds, type PrintingIds } from '../../shared/printing-ids';
import { STAND_IN_DOC_PATH } from '../../shared/stand-ins';
import {
  allowedReceive,
  checkLineRules,
  compactHistory,
  isSameExchange,
  offeredBefore,
  parseSides,
  sortLines,
  TRADE_ERROR_CODE,
  TRADE_ID_PATTERN,
  TRADE_MAX_OPEN_PER_PAIR,
  TRADE_MAX_OPEN_PER_USER,
  TRADE_RETENTION_MS,
  type AcceptTradeResult,
  type EmptySide,
  type TradeDoc,
  type TradeErrorDetails,
  type TradeErrorReason,
  type TradeHistoryEntry,
  type TradeLine,
  type TradeReceipt,
  type TradeResult,
  type TradeShortLine,
  type TradeStatus,
} from '../../shared/trades';
import {
  offerShortLines,
  planTradeAccept,
  tradeAvailability,
  visibleAvailability,
  type PlanCard,
  type PlanWish,
  type ReceiptBody,
  type UserWrites,
} from '../../shared/trade-plan';
import { REGION } from './config';
import { fail, requireAuth, type ErrorCode } from './guards';
import { bundledSnapshot } from './price-sync';
import { readStandInList } from './stand-ins';
import { readTradeUser, toMs, userRefs, type ReadUser } from './trade-data';

/** TRADE-066: an `HttpsError` with the TRADE-150 code and `details`; the message is the reason (no display text). */
export function refuseTrade(reason: TradeErrorReason, extra: Omit<TradeErrorDetails, 'reason'> = {}): never {
  return fail(TRADE_ERROR_CODE[reason] as ErrorCode, reason, { reason, ...extra } satisfies TradeErrorDetails);
}

const trades = (db: Firestore) => db.collection('trades');
const edgeRef = (db: Firestore, owner: string, friend: string) => db.collection('users').doc(owner).collection('friends').doc(friend);

/** TRADE-060 (2) / TRADE-003: the caller's username, read in the transaction. */
async function callerName(tx: Transaction, db: Firestore, uid: string): Promise<string> {
  const snap = await tx.get(db.collection('users').doc(uid));
  const name = snap.get('username');
  if (!snap.exists || typeof name !== 'string' || !name) return refuseTrade('NO_USERNAME');
  return name;
}

/** TRADE-060 (3): `tradeId` (20 characters [0-9A-Za-z]). */
function tradeIdArg(data: unknown): string {
  const v = (data as Record<string, unknown> | null | undefined)?.['tradeId'];
  if (typeof v !== 'string' || !TRADE_ID_PATTERN.test(v)) return refuseTrade('BAD_LINE');
  return v;
}

/** TRADE-060 (3): `expectedRevision` (an integer ≥ 1). */
function revisionArg(data: unknown): number {
  const v = (data as Record<string, unknown> | null | undefined)?.['expectedRevision'];
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return refuseTrade('BAD_LINE');
  return v;
}

function friendArg(data: unknown): string {
  const v = (data as Record<string, unknown> | null | undefined)?.['friendUid'];
  if (typeof v !== 'string' || !v || v.length > 128 || v.includes('/')) return refuseTrade('BAD_LINE');
  return v;
}

function sidesArg(data: unknown): { sending: TradeLine[]; receiving: TradeLine[]; emptySide: EmptySide } {
  const d = (data ?? {}) as Record<string, unknown>;
  const s = parseSides(d['sending'], d['receiving'], d['emptySide']);
  if (!s) return refuseTrade('BAD_LINE');
  return s;
}

/**
 * TRADE-060 (8): both friendship edges and the friend's account document exist (a deleted account's edges go a moment
 * after its document, SYNC-173). Returns the friend's account document.
 */
async function checkFriends(tx: Transaction, db: Firestore, me: string, friend: string): Promise<DocumentSnapshot> {
  const docs = await tx.getAll(edgeRef(db, me, friend), edgeRef(db, friend, me), db.collection('users').doc(friend));
  if (!docs.every((d) => d.exists)) refuseTrade('NOT_FRIENDS');
  return docs[2];
}

/** TRADE-060 (9): the line rules and limits (TRADE-034, TRADE-053, TRADE-140). */
function checkLines(sending: TradeLine[], receiving: TradeLine[], emptySide: EmptySide): void {
  const r = checkLineRules(sending, receiving, emptySide);
  if (r) refuseTrade(r);
}

/** TRADE-060 (4): the trade, which the caller must be a party of (`NOT_FOUND` for a stranger too). */
async function readTrade(tx: Transaction, db: Firestore, tradeId: string, uid: string): Promise<{ ref: DocumentReference; trade: TradeDoc<Timestamp> }> {
  const ref = trades(db).doc(tradeId);
  const snap = await tx.get(ref);
  const trade = snap.data() as TradeDoc<Timestamp> | undefined;
  if (!snap.exists || !trade || !Array.isArray(trade.parties) || !trade.parties.includes(uid)) return refuseTrade('NOT_FOUND');
  return { ref, trade };
}

/** TRADE-060 (5), (6). */
function checkOpen(trade: TradeDoc, expectedRevision: number): void {
  if (trade.status !== 'pending') refuseTrade('TRADE_CLOSED', { status: trade.status });
  if (trade.revision !== expectedRevision) refuseTrade('STALE_REVISION');
}

const other = (trade: Pick<TradeDoc, 'parties'>, uid: string): string => trade.parties.find((p) => p !== uid) ?? uid;
const lastEntry = (trade: TradeDoc) => trade.history[trade.history.length - 1];
/** TRADE-063 / TRADE-064 / TRADE-065 retries: closed at this revision by this caller's own action. */
const closedByMe = (trade: TradeDoc, uid: string, revision: number, status: TradeStatus, action: TradeHistoryEntry['action']) =>
  trade.status === status && trade.revision === revision && lastEntry(trade)?.action === action && lastEntry(trade)?.by === uid;

/** TRADE-140: the open-trade limits for a new trade between `me` and `friend`. */
async function checkOpenLimits(tx: Transaction, db: Firestore, me: string, friend: string): Promise<void> {
  const open = (uid: string) => trades(db).where('parties', 'array-contains', uid).where('status', '==', 'pending');
  const mine = await tx.get(open(me));
  const theirs = await tx.get(open(friend).count());
  const pair = mine.docs.filter((d) => (d.get('parties') as string[]).includes(friend)).length;
  if (pair >= TRADE_MAX_OPEN_PER_PAIR) refuseTrade('TOO_MANY_OPEN_PAIR');
  if (mine.size >= TRADE_MAX_OPEN_PER_USER) refuseTrade('TOO_MANY_OPEN_USER', { whose: 'self' });
  if (theirs.data().count >= TRADE_MAX_OPEN_PER_USER) refuseTrade('TOO_MANY_OPEN_USER', { whose: 'friend' });
}

/** TRADE-084: a party whose data can't be used. */
function checkReady(me: ReadUser, friend: ReadUser): void {
  if (!me.data.ready) refuseTrade('DATA_NOT_READY', { whose: 'self' });
  if (!friend.data.ready) refuseTrade('DATA_NOT_READY', { whose: 'friend' });
}

/** TRADE-081 / TRADE-082: every short line fails the whole call; the reason follows the first short side. */
function checkOffer(lines: TradeShortLine[]): void {
  if (!lines.length) return;
  refuseTrade(lines[0].side === 'self' ? 'SENDING_UNAVAILABLE' : 'RECEIVING_UNAVAILABLE', { lines });
}

const closeFields = (now: number) => ({
  awaiting: null,
  closedAt: FieldValue.serverTimestamp(),
  expireAt: Timestamp.fromMillis(now + TRADE_RETENTION_MS),
  updatedAt: FieldValue.serverTimestamp(),
});

/** TRADE-061. */
export async function propose(uid: string, data: unknown): Promise<TradeResult> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, uid);
    const tradeId = tradeIdArg(data);
    const friend = friendArg(data);
    const sides = sidesArg(data);
    // Retry (TRADE-060, TRADE-061): the same caller's revision 1 comes back unchanged; anyone else's id is BAD_LINE.
    const existing = await tx.get(trades(db).doc(tradeId));
    if (existing.exists) {
      const t = existing.data() as TradeDoc;
      if (t.initiator === uid && t.revision === 1) return { tradeId, revision: 1, status: t.status };
      return refuseTrade('BAD_LINE');
    }
    if (friend === uid) refuseTrade('SELF_TRADE');
    const friendAccount = await checkFriends(tx, db, uid, friend);
    checkLines(sides.sending, sides.receiving, sides.emptySide);
    await checkOpenLimits(tx, db, uid, friend);
    const me = await readTradeUser(tx, db, uid);
    const them = await readTradeUser(tx, db, friend, true);
    checkReady(me, them);
    checkOffer(offerShortLines(me.data, them.data, sides.sending, sides.receiving));

    const at = Timestamp.now();
    const sending = sortLines(sides.sending);
    const receiving = sortLines(sides.receiving);
    const friendName = typeof friendAccount.get('username') === 'string' ? (friendAccount.get('username') as string) : null;
    const doc: TradeDoc<Timestamp | FieldValue> = {
      schemaVersion: 1,
      parties: [uid, friend].sort(),
      partyNames: { [uid]: myName, [friend]: friendName },
      initiator: uid,
      proposer: uid,
      awaiting: friend,
      status: 'pending',
      cancelReason: null,
      revision: 1,
      sending,
      receiving,
      emptySide: sides.emptySide,
      history: [{ revision: 1, by: uid, action: 'proposed', at, sending, receiving, emptySide: sides.emptySide }],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      closedAt: null,
      expireAt: null,
    };
    tx.create(trades(db).doc(tradeId), doc);
    return { tradeId, revision: 1, status: 'pending' };
  });
}

/** TRADE-062. */
export async function counter(uid: string, data: unknown): Promise<TradeResult> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, uid);
    const tradeId = tradeIdArg(data);
    const expected = revisionArg(data);
    const sides = sidesArg(data);
    const { ref, trade } = await readTrade(tx, db, tradeId, uid);
    checkOpen(trade, expected);
    if (trade.awaiting !== uid) refuseTrade('NOT_YOUR_TURN');
    const friend = other(trade, uid);
    await checkFriends(tx, db, uid, friend);
    checkLines(sides.sending, sides.receiving, sides.emptySide);
    if (isSameExchange(trade, sides)) refuseTrade('NO_CHANGE');
    const me = await readTradeUser(tx, db, uid);
    const them = await readTradeUser(tx, db, friend, true);
    checkReady(me, them);
    // TRADE-019: in a counter a Receiving line may hold up to allowedReceive.
    const limit = (f: typeof them.data, k: string, c: string) =>
      allowedReceive(visibleAvailability(f, k, c).visibleAvailable, tradeAvailability(f, k, c).available, offeredBefore(trade, friend, k, c));
    checkOffer(offerShortLines(me.data, them.data, sides.sending, sides.receiving, limit));

    const revision = trade.revision + 1;
    const sending = sortLines(sides.sending);
    const receiving = sortLines(sides.receiving);
    const entry: TradeHistoryEntry<Timestamp> = {
      revision,
      by: uid,
      action: 'countered',
      at: Timestamp.now(),
      sending,
      receiving,
      emptySide: sides.emptySide,
    };
    tx.update(ref, {
      revision,
      proposer: uid,
      awaiting: friend,
      sending,
      receiving,
      emptySide: sides.emptySide,
      history: compactHistory([...trade.history, entry]),
      [`partyNames.${uid}`]: myName,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { tradeId, revision, status: 'pending' };
  });
}

/** TRADE-064. */
export async function decline(uid: string, data: unknown): Promise<TradeResult> {
  return close(uid, data, 'declined');
}

/** TRADE-065. */
export async function cancel(uid: string, data: unknown): Promise<TradeResult> {
  return close(uid, data, 'cancelled');
}

async function close(uid: string, data: unknown, status: 'declined' | 'cancelled'): Promise<TradeResult> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, uid);
    const tradeId = tradeIdArg(data);
    const expected = revisionArg(data);
    const { ref, trade } = await readTrade(tx, db, tradeId, uid);
    if (closedByMe(trade, uid, expected, status, status)) return { tradeId, revision: expected, status };
    checkOpen(trade, expected);
    // TRADE-032: the awaiting party declines, the proposer cancels. Friendship isn't needed to close (TRADE-001).
    if (status === 'declined' && trade.awaiting !== uid) refuseTrade('NOT_YOUR_TURN');
    if (status === 'cancelled' && trade.proposer !== uid) refuseTrade('NOT_PROPOSER');
    const now = Date.now();
    const entry: TradeHistoryEntry<Timestamp> = { revision: trade.revision, by: uid, action: status, at: Timestamp.fromMillis(now) };
    if (status === 'cancelled') entry.reason = 'byProposer';
    tx.update(ref, {
      status,
      ...(status === 'cancelled' ? { cancelReason: 'byProposer' } : {}),
      ...closeFields(now),
      history: [...trade.history, entry],
      [`partyNames.${uid}`]: myName,
    });
    return { tradeId, revision: trade.revision, status };
  });
}

/** A receipt as the caller gets it back (TRADE-063: without `deltas`, times in ms). */
function receiptReply(r: TradeReceipt<unknown>): AcceptTradeResult['receipt'] {
  const { deltas: _d, ...rest } = r;
  void _d;
  return { ...rest, syncedAt: toMs(r.syncedAt) ?? 0, expireAt: toMs(r.expireAt) ?? 0 };
}

/** SYNC-013 / SYNC-020 / SYNC-021 values as Firestore stores them. */
const cardValue = (c: PlanCard) => ({ q: c.q, t: c.t, p: c.p, ...(c.m ? { m: c.m } : {}) });
const wishValue = (e: PlanWish) =>
  'deleted' in e
    ? { deleted: true, updatedAt: Timestamp.fromMillis(e.updatedAt) }
    : { ...e, createdAt: Timestamp.fromMillis(e.createdAt), updatedAt: Timestamp.fromMillis(e.updatedAt) };

/**
 * TRADE-095: one user's writes. State documents: one `FieldPath` per changed item, `updatedAt` = S, `syncedAt` = server
 * time (a missing `state/collection` is created whole). Decks: one `update()` of `copies`, `copyMarks`, `copiesUpdatedAt` = S and
 * `syncedAt` only (TRADE-090). `state/locks`, `state/tags` and `users/{uid}` are never written.
 */
function writeUser(tx: Transaction, db: Firestore, uid: string, w: UserWrites, stamp: number, exists: ReadUser['exists']): void {
  const r = userRefs(db, uid);
  const S = Timestamp.fromMillis(stamp);
  const synced = FieldValue.serverTimestamp();
  const mapUpdate = (ref: DocumentReference, field: string, values: Record<string, unknown>) => {
    const pairs: unknown[] = [new FieldPath('updatedAt'), S, new FieldPath('syncedAt'), synced];
    for (const [k, v] of Object.entries(values)) pairs.push(new FieldPath(field, k), v);
    const [first, value, ...more] = pairs as [FieldPath, unknown, ...unknown[]];
    tx.update(ref, first, value, ...more);
  };
  const cards = Object.fromEntries(Object.entries(w.cards).map(([k, c]) => [k, cardValue(c)]));
  if (Object.keys(cards).length) {
    if (exists.collection) mapUpdate(r.collection, 'cards', cards);
    else tx.set(r.collection, { schemaVersion: 1, updatedAt: S, syncedAt: synced, catalogVersion: '', cards });
  }
  if (Object.keys(w.placements).length && exists.folders) mapUpdate(r.folders, 'placements', w.placements);
  if (Object.keys(w.wishlist).length && exists.wishlist) {
    mapUpdate(r.wishlist, 'entries', Object.fromEntries(Object.entries(w.wishlist).map(([id, e]) => [id, wishValue(e)])));
  }
  for (const [id, copies] of Object.entries(w.decks)) {
    // TRADE-090 / SYNC-018 (g), (h) v0.40 (H-1521): `copyMarks` with `copies`, deleted when no marked copy is left.
    const marks = w.deckMarks[id] ?? null;
    tx.update(r.decks.doc(id), { copies, copyMarks: marks ?? FieldValue.delete(), copiesUpdatedAt: S, syncedAt: synced });
  }
}

/**
 * TRADE-094 (H-1770, H-1851): which ids are one printing, from the bundled card snapshot and the stand-in list. Read only
 * when someone receives a card on their wishlist, outside the transaction (public card data, written once a day). Null
 * when it can't be read or used: each stored id then stands for itself, and the trade goes through.
 */
async function idsForArrivals(db: Firestore, trade: TradeDoc<Timestamp>, users: Record<string, ReadUser['data']>): Promise<PrintingIds | null> {
  const needed = Object.entries(users).some(([uid, u]) => {
    const received = new Set((uid === trade.proposer ? trade.receiving : trade.sending).map((l) => l.cardKey));
    return Object.values(u.wishlist ?? {}).some((e) => 'cardKey' in e && received.has(e.cardKey));
  });
  if (!needed) return null;
  try {
    const snap = await db.doc(STAND_IN_DOC_PATH).get();
    if (!snap.exists) return null;
    const list = readStandInList(snap.data());
    if ('unusable' in list) throw new Error(list.unusable);
    const refs = bundledSnapshot();
    return printingIds(refs.printings, refs.sets.map((x) => x.code), { ...list, enabled: snap.get('enabled') === true });
  } catch (e) {
    logger.warn('acceptTrade: stand-in list not used', { reason: (e as Error)?.message ?? String(e) });
    return null;
  }
}

/** TRADE-063 / TRADE-090…099. */
export async function accept(uid: string, data: unknown, clock: () => number = Date.now): Promise<AcceptTradeResult> {
  const db = getFirestore();
  return db.runTransaction(async (tx) => {
    const myName = await callerName(tx, db, uid);
    const tradeId = tradeIdArg(data);
    const expected = revisionArg(data);
    const { ref, trade } = await readTrade(tx, db, tradeId, uid);
    if (closedByMe(trade, uid, expected, 'accepted', 'accepted')) {
      // Retry: the same result from the caller's receipt; nothing is written again.
      const receipt = await tx.get(userRefs(db, uid).receipts.doc(tradeId));
      return { tradeId, revision: expected, status: 'accepted', receipt: receiptReply(receipt.data() as TradeReceipt) };
    }
    checkOpen(trade, expected);
    if (trade.awaiting !== uid) refuseTrade('NOT_YOUR_TURN');
    const proposer = trade.proposer;
    await checkFriends(tx, db, uid, proposer);
    const me = await readTradeUser(tx, db, uid);
    const them = await readTradeUser(tx, db, proposer);
    const users = { [uid]: me.data, [proposer]: them.data };
    const ids = await idsForArrivals(db, trade, users);
    const now = clock();
    const plan = planTradeAccept({
      proposer,
      awaiting: uid,
      sending: trade.sending,
      receiving: trade.receiving,
      users,
      now,
      printingIds: ids,
    });
    if (!plan.ok) {
      // TRADE-099: nothing is written; the trade stays pending at the same revision.
      if (plan.reason === 'DATA_NOT_READY') refuseTrade('DATA_NOT_READY', { whose: plan.whose === uid ? 'self' : 'friend' });
      if (plan.reason === 'ACCEPT_UNAVAILABLE') refuseTrade('ACCEPT_UNAVAILABLE', { lines: plan.lines });
      return refuseTrade('TOO_LARGE');
    }
    writeUser(tx, db, uid, plan.writes[uid], plan.stamp, me.exists);
    writeUser(tx, db, proposer, plan.writes[proposer], plan.stamp, them.exists);
    const expireAt = Timestamp.fromMillis(now + TRADE_RETENTION_MS);
    const receiptDoc = (body: ReceiptBody): TradeReceipt<Timestamp | FieldValue> => ({
      schemaVersion: 1,
      tradeId,
      revision: trade.revision,
      ...body,
      syncedAt: FieldValue.serverTimestamp(),
      expireAt,
    });
    for (const owner of [uid, proposer]) tx.set(userRefs(db, owner).receipts.doc(tradeId), receiptDoc(plan.receipts[owner]));
    const entry: TradeHistoryEntry<Timestamp> = { revision: trade.revision, by: uid, action: 'accepted', at: Timestamp.fromMillis(now) };
    tx.update(ref, {
      status: 'accepted',
      ...closeFields(now),
      history: [...trade.history, entry],
      [`partyNames.${uid}`]: myName,
    });
    const mine = plan.receipts[uid];
    return {
      tradeId,
      revision: trade.revision,
      status: 'accepted',
      receipt: {
        schemaVersion: 1,
        tradeId,
        revision: trade.revision,
        stamp: mine.stamp,
        docs: mine.docs,
        sent: mine.sent,
        received: mine.received,
        taken: mine.taken,
        wishlistRemoved: mine.wishlistRemoved,
        decksShort: mine.decksShort,
        syncedAt: now,
        expireAt: now + TRADE_RETENTION_MS,
      },
    };
  });
}

const call = <T>(handler: (uid: string, data: unknown) => Promise<T>) =>
  onCall({ region: REGION }, (request: CallableRequest): Promise<T> => {
    if (!request.auth?.uid) refuseTrade('UNAUTHENTICATED');
    return handler(requireAuth(request), request.data);
  });

/** TRADE-061. */
export const proposeTrade = call(propose);
/** TRADE-062. */
export const counterTrade = call(counter);
/** TRADE-063. */
export const acceptTrade = call((uid, data) => accept(uid, data));
/** TRADE-064. */
export const declineTrade = call(decline);
/** TRADE-065. */
export const cancelTrade = call(cancel);
