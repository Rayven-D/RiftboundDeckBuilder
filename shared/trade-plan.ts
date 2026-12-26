// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-019 Trades 0.1.4 (H-880): availability (TRADE-080…083), the accept plan (TRADE-090…098) and the receipts'
// deltas (TRADE-104), on the **stored** shapes of SPEC-010 (SYNC-013, SYNC-018, SYNC-020, SYNC-021) with every time
// in ms. The functions turn Firestore documents into `TradeUserData` and write the plan back; this file never reads
// or writes anything and has no clock (the caller passes `now`).
//
// Ported from web/ (one copy of the rules for the server; the browser keeps its own engine, unchanged):
// - the place order of SPEC-015 COPY-062 / COPY-033 (b) (`web/src/app/core/copies/copies.ts`, `removal.ts`), as
//   SPEC-019 TRADE-091 names it for a trade;
// - SPEC-016 `applyArrivals()` with `catalog` null (`web/src/app/core/wishlist/wishlist.ts`, WISH-070…073) and the
//   WISH-043 cap (`web/src/app/shared/storage/wishlist-entries.ts`).
import {
  MARK_KINDS,
  PLACE_MARK_ORDER,
  type CopyMarks,
  type MarkCounts,
  type MarkKind,
  type PlaceMark,
  type PlaceMarks,
  addMarks,
  cleanMarks,
  clampMarks,
  clampToCounts,
  copyMarks,
  copyPlaceMarks,
  kindCount,
  markedCount,
  marksDelta,
  takeMarks,
} from './marks';
import type { HiddenHoldings } from './friend-view';
import type { PrintingIds } from './printing-ids';
import { hiddenSets, type SharingMaps } from './sharing';
import type { PlaceRef, TradeDeltas, TradeLine, TradeReceiptSummary, TradeShortLine } from './trades';

// ---- Stored shapes, times in ms ----
/** SYNC-013: a card of `state/collection`; `{ q: 0, p: {} }` is the tombstone. */
export interface PlanCard {
  q: number;
  t: number;
  p: Record<string, number>;
  /** SYNC-013 v0.31 (SPEC-003 IMP-083): foil and promo counts per copy key; absent = all unmarked. */
  m?: CopyMarks;
}
/** SYNC-020: a folder of `state/folders` (only what the plan needs). */
export interface PlanFolder {
  live: boolean;
  useForDecks: boolean;
  createdAt: number;
}
/** SYNC-020: a placement `<folderId>|<cardKey>` → `{ c, t }`; `c: {}` is the tombstone. */
export interface PlanPlacement {
  c: Record<string, number>;
  t: number;
  /** SYNC-020 v0.40 (SPEC-015 COPY-108, H-1521): the folder's marked copies of this card; absent = all unmarked. */
  m?: CopyMarks;
}
/** SYNC-018: a deck document, as the plan needs it. */
export interface PlanDeck {
  id: string;
  /** False: a newer `schemaVersion` or an invalid document (TRADE-080, TRADE-084): its copies are unavailable and it is never written. */
  readable: boolean;
  /** False: a tombstone (it holds nothing). */
  live: boolean;
  name: string;
  createdAt: number;
  updatedAt: number;
  copiesUpdatedAt: number | null;
  /** COPY-101: cardKey → copyKey → count ≥ 1. */
  copies: Record<string, Record<string, number>>;
  /** SYNC-018 (h) v0.40 (COPY-108, H-1521): the marked copies among `copies`; absent = all unmarked. */
  copyMarks?: PlaceMarks;
  /** need(D, k): Σ qty over every zone (SPEC-015 / SPEC-008 counted zones). */
  need: Record<string, number>;
}
/** SYNC-021: a live wishlist entry. */
export interface PlanWishLive {
  cardKey: string;
  printingId: string;
  anyPrinting: boolean;
  want: number;
  fromDecks: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}
export interface PlanWishTombstone {
  deleted: true;
  updatedAt: number;
}
export type PlanWish = PlanWishLive | PlanWishTombstone;
export const isWishTombstone = (e: PlanWish): e is PlanWishTombstone => 'deleted' in e;

/** One user's data, read by the functions (TRADE-090). */
export interface TradeUserData {
  /** TRADE-084: false when the availability can't be computed (`DATA_NOT_READY`). */
  ready: boolean;
  /** `cards` of `state/collection`; null = no document (owns nothing). */
  collection: Record<string, PlanCard> | null;
  folders: Record<string, PlanFolder>;
  placements: Record<string, PlanPlacement>;
  /** Deck ids with a live v3 lock (`d|<deckId>` with `lockedAt` set, SYNC-017). */
  lockedDeckIds: readonly string[];
  decks: readonly PlanDeck[];
  /** COPY-040: tag targets (`p:<printingId>`, `u:<cardKey>`) that carry an "exclude from decks" tag. */
  excludedTargets: readonly string[];
  /** `entries` of `state/wishlist`; null = no document. */
  wishlist: Record<string, PlanWish> | null;
  /** `state/sharing` maps (FRND-040); null = no document (nothing hidden). */
  sharing?: SharingMaps | null;
  /** What the hidden decks and folders hold, as the friend view reads it (TRADE-081); absent = as `decks` and `placements` say. */
  hiddenHoldings?: HiddenHoldings;
}

// ---- Copies ----
/** owned(k, c) for every copy key of a card (COPY-002): `p[c]`, and `u` = q − Σ p. */
export function ownedCopies(card: PlanCard | undefined): Map<string, number> {
  const out = new Map<string, number>();
  if (!card || !(card.q > 0)) return out;
  let assigned = 0;
  for (const [id, raw] of Object.entries(card.p ?? {})) {
    const n = Math.max(0, Math.trunc(raw));
    if (n === 0) continue;
    out.set(id, n);
    assigned += n;
  }
  const u = Math.max(0, Math.trunc(card.q)) - assigned;
  if (u > 0) out.set('u', u);
  return out;
}

