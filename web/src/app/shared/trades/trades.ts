/**
 * SPEC-019 Trades 0.1.4 (H-880), browser side, pure: no Angular, no storage, no Firebase.
 * The trade record, the callables' shapes and the line rules come from the repo-root `shared/trades.ts` (the functions
 * use the same file); this file adds the `TradesRemote` port the Firebase adapter implements, the trade id, and the
 * TRADE-150 messages built from an error's `details` (TRADE-066: the server sends no display text).
 */
import type {
  AcceptTradeResult,
  CounterTradeInput,
  ProposeTradeInput,
  TradeActionInput,
  TradeDoc,
  TradeErrorDetails,
  TradeErrorReason,
  TradeResult,
  TradeReceiptSummary,
  TradeShortLine,
} from '@shared/trades';

export {
  allowedReceive,
  awaitingCount,
  checkLineRules,
  copiesOf,
  swappedRevision,
  viewerSides,
  TRADE_MAX_COUNT,
  TRADE_MAX_LINES,
  type AcceptTradeResult,
  type EmptySide,
  type TradeDoc,
  type TradeErrorDetails,
  type TradeErrorReason,
  type TradeLine,
  type TradeResult,
  type TradeStatus,
} from '@shared/trades';

/** A trade as the browser holds it: the stored record with every time in ms, plus its id. */
export type TradeRow = TradeDoc<number> & { id: string };

/** Client-side reasons (TRADE-101, TRADE-150): the call wasn't sent. */
export type TradeClientReason = 'OFFLINE' | 'NOT_SYNCED';

/** A failed call (never thrown). `code` is the HttpsError status without `functions/`; `details` as the server sent it. */
export interface TradeCallFailure {
  ok: false;
  code: string;
  details: TradeErrorDetails | null;
  /** Set when the call was never sent (TRADE-101). */
  client?: TradeClientReason;
}

export type TradeCallResult<T> = { ok: true; value: T } | TradeCallFailure;

/** Stops a listener. */
export type Unsubscribe = () => void;

/**
 * The Firebase side of trades (implemented in `core/sync/adapters/trades-adapter.ts`, the only place that imports
 * `firebase`). Listeners report rows or an error; calls never throw.
 */
export interface TradesRemote {
  /** TRADE-110: `trades` where `parties` array-contains uid and `status == 'pending'`, newest `updatedAt` first.
   *  `fromServer` is false for an answer from Firestore's local cache (H-1882). */
  watchOpen(uid: string, next: (rows: TradeRow[], fromServer: boolean) => void, error: () => void): Unsubscribe;
  /** One trade (TRADE-103: did a trade that left the open list end as `accepted`?); null when gone or not readable. */
  getTrade(tradeId: string): Promise<TradeRow | null>;
  propose(input: ProposeTradeInput): Promise<TradeCallResult<TradeResult>>;
  counter(input: CounterTradeInput): Promise<TradeCallResult<TradeResult>>;
  accept(input: TradeActionInput): Promise<TradeCallResult<AcceptTradeResult>>;
  decline(input: TradeActionInput): Promise<TradeCallResult<TradeResult>>;
  cancel(input: TradeActionInput): Promise<TradeCallResult<TradeResult>>;
  // ---- H-834 (the trade screens) ----
  /**
   * TRADE-115: one trade, live; `null` when it is gone or can no longer be read. A `null` that isn't `fromServer` only
   * means the local cache doesn't hold it (H-1882).
   */
  watchTrade(tradeId: string, next: (row: TradeRow | null, fromServer: boolean) => void, error: () => void): Unsubscribe;
  /**
   * TRADE-111 History: `parties` array-contains uid, `status` in accepted / declined / cancelled, `closedAt` descending,
   * `limit` rows after `cursor` (null = the first page). Null when the read failed.
   */
  history(uid: string, cursor: TradeHistoryCursor | null, limit: number): Promise<{ rows: TradeRow[]; cursor: TradeHistoryCursor | null } | null>;
  /** TRADE-114: my receipt of an accepted trade (own places only), or null. */
  getReceipt(uid: string, tradeId: string): Promise<TradeReceiptView | null>;
}

/** An opaque "after this row" cursor for the History query (the adapter's last document). */
export interface TradeHistoryCursor {
  readonly __tradeHistoryCursor: true;
}

/** The display part of a receipt (TRADE-104, TRADE-114), times in ms. */
export type TradeReceiptView = TradeReceiptSummary & { tradeId: string; revision: number; stamp: number };

const ID_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** TRADE-061: a new trade id, 20 random characters [0-9A-Za-z], made once per new trade. */
export function newTradeId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = '';
  while (out.length < 20) {
    for (const b of random(32)) {
      if (b < 248 && out.length < 20) out += ID_CHARS[b % 62]; // 248 = 4 × 62: no modulo bias
    }
  }
  return out;
}

/** TRADE-150: "a", "a and b", "a, b and c", then "a, b, c and n more". */
export function listText(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length <= 3) return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  return `${items.slice(0, 3).join(', ')} and ${items.length - 3} more`;
}

