// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-019 Trades 0.1.4, section H (H-881): the rebase rule (TRADE-106) that keeps a trade's server write and a device's
// unpushed (or blindly pushed) edit of the same item, by adding the receipt's signed delta (TRADE-104) to the device's
// value. `rebaseOnReceipt()` is TRADE-162's shared function: the browser's merge calls it for every receipt it hasn't
// merged yet, and the functions emulator test runs it against a real `acceptTrade` (TRADE-109, AC 11).
//
// Values are in the stored (cloud) shapes of SPEC-010, times in ms: a card `{ q, p }` (SYNC-013), a placement's copy
// counts `c` (SYNC-020), a deck's `copies` (SYNC-018 (a), COPY-101) and a live wishlist entry (SYNC-021). `null` is
// "no live value" (absent, or a tombstone). This file never reads a clock: the caller passes `now`.
import { type CopyMarks, type MarkCounts, type PlaceMarks, applyMarksDelta, clampMarks, clampToCounts } from './marks';
import { capFromDecks, ownedCopies, type PlanWishLive } from './trade-plan';
import type { TradeDeltas, TradeReceipt } from './trades';

/** The four item kinds a receipt changes (TRADE-104), named as `TradeDeltas`. */
export type RebaseKind = 'cards' | 'placements' | 'decks' | 'wishlist';
export const REBASE_KINDS: readonly RebaseKind[] = ['cards', 'placements', 'decks', 'wishlist'];

/**
 * TRADE-106's cases: (a) pending on this device → rebase; (b) the cloud carries the receipt's stamp S → normal merge;
 * (c) the cloud holds this device's own last push (a blind push over the trade; same change time) → rebase; (d) another device wrote the
 * item after S → normal merge (that device rebases).
 */
export type RebaseCase = 'a' | 'b' | 'c' | 'd';

export interface CardValue {
  q: number;
  p: Record<string, number>;
  /** SYNC-013 v0.31 (SPEC-003 IMP-083): foil and promo counts per copy key; absent = all unmarked. */
  m?: CopyMarks;
}
/** A placement's copy counts, copyKey → count ≥ 1. */
export type CopiesValue = Record<string, number>;
/** A deck's `copies`, cardKey → copyKey → count ≥ 1. */
export type DeckCopiesValue = Record<string, Record<string, number>>;
/** A live wishlist entry (SYNC-021); only `want` and `fromDecks` change here, the rest is kept. */
export type WishValue = PlanWishLive;

export interface RebaseValues {
  cards: CardValue;
  placements: CopiesValue;
  decks: DeckCopiesValue;
  wishlist: WishValue;
}

/** A change stamp: `t` in ms and the value hash `h` ('' for a tombstone). For a deck, `t` is its change time and `h` ''. */
export interface Stamp {
  t: number;
  h: string;
}

/** The device's side (from its local records and its sync log). */
export interface RebaseLocal {
  /** The device's values; a key that is absent here has no live value (never had one, or a local tombstone). */
  cards: Record<string, CardValue>;
  placements: Record<string, CopiesValue>;
  /** Live decks only; a deck deleted on this device is absent (it stays deleted, TRADE-106). */
  decks: Record<string, DeckCopiesValue>;
  /** Live entries only; an entry deleted on this device is absent (it stays deleted, TRADE-106). */
  wishlist: Record<string, WishValue>;
  /** SPEC-005 OWN-005 Decks list order (most recent first), for the WISH-043 cap. */
  deckOrder: readonly string[];
  /** v0.1.22 (SPEC-015 COPY-108, H-1521): each placement's marks (`m`), per placement key; absent = none. */
  placementMarks?: Record<string, CopyMarks>;
  /** v0.1.22 (H-1521): each live deck's `copyMarks`; absent = none. */
  deckMarks?: Record<string, PlaceMarks>;
}

/** The device's sync log, as the rule needs it (SYNC-030…035). */
export interface RebaseLog {
  /**
   * Keys pending on this device, per kind (decks: deck ids, tombstones included). Without the items that wait only as a
   * mark relabel (SYNC-189 (e), v0.1.24): a relabel is not an edit.
   */
  pending: Record<RebaseKind, readonly string[]>;
  /**
   * The log's stamp per key (cards, placements, wishlist: `{ t, h }`; decks: `{ t: knownDecks[id], h: '' }`). After a
   * push, the stamp is the pushed value's, so "the cloud equals the log" means "the cloud is this device's last push".
   */
  stamps: Record<RebaseKind, Record<string, Stamp>>;
}

/** The pull's side: only documents this pull returned **after** the receipt's write (their `syncedAt` ≥ the receipt's). */
export interface RebaseCloud {
  /** The receipt's `docs` entries handled now ('collection' | 'folders' | 'wishlist' | 'deck:<id>'). */
  docs: readonly string[];
  /** The pulled item's stamp per key, hashed as the log hashes (a deck: its change time, `h` ''). Absent = not in the doc. */
  stamps: Record<RebaseKind, Record<string, Stamp>>;
}