const held = (copies: Record<string, Record<string, number>> | undefined, k: string, c: string): number => {
  const n = copies?.[k]?.[c];
  return typeof n === 'number' && n > 0 ? Math.trunc(n) : 0;
};

/** SYNC-020: the cardKey of a placement key (`<folderId>|<cardKey>`, folder ids are 8 characters). */
export const placementCardKey = (key: string): string => key.slice(9);
export const placementFolderId = (key: string): string => key.slice(0, 8);

/** Σ placed(F, k, c) over the folders, per folder id. */
function folderHolds(u: TradeUserData, k: string, c: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, p] of Object.entries(u.placements)) {
    if (placementCardKey(key) !== k) continue;
    const n = held({ [k]: p.c }, k, c);
    if (n > 0) out.set(placementFolderId(key), n);
  }
  return out;
}

/**
 * TRADE-080 / Definitions: available(u, k, c) = owned − Σ placed in locked decks − Σ placed in decks the server can't
 * read (floored at 0). `TRADE-162 tradeAvailability()`.
 */
export function tradeAvailability(
  u: TradeUserData,
  cardKey: string,
  copyKey: string,
): { owned: number; inLockedDecks: number; inUnreadableDecks: number; available: number } {
  const owned = ownedCopies(u.collection?.[cardKey]).get(copyKey) ?? 0;
  const locked = new Set(u.lockedDeckIds);
  let inLockedDecks = 0;
  let inUnreadableDecks = 0;
  for (const d of u.decks) {
    if (!d.live) continue;
    const n = held(d.copies, cardKey, copyKey);
    if (!d.readable) inUnreadableDecks += n;
    else if (locked.has(d.id)) inLockedDecks += n;
  }
  return { owned, inLockedDecks, inUnreadableDecks, available: Math.max(0, owned - inLockedDecks - inUnreadableDecks) };
}

/**
 * TRADE-012 / TRADE-081 / SPEC-018 FRND-050: what friend `u` lets a viewer see of (k, c). visible = owned − copies in
 * hidden decks − copies in hidden folders (0 for a hidden card), floored at 0; visibleAvailable = visible − the visible
 * copies in locked decks (and in decks the server can't read), floored at 0. H-860's `buildFriendView()` must give the
 * same counts (TRADE-081: "the same shared visibility function").
 */
export function visibleAvailability(
  u: TradeUserData,
  cardKey: string,
  copyKey: string,
): { visible: number; inLockedDecks: number; visibleAvailable: number } {
  const hide = hiddenSets(u.sharing ?? null);
  const hidden = u.hiddenHoldings;
  if (hide.cards.has(cardKey) || hidden?.unknown || hidden?.unknownCards.has(cardKey)) return { visible: 0, inLockedDecks: 0, visibleAvailable: 0 };
  let visible = ownedCopies(u.collection?.[cardKey]).get(copyKey) ?? 0;
  if (hidden) visible -= hidden.copies.get(cardKey)?.get(copyKey) ?? 0;
  else for (const [folderId, n] of folderHolds(u, cardKey, copyKey)) if (hide.folders.has(folderId)) visible -= n;
  const locked = new Set(u.lockedDeckIds);
  let inLockedDecks = 0;
  let unusable = 0;
  for (const d of u.decks) {
    if (!d.live) continue;
    const n = held(d.copies, cardKey, copyKey);
    if (hide.decks.has(d.id)) visible -= hidden ? 0 : n;
    else if (!d.readable) unusable += n;
    else if (locked.has(d.id)) inLockedDecks += n;
  }
  visible = Math.max(0, visible);
  return { visible, inLockedDecks, visibleAvailable: Math.max(0, visible - inLockedDecks - unusable) };
}

/**
 * TRADE-081 / TRADE-082: at propose and counter time, every Sending line against available(caller) and every Receiving
 * line against `receiveLimit` (visibleAvailable(friend), or allowedReceive in a counter). Returns every short line;
 * a Receiving line's `available` is the visible limit, so a hidden card answers exactly like one the friend doesn't own.
 */
export function offerShortLines(
  caller: TradeUserData,
  friend: TradeUserData,
  sending: readonly TradeLine[],
  receiving: readonly TradeLine[],
  receiveLimit: (friend: TradeUserData, cardKey: string, copyKey: string) => number = (f, k, c) =>
    visibleAvailability(f, k, c).visibleAvailable,
): TradeShortLine[] {
  const out: TradeShortLine[] = [];
  for (const l of sending) {
    const a = tradeAvailability(caller, l.cardKey, l.copyKey).available;
    if (l.count > a) out.push({ side: 'self', cardKey: l.cardKey, copyKey: l.copyKey, available: a });
  }
  for (const l of receiving) {
    const v = receiveLimit(friend, l.cardKey, l.copyKey);
    if (l.count > v) out.push({ side: 'friend', cardKey: l.cardKey, copyKey: l.copyKey, available: v });
  }
  return out;
}

// ---- Orders (TRADE-091) ----
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** TRADE-091 (2): folders not used for decks first, then those used for decks, each newest first (`createdAt`, then `id`, descending). */
export function folderTakeOrder(u: TradeUserData, folderIds: Iterable<string>): string[] {
  const info = (id: string) => u.folders[id] ?? { live: false, useForDecks: false, createdAt: 0 };
  return [...folderIds].sort((a, b) => {
    const fa = info(a);
    const fb = info(b);
    if (fa.useForDecks !== fb.useForDecks) return fa.useForDecks ? 1 : -1;
    return fb.createdAt - fa.createdAt || cmp(b, a);
  });
}

/** SYNC-018 (d): a deck's change time, `max(updatedAt, copiesUpdatedAt)`. */
export const deckChangeTime = (d: Pick<PlanDeck, 'updatedAt' | 'copiesUpdatedAt'>): number =>
  Math.max(d.updatedAt, d.copiesUpdatedAt ?? -Infinity);

