// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-019 Trades 0.1.4 (H-880): the trade record, the callables' names, inputs, replies and refusal reasons, the
// limits, and the pure line rules both sides use (TRADE-034, TRADE-050…056, TRADE-060…066, TRADE-140, TRADE-150).
// The availability and accept plan on the stored documents is in ./trade-plan.

import type { MarkCounts } from './marks';

// ---- Callable names (ADR-0012 section 2; region FUNCTIONS_REGION in ./username) ----
export const PROPOSE_TRADE = 'proposeTrade';
export const COUNTER_TRADE = 'counterTrade';
export const ACCEPT_TRADE = 'acceptTrade';
export const DECLINE_TRADE = 'declineTrade';
export const CANCEL_TRADE = 'cancelTrade';

// ---- Limits (TRADE-140, TRADE-056, TRADE-057; default, proposed) ----
export const TRADE_MAX_LINES = 50;
export const TRADE_MAX_COUNT = 99;
export const TRADE_MAX_OPEN_PER_PAIR = 5;
export const TRADE_MAX_OPEN_PER_USER = 50;
/** TRADE-056: lines are kept in the newest 20 `proposed` / `countered` history entries. */
export const TRADE_HISTORY_LINES_KEPT = 20;
/** TRADE-057: a closed trade (and its receipts) expires 365 days after closing. */
export const TRADE_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
/** TRADE-061: 20 characters [0-9A-Za-z], made once per new trade by the proposing client. */
export const TRADE_ID_PATTERN = /^[0-9A-Za-z]{20}$/;
/** Shape limits of a line's keys (TRADE-060 (3); the stored limits of SYNC-047). */
export const TRADE_KEY_MAX = 500;

// ---- Shapes (SPEC-019 Data contract) ----
export type TradeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
export type CancelReason = 'byProposer' | 'unfriended' | 'accountDeleted';
/** TRADE-034: which side of the revision was marked "sends nothing", relative to the revision's author. */
export type EmptySide = 'none' | 'sending' | 'receiving';

/** TRADE-053: one printing (`copyKey` = a printingId, or `u`) of one card, 1..99 copies. */
export interface TradeLine {
  cardKey: string;
  copyKey: string;
  count: number;
}

/** TRADE-055 / TRADE-056. `T` is the timestamp type (Firestore `Timestamp` on the wire, ms in the browser). */
export interface TradeHistoryEntry<T = unknown> {
  revision: number;
  by: string;
  action: 'proposed' | 'countered' | 'accepted' | 'declined' | 'cancelled';
  at: T;
  reason?: CancelReason;
  sending?: TradeLine[];
  receiving?: TradeLine[];
  emptySide?: EmptySide;
}

/** `trades/{tradeId}` (TRADE-050). Sending and Receiving are relative to `proposer` (TRADE-051). */
export interface TradeDoc<T = unknown> {
  schemaVersion: 1;
  parties: string[];
  partyNames: Record<string, string | null>;
  initiator: string;
  proposer: string;
  awaiting: string | null;
  status: TradeStatus;
  cancelReason: CancelReason | null;
  revision: number;
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
  history: TradeHistoryEntry<T>[];
  createdAt: T;
  updatedAt: T;
  closedAt: T | null;
  expireAt: T | null;
}

export type PlaceRef = { kind: 'none' } | { kind: 'folder'; folderId: string } | { kind: 'deck'; deckId: string };

/** TRADE-104: signed changes per item key, as one accept wrote them for one user. */
export interface TradeDeltas {
  /**
   * Per card: the signed `q`, each `p[printingId]`, and (SPEC-019 0.1.15 TRADE-104, SPEC-003 IMP-083) each
   * `m[copyKey].f` / `.p` / `.fp` that changed; `m` is absent when no mark changed.
   */
  cards: Record<string, { q: number; p: Record<string, number>; m?: Record<string, MarkCounts> }>;
  placements: Record<string, Record<string, number>>;
  decks: Record<string, Record<string, Record<string, number>>>;
  wishlist: Record<string, { want: number; removed: boolean }>;
  /**
   * SPEC-019 0.1.22 TRADE-104 (SPEC-015 COPY-108, H-1521): per placement key, each `m[copyKey].f` / `.p` / `.fp` that
   * changed (signed); absent when no placement mark changed.
   */
  placementMarks?: Record<string, Record<string, MarkCounts>>;
  /** SPEC-019 0.1.22 TRADE-104 (H-1521): per deck, cardKey → copyKey → each `copyMarks` count that changed (signed). */
  deckMarks?: Record<string, Record<string, Record<string, MarkCounts>>>;
}

