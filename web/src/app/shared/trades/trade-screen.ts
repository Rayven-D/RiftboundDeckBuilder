/**
 * SPEC-019 Trades 0.1.4 (H-834): the trade screens' pure rules and words. No Angular, no storage, no Firebase.
 *
 * - The draft of a new trade or a counter (TRADE-010, 013, 014, 015, 016, 019, 140): lines per side, the two "sends
 *   nothing" boxes, the Review trade rule and its messages, the totals, and the offer the callables take.
 * - The pickers' counts (TRADE-011, 012), the Sending source note (TRADE-013, TRADE-091 order) and the pre-fills
 *   (TRADE-004 (b), (c); TRADE-019, including the reduced pre-fill after a failed accept, TRADE-099).
 * - The words shown for a stored trade, always from the viewer's side (TRADE-014a, 018, 033, 110a, 111, 112, 113, 115).
 *
 * Wording is the spec's (*default, proposed* unless SPEC-019 says RJ approved it, e.g. the One-sided sentences).
 */
import { TRADE_MAX_COUNT, TRADE_MAX_LINES, sortLines, swapEmptySide } from '@shared/trades';
import { nameKey } from '../../core/cards/name-key';
import type { CardPlaceRow, PlaceRef, PlacesView } from '../../core/copies/types';
import type { CollectionCatalogView, PlayableCard } from '../../core/decks';
import type { SearchItem } from '../search/card-search';
import type { FriendView } from '../friends/friend-view';
import { TRADE_BANNER_TEXT } from './trade-banner-text';
import { copiesOf, viewerSides, type EmptySide, type TradeLine, type TradeRow } from './trades';

// ---------------------------------------------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------------------------------------------

const cards = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'card' : 'cards'}`;
const copies = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'copy' : 'copies'}`;

/** SPEC-019 strings (brief §7, §4.5, §9; *default, proposed* except where the spec names RJ). */
export const TRADE_TEXT = {
  newTitle: (f: string) => `Trade with ${f}`,
  counterTitle: (f: string) => `Counter ${f}'s trade`,
  sending: 'Sending',
  receiving: 'Receiving',
  /** TRADE-016 v0.1.19 (H-1212): "Sending" with the chip "3 cards". */
  headingCount: (n: number) => cards(n),
  iSendNothing: 'I send nothing',
  /** TRADE-014 (RJ-approved wording, brief §11.10). */
  theySendNothing: (f: string) => `${f} sends nothing (a gift)`,
  addMine: 'Add your cards',
  addTheirs: (f: string) => `Add ${f}'s cards`,
  /** T4 (H-1423): one short line under either column's Add button. */
  noLines: 'No cards yet.',
  reviewTrade: 'Review trade',
  cancel: 'Cancel',
  /** TRADE-013: the picker's reason at the maximum (T6, H-1423: the editor line no longer shows it; + is disabled). */
  maxMine: "That's all you can send.",
  maxTheirs: (f: string) => `That's all ${f} can send.`,
  fewer: (card: string) => `Fewer ${card}`,
  more: (card: string) => `More ${card}`,
  remove: (card: string) => `Remove ${card}`,
  printingNotSpecified: 'Printing not specified',
  tooManyLines: `A trade can have up to ${TRADE_MAX_LINES} different cards on each side.`,
  // Review dialog (TRADE-015)
  reviewTitle: (f: string) => `Send this trade to ${f}?`,
  reviewCounterTitle: (f: string) => `Send this counter-offer to ${f}?`,
  youGive: (n: number) => `You give (${n})`,
  youGet: (n: number) => `You get (${n})`,
  reviewDeckNote: (deck: string) => `comes from ${deck}; that deck will be missing it`,
  /** T3 (H-1423): no Card Inbox clause (it was wrong on a gift, sweep finding 8). */
  reviewFooter: (f: string) => `Nothing changes until ${f} accepts.`,
  back: 'Back',
  sendTrade: 'Send trade',
  sendCounter: 'Send counter-offer',
  sending_: 'Sending…',
  /** Brief §7.4: a send that failed without a TRADE-150 reason. */
  sendFailed: "Couldn't send the trade. Check your connection and try again.",
  // Notices for the person acting (TRADE-113)
  sent: (f: string) => `Trade sent to ${f}.`,
  counterSent: (f: string) => `Counter-offer sent to ${f}.`,
  declined: 'Trade declined.',
  cancelled: 'Trade cancelled.',
  view: 'View',
  // Leave warning (TRADE-017)
  discardTitle: 'Discard this trade?',
  discard: 'Discard',
  keepEditing: 'Keep editing',
  // One-sided tag (TRADE-014a)
  oneSided: 'One-sided',
  nothing: 'Nothing',
  // Trade page (TRADE-018)
  tradeFrom: (f: string) => `Trade from ${f}`,
  tradeWith: (f: string) => `Trade with ${f}`,
  newTrade: 'New trade',
  /** TRADE-018 v0.1.19: plain text (the tab title), "Counter-offer, round 2"; on the page "Counter-offer" [Round 2]. */
  roundN: (n: number) => `Counter-offer, round ${n}`,
  roundChip: (n: number) => `Round ${n}`,
  waitingForYou: 'Waiting for you',
  waitingFor: (f: string) => `Waiting for ${f}`,
  decline: 'Decline',
  counter: 'Counter',
  acceptTrade: 'Accept trade',
  accepting: 'Accepting…',
  cancelTrade: 'Cancel trade',
  keepTrade: 'Keep trade',
  acceptTitle: (f: string) => `Accept ${f}'s trade?`,
  cancelTitle: 'Cancel this trade?',
  cancelBody: (f: string) => `${f} won't be able to accept it.`,
  declineTitle: (f: string) => `Decline ${f}'s trade?`,
  declineBody: 'The trade ends.', // T11 (H-1423)
  declineConfirm: 'Decline trade',
  /** T13 (H-1423): one form for availability everywhere. */
  available: (a: number) => `${a} available`,
  /** FRND-C10 (H-1423): the friend picker's tile. */
  canSend: (a: number) => `Can send ${a}`,
  /** FRND-C10: a tile whose copies are all in locked decks (the chip says how many). */
  locked: 'Locked',
  historyHeading: 'History',
  offerNotKept: 'Offer details not kept',
  /** FRND-C16 (H-1423): "From Card Inbox (3)". */
  takenFrom: (list: string) => `From ${list}`,
  addedToInbox: 'Added to Card Inbox',
  notFoundHeading: 'Trade not found',
  backToTrades: 'Back to Trades',
  trades: 'Trades',
  showIt: 'Show it',
  cancelledBeforeAccept: (f: string) => `${f} cancelled this trade before you accepted.`,
  // Trades tab (TRADE-111)
  groupWaitingForYou: 'Waiting for you',
  groupWaitingForFriends: 'Waiting for friends',
  groupHistory: 'History',
  noTrades: 'No trades yet',
  /** TRADE-111a (f): read out while the tab loads, not shown. */
  loading: 'Loading your trades…',
  /** TRADE-111a (d): after the pictured cards' names, heard only. */
  andMore: (n: number) => `and ${n} more`,
  review: 'Review',
  showOlder: 'Show older trades',
  // Filter by friend (TRADE-111 v0.1.13, H-1125)
  showingWith: (f: string) => `Showing trades with ${f}`,
  showAll: 'Show all trades',
  noTradesWith: (f: string) => `No trades with ${f}.`,
  historyFailed: "Couldn't load your trade history. Check your connection and try again.",
  tryAgain: 'Try again',
  loadFailed: "Couldn't load your trades. Check your connection and try again.",
  // Sign-in notice (TRADE-110a): viewTrades, dismiss
  ...TRADE_BANNER_TEXT,
  deletedAccount: 'Deleted account',
  offline: "You're offline.",
  pickerNone: (whose: string) => `${whose} no cards to trade.`,
  add: 'Add',
  added: (card: string) => `Added ${card}.`,
  removed: (card: string) => `Removed one ${card}.`,
  close: 'Close',
  changedTag: 'changed',
  newTag: 'new',
} as const;