/** TRADE-091 (3): unlocked readable live decks, least recently changed first, then `createdAt` ascending, then `id`. */
export function deckTakeOrder(u: TradeUserData): PlanDeck[] {
  const locked = new Set(u.lockedDeckIds);
  return u.decks
    .filter((d) => d.live && d.readable && !locked.has(d.id))
    .sort((a, b) => deckChangeTime(a) - deckChangeTime(b) || a.createdAt - b.createdAt || cmp(a.id, b.id));
}

/** SPEC-005 OWN-005 Decks list order (used by WISH-043): `updatedAt` descending, `createdAt` descending, then `id`. */
function deckListOrder(decks: readonly PlanDeck[]): string[] {
  return [...decks]
    .filter((d) => d.live)
    .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt || cmp(a.id, b.id))
    .map((d) => d.id);
}

/** COPY-033 (b) with no catalog: `u` first, then printing ids in code-unit order (*default, proposed* as in web). */
export function takeOrderNoCatalog(keys: Iterable<string>): string[] {
  return [...new Set(keys)].sort((a, b) => (a === 'u' ? -1 : b === 'u' ? 1 : cmp(a, b)));
}

// ---- The accept plan ----
export interface AcceptPlanInput {
  /** The author of the current revision; `sending` and `receiving` are relative to them (TRADE-051). */
  proposer: string;
  /** The caller of `acceptTrade`. */
  awaiting: string;
  sending: readonly TradeLine[];
  receiving: readonly TradeLine[];
  users: Record<string, TradeUserData>;
  /** Server time in ms. */
  now: number;
  /** TRADE-094 (H-1770, H-1851): which ids are one printing, for the arrivals; absent or null = each id for itself. */
  printingIds?: PrintingIds | null;
}

/** What the accept writes for one user (TRADE-095). Every value carries S already. */
export interface UserWrites {
  /** False: `state/collection` doesn't exist yet and is created whole. */
  collectionExists: boolean;
  /** The changed cards (when `collectionExists` is false, these are the whole new map). */
  cards: Record<string, PlanCard>;
  placements: Record<string, PlanPlacement>;
  /** deckId → the deck's whole new `copies` map. */
  decks: Record<string, Record<string, Record<string, number>>>;
  /**
   * SPEC-019 0.1.22 TRADE-090 (H-1521): deckId → the deck's whole new `copyMarks` map, or null when no marked copy is left
   * (a field delete); one entry per deck in `decks`.
   */
  deckMarks: Record<string, PlaceMarks | null>;
  wishlist: Record<string, PlanWish>;
}

export interface ReceiptBody extends TradeReceiptSummary {
  stamp: number;
  docs: string[];
  deltas: TradeDeltas;
}

export type AcceptPlan =
  | { ok: true; stamp: number; writes: Record<string, UserWrites>; receipts: Record<string, ReceiptBody> }
  | { ok: false; reason: 'ACCEPT_UNAVAILABLE'; lines: TradeShortLine[] }
  | { ok: false; reason: 'DATA_NOT_READY'; whose: string }
  | { ok: false; reason: 'TOO_LARGE' };

/** SYNC-112 / TRADE-098 caps. */
export const TRADE_CAPS = { cards: 6000, placements: 6000, wishlist: 2000, cardQuantity: 9999 } as const;

interface Work {
  cards: Map<string, PlanCard>;
  cardDelta: Map<string, { q: number; p: Record<string, number> }>;
  placements: Map<string, Record<string, number>>;
  placementDelta: Map<string, Record<string, number>>;
  /** COPY-108 (H-1521): each written placement's marks after the trade. */
  placementMarks: Map<string, CopyMarks | undefined>;
  decks: Map<string, Record<string, Record<string, number>>>;
  deckMarks: Map<string, PlaceMarks | undefined>;
  /**
   * H-1615: the marks of places that `placeTradeMarks` relabelled, before the trade took anything (the TRADE-104 deltas
   * count from these, so a receipt shows only what the trade took).
   */
  placementMarksBase: Map<string, CopyMarks | undefined>;
  deckMarksBase: Map<string, PlaceMarks | undefined>;
  deckDelta: Map<string, Record<string, Record<string, number>>>;
  taken: TradeReceiptSummary['taken'];
  wishlist: Map<string, PlanWish>;
  wishDelta: Map<string, { want: number; removed: boolean }>;
  wishlistRemoved: number;
}

const add = (m: Record<string, number>, k: string, n: number) => {
  m[k] = (m[k] ?? 0) + n;
};
const cloneCard = (c: PlanCard | undefined): PlanCard => {
  const m = copyMarks(c?.m);
  return { q: c?.q ?? 0, t: c?.t ?? 0, p: { ...(c?.p ?? {}) }, ...(m ? { m } : {}) };
};

function work(): Work {
  return {
    cards: new Map(),
    cardDelta: new Map(),
    placements: new Map(),
    placementDelta: new Map(),
    placementMarks: new Map(),
    decks: new Map(),
    deckMarks: new Map(),
    placementMarksBase: new Map(),
    deckMarksBase: new Map(),
    deckDelta: new Map(),
    taken: [],
    wishlist: new Map(),
    wishDelta: new Map(),
    wishlistRemoved: 0,
  };
}

const cardNow = (u: TradeUserData, w: Work, k: string): PlanCard => w.cards.get(k) ?? cloneCard(u.collection?.[k]);
const cardDelta = (w: Work, k: string) => {
  let d = w.cardDelta.get(k);
  if (!d) w.cardDelta.set(k, (d = { q: 0, p: {} }));
  return d;
};

/** Kind counts of one take (`n` = unmarked). */
type Kinds = Partial<Record<'n' | 'f' | 'p' | 'fp', number>>;