/** The display part of a receipt (TRADE-104, TRADE-114): the user's own places only. */
export interface TradeReceiptSummary {
  sent: TradeLine[];
  received: TradeLine[];
  taken: { place: PlaceRef; cardKey: string; copyKey: string; count: number }[];
  wishlistRemoved: number;
  decksShort: { deckId: string; deckName: string; cardKey: string; missing: number }[];
}

/** `users/{uid}/tradeReceipts/{tradeId}` (TRADE-058, TRADE-104). */
export interface TradeReceipt<T = unknown> extends TradeReceiptSummary {
  schemaVersion: 1;
  tradeId: string;
  revision: number;
  /** S, the server stamp (ms) of every item the accept wrote (TRADE-095). */
  stamp: number;
  syncedAt: T;
  /** 'collection' | 'folders' | 'wishlist' | 'deck:<id>' written for this user. */
  docs: string[];
  deltas: TradeDeltas;
  expireAt: T;
}

// ---- Callables (TRADE-061…065). Lines are relative to the caller. ----
export interface ProposeTradeInput {
  tradeId: string;
  friendUid: string;
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
}
export interface CounterTradeInput {
  tradeId: string;
  expectedRevision: number;
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
}
/** accept, decline, cancel. */
export interface TradeActionInput {
  tradeId: string;
  expectedRevision: number;
}
export interface TradeResult {
  tradeId: string;
  revision: number;
  status: TradeStatus;
}
/** TRADE-063: the caller's own receipt without `deltas`; `stamp` in ms, `syncedAt` / `expireAt` in ms (wire: numbers). */
export interface AcceptTradeResult extends TradeResult {
  receipt: Omit<TradeReceipt<number>, 'deltas'>;
}

export type TradeErrorReason =
  | 'UNAUTHENTICATED'
  | 'NO_USERNAME'
  | 'SELF_TRADE'
  | 'NOT_FRIENDS'
  | 'NOT_FOUND'
  | 'TRADE_CLOSED'
  | 'STALE_REVISION'
  | 'NOT_YOUR_TURN'
  | 'NOT_PROPOSER'
  | 'EMPTY_TRADE'
  | 'SENDING_REQUIRED'
  | 'RECEIVING_REQUIRED'
  | 'SIDE_NOT_EMPTY'
  | 'NO_CHANGE'
  | 'BAD_LINE'
  | 'TOO_MANY_LINES'
  | 'COUNT_TOO_HIGH'
  | 'TOO_MANY_OPEN_PAIR'
  | 'TOO_MANY_OPEN_USER'
  | 'SENDING_UNAVAILABLE'
  | 'RECEIVING_UNAVAILABLE'
  | 'ACCEPT_UNAVAILABLE'
  | 'DATA_NOT_READY'
  | 'TOO_LARGE';

/** A short line (TRADE-081, TRADE-099). `available: null` = not shown (the friend's line at accept, TRADE-150). */
export interface TradeShortLine {
  side: 'self' | 'friend';
  cardKey: string;
  copyKey: string;
  available: number | null;
}

/** TRADE-066: the `details` of every trade `HttpsError`. */
export interface TradeErrorDetails {
  reason: TradeErrorReason;
  status?: TradeStatus;
  whose?: 'self' | 'friend';
  lines?: TradeShortLine[];
}

/** TRADE-150: the `HttpsError` code of each reason. */
export const TRADE_ERROR_CODE: Record<TradeErrorReason, string> = {
  UNAUTHENTICATED: 'unauthenticated',
  NO_USERNAME: 'failed-precondition',
  SELF_TRADE: 'invalid-argument',
  NOT_FRIENDS: 'failed-precondition',
  NOT_FOUND: 'not-found',
  TRADE_CLOSED: 'failed-precondition',
  STALE_REVISION: 'aborted',
  NOT_YOUR_TURN: 'failed-precondition',
  NOT_PROPOSER: 'failed-precondition',
  EMPTY_TRADE: 'invalid-argument',
  SENDING_REQUIRED: 'invalid-argument',
  RECEIVING_REQUIRED: 'invalid-argument',
  SIDE_NOT_EMPTY: 'invalid-argument',
  NO_CHANGE: 'invalid-argument',
  BAD_LINE: 'invalid-argument',
  TOO_MANY_LINES: 'invalid-argument',
  COUNT_TOO_HIGH: 'invalid-argument',
  TOO_MANY_OPEN_PAIR: 'resource-exhausted',
  TOO_MANY_OPEN_USER: 'resource-exhausted',
  SENDING_UNAVAILABLE: 'failed-precondition',
  RECEIVING_UNAVAILABLE: 'failed-precondition',
  ACCEPT_UNAVAILABLE: 'failed-precondition',
  DATA_NOT_READY: 'failed-precondition',
  TOO_LARGE: 'resource-exhausted',
};