// ---------------------------------------------------------------------------------------------------------------
// The draft (TRADE-010, 013, 014, 015, 016, 140)
// ---------------------------------------------------------------------------------------------------------------

/** The viewer's two columns: `give` = Sending, `get` = Receiving (TRADE-010). */
export type Side = 'give' | 'get';

/**
 * A trade being written. The lines of a column whose "sends nothing" box is ticked stay here (kept in memory, TRADE-014)
 * and come back when it is unticked; only the shown lines are sent.
 */
export interface TradeDraft {
  readonly give: readonly TradeLine[];
  readonly get: readonly TradeLine[];
  /** "I send nothing" (Sending). */
  readonly giveNothing: boolean;
  /** "`<friend>` sends nothing (a gift)" (Receiving). */
  readonly getNothing: boolean;
}

export const emptyDraft = (): TradeDraft => ({ give: [], get: [], giveNothing: false, getNothing: false });

const boxOf = (side: Side): 'giveNothing' | 'getNothing' => (side === 'give' ? 'giveNothing' : 'getNothing');
const other = (side: Side): Side => (side === 'give' ? 'get' : 'give');

/** TRADE-014: only one box can be ticked; while one is ticked the other is `aria-disabled`. */
export function nothingDisabled(d: TradeDraft, side: Side): boolean {
  return d[boxOf(other(side))];
}

/** TRADE-014: tick or untick a column's box. A disabled box (the other is ticked) changes nothing. */
export function toggleNothing(d: TradeDraft, side: Side): TradeDraft {
  if (nothingDisabled(d, side)) return d;
  return { ...d, [boxOf(side)]: !d[boxOf(side)] };
}

/** The lines a column shows (and sends): none while its box is ticked. */
export function shownLines(d: TradeDraft, side: Side): readonly TradeLine[] {
  return d[boxOf(side)] ? [] : d[side];
}

/** TRADE-034: the offer as the callables take it, relative to the viewer (who becomes the proposer). */
export function draftOffer(d: TradeDraft): { sending: TradeLine[]; receiving: TradeLine[]; emptySide: EmptySide } {
  return {
    sending: sortLines(shownLines(d, 'give')),
    receiving: sortLines(shownLines(d, 'get')),
    emptySide: d.giveNothing ? 'sending' : d.getNothing ? 'receiving' : 'none',
  };
}

/**
 * TRADE-015: null when Review trade works (each column has a card or its box ticked); otherwise the message for the
 * first empty column. When the other column's box is ticked the message drops the tick hint (that box is disabled).
 */