/** Takes `n` copies from a place holding `count` copies with marks `m`: unmarked first, then f, p, fp (COPY-108 (g)). */
function takeKinds(count: number, m: MarkCounts | undefined, n: number): Kinds {
  const out: Kinds = {};
  let left = n;
  for (const x of PLACE_MARK_ORDER) {
    if (left < 1) break;
    const t = Math.min(left, kindCount(count, m, x));
    if (t < 1) continue;
    out[x] = t;
    left -= t;
  }
  if (left > 0) out.n = (out.n ?? 0) + left;
  return out;
}

/** `marks[c]` lowered by the marked part of `kinds` (each kind floored at 0). */
function lowerBy(marks: CopyMarks | undefined, c: string, kinds: Kinds): CopyMarks | undefined {
  const e: MarkCounts = { ...(marks?.[c] ?? {}) };
  for (const x of MARK_KINDS) if (kinds[x]) e[x] = Math.max(0, (e[x] ?? 0) - (kinds[x] ?? 0));
  return cleanMarks({ ...(marks ?? {}), [c]: e });
}

const addKinds = (into: MarkCounts, kinds: Kinds) => {
  for (const x of MARK_KINDS) if (kinds[x]) into[x] = (into[x] ?? 0) + (kinds[x] ?? 0);
};

/** The marks a placement holds now (in this trade's work, else as read). */
const placementMarksNow = (u: TradeUserData, w: Work, key: string): CopyMarks | undefined =>
  w.placementMarks.has(key) ? w.placementMarks.get(key) : copyMarks(u.placements[key]?.m);
const deckMarksNow = (w: Work, d: PlanDeck): PlaceMarks | undefined =>
  w.deckMarks.has(d.id) ? w.deckMarks.get(d.id) : copyPlaceMarks(d.copyMarks);

/** One copy key's marks with `t` copies relabelled `from` → `to` (`n` = unmarked); undefined when none is left. */
function relabelled(m: MarkCounts | undefined, from: PlaceMark, to: PlaceMark, t: number): MarkCounts | undefined {
  const e: MarkCounts = { ...(m ?? {}) };
  if (from !== 'n') e[from] = Math.max(0, (e[from] ?? 0) - t);
  if (to !== 'n') e[to] = (e[to] ?? 0) + t;
  return cleanMarks({ x: e })?.['x'];
}
const withEntry = <T>(marks: Record<string, T> | undefined, key: string, v: T | undefined): Record<string, T> | undefined => {
  const out = { ...(marks ?? {}) };
  if (v === undefined) delete out[key];
  else out[key] = v;
  return Object.keys(out).length ? out : undefined;
};

/**
 * H-1615 (*default, proposed*: the specs don't say what a trade does with a giver whose place marks don't match the card's):
 * SPEC-015 COPY-109's steps for the giver's (k, c), in this trade's work only, before TRADE-091 takes its copies, so data
 * an older app left half placed (a place rewritten without its marks, a card whose marks an older app changed) is read
 * as the new app's repair would leave it, and no write holds more marks than copies. (The whole 0.0.8 shape, with no
 * place mark at all, takes the fa55a9a6 path in `take` instead.) Step 1: each marked kind x with I(x) < 0 has −I(x) copies of x in the places become
 * unmarked; step 2: while I(unmarked) < 0, an unmarked copy in a place becomes the first kind x (f, p, fp) with I(x) > 0.
 * Mark order: folders in folder order (COPY-014: `createdAt`, then id), then live decks in Decks list order (OWN-005),
 * locked and unreadable decks included. Nothing is written for a place the trade doesn't change (TRADE-090: the owner's
 * app places them, COPY-109). No-op on converted data.
 */
function placeTradeMarks(u: TradeUserData, w: Work, k: string, c: string, inboxCount: number): void {
  const total = cardNow(u, w, k).m?.[c];
  type Place = { count: number; get: () => MarkCounts | undefined; relabel: (from: PlaceMark, to: PlaceMark, t: number) => void };
  const places: Place[] = [];
  const folderIds = [...folderHolds(u, k, c).keys()].sort(
    (a, b) => (u.folders[a]?.createdAt ?? 0) - (u.folders[b]?.createdAt ?? 0) || cmp(a, b),
  );
  for (const id of folderIds) {
    const key = `${id}|${k}`;
    const count = (w.placements.get(key) ?? u.placements[key]?.c ?? {})[c] ?? 0;
    if (count < 1) continue;
    places.push({
      count,
      get: () => placementMarksNow(u, w, key)?.[c],
      relabel: (from, to, t) => {
        const base = w.placementMarksBase.has(key) ? w.placementMarksBase.get(key) : copyMarks(u.placements[key]?.m);
        w.placementMarksBase.set(key, withEntry(base, c, relabelled(base?.[c], from, to, t)));
        const now = placementMarksNow(u, w, key);
        w.placementMarks.set(key, withEntry(now, c, relabelled(now?.[c], from, to, t)));
      },
    });
  }
  const decks = u.decks
    .filter((d) => d.live)
    .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt || cmp(a.id, b.id));
  for (const d of decks) {
    const count = held(w.decks.get(d.id) ?? d.copies, k, c);
    if (count < 1) continue;
    const step = (marks: PlaceMarks | undefined, from: PlaceMark, to: PlaceMark, t: number) =>
      withEntry(marks, k, withEntry(marks?.[k], c, relabelled(marks?.[k]?.[c], from, to, t)));
    places.push({
      count,
      get: () => deckMarksNow(w, d)?.[k]?.[c],
      relabel: (from, to, t) => {
        const base = w.deckMarksBase.has(d.id) ? w.deckMarksBase.get(d.id) : copyPlaceMarks(d.copyMarks);
        w.deckMarksBase.set(d.id, step(base, from, to, t));
        w.deckMarks.set(d.id, step(deckMarksNow(w, d), from, to, t));
      },
    });
  }
  const I = (x: MarkKind) => (total?.[x] ?? 0) - places.reduce((s, pl) => s + (pl.get()?.[x] ?? 0), 0);
  const unmarked = () => inboxCount - MARK_KINDS.reduce((s, x) => s + I(x), 0);
  // Step 1: Card Inbox can't hold fewer than 0 copies of a marked kind.
  for (const x of MARK_KINDS) {
    for (const pl of places) {
      const need = -I(x);
      if (need <= 0) break;
      const t = Math.min(need, pl.get()?.[x] ?? 0);
      if (t > 0) pl.relabel(x, 'n', t);
    }
  }
  // Step 2: Card Inbox can't hold fewer than 0 unmarked copies.
  for (const x of MARK_KINDS) {
    for (const pl of places) {
      const short = -unmarked();
      if (short <= 0) break;
      const t = Math.min(short, I(x), kindCount(pl.count, pl.get(), 'n'));
      if (t > 0) pl.relabel('n', x, t);
    }
  }
}