// ---- Line rules ----
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isKey = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= TRADE_KEY_MAX;

/**
 * TRADE-060 (3): the input has the right shape and types. A side is an array (at most 1,000 entries, so a huge input is
 * refused before anything else) of `{ cardKey, copyKey, count }` with non-empty string keys and an integer count ≥ 1;
 * `emptySide` is one of the three values. The count's upper limit and the side's length are TRADE-140 rules
 * (`checkLineRules`). Returns the lines with only the three fields, or null (`BAD_LINE`).
 */
export function parseSides(
  sending: unknown,
  receiving: unknown,
  emptySide: unknown,
): { sending: TradeLine[]; receiving: TradeLine[]; emptySide: EmptySide } | null {
  if (emptySide !== 'none' && emptySide !== 'sending' && emptySide !== 'receiving') return null;
  const side = (v: unknown): TradeLine[] | null => {
    if (!Array.isArray(v) || v.length > 1000) return null;
    const out: TradeLine[] = [];
    for (const l of v) {
      if (!isObj(l) || !isKey(l['cardKey']) || !isKey(l['copyKey'])) return null;
      const n = l['count'];
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) return null;
      out.push({ cardKey: l['cardKey'], copyKey: l['copyKey'], count: n });
    }
    return out;
  };
  const s = side(sending);
  const r = side(receiving);
  return s && r ? { sending: s, receiving: r, emptySide } : null;
}

/** TRADE-053: sorted by `cardKey`, then `copyKey` (code-unit order). */
export function sortLines(lines: readonly TradeLine[]): TradeLine[] {
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...lines].sort((a, b) => cmp(a.cardKey, b.cardKey) || cmp(a.copyKey, b.copyKey));
}

/**
 * TRADE-060 (9): the line rules and limits, in this order: both sides empty (`EMPTY_TRADE`); a marked side that holds
 * lines (`SIDE_NOT_EMPTY`); an empty side that isn't marked (`SENDING_REQUIRED` / `RECEIVING_REQUIRED`, TRADE-034);
 * more than 50 lines on a side (`TOO_MANY_LINES`); a count above 99 (`COUNT_TOO_HIGH`); a duplicate (cardKey, copyKey)
 * on one side (`BAD_LINE`, never merged, TRADE-053). Returns null when every rule passes.
 */
export function checkLineRules(sending: readonly TradeLine[], receiving: readonly TradeLine[], emptySide: EmptySide): TradeErrorReason | null {
  if (!sending.length && !receiving.length) return 'EMPTY_TRADE';
  if ((emptySide === 'sending' && sending.length) || (emptySide === 'receiving' && receiving.length)) return 'SIDE_NOT_EMPTY';
  if (!sending.length && emptySide !== 'sending') return 'SENDING_REQUIRED';
  if (!receiving.length && emptySide !== 'receiving') return 'RECEIVING_REQUIRED';
  if (sending.length > TRADE_MAX_LINES || receiving.length > TRADE_MAX_LINES) return 'TOO_MANY_LINES';
  if ([...sending, ...receiving].some((l) => l.count > TRADE_MAX_COUNT)) return 'COUNT_TOO_HIGH';
  for (const side of [sending, receiving]) {
    const seen = new Set<string>();
    for (const l of side) {
      const k = `${l.cardKey}\u0000${l.copyKey}`;
      if (seen.has(k)) return 'BAD_LINE';
      seen.add(k);
    }
  }
  return null;
}