export function reviewBlock(d: TradeDraft, friend: string): string | null {
  if (!d.giveNothing && shownLines(d, 'give').length === 0) {
    return d.getNothing ? 'Add a card to send. A trade needs cards on at least one side.' : "Add a card to send, or tick 'I send nothing'.";
  }
  if (!d.getNothing && shownLines(d, 'get').length === 0) {
    return d.giveNothing
      ? `Add a card from ${friend}. A trade needs cards on at least one side.`
      : `Add a card from ${friend}, or tick '${friend} sends nothing'.`;
  }
  return null;
}

/** TRADE-013 / TRADE-140: a line's stepper maximum. */
export const stepMax = (available: number): number => Math.max(0, Math.min(available, TRADE_MAX_COUNT));

const sameKey = (l: Pick<TradeLine, 'cardKey' | 'copyKey'>, k: string, c: string) => l.cardKey === k && l.copyKey === c;

/**
 * Adds one copy of (k, c) to a column (the picker's Add): one more on an existing line up to `max`, or a new line of 1.
 * TRADE-140: no 51st line, never above 99. Returns the same draft when nothing can be added.
 */
export function addCopy(d: TradeDraft, side: Side, cardKey: string, copyKey: string, max: number): TradeDraft {
  const lines = d[side];
  const cap = stepMax(max);
  const i = lines.findIndex((l) => sameKey(l, cardKey, copyKey));
  if (i >= 0) {
    if (lines[i].count >= cap) return d;
    return { ...d, [side]: lines.map((l, j) => (j === i ? { ...l, count: l.count + 1 } : l)) };
  }
  if (cap < 1 || lines.length >= TRADE_MAX_LINES) return d;
  return { ...d, [side]: [...lines, { cardKey, copyKey, count: 1 }] };
}

/** TRADE-013: the stepper; the count stays in 1..min(max, 99). */
export function setCount(d: TradeDraft, side: Side, cardKey: string, copyKey: string, count: number, max: number): TradeDraft {
  const n = Math.max(1, Math.min(Math.trunc(count), Math.max(1, stepMax(max))));
  return { ...d, [side]: d[side].map((l) => (sameKey(l, cardKey, copyKey) ? { ...l, count: n } : l)) };
}

/**
 * SPEC-014 SEARCH-069 (e), AC 25i (H-1201; *default, proposed*): the picker's "Remove 1" lowers the line by 1 and
 * removes it at 0.
 */
export function removeCopy(d: TradeDraft, side: Side, cardKey: string, copyKey: string): TradeDraft {
  const line = d[side].find((l) => sameKey(l, cardKey, copyKey));
  if (!line) return d;
  if (line.count <= 1) return removeLine(d, side, cardKey, copyKey);
  return { ...d, [side]: d[side].map((l) => (l === line ? { ...l, count: l.count - 1 } : l)) };
}

/** TRADE-013: ✕ removes the line. */
export function removeLine(d: TradeDraft, side: Side, cardKey: string, copyKey: string): TradeDraft {
  return { ...d, [side]: d[side].filter((l) => !sameKey(l, cardKey, copyKey)) };
}

/** Lines clamped to what can be sent now (`max`); a line that reaches 0 is dropped (TRADE-019 after TRADE-099). */
export function clampLines(lines: readonly TradeLine[], max: (l: TradeLine) => number): TradeLine[] {
  const out: TradeLine[] = [];
  for (const l of lines) {
    const n = Math.min(l.count, stepMax(max(l)));
    if (n >= 1) out.push({ ...l, count: n });
  }
  return out;
}

/** "(gift)" when the proposer's Receiving is empty, "(one-sided)" when their Sending is (TRADE-014a, relative to the proposer). */
const kindOf = (proposerEmpty: EmptySide): 'gift' | 'one-sided' | null =>
  proposerEmpty === 'receiving' ? 'gift' : proposerEmpty === 'sending' ? 'one-sided' : null;

/**
 * TRADE-016 / TRADE-111 v0.1.19 (H-1212, idea B): a give / get summary as separate items ("You give 2", "You get 1")
 * and an optional chip, "Gift" or "One-sided" (TRADE-014a). `text` is the plain-text form (B6), "You give 2, you get 1
 * (gift)".
 */
export interface TradeSummary {
  readonly items: readonly string[];
  readonly chip: string | null;
  readonly text: string;
}

const KIND_CHIP = { gift: 'Gift', 'one-sided': 'One-sided' } as const;

function tradeSummary(items: readonly string[], kind: 'gift' | 'one-sided' | null): TradeSummary {
  const plain = items.map((s, i) => (i === 0 ? s : s.charAt(0).toLowerCase() + s.slice(1))).join(', ');
  return { items, chip: kind ? KIND_CHIP[kind] : null, text: kind ? `${plain} (${kind})` : plain };
}

/** TRADE-016: the action bar's totals, "You give a" and "You get b", plus the chip "One-sided" / "Gift". */
export function draftTotals(d: TradeDraft): TradeSummary {
  const o = draftOffer(d);
  return tradeSummary([`You give ${copiesOf(o.sending)}`, `You get ${copiesOf(o.receiving)}`], kindOf(o.emptySide));
}

/**
 * H-912 (TRADE-016's totals on the trade page's bar): "You give a" and "You get b" from the viewer's side, with the
 * "Gift" / "One-sided" chip as on the trade screen; the status stays in the meta line under the title.
 */