/**
 * TRADE-091: takes `n` copies of (k, c) from the giver's places (Card Inbox, folders, unlocked decks) and the collection.
 * v0.1.22 (SPEC-015 COPY-108 (g), H-1521): within each place, unmarked copies first, then foil only, promo only, foil
 * and promo; a folder's placement marks and a deck's `copyMarks` drop by the marked copies taken from it (Card Inbox's
 * are the remainder: nothing is written for them). The collection's `marks[c]` drops by every marked copy taken, and
 * those marks are returned for the receiver (TRADE-092).
 */
function take(u: TradeUserData, w: Work, k: string, c: string, n: number): MarkCounts {
  const card = cardNow(u, w, k);
  const owned = ownedCopies(u.collection?.[k]).get(c) ?? 0;
  const inFolders = folderHolds(u, k, c);
  let placed = 0;
  for (const v of inFolders.values()) placed += v;
  for (const d of u.decks) if (d.live) placed += held(d.copies, k, c);
  const taken: MarkCounts = {};
  let left = n;
  // (1) Card Inbox: its marks are the remainder (COPY-108 (a)), once COPY-109 has placed what it can't hold (H-1615).
  const inboxCount = Math.max(0, owned - placed);
  // H-1615 (*default, proposed*): the 0.0.8 shape (no place records a mark of (k, c), and Card Inbox holds fewer copies
  // than the card's marks): the marked copies leave as with the 0.0.8 acceptTrade (fa55a9a6, SPEC-019 v0.1.15 TRADE-091):
  // unmarked first, then f, p, fp, over the whole card. No place mark is written; the owner's app places the rest (COPY-109).
  const legacy =
    markedCount(card.m?.[c]) > inboxCount &&
    [...inFolders.keys()].every((id) => !markedCount(placementMarksNow(u, w, `${id}|${k}`)?.[c])) &&
    u.decks.every((d) => !d.live || !markedCount(deckMarksNow(w, d)?.[k]?.[c]));
  const legacyTaken = legacy ? takeMarks(card.m, c, ownedCopies(card).get(c) ?? 0, n).taken : null;
  if (!legacy) placeTradeMarks(u, w, k, c, inboxCount);
  const inbox = Math.min(left, inboxCount);
  if (inbox > 0) {
    const raw: MarkCounts = {};
    for (const x of MARK_KINDS) {
      let r = card.m?.[c]?.[x] ?? 0;
      for (const key of inFolders.keys()) r -= placementMarksNow(u, w, `${key}|${k}`)?.[c]?.[x] ?? 0;
      for (const d of u.decks) if (d.live) r -= deckMarksNow(w, d)?.[k]?.[c]?.[x] ?? 0;
      if (r > 0) raw[x] = r;
    }
    const im = clampToCounts({ [c]: raw }, { [c]: inboxCount })?.[c];
    addKinds(taken, takeKinds(inboxCount, im, inbox));
    w.taken.push({ place: { kind: 'none' }, cardKey: k, copyKey: c, count: inbox });
    left -= inbox;
  }
  // (2) Folders.
  for (const folderId of folderTakeOrder(u, inFolders.keys())) {
    if (left < 1) break;
    const has = inFolders.get(folderId)!;
    const t = Math.min(left, has);
    const key = `${folderId}|${k}`;
    const now = w.placements.get(key) ?? { ...(u.placements[key]?.c ?? {}) };
    const pm = placementMarksNow(u, w, key);
    const kinds = takeKinds(has, pm?.[c], t);
    addKinds(taken, kinds);
    now[c] -= t;
    if (now[c] <= 0) delete now[c];
    w.placements.set(key, now);
    w.placementMarks.set(key, clampToCounts(lowerBy(pm, c, kinds), now));
    const delta = w.placementDelta.get(key) ?? {};
    add(delta, c, -t);
    w.placementDelta.set(key, delta);
    w.taken.push({ place: { kind: 'folder', folderId } satisfies PlaceRef, cardKey: k, copyKey: c, count: t });
    left -= t;
  }
  // (3) Unlocked decks.
  for (const d of deckTakeOrder(u)) {
    if (left < 1) break;
    const has = held(d.copies, k, c);
    if (has < 1) continue;
    const t = Math.min(left, has);
    const copies = w.decks.get(d.id) ?? structuredCopies(d.copies);
    const dm = deckMarksNow(w, d);
    const kinds = takeKinds(has, dm?.[k]?.[c], t);
    addKinds(taken, kinds);
    copies[k][c] -= t;
    if (copies[k][c] <= 0) delete copies[k][c];
    if (!Object.keys(copies[k]).length) delete copies[k];
    w.decks.set(d.id, copies);
    const nextMarks: PlaceMarks = { ...(dm ?? {}) };
    const cardMarks = clampToCounts(lowerBy(dm?.[k], c, kinds), copies[k] ?? {});
    if (cardMarks) nextMarks[k] = cardMarks;
    else delete nextMarks[k];
    w.deckMarks.set(d.id, Object.keys(nextMarks).length ? nextMarks : undefined);
    const delta = w.deckDelta.get(d.id) ?? {};
    delta[k] ??= {};
    add(delta[k], c, -t);
    w.deckDelta.set(d.id, delta);
    w.taken.push({ place: { kind: 'deck', deckId: d.id }, cardKey: k, copyKey: c, count: t });
    left -= t;
  }
  // The collection drops (TRADE-091): p[c] − n (only q for `u`), q − n, marks by the marked copies taken; 0 = the tombstone.
  const delta = cardDelta(w, k);
  const ownedNow = ownedCopies(card).get(c) ?? 0;
  if (legacyTaken) {
    for (const x of MARK_KINDS) delete taken[x];
    Object.assign(taken, legacyTaken);
  }
  const m = lowerBy(card.m, c, taken);
  const kept = ownedNow - n > 0 ? m : cleanMarks(Object.fromEntries(Object.entries(m ?? {}).filter(([ck]) => ck !== c)));
  if (kept) card.m = kept;
  else delete card.m;
  if (c !== 'u') {
    card.p[c] = (card.p[c] ?? 0) - n;
    if (card.p[c] <= 0) delete card.p[c];
    add(delta.p, c, -n);
  }
  card.q -= n;
  delta.q -= n;
  if (card.q <= 0) {
    card.q = 0;
    card.p = {};
    delete card.m; // SYNC-013: a tombstone has no `m`
  } else {
    // TRADE-090 (H-1615): a write never leaves more marks than copies on the card.
    const safe = clampMarks(card.m, ownedCopies(card));
    if (safe) card.m = safe;
    else delete card.m;
  }
  w.cards.set(k, card);
  return copyMarks({ [c]: taken })?.[c] ?? {};
}

