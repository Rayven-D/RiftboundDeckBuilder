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
import { type CopyMarks, type MarkCounts, addMarks, copyMarks, marksDelta, takeMarks } from './marks';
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
  if (hide.cards.has(cardKey)) return { visible: 0, inLockedDecks: 0, visibleAvailable: 0 };
  let visible = ownedCopies(u.collection?.[cardKey]).get(copyKey) ?? 0;
  for (const [folderId, n] of folderHolds(u, cardKey, copyKey)) if (hide.folders.has(folderId)) visible -= n;
  const locked = new Set(u.lockedDeckIds);
  let inLockedDecks = 0;
  let unusable = 0;
  for (const d of u.decks) {
    if (!d.live) continue;
    const n = held(d.copies, cardKey, copyKey);
    if (hide.decks.has(d.id)) visible -= n;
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
  decks: Map<string, Record<string, Record<string, number>>>;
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
    decks: new Map(),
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

/**
 * TRADE-091: takes `n` copies of (k, c) from the giver's places (Card Inbox, folders, unlocked decks) and the collection.
 * v0.1.15 (SPEC-003 IMP-083 (g)): unmarked copies leave first, then foil only, promo only, foil and promo; returns the
 * marked copies that left, which the receiver gets (TRADE-092).
 */
function take(u: TradeUserData, w: Work, k: string, c: string, n: number): MarkCounts {
  const owned = ownedCopies(u.collection?.[k]).get(c) ?? 0;
  const inFolders = folderHolds(u, k, c);
  let placed = 0;
  for (const v of inFolders.values()) placed += v;
  for (const d of u.decks) if (d.live) placed += held(d.copies, k, c);
  let left = n;
  // (1) Card Inbox.
  const inbox = Math.min(left, Math.max(0, owned - placed));
  if (inbox > 0) {
    w.taken.push({ place: { kind: 'none' }, cardKey: k, copyKey: c, count: inbox });
    left -= inbox;
  }
  // (2) Folders.
  for (const folderId of folderTakeOrder(u, inFolders.keys())) {
    if (left < 1) break;
    const t = Math.min(left, inFolders.get(folderId)!);
    const key = `${folderId}|${k}`;
    const now = w.placements.get(key) ?? { ...(u.placements[key]?.c ?? {}) };
    now[c] -= t;
    if (now[c] <= 0) delete now[c];
    w.placements.set(key, now);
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
    copies[k][c] -= t;
    if (copies[k][c] <= 0) delete copies[k][c];
    if (!Object.keys(copies[k]).length) delete copies[k];
    w.decks.set(d.id, copies);
    const delta = w.deckDelta.get(d.id) ?? {};
    delta[k] ??= {};
    add(delta[k], c, -t);
    w.deckDelta.set(d.id, delta);
    w.taken.push({ place: { kind: 'deck', deckId: d.id }, cardKey: k, copyKey: c, count: t });
    left -= t;
  }
  // The collection drops (TRADE-091): p[c] − n (only q for `u`), q − n; 0 = the tombstone.
  const card = cardNow(u, w, k);
  const delta = cardDelta(w, k);
  const marked = takeMarks(card.m, c, ownedCopies(card).get(c) ?? 0, n);
  if (marked.marks) card.m = marked.marks;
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
  }
  w.cards.set(k, card);
  return marked.taken;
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
 * entry at 0 becomes a tombstone. `stamp` is filled in later (S).
 */
function arrivals(
  u: TradeUserData,
  w: Work,
  before: ReadonlyMap<string, PlanCard>,
  received: ReadonlySet<string>,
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
      const avail = arrived.get(e.printingId) ?? 0;
      const t = Math.min(e.want, avail);
      if (t > 0) arrived.set(e.printingId, avail - t);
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
      if (avail < 1 || (linked && excluded.has(ck === 'u' ? `u:${k}` : `p:${ck}`))) continue;
      const x = Math.min(avail, anyEntry.want - t);
      arrived.set(ck, avail - x);
      t += x;
    }
    settle(anyId, anyEntry, t);
  }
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
    if (lines.length) arrivals(users[receiver], works[receiver], before[receiver], new Set(lines.map((l) => l.cardKey)));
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
    for (const [key, c] of w.placements) placements[key] = { c, t: stamp };
    const decks: Record<string, Record<string, Record<string, number>>> = {};
    for (const [id, c] of w.decks) decks[id] = c;
    const wishlist: Record<string, PlanWish> = {};
    for (const [id, e] of w.wishlist) wishlist[id] = { ...e, updatedAt: stamp };
    writes[uid] = { collectionExists, cards, placements, decks, wishlist };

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