/** What `rebaseOnReceipt()` needs of a receipt (TRADE-104). */
export type RebaseReceipt = Pick<TradeReceipt<number>, 'tradeId' | 'stamp' | 'docs' | 'deltas'>;

/** One rebased item: its new value (`null` = tombstone / deleted) and its new stamp, to be left pending. */
export interface Rebased<V> {
  value: V | null;
  t: number;
  /**
   * v0.1.22 (H-1521): for a placement, its marks after the delta (`CopyMarks`); for a deck, its `copyMarks`
   * (`PlaceMarks`); absent = none marked. Clamped to the rebased counts (TRADE-106).
   */
  marks?: CopyMarks | PlaceMarks;
}

export interface RebaseResult {
  /** Items to write locally, stamped `t` and pending (cases (a) and (c)). Every other item takes the normal merge. */
  rebased: { [K in RebaseKind]: Record<string, Rebased<RebaseValues[K]>> };
  /** The case of every item key handled, keyed `<kind>:<key>` (for tests and the merge's bookkeeping). */
  cases: Record<string, RebaseCase>;
}

/** The receipt document that holds a kind's keys. */
export const docOfKind = (kind: Exclude<RebaseKind, 'decks'>): string =>
  kind === 'cards' ? 'collection' : kind === 'placements' ? 'folders' : 'wishlist';

/** SYNC-031: `max(now, previous + 1)`. */
const nextStamp = (now: number, previous: number | undefined): number =>
  previous === undefined || !Number.isFinite(previous) ? now : Math.max(now, previous + 1);

/**
 * TRADE-106 (a) to (d) for one item. `pending` wins first; then the receipt's stamp in the cloud; then the cloud being
 * this device's own last push (the log's change time; v0.1.24: the hash is not compared, because a mark relabel keeps the
 * time, SYNC-189); otherwise another device wrote it after S.
 */
export function rebaseCase(item: { pending: boolean; cloud: Stamp | undefined; log: Stamp | undefined }, stamp: number): RebaseCase {
  if (item.pending) return 'a';
  if (item.cloud === undefined) return 'd';
  if (item.cloud.t === stamp) return 'b';
  if (item.log !== undefined && item.log.t === item.cloud.t) return 'c';
  return 'd';
}

const positive = (m: Record<string, number>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(m)) if (n > 0) out[k] = n;
  return out;
};

/**
 * TRADE-106 "applying a delta" to a card: counts add, a result below 0 becomes 0 (a `p` entry at 0 is removed); when
 * Σp > q, q is raised to Σp (COLL-002); a card at q 0 is the tombstone (`null`). v0.1.15 (SPEC-003 IMP-083 (b)): mark
 * counts add too, a mark count ≤ 0 is removed, and where a copy key's f + p + fp is above its count, `f`, then `p`, then
 * `fp` are lowered until it fits.
 */
export function applyCardDelta(
  v: CardValue | null,
  d: { q: number; p: Record<string, number>; m?: Record<string, MarkCounts> },
): CardValue | null {
  const p: Record<string, number> = { ...(v?.p ?? {}) };
  for (const [c, n] of Object.entries(d.p ?? {})) p[c] = (p[c] ?? 0) + n;
  const kept = positive(p);
  const sum = Object.values(kept).reduce((s, n) => s + n, 0);
  const q = Math.max(0, (v?.q ?? 0) + (d.q ?? 0), sum);
  if (q <= 0) return null;
  const m = clampMarks(applyMarksDelta(v?.m, d.m), ownedCopies({ q, t: 0, p: kept }));
  return m ? { q, p: kept, m } : { q, p: kept };
}

/** TRADE-106: a placement's copy counts plus the delta; a count ≤ 0 is removed, and an empty placement is the tombstone. */
export function applyCopiesDelta(v: CopiesValue | null, d: Record<string, number>): CopiesValue | null {
  const c: Record<string, number> = { ...(v ?? {}) };
  for (const [k, n] of Object.entries(d)) c[k] = (c[k] ?? 0) + n;
  const kept = positive(c);
  return Object.keys(kept).length ? kept : null;
}

/** TRADE-106: a deck's `copies` plus the delta, per card; counts ≤ 0 and empty cards are removed (the deck stays). */
export function applyDeckCopiesDelta(v: DeckCopiesValue | null, d: Record<string, Record<string, number>>): DeckCopiesValue {
  const out: DeckCopiesValue = {};
  for (const [k, m] of Object.entries(v ?? {})) out[k] = { ...m };
  for (const [k, m] of Object.entries(d)) {
    const kept = applyCopiesDelta(out[k] ?? null, m);
    if (kept) out[k] = kept;
    else delete out[k];
  }
  return out;
}