function structuredCopies(c: Record<string, Record<string, number>>): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const [k, m] of Object.entries(c ?? {})) out[k] = { ...m };
  return out;
}

/**
 * TRADE-092: adds `n` copies of (k, c) to the receiver's collection; they land in Card Inbox (no placement). v0.1.15:
 * `marks` = the marked copies the giver gave on this line (TRADE-091); the rest arrive unmarked.
 */
function give(u: TradeUserData, w: Work, k: string, c: string, n: number, marks: MarkCounts = {}): void {
  const card = cardNow(u, w, k);
  const delta = cardDelta(w, k);
  card.q += n;
  delta.q += n;
  if (c !== 'u') {
    card.p[c] = (card.p[c] ?? 0) + n;
    add(delta.p, c, n);
  }
  const m = addMarks(card.m, { [c]: marks });
  if (m) card.m = m;
  else delete card.m;
  w.cards.set(k, card);
}

const olderFirst = (a: [string, PlanWishLive], b: [string, PlanWishLive]) =>
  a[1].createdAt - b[1].createdAt || cmp(a[0], b[0]);

/** WISH-043: lowers `fromDecks` until Σ ≤ want, starting with the least recently updated deck; gone decks are dropped. */
export function capFromDecks(e: PlanWishLive, order: readonly string[], existing: ReadonlySet<string>): PlanWishLive {
  const fromDecks: Record<string, number> = {};
  for (const [id, n] of Object.entries(e.fromDecks)) if (existing.has(id)) fromDecks[id] = n;
  let over = Object.values(fromDecks).reduce((s, n) => s + n, 0) - e.want;
  if (over > 0) {
    const pos = new Map(order.map((id, i) => [id, i]));
    const keys = Object.keys(fromDecks).sort((a, b) => {
      const pa = pos.get(a) ?? Number.MAX_SAFE_INTEGER;
      const pb = pos.get(b) ?? Number.MAX_SAFE_INTEGER;
      return pb - pa || cmp(a, b);
    });
    for (const k of keys) {
      if (over <= 0) break;
      const t = Math.min(over, fromDecks[k]);
      fromDecks[k] -= t;
      over -= t;
      if (fromDecks[k] <= 0) delete fromDecks[k];
    }
  }
  return { ...e, fromDecks };
}

/**
 * TRADE-094: SPEC-016 `applyArrivals()` with `catalog` null, ported from web. `before` = the receiver's cards after
 * this trade's removals, `after` = after the additions. Per card k: N = max(0, q after − q before) copies arrived,
 * attributed to the copy keys whose count rose (`u` first, then printing ids); specific entries take their own printing
 * (oldest first), then the Any entry takes the rest (a deck-linked Any entry skips excluded copy keys, WISH-072). An
 * entry at 0 becomes a tombstone. `stamp` is filled in later (S). With `ids` (H-1770, H-1851), copies and exclude tags
 * under any id of a printing count for that printing (SPEC-001 CARD-088).
 */