export function tradeTotals(trade: Pick<TradeRow, 'proposer' | 'sending' | 'receiving' | 'emptySide'>, me: string): TradeSummary {
  const v = viewerSides(trade, me);
  return tradeSummary([`You give ${copiesOf(v.give)}`, `You get ${copiesOf(v.get)}`], kindOf(trade.emptySide));
}

/** The "changed" / "new" tag of a counter's line against the offer it answers (TRADE-019; text, not colour). */
export function lineTag(original: readonly TradeLine[], l: TradeLine): 'changed' | 'new' | null {
  const o = original.find((x) => sameKey(x, l.cardKey, l.copyKey));
  if (!o) return 'new';
  return o.count === l.count ? null : 'changed';
}

/** The draft differs from where it started (TRADE-017's "changes nobody has sent"). */
export function draftChanged(start: TradeDraft, now: TradeDraft): boolean {
  const same = (a: readonly TradeLine[], b: readonly TradeLine[]) =>
    a.length === b.length && sortLines(a).every((l, i) => sameKey(l, sortLines(b)[i].cardKey, sortLines(b)[i].copyKey) && l.count === sortLines(b)[i].count);
  return !(same(start.give, now.give) && same(start.get, now.get) && start.giveNothing === now.giveNothing && start.getNothing === now.getNothing);
}

// ---------------------------------------------------------------------------------------------------------------
// Pre-fills (TRADE-004, TRADE-019)
// ---------------------------------------------------------------------------------------------------------------

/** The trade screen's query (TRADE-005; the H-860 links): `with` always, then Ask (`card` + `ask`) or Offer (`card` + `printing` + `count`). */
export interface TradeQuery {
  with: string | null;
  card: string | null;
  ask: string | null;
  printing: string | null;
  count: string | null;
}

/**
 * TRADE-004 (b): a friend's wishlist card you own. Sending gets up to `count` copies of `card`, the linked printing
 * first and then your other sendable printings in COPY-033 (b) order (an Any entry; a specific entry's count never
 * reaches past its printing). `sendableOf` = what you can send of each copy key; `order` = your copy keys of the card.
 * `samePrinting`: another id of the linked printing (SPEC-001 CARD-088), taken before the other printings (H-1811).
 * TRADE-004 (c): Ask for this card puts the shown printing ×1 in Receiving. Both boxes start unticked.
 */
export function prefillFromQuery(
  q: TradeQuery,
  order: readonly string[],
  sendableOf: (copyKey: string) => number,
  samePrinting: (copyKey: string) => boolean = () => false,
): TradeDraft {
  const d = emptyDraft();
  if (!q.card) return d;
  if (q.ask) return { ...d, get: [{ cardKey: q.card, copyKey: q.ask, count: 1 }] };
  if (!q.printing) return d;
  let left = Math.min(TRADE_MAX_COUNT * TRADE_MAX_LINES, Math.max(0, Math.trunc(Number(q.count) || 0)));
  const give: TradeLine[] = [];
  const others = order.filter((k) => k !== q.printing);
  for (const c of [q.printing, ...others.filter(samePrinting), ...others.filter((k) => !samePrinting(k))]) {
    if (left < 1) break;
    const n = Math.min(left, stepMax(sendableOf(c)));
    if (n < 1) continue;
    give.push({ cardKey: q.card, copyKey: c, count: n });
    left -= n;
  }
  return { ...d, give };
}

/**
 * TRADE-019: Counter opens the screen with the current revision swapped. From the counter author's side that is just
 * the trade as they see it: their Sending is what was asked of them, their Receiving what was offered; each box starts
 * ticked when its column is empty in the swapped revision.
 */
export function counterDraft(t: Pick<TradeRow, 'proposer' | 'sending' | 'receiving' | 'emptySide'>, me: string): TradeDraft {
  const v = viewerSides(t, me);
  return { give: [...v.give], get: [...v.get], giveNothing: v.emptySide === 'sending', getNothing: v.emptySide === 'receiving' };
}

// ---------------------------------------------------------------------------------------------------------------
// Pickers and the source note (TRADE-011, 012, 013, 091)
// ---------------------------------------------------------------------------------------------------------------

/** One copy key's counts for a picker result. */
export interface PickCounts {
  /** owned (yours) or visible (the friend's). */
  owned: number;
  /** in locked decks. */
  locked: number;
  /** what can be sent: a = owned − locked (yours), v = visibleAvailable (theirs). */
  available: number;
}

/** TRADE-011: your counts of (k, c), from your places (the send rule: anything but a locked deck). */
export function myCounts(places: PlacesView | null, cardKey: string, copyKey: string): PickCounts {
  let owned = 0;
  let locked = 0;
  for (const r of places?.byCard[cardKey]?.rows ?? []) {
    if (r.copyKey !== copyKey) continue;
    owned += r.count;
    if (r.place.kind === 'deck' && places!.byDeck[r.place.deckId]?.locked) locked += r.count;
  }
  return { owned, locked, available: Math.max(0, owned - locked) };
}

/** Your copy keys of a card, in your places' row order (Card Inbox's COPY-033 (b) order first). */
export function myCopyKeys(places: PlacesView | null, cardKey: string): string[] {
  return [...new Set((places?.byCard[cardKey]?.rows ?? []).map((r) => r.copyKey))];
}

/**
 * TRADE-012: the friend's counts of (k, c) from their `getFriendView` (hidden items are already stripped):
 * visible = the view's count; locked = the visible copies in their locked decks; v = visibleAvailable.
 */