/** Same lines, ignoring order. */
export function sameLines(a: readonly TradeLine[], b: readonly TradeLine[]): boolean {
  if (a.length !== b.length) return false;
  const x = sortLines(a);
  const y = sortLines(b);
  return x.every((l, i) => l.cardKey === y[i].cardKey && l.copyKey === y[i].copyKey && l.count === y[i].count);
}

/** The "sends nothing" mark seen from the other party (TRADE-019: `'sending'` ↔ `'receiving'`). */
export function swapEmptySide(e: EmptySide): EmptySide {
  return e === 'sending' ? 'receiving' : e === 'receiving' ? 'sending' : 'none';
}

/**
 * TRADE-019: the counter pre-fill. The counter author's Sending is the current Receiving and their Receiving the current
 * Sending; `emptySide` swaps.
 */
export function swappedRevision(t: Pick<TradeDoc, 'sending' | 'receiving' | 'emptySide'>): {
  sending: TradeLine[];
  receiving: TradeLine[];
  emptySide: EmptySide;
} {
  return { sending: [...t.receiving], receiving: [...t.sending], emptySide: swapEmptySide(t.emptySide) };
}

/** TRADE-062: a counter that is the current revision swapped (the same exchange) is `NO_CHANGE`. */
export function isSameExchange(
  current: Pick<TradeDoc, 'sending' | 'receiving'>,
  counter: { sending: readonly TradeLine[]; receiving: readonly TradeLine[] },
): boolean {
  return sameLines(counter.sending, current.receiving) && sameLines(counter.receiving, current.sending);
}

/**
 * TRADE-010 / TRADE-018: the current revision from the viewer's side. `give` is what the viewer gives, `get` what they
 * get; `emptySide` is relative to the viewer.
 */
export function viewerSides(
  t: Pick<TradeDoc, 'proposer' | 'sending' | 'receiving' | 'emptySide'>,
  viewer: string,
): { give: TradeLine[]; get: TradeLine[]; emptySide: EmptySide } {
  if (t.proposer === viewer) return { give: t.sending, get: t.receiving, emptySide: t.emptySide };
  return { give: t.receiving, get: t.sending, emptySide: swapEmptySide(t.emptySide) };
}

/** TRADE-019: allowedReceive = min(available, max(visibleAvailable, the most the friend offered in this trade)). */
export function allowedReceive(visibleAvailable: number, available: number, offeredBefore: number): number {
  return Math.max(0, Math.min(available, Math.max(visibleAvailable, offeredBefore)));
}

/**
 * TRADE-019: the most of (cardKey, copyKey) that `friend` put in their Sending in any revision of this trade (the
 * current one and every history entry that still has its lines).
 */
export function offeredBefore(t: Pick<TradeDoc, 'proposer' | 'sending' | 'receiving' | 'history'>, friend: string, cardKey: string, copyKey: string): number {
  let most = 0;
  const look = (lines: readonly TradeLine[] | undefined) => {
    for (const l of lines ?? []) if (l.cardKey === cardKey && l.copyKey === copyKey) most = Math.max(most, l.count);
  };
  if (t.proposer === friend) look(t.sending);
  for (const h of t.history) if (h.by === friend && (h.action === 'proposed' || h.action === 'countered')) look(h.sending);
  return most;
}

/**
 * TRADE-056: keeps the lines only in the newest 20 `proposed` / `countered` entries; older ones keep `revision`, `by`,
 * `action`, `at` and `emptySide`. The input is not changed.
 */
export function compactHistory<T>(history: readonly TradeHistoryEntry<T>[]): TradeHistoryEntry<T>[] {
  let kept = 0;
  const out = [...history];
  for (let i = out.length - 1; i >= 0; i--) {
    const h = out[i];
    if (h.action !== 'proposed' && h.action !== 'countered') continue;
    kept += 1;
    if (kept > TRADE_HISTORY_LINES_KEPT && (h.sending || h.receiving)) {
      const { sending: _s, receiving: _r, ...rest } = h;
      void _s;
      void _r;
      out[i] = rest;
    }
  }
  return out;
}

/** TRADE-110: the trades part of the Friends badge: pending trades awaiting `me`. */
export function awaitingCount(trades: readonly Pick<TradeDoc, 'status' | 'awaiting'>[], me: string): number {
  return trades.filter((t) => t.status === 'pending' && t.awaiting === me).length;
}

/** The number of copies on a side. */
export const copiesOf = (lines: readonly TradeLine[]): number => lines.reduce((s, l) => s + l.count, 0);