function arrivals(
  u: TradeUserData,
  w: Work,
  before: ReadonlyMap<string, PlanCard>,
  received: ReadonlySet<string>,
  ids: PrintingIds | null,
): void {
  if (!u.wishlist) return;
  const byCard = new Map<string, [string, PlanWishLive][]>();
  for (const [id, e] of Object.entries(u.wishlist)) {
    if (isWishTombstone(e) || !received.has(e.cardKey)) continue;
    const list = byCard.get(e.cardKey) ?? [];
    list.push([id, e]);
    byCard.set(e.cardKey, list);
  }
  const excluded = new Set(u.excludedTargets);
  const same = (k: string, c: string): string => (ids && c !== 'u' ? ids.sameAs(k, c) : c);
  /** Another card has copies under this id after the trade, so a tag on it is that card's (COLL-020). */
  const ownedByAnother = (k: string, id: string): boolean =>
    [...new Set([...Object.keys(u.collection ?? {}), ...w.cards.keys()])].some((o) => o !== k && ownedCopies(cardNow(u, w, o)).has(id));
  const isExcluded = (k: string, c: string): boolean => {
    if (!excluded.size) return false;
    if (c === 'u') return excluded.has(`u:${k}`);
    return (ids?.tagIds(k, c, (id) => ownedByAnother(k, id)) ?? [c]).some((id) => excluded.has(`p:${id}`));
  };
  const order = deckListOrder(u.decks);
  const existing = new Set(u.decks.filter((d) => d.live).map((d) => d.id));
  for (const [k, list] of byCard) {
    const was = before.get(k);
    const now = cardNow(u, w, k);
    const n = Math.max(0, Math.trunc(now.q) - Math.trunc(was?.q ?? 0));
    if (n < 1) continue;
    const a = ownedCopies(now);
    const b = ownedCopies(was);
    const arrived = new Map<string, number>();
    let left = n;
    for (const ck of takeOrderNoCatalog(a.keys())) {
      if (left < 1) break;
      const rise = (a.get(ck) ?? 0) - (b.get(ck) ?? 0);
      if (rise < 1) continue;
      const t = Math.min(rise, left);
      arrived.set(ck, t);
      left -= t;
    }
    const settle = (id: string, e: PlanWishLive, t: number) => {
      if (t < 1) return;
      const want = e.want - t;
      if (want < 1) {
        w.wishlist.set(id, { deleted: true, updatedAt: 0 });
        w.wishDelta.set(id, { want: -e.want, removed: true });
        w.wishlistRemoved += 1;
      } else {
        w.wishlist.set(id, capFromDecks({ ...e, want }, order, existing));
        w.wishDelta.set(id, { want: -t, removed: false });
      }
    };
    for (const [id, e] of list.filter(([, x]) => !x.anyPrinting).sort(olderFirst)) {
      let t = 0;
      // Its own id first, then the printing's other ids.
      const others = takeOrderNoCatalog(arrived.keys()).filter((c) => c !== e.printingId && same(k, c) === same(k, e.printingId));
      for (const ck of [e.printingId, ...others]) {
        const x = Math.min(arrived.get(ck) ?? 0, e.want - t);
        if (x < 1) continue;
        arrived.set(ck, arrived.get(ck)! - x);
        t += x;
      }
      settle(id, e, t);
    }
    const any = list.filter(([, x]) => x.anyPrinting).sort(olderFirst)[0];
    if (!any) continue;
    const [anyId, anyEntry] = any;
    const linked = Object.values(anyEntry.fromDecks).reduce((s, x) => s + x, 0) >= 1;
    let t = 0;
    for (const ck of takeOrderNoCatalog(arrived.keys())) {
      if (t >= anyEntry.want) break;
      const avail = arrived.get(ck) ?? 0;
      if (avail < 1 || (linked && isExcluded(k, ck))) continue;
      const x = Math.min(avail, anyEntry.want - t);
      arrived.set(ck, avail - x);
      t += x;
    }
    settle(anyId, anyEntry, t);
  }
}

/** TRADE-104 v0.1.22: each written placement's and deck's signed mark deltas (absent when none changed). */
function placeMarkDeltas(u: TradeUserData, w: Work): Pick<TradeDeltas, 'placementMarks' | 'deckMarks'> {
  const placementMarks: NonNullable<TradeDeltas['placementMarks']> = {};
  for (const key of w.placements.keys()) {
    const before = w.placementMarksBase.has(key) ? w.placementMarksBase.get(key) : copyMarks(u.placements[key]?.m);
    const d = marksDelta(before, w.placementMarks.get(key));
    if (d) placementMarks[key] = d;
  }
  const deckMarks: NonNullable<TradeDeltas['deckMarks']> = {};
  for (const id of w.decks.keys()) {
    const before = w.deckMarksBase.has(id) ? w.deckMarksBase.get(id) : copyPlaceMarks(u.decks.find((d) => d.id === id)?.copyMarks);
    const after = w.deckMarks.get(id);
    const out: Record<string, Record<string, MarkCounts>> = {};
    for (const k of new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])) {
      const d = marksDelta(before?.[k], after?.[k]);
      if (d) out[k] = d;
    }
    if (Object.keys(out).length) deckMarks[id] = out;
  }
  return {
    ...(Object.keys(placementMarks).length ? { placementMarks } : {}),
    ...(Object.keys(deckMarks).length ? { deckMarks } : {}),
  };
}

/**
 * TRADE-162 `planTradeAccept()`: TRADE-090…098 as one result with no writes. Checks both users' data (TRADE-084),
 * re-checks every line against available() (TRADE-090; visibility is not checked, TRADE-083), takes the givers' copies
 * (TRADE-091) before adding the receivers' (TRADE-092, TRADE-093), counts the receivers' wishlists down (TRADE-094),
 * checks the caps (TRADE-098), picks S (TRADE-095) and builds both receipts (TRADE-104). Short lines are relative to
 * the caller (`awaiting`): the caller's own with counts, the proposer's with `available: null` (TRADE-099).
 */