export function friendCounts(view: FriendView | null, cardKey: string, copyKey: string): PickCounts {
  const owned = view?.collection[cardKey]?.[copyKey] ?? 0;
  let locked = 0;
  for (const d of view?.decks ?? []) if (d.locked) locked += d.copies[cardKey]?.[copyKey] ?? 0;
  locked = Math.min(owned, locked);
  return { owned, locked, available: Math.max(0, owned - locked) };
}

/** TRADE-011 / TRADE-012 v0.1.19 (H-1212): a picker count, the text and the optional "in locked decks" chip. */
export interface CountParts {
  readonly text: string;
  readonly chip: string | null;
}

const lockedChip = (c: PickCounts) => (c.locked >= 1 ? `${c.locked} in locked decks` : null);

/**
 * TRADE-011 / TRADE-012, T13 (H-1423): one form everywhere for a line or an own picker tile, "`<a>` available", plus
 * the chip "`<l>` in locked decks" only when some are locked. All locked (nothing available): the chip alone (the
 * tile's reason says "Locked", FRND-C10).
 */
export function myCountText(c: PickCounts): CountParts {
  return { text: c.available < 1 && c.locked >= 1 ? '' : TRADE_TEXT.available(c.available), chip: lockedChip(c) };
}

/**
 * FRND-C10 (H-1423): a friend picker tile, "Can send `<v>`", plus the chip; all locked: the chip alone. `picker` false
 * (the editor's Receiving lines) gives T13's "`<v>` available".
 */
export function friendCountText(c: PickCounts, picker = true): CountParts {
  if (c.available < 1 && c.locked >= 1) return { text: '', chip: lockedChip(c) };
  return { text: picker ? TRADE_TEXT.canSend(c.available) : TRADE_TEXT.available(c.available), chip: lockedChip(c) };
}

/** A picker count as plain text (B6): "4 available, 1 in locked decks". */
export const countPartsText = (c: CountParts): string => [c.text, c.chip].filter(Boolean).join(', ');

/** TRADE-011 / TRADE-012: why Add is `aria-disabled` (null when it works). FRND-C10 (H-1423): "Locked". */
export function pickBlocked(c: PickCounts): string | null {
  return c.available >= 1 ? null : TRADE_TEXT.locked;
}

/**
 * H-864 (brief H-830 §7.2): a picker's results as the SPEC-014 search's base set, one item per printing (id
 * `cardKey|copyKey`). The printing-level Set group reads the result's own printing; `u` (no printing) and a printing the
 * card data doesn't know are Unknown (SEARCH-002, SEARCH-005). A card the card data doesn't know is kept with every
 * field Unknown, so the name search still finds it by its name (*default, proposed*).
 */
export function pickSearchItems(
  rows: readonly { cardKey: string; copyKey: string; name: string }[],
  catalog: CollectionCatalogView | null,
): SearchItem[] {
  return rows.map((r) => {
    const card = catalog?.cards[r.cardKey] ?? unknownCard(r.name);
    const p = catalog?.printings[r.copyKey]; // none for `u`
    return { id: pickId(r), card, printings: p?.cardKey === card.cardKey ? [p] : [] }; // CARD-088 (4): never another card's
  });
}

/** The search item id of a picker result. */
export const pickId = (r: { cardKey: string; copyKey: string }): string => `${r.cardKey}|${r.copyKey}`;

function unknownCard(name: string): PlayableCard {
  return {
    cardKey: nameKey(name),
    name,
    type: '',
    category: 'unknown',
    domains: null,
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    stats: { energy: null, might: null, cost: null, power: null },
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    printingIds: [],
    defaultPrintingId: '',
  };
}

/** What the take order needs to know about your folders and decks (TRADE-091). */
export interface TakeOrderInfo {
  folders: Record<string, { name: string; useForDecks: boolean; createdAt: string }>;
  decks: Record<string, { name: string; createdAt: string; updatedAt: string; copiesUpdatedAt?: string; locked: boolean }>;
}

const t = (iso: string | undefined) => (iso ? Date.parse(iso) || 0 : -Infinity);
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * TRADE-013 / TRADE-091: where `count` copies of (k, c) would come from: Card Inbox, then folders (not used for decks
 * first, each newest first), then unlocked decks (least recently changed first). Locked decks are never used.
 */
export function takeSources(rows: readonly CardPlaceRow[], copyKey: string, count: number, info: TakeOrderInfo): { place: PlaceRef; count: number }[] {
  const mine = rows.filter((r) => r.copyKey === copyKey);
  const none = mine.filter((r) => r.place.kind === 'none');
  const folderId = (r: CardPlaceRow) => (r.place.kind === 'folder' ? r.place.folderId : '');
  const deckId = (r: CardPlaceRow) => (r.place.kind === 'deck' ? r.place.deckId : '');
  const folders = mine
    .filter((r) => r.place.kind === 'folder')
    .sort((a, b) => {
      const fa = info.folders[folderId(a)];
      const fb = info.folders[folderId(b)];
      if (!!fa?.useForDecks !== !!fb?.useForDecks) return fa?.useForDecks ? 1 : -1;
      return t(fb?.createdAt) - t(fa?.createdAt) || cmp(folderId(b), folderId(a));
    });
  const change = (id: string) => {
    const d = info.decks[id];
    return Math.max(t(d?.updatedAt), t(d?.copiesUpdatedAt));
  };
  const decks = mine
    .filter((r) => r.place.kind === 'deck' && !info.decks[deckId(r)]?.locked)
    .sort((a, b) => change(deckId(a)) - change(deckId(b)) || t(info.decks[deckId(a)]?.createdAt) - t(info.decks[deckId(b)]?.createdAt) || cmp(deckId(a), deckId(b)));
  const out: { place: PlaceRef; count: number }[] = [];
  let left = count;
  for (const r of [...none, ...folders, ...decks]) {
    if (left < 1) break;
    const n = Math.min(left, r.count);
    out.push({ place: r.place, count: n });
    left -= n;
  }
  return out;
}