/** What the messages need from the screen: the friend's name and a card's "`<name>` (`<printing label>`)". */
export interface TradeTextContext {
  friend: string;
  /** TRADE-150: "`<card name>` (`<printing label>`)", or "`<card name>` (no printing)" for `u` (H-1212, B6). */
  cardLabel?: (cardKey: string, copyKey: string) => string;
}

const defaultLabel = (cardKey: string, copyKey: string) => `${cardKey} (${copyKey === 'u' ? 'no printing' : copyKey})`;

/** TRADE-150 offline / not synced / unknown. */
export const TRADE_MESSAGES = {
  // T12 (H-1423, RJ 2026-12-13 "all copy as proposed").
  OFFLINE: 'Offline.',
  NOT_SYNCED: 'Changes not synced. Try again.',
  unknown: "Couldn't reach the server. Try again.",
} as const;

/**
 * TRADE-150: the message for a failed call, built from its `details` and the screen's card labels (wording *default,
 * proposed*). Unknown reasons, `internal`, `unavailable` and `deadline-exceeded` get the last row.
 */
export function tradeErrorText(f: Pick<TradeCallFailure, 'details' | 'client'>, ctx: TradeTextContext): string {
  if (f.client) return TRADE_MESSAGES[f.client];
  const d = f.details;
  const label = ctx.cardLabel ?? defaultLabel;
  const friend = ctx.friend;
  const lines = (side: TradeShortLine['side']) => (d?.lines ?? []).filter((l) => l.side === side);
  const reason: TradeErrorReason | undefined = d?.reason;
  switch (reason) {
    case 'UNAUTHENTICATED':
      return 'Sign in to trade.';
    case 'NO_USERNAME':
      return 'Pick a username before you trade. You can set one in the account menu.';
    case 'SELF_TRADE':
      return "You can't trade with yourself.";
    case 'NOT_FRIENDS':
      return 'You can only trade with friends.';
    case 'NOT_FOUND':
      return "This trade isn't available any more.";
    case 'TRADE_CLOSED':
      return d?.status === 'accepted'
        ? 'This trade was already accepted.'
        : d?.status === 'declined'
          ? 'This trade was declined.'
          : 'This trade was cancelled.';
    case 'STALE_REVISION':
      return 'Trade updated.';
    case 'NOT_YOUR_TURN':
      return `It's ${friend}'s turn to answer this trade.`;
    case 'NOT_PROPOSER':
      return `Only ${friend} can cancel. Decline instead.`;
    case 'EMPTY_TRADE':
      return 'A trade needs cards on at least one side.';
    case 'SENDING_REQUIRED':
      return "Add a card to send, or tick 'I send nothing'.";
    case 'RECEIVING_REQUIRED':
      return `Add a card from ${friend}, or tick '${friend} sends nothing'.`;
    case 'SIDE_NOT_EMPTY':
      return "A side marked 'sends nothing' must be empty. Reload the page and try again.";
    case 'NO_CHANGE':
      return 'Same as the trade. Accept or change a card.';
    case 'BAD_LINE':
      return "Something in this trade isn't right. Reload the page and try again.";
    case 'TOO_MANY_LINES':
      return 'A trade can have up to 50 different cards on each side.';
    case 'COUNT_TOO_HIGH':
      return 'You can trade up to 99 copies of one printing at a time.';
    case 'TOO_MANY_OPEN_PAIR':
      return `You already have 5 open trades with ${friend}. Finish or cancel one first.`;
    case 'TOO_MANY_OPEN_USER':
      return d?.whose === 'friend'
        ? `${friend} has too many open trades right now.`
        : 'You have 50 open trades. Finish or cancel some first.';
    case 'SENDING_UNAVAILABLE':
      return `You don't have enough copies to send: ${listText(
        lines('self').map((l) => `${label(l.cardKey, l.copyKey)} (you can send ${l.available ?? 0})`),
      )}.`;
    case 'RECEIVING_UNAVAILABLE':
      return `${friend} doesn't have enough copies to trade: ${listText(
        lines('friend').map((l) => `${label(l.cardKey, l.copyKey)} (${l.available ?? 0} available)`),
      )}.`;
    case 'ACCEPT_UNAVAILABLE': {
      let text = "This trade can't go ahead, so nothing changed.";
      const mine = lines('self');
      const theirs = lines('friend');
      if (mine.length) {
        text += ` You no longer have enough of: ${listText(mine.map((l) => `${label(l.cardKey, l.copyKey)} (you have ${l.available ?? 0})`))}.`;
      }
      if (theirs.length) text += ` ${friend} no longer has enough of: ${listText(theirs.map((l) => label(l.cardKey, l.copyKey)))}.`;
      return `${text} You can counter or decline it.`;
    }
    case 'DATA_NOT_READY':
      return d?.whose === 'friend'
        ? `${friend}'s cards can't be traded right now. Try again later.`
        : "Your cards couldn't be read, so this trade can't go ahead right now. Open your Collection, then try again.";
    case 'TOO_LARGE':
      return 'This trade would make a collection too large to sync, so nothing changed.';
    default:
      return TRADE_MESSAGES.unknown;
  }
}