/**
 * TRADE-106 v0.1.22 (H-1521): a placement's marks plus the signed mark delta, kept within the rebased counts `c` (a
 * mark count ≤ 0 is removed; where f + p + fp is above the count, `f`, then `p`, then `fp` are lowered).
 */
export function applyPlacementMarksDelta(
  m: CopyMarks | undefined,
  d: Record<string, MarkCounts> | undefined,
  c: CopiesValue | null,
): CopyMarks | undefined {
  return c ? clampToCounts(applyMarksDelta(m, d), c) : undefined;
}

/** TRADE-106 v0.1.22 (H-1521): a deck's `copyMarks` plus the signed delta, per card, kept within the rebased `copies`. */
export function applyDeckMarksDelta(
  m: PlaceMarks | undefined,
  d: Record<string, Record<string, MarkCounts>> | undefined,
  copies: DeckCopiesValue,
): PlaceMarks | undefined {
  const out: PlaceMarks = {};
  for (const k of new Set([...Object.keys(m ?? {}), ...Object.keys(d ?? {})])) {
    const v = clampToCounts(applyMarksDelta(m?.[k], d?.[k]), copies[k] ?? {});
    if (v) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * TRADE-106: a wishlist entry's `want` plus the signed delta (the `removed` flag is display data only); `want` ≤ 0 is the
 * tombstone (`null`); `fromDecks` is capped by WISH-043 (decks gone from `deckOrder` dropped, then lowered from the
 * least recently updated deck). A local tombstone (`null`) stays deleted.
 */
export function applyWishDelta(v: WishValue | null, d: { want: number }, deckOrder: readonly string[]): WishValue | null {
  if (!v) return null;
  const want = v.want + (d.want ?? 0);
  if (want <= 0) return null;
  return capFromDecks({ ...v, want }, deckOrder, new Set(deckOrder));
}

/**
 * TRADE-162 `rebaseOnReceipt()` (TRADE-106): for every item key receipt R changed whose document this pull returned
 * after R's write (`cloud.docs`), picks the case and, for (a) and (c), returns the device's value ⊕ R's delta stamped
 * `nextStamp(now, max(local t, cloud t))`, to be written locally and left pending (so the next push sends it). Items in
 * cases (b) and (d) are left to the normal merge. A deck or wishlist entry deleted on this device stays deleted (its
 * tombstone is re-stamped in case (a), so it still wins). Pure: the inputs are not changed.
 */
export function rebaseOnReceipt(local: RebaseLocal, cloud: RebaseCloud, log: RebaseLog, receipt: RebaseReceipt, now: number): RebaseResult {
  const result: RebaseResult = { rebased: { cards: {}, placements: {}, decks: {}, wishlist: {} }, cases: {} };
  const docs = new Set(cloud.docs);
  const deltas: TradeDeltas = receipt.deltas ?? { cards: {}, placements: {}, decks: {}, wishlist: {} };
  for (const kind of REBASE_KINDS) {
    const pending = new Set(log.pending[kind] ?? []);
    for (const key of Object.keys(deltas[kind] ?? {})) {
      if (!docs.has(kind === 'decks' ? `deck:${key}` : docOfKind(kind))) continue;
      const cloudStamp = cloud.stamps[kind]?.[key];
      const logStamp = log.stamps[kind]?.[key];
      const c = rebaseCase({ pending: pending.has(key), cloud: cloudStamp, log: logStamp }, receipt.stamp);
      result.cases[`${kind}:${key}`] = c;
      if (c !== 'a' && c !== 'c') continue;
      const t = nextStamp(now, Math.max(logStamp?.t ?? -Infinity, cloudStamp?.t ?? -Infinity));
      if (kind === 'cards') {
        result.rebased.cards[key] = { value: applyCardDelta(local.cards[key] ?? null, deltas.cards[key]), t };
      } else if (kind === 'placements') {
        const value = applyCopiesDelta(local.placements[key] ?? null, deltas.placements[key]);
        const marks = applyPlacementMarksDelta(local.placementMarks?.[key], deltas.placementMarks?.[key], value);
        result.rebased.placements[key] = { value, t, ...(marks ? { marks } : {}) };
      } else if (kind === 'decks') {
        const mine = local.decks[key];
        const value = mine ? applyDeckCopiesDelta(mine, deltas.decks[key]) : null;
        const marks = value ? applyDeckMarksDelta(local.deckMarks?.[key], deltas.deckMarks?.[key], value) : undefined;
        result.rebased.decks[key] = { value, t, ...(marks ? { marks } : {}) };
      } else {
        result.rebased.wishlist[key] = { value: applyWishDelta(local.wishlist[key] ?? null, deltas.wishlist[key], local.deckOrder), t };
      }
    }
  }
  return result;
}