/** A place's name: "Card Inbox", the folder's or the deck's name. */
export function placeLabel(p: PlaceRef, info: TakeOrderInfo): string {
  if (p.kind === 'none') return 'Card Inbox';
  if (p.kind === 'folder') return info.folders[p.folderId]?.name ?? 'a folder';
  return info.decks[p.deckId]?.name ?? 'a deck';
}

const listAnd = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/**
 * TRADE-013: the Sending line's source note. "From Card Inbox" (or the folders) is the quiet case; when any copy comes
 * from a deck it reads "`<n>` comes from `<deck>`" (`warning` set), because that deck will show the card missing.
 */
export function sourceNote(sources: readonly { place: PlaceRef; count: number }[], info: TakeOrderInfo): { text: string; warning: boolean } | null {
  if (!sources.length) return null;
  const decks = sources.filter((s) => s.place.kind === 'deck');
  if (decks.length) {
    return { text: listAnd(decks.map((s) => `${s.count} ${s.count === 1 ? 'comes' : 'come'} from ${placeLabel(s.place, info)}`)), warning: true };
  }
  return { text: `From ${listAnd([...new Set(sources.map((s) => placeLabel(s.place, info)))])}`, warning: false };
}

/** TRADE-018: the accept confirm's warning lines, one per deck that would lose a copy ("`<deck>` will be missing `<n>` `<card>`."). */
export function deckLossLines(losses: readonly { deck: string; card: string; count: number }[]): string[] {
  const byKey = new Map<string, { deck: string; card: string; count: number }>();
  for (const l of losses) {
    const k = `${l.deck}\u0000${l.card}`;
    const hit = byKey.get(k);
    if (hit) hit.count += l.count;
    else byKey.set(k, { ...l });
  }
  return [...byKey.values()].map((l) => `${l.deck} will be missing ${l.count} ${l.card}.`);
}

// ---------------------------------------------------------------------------------------------------------------
// A stored trade from the viewer's side (TRADE-014a, 018, 111, 112)
// ---------------------------------------------------------------------------------------------------------------

/** The other party's uid ('' when the account was deleted, TRADE-131). */
export function friendOf(trade: Pick<TradeRow, 'parties' | 'initiator' | 'proposer'>, me: string): string {
  return trade.parties.find((p) => p !== me) ?? '';
}

/** TRADE-054: the friend's name: the current username when known, else `partyNames`, "Deleted account" for null. */
export function friendName(trade: Pick<TradeRow, 'parties' | 'partyNames' | 'initiator' | 'proposer'>, me: string, current?: string | null): string {
  const uid = friendOf(trade, me);
  if (!uid) return TRADE_TEXT.deletedAccount;
  if (current) return current;
  const stored = trade.partyNames[uid];
  return stored ?? TRADE_TEXT.deletedAccount;
}

/** Where a One-sided sentence shows (TRADE-014a). */
export type OneSidedPlace = 'review' | 'header' | 'confirm';

/**
 * TRADE-014a: the plain sentence of a one-sided revision, by direction and for whom (RJ-approved copy, brief §7.3).
 * `proposerEmpty` is relative to the revision's author; `viewerIsProposer` says whose screen it is; `p` / `f` are the
 * proposer's and the friend's names as the viewer sees them; `n` the copies on the non-empty side. Null when the
 * revision isn't one-sided or the place has no sentence for this viewer.
 */
export function oneSidedSentence(place: OneSidedPlace, proposerEmpty: EmptySide, viewerIsProposer: boolean, p: string, f: string, n: number): string | null {
  if (proposerEmpty === 'sending') {
    if (place === 'review') return 'Sending nothing back.'; // T10 (H-1423)
    if (place === 'header') return viewerIsProposer ? 'You asked for these cards and send nothing back.' : `${p} is asking for these cards and sends nothing back.`;
    return viewerIsProposer ? null : `${p} sends nothing back. ${cards(n)} ${n === 1 ? 'leaves' : 'leave'} your collection.`;
  }
  if (proposerEmpty === 'receiving') {
    if (place === 'review') return 'A gift: nothing back.'; // T10 (H-1423)
    if (place === 'header') return viewerIsProposer ? `You're giving these cards. ${f} sends nothing back.` : `A gift from ${p}: you send nothing back.`;
    return viewerIsProposer ? null : `Gift: ${cards(n)} ${n === 1 ? 'goes' : 'go'} to your Card Inbox.`; // T10 (H-1423)
  }
  return null;
}

/**
 * TRADE-111 / TRADE-014a v0.1.19: a Trades row's summary from the viewer's side, as items plus a kind chip. Friends
 * finding 9 (H-1423, *default, proposed*): one order everywhere, "You give a" then "You get b", as the editor's Sending /
 * Receiving columns and the trade page's bar.
 */