export function planTradeAccept(input: AcceptPlanInput): AcceptPlan {
  const { proposer, awaiting, users } = input;
  for (const uid of [awaiting, proposer]) if (!users[uid]?.ready) return { ok: false, reason: 'DATA_NOT_READY', whose: uid };
  const gives: [string, string, readonly TradeLine[]][] = [
    [proposer, awaiting, input.sending],
    [awaiting, proposer, input.receiving],
  ];
  // TRADE-090: every line on both sides, against available().
  const short: TradeShortLine[] = [];
  for (const [giver, , lines] of [gives[1], gives[0]]) {
    for (const l of lines) {
      const a = tradeAvailability(users[giver], l.cardKey, l.copyKey).available;
      if (l.count <= a) continue;
      short.push(
        giver === awaiting
          ? { side: 'self', cardKey: l.cardKey, copyKey: l.copyKey, available: a }
          : { side: 'friend', cardKey: l.cardKey, copyKey: l.copyKey, available: null },
      );
    }
  }
  if (short.length) return { ok: false, reason: 'ACCEPT_UNAVAILABLE', lines: short };

  const works: Record<string, Work> = { [proposer]: work(), [awaiting]: work() };
  // TRADE-093: removals first. v0.1.15: the marked copies each line took, for its receiver (TRADE-092).
  const takenMarks = new Map<string, MarkCounts>();
  const lineKey = (giver: string, l: TradeLine) => `${giver}\u0000${l.cardKey}\u0000${l.copyKey}`;
  for (const [giver, , lines] of gives) {
    for (const l of lines) {
      const taken = take(users[giver], works[giver], l.cardKey, l.copyKey, l.count);
      const key = lineKey(giver, l);
      takenMarks.set(key, addMarks({ [key]: takenMarks.get(key) ?? {} }, { [key]: taken })?.[key] ?? {});
    }
  }
  // TRADE-094: `before` = each receiver's cards after the removals.
  const before: Record<string, Map<string, PlanCard>> = {};
  for (const [, receiver, lines] of gives) {
    const m = new Map<string, PlanCard>();
    for (const l of lines) m.set(l.cardKey, cloneCard(cardNow(users[receiver], works[receiver], l.cardKey)));
    before[receiver] = m;
  }
  for (const [giver, receiver, lines] of gives) {
    for (const l of lines) give(users[receiver], works[receiver], l.cardKey, l.copyKey, l.count, takenMarks.get(lineKey(giver, l)));
  }
  for (const [, receiver, lines] of gives) {
    if (lines.length) arrivals(users[receiver], works[receiver], before[receiver], new Set(lines.map((l) => l.cardKey)), input.printingIds ?? null);
  }

  // TRADE-098: caps.
  for (const uid of [proposer, awaiting]) {
    const u = users[uid];
    const w = works[uid];
    const keys = new Set([...Object.keys(u.collection ?? {}), ...w.cards.keys()]);
    if (keys.size > TRADE_CAPS.cards) return { ok: false, reason: 'TOO_LARGE' };
    for (const c of w.cards.values()) if (c.q > TRADE_CAPS.cardQuantity) return { ok: false, reason: 'TOO_LARGE' };
  }

  // TRADE-095: S = max(now, 1 + the largest change time of any item or deck written).
  let latest = -Infinity;
  for (const uid of [proposer, awaiting]) {
    const u = users[uid];
    const w = works[uid];
    for (const k of w.cards.keys()) latest = Math.max(latest, u.collection?.[k]?.t ?? -Infinity);
    for (const key of w.placements.keys()) latest = Math.max(latest, u.placements[key]?.t ?? -Infinity);
    for (const id of w.wishlist.keys()) latest = Math.max(latest, u.wishlist?.[id]?.updatedAt ?? -Infinity);
    for (const id of w.decks.keys()) {
      const d = u.decks.find((x) => x.id === id);
      if (d) latest = Math.max(latest, deckChangeTime(d));
    }
  }
  const stamp = Math.max(Math.trunc(input.now), Number.isFinite(latest) ? Math.trunc(latest) + 1 : -Infinity);

  const writes: Record<string, UserWrites> = {};
  const receipts: Record<string, ReceiptBody> = {};
  for (const uid of [proposer, awaiting]) {
    const u = users[uid];
    const w = works[uid];
    const collectionExists = u.collection !== null;
    const cards: Record<string, PlanCard> = {};
    for (const [k, c] of w.cards) cards[k] = { q: c.q, t: stamp, p: c.p, ...(c.m ? { m: c.m } : {}) };
    const placements: Record<string, PlanPlacement> = {};
    for (const [key, c] of w.placements) {
      // SYNC-020 v0.40: `m` only on a live placement with a marked copy left.
      const m = Object.keys(c).length ? clampToCounts(w.placementMarks.get(key), c) : undefined;
      placements[key] = m ? { c, t: stamp, m } : { c, t: stamp };
    }
    const decks: Record<string, Record<string, Record<string, number>>> = {};
    const deckMarks: Record<string, PlaceMarks | null> = {};
    for (const [id, c] of w.decks) {
      decks[id] = c;
      deckMarks[id] = w.deckMarks.get(id) ?? null;
    }
    const wishlist: Record<string, PlanWish> = {};
    for (const [id, e] of w.wishlist) wishlist[id] = { ...e, updatedAt: stamp };
    writes[uid] = { collectionExists, cards, placements, decks, deckMarks, wishlist };

    const docs: string[] = [];
    if (w.cards.size) docs.push('collection');
    if (w.placements.size) docs.push('folders');
    if (w.wishlist.size) docs.push('wishlist');
    for (const id of w.decks.keys()) docs.push(`deck:${id}`);
    const decksShort: TradeReceiptSummary['decksShort'] = [];
    for (const [id, copies] of w.decks) {
      const d = u.decks.find((x) => x.id === id)!;
      for (const k of Object.keys(w.deckDelta.get(id) ?? {})) {
        const has = Object.values(copies[k] ?? {}).reduce((s, n) => s + n, 0);
        const need = d.need[k] ?? 0;
        if (has < need) decksShort.push({ deckId: id, deckName: d.name, cardKey: k, missing: need - has });
      }
    }
    const [sentBy] = gives.filter(([g]) => g === uid);
    const [recvBy] = gives.filter(([, r]) => r === uid);
    receipts[uid] = {
      stamp,
      docs,
      deltas: {
        // TRADE-104 v0.1.15: each card's `m` delta (per copy key and kind), when a mark changed.
        cards: Object.fromEntries(
          [...w.cardDelta].map(([k, d]) => {
            const m = marksDelta(u.collection?.[k]?.m, w.cards.get(k)?.m);
            return [k, m ? { ...d, m } : d];
          }),
        ),
        placements: Object.fromEntries(w.placementDelta),
        decks: Object.fromEntries(w.deckDelta),
        wishlist: Object.fromEntries(w.wishDelta),
        // TRADE-104 v0.1.22 (H-1521): the place mark deltas, only when a place's marks changed.
        ...placeMarkDeltas(u, w),
      },
      sent: [...sentBy[2]],
      received: [...recvBy[2]],
      taken: w.taken,
      wishlistRemoved: w.wishlistRemoved,
      decksShort,
    };
  }
  return { ok: true, stamp, writes, receipts };
}