export function rowSummary(trade: Pick<TradeRow, 'proposer' | 'sending' | 'receiving' | 'emptySide'>, me: string): TradeSummary {
  const v = viewerSides(trade, me);
  return tradeSummary([`You give ${copiesOf(v.give)}`, `You get ${copiesOf(v.get)}`], kindOf(trade.emptySide));
}

/** TRADE-018: "New trade" (round 1) or "Counter-offer, round n" (plain text); the Trades row says just "Counter-offer"
 *  (TRADE-111). On the trade page the round is a chip (`roundParts`). */
export const roundText = (revision: number, short = false): string =>
  revision <= 1 ? TRADE_TEXT.newTrade : short ? 'Counter-offer' : TRADE_TEXT.roundN(revision);

/** TRADE-018 v0.1.19 (H-1212): "New trade", or "Counter-offer" with the chip "Round n". */
export const roundParts = (revision: number): { text: string; chip: string | null } =>
  revision <= 1 ? { text: TRADE_TEXT.newTrade, chip: null } : { text: 'Counter-offer', chip: TRADE_TEXT.roundChip(revision) };

/** TRADE-018: the trade page's title from the viewer's side. */
export const tradeTitle = (trade: Pick<TradeRow, 'proposer'>, me: string, f: string): string =>
  trade.proposer === me ? TRADE_TEXT.tradeWith(f) : TRADE_TEXT.tradeFrom(f);

/** TRADE-111: a closed trade's status line and icon (never colour alone). */
export function closedStatus(trade: Pick<TradeRow, 'status' | 'cancelReason' | 'history' | 'proposer'>, me: string): { text: string; icon: 'check_circle' | 'block' | 'close' } | null {
  const last = trade.history[trade.history.length - 1];
  switch (trade.status) {
    case 'accepted':
      return { text: 'Accepted', icon: 'check_circle' };
    case 'declined':
      // FRND-C15 (H-1423): the bold name sits beside the chip, so it says just "Declined" / "Cancelled".
      return { text: last?.by === me ? 'You declined' : 'Declined', icon: 'block' };
    case 'cancelled':
      if (trade.cancelReason === 'unfriended') return { text: "Cancelled: you're no longer friends", icon: 'close' };
      if (trade.cancelReason === 'accountDeleted') return { text: 'Cancelled: account deleted', icon: 'close' };
      return { text: (last?.by ?? trade.proposer) === me ? 'You cancelled' : 'Cancelled', icon: 'close' };
    default:
      return null;
  }
}

/** TRADE-018: "Waiting for you", "Waiting for `<friend>`", or the closed text. */
export function statusText(trade: Pick<TradeRow, 'status' | 'awaiting' | 'cancelReason' | 'history' | 'proposer'>, me: string, f: string): string {
  if (trade.status === 'pending') return trade.awaiting === me ? TRADE_TEXT.waitingForYou : TRADE_TEXT.waitingFor(f);
  return closedStatus(trade, me)?.text ?? '';
}

/** TRADE-018: the accept confirm's body ("`<a>` cards leave your collection and `<b>` arrive in your Card Inbox."), the one-sided line instead when one side is empty. */
export function acceptBody(trade: Pick<TradeRow, 'proposer' | 'sending' | 'receiving' | 'emptySide'>, me: string, p: string, f: string): string {
  const v = viewerSides(trade, me);
  const a = copiesOf(v.give);
  const b = copiesOf(v.get);
  const one = oneSidedSentence('confirm', trade.emptySide, trade.proposer === me, p, f, a || b);
  if (one) return one;
  return `${cards(a)} ${a === 1 ? 'leaves' : 'leave'} your collection and ${b === 1 ? '1 card arrives' : `${b} arrive`} in your Card Inbox.`;
}

/** One round of TRADE-112's History list. */
export interface HistoryRound {
  /** TRADE-112 v0.1.19: the chip "Round n", before the label. */
  round: string;
  /** "Ana proposed", "You countered", "Cancelled (account deleted)". */
  label: string;
  at: number;
  /** null: compacted ("Offer details not kept") or not an offer. */
  sends: TradeLine[] | null;
  gets: TradeLine[] | null;
  sendsLabel: string;
  getsLabel: string;
  oneSided: boolean;
  offer: boolean;
}

/** TRADE-112: `history[]`, newest first, with "You" for the viewer and lines relative to each round's author. */
export function historyRounds(trade: Pick<TradeRow, 'history'>, me: string, f: string): HistoryRound[] {
  return [...trade.history].reverse().map((h) => {
    const you = h.by === me;
    const name = you ? 'You' : h.by === 'system' ? '' : h.by === 'deleted' ? TRADE_TEXT.deletedAccount : f;
    const offer = h.action === 'proposed' || h.action === 'countered';
    const why = h.reason === 'unfriended' ? " (you're no longer friends)" : h.reason === 'accountDeleted' ? ' (account deleted)' : '';
    // TRADE-112 v0.1.19 (H-1212): the chip "Round n" first, then "Ana proposed (why)".
    const round = `Round ${h.revision}`;
    const label = name ? `${name} ${h.action}${why}` : `${h.action.charAt(0).toUpperCase()}${h.action.slice(1)}${why}`;
    const kept = offer && (h.sending !== undefined || h.receiving !== undefined);
    return {
      round,
      label,
      at: typeof h.at === 'number' ? h.at : 0,
      sends: kept ? (h.sending ?? []) : null,
      gets: kept ? (h.receiving ?? []) : null,
      sendsLabel: you ? 'You send' : `${name} sends`,
      getsLabel: you ? 'You get' : `${name} gets`,
      oneSided: offer && (h.emptySide === 'sending' || h.emptySide === 'receiving'),
      offer,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Notices (TRADE-110a, TRADE-113, TRADE-115)
// ---------------------------------------------------------------------------------------------------------------

/** TRADE-110a (d): the sign-in notice. One trade: "`<friend>` sent you a trade." / "… a counter-offer."; 2 or more: "You have `<n>` trades waiting for you." */
export function signInNoticeText(waiting: readonly Pick<TradeRow, 'revision' | 'parties' | 'partyNames' | 'initiator' | 'proposer'>[], me: string, nameOf?: (uid: string) => string | null): string | null {
  if (waiting.length === 0) return null;
  if (waiting.length >= 2) return `You have ${waiting.length} trades waiting for you.`;
  const t1 = waiting[0];
  const f = friendName(t1, me, nameOf?.(friendOf(t1, me)));
  return t1.revision > 1 ? `${f} sent you a counter-offer.` : `${f} sent you a trade.`;
}

/** TRADE-113: the acting user's accept notice, from their receipt. */
export function acceptDoneText(receipt: { received: readonly TradeLine[]; wishlistRemoved: number; decksShort: readonly { deckName: string; missing: number }[] }): string {
  const b = copiesOf(receipt.received);
  let text = `Done. ${cards(b)} in your Card Inbox.`; // T10 (H-1423)
  text += deckShortText(receipt.decksShort);
  return text + wishlistSentence(receipt.wishlistRemoved);
}

/** TRADE-113: " `<deck>` is now `<m>` cop(y/ies) short." per deck left short (as COPY-023). */
export function deckShortText(decksShort: readonly { deckName: string; missing: number }[]): string {
  const per = new Map<string, number>();
  for (const d of decksShort) per.set(d.deckName, (per.get(d.deckName) ?? 0) + d.missing);
  return [...per].map(([name, m]) => ` ${name} is now ${copies(m)} short.`).join('');
}

/** SPEC-016 WISH-074's sentence ('' when nothing left the wishlist). */
export function wishlistSentence(removed: number): string {
  if (removed < 1) return '';
  return removed === 1 ? ' 1 card removed: you have it now.' : ` ${removed.toLocaleString('en-US')} cards removed: you have them now.`;
}

/**
 * TRADE-113 (the other party, while the app is open): what the friend did to one of my trades, from the open list before
 * and the trade after. Null when it was my own action (or nothing a notice covers).
 */
export function friendActionText(before: TradeRow | null, after: TradeRow | null, me: string, f: string): string | null {
  if (!after) return null;
  const last = after.history[after.history.length - 1];
  if (!last || last.by === me) return null;
  if (after.status === 'accepted') return `${f} accepted your trade.`;
  if (after.status === 'declined') return `${f} declined your trade.`;
  if (after.status === 'cancelled') return after.cancelReason === 'byProposer' ? `${f} cancelled the trade.` : null;
  if (after.status === 'pending' && before && after.revision > before.revision && after.proposer !== me) return `${f} sent a counter-offer.`;
  return null;
}

/**
 * TRADE-115: what happened to the trade on an open screen, compared with the revision it shows. Null when nothing
 * changed, or when the change was the viewer's own (`mine`).
 */
export function liveChange(shown: TradeRow, now: TradeRow | null, me: string, f: string): { text: string; showIt: boolean } | null {
  if (!now) return { text: `${f} cancelled this trade.`, showIt: false };
  if (now.status === shown.status && now.revision === shown.revision) return null;
  const last = now.history[now.history.length - 1];
  if (last?.by === me) return null;
  if (now.status === 'cancelled') {
    return now.cancelReason === 'unfriended' ? { text: `You're no longer friends with ${f}.`, showIt: false } : { text: `${f} cancelled this trade.`, showIt: false };
  }
  if (now.status === 'accepted') return { text: `${f} accepted this trade.`, showIt: true };
  if (now.status === 'declined') return { text: `${f} declined this trade.`, showIt: true };
  if (now.revision > shown.revision) return { text: `${f} sent a counter-offer.`, showIt: true };
  return null;
}

/** TRADE-016 heading count helper for a stored side. */
export const sideCopies = (lines: readonly TradeLine[]): number => copiesOf(lines);

/** The emptySide as the viewer sees it (for the "Nothing" column, TRADE-014a). */
export const viewerEmpty = (trade: Pick<TradeRow, 'proposer' | 'emptySide'>, me: string): EmptySide =>
  trade.proposer === me ? trade.emptySide : swapEmptySide(trade.emptySide);

/** TRADE-111 / TRADE-018: a relative time ("just now", "5 min ago", "2 h ago", then "Dec 3"); `<time>` carries the full date. */
export function relativeTime(at: number, now: number, locale = 'en-US'): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(at).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

/** TRADE-114: "Card Inbox (1), Trade binder (1), Jinx Aggro (1)" from my receipt's places (my own places only; FRND-C16). */
export function takenText(taken: readonly { place: PlaceRef; count: number }[], info: TakeOrderInfo): string {
  const per = new Map<string, number>();
  for (const t of taken) {
    const name = placeLabel(t.place, info);
    per.set(name, (per.get(name) ?? 0) + t.count);
  }
  return [...per].map(([name, n]) => `${name} (${n})`).join(', ');
}
