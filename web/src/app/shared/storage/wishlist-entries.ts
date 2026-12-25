import type { IsoDateTime, WishlistEntry, WishlistEntryId } from './records';
import { RandomInt, cryptoRandomInt } from './tag-id';

/**
 * SPEC-016 entry rules shared by the Wishlist engine (`core/wishlist`) and the sync merge (`shared/sync/merge.ts`):
 * limits, the one-entry-per-choice rule (WISH-014, WISH-091) and the contribution cap (WISH-043). Pure.
 */

/** WISH-015. */
export const WISH_MAX_WANT = 99;
export const WISH_MAX_ENTRIES = 2000;

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** A new entry id, `w_` + 6 base-62 characters, unique among `taken` (live entries and tombstones). */
export function newWishlistEntryId(taken: ReadonlySet<string>, random: RandomInt = cryptoRandomInt): WishlistEntryId {
  for (;;) {
    let id = 'w_';
    for (let i = 0; i < 6; i++) id += BASE62[random(62)];
    if (!taken.has(id)) return id;
  }
}

/** Σ fromDecks(e), the deck part (Definitions). */
export const deckPart = (e: Pick<WishlistEntry, 'fromDecks'>): number =>
  Object.values(e.fromDecks).reduce((s, n) => s + n, 0);

/** WISH-014: the same printing choice (two Any entries of one card, or two specific entries of one printing). */
export const sameChoice = (a: WishlistEntry, b: WishlistEntry): boolean =>
  a.cardKey === b.cardKey && a.anyPrinting === b.anyPrinting && (a.anyPrinting || a.printingId === b.printingId);

/** The older entry first (`createdAt`, then `id`): the merge winner (WISH-014, WISH-091). */
export function olderFirst(a: WishlistEntry, b: WishlistEntry): number {
  const t = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (t) return t;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * WISH-043: when Σ fromDecks > want, contributions are lowered until Σ = want, starting with the least recently updated
 * deck (`deckOrder` is the Decks list order, most recent first, so it is walked in reverse). Contributions of decks not
 * in `deckOrder` (deleted, or unknown here) go first. A contribution of 0 is removed. Returns the same object when
 * nothing changes.
 */
export function capFromDecks(entry: WishlistEntry, deckOrder: readonly string[]): WishlistEntry {
  let over = deckPart(entry) - entry.want;
  if (over <= 0) return entry;
  const pos = new Map(deckOrder.map((id, i) => [id, i]));
  const keys = Object.keys(entry.fromDecks).sort((a, b) => {
    const pa = pos.get(a) ?? Number.MAX_SAFE_INTEGER;
    const pb = pos.get(b) ?? Number.MAX_SAFE_INTEGER;
    return pb - pa || (a < b ? -1 : a > b ? 1 : 0);
  });
  const fromDecks = { ...entry.fromDecks };
  for (const k of keys) {
    if (over <= 0) break;
    const take = Math.min(over, fromDecks[k]);
    fromDecks[k] -= take;
    over -= take;
    if (fromDecks[k] <= 0) delete fromDecks[k];
  }
  return { ...entry, fromDecks };
}

/** WISH-043: keys of decks that no longer exist are dropped when the entry is written; `want` stays (user part). */
export function dropGoneDecks(entry: WishlistEntry, existing: ReadonlySet<string>): WishlistEntry {
  const gone = Object.keys(entry.fromDecks).filter((id) => !existing.has(id));
  if (!gone.length) return entry;
  const fromDecks = { ...entry.fromDecks };
  for (const id of gone) delete fromDecks[id];
  return { ...entry, fromDecks };
}

/**
 * WISH-091 / SYNC-021: two live entries of the same choice combine into the older one. `fromDecks` takes the larger
 * contribution per deck, the user part is the larger of the two, `want` = Σ merged fromDecks + that user part (capped at
 * 99, then WISH-043). Each kept entry that changed gets `updatedAt = now`. Returns the entries in their input order
 * (dropped ones removed) and, per combination, the kept entry and the ids of the dropped ones.
 */
export function combineDuplicates(
  entries: readonly WishlistEntry[],
  now: IsoDateTime,
): { entries: WishlistEntry[]; combined: { keep: WishlistEntry; dropped: WishlistEntryId[] }[] } {
  const groups: WishlistEntry[][] = [];
  for (const e of entries) {
    const g = groups.find((x) => sameChoice(x[0], e));
    if (g) g.push(e);
    else groups.push([e]);
  }
  const replaced = new Map<WishlistEntryId, WishlistEntry | null>();
  const combined: { keep: WishlistEntry; dropped: WishlistEntryId[] }[] = [];
  for (const g of groups) {
    if (g.length < 2) continue;
    const sorted = [...g].sort(olderFirst);
    const fromDecks: Record<string, number> = {};
    let userPart = 0;
    for (const e of sorted) {
      for (const [d, n] of Object.entries(e.fromDecks)) fromDecks[d] = Math.max(fromDecks[d] ?? 0, n);
      userPart = Math.max(userPart, e.want - deckPart(e));
    }
    const want = Math.min(WISH_MAX_WANT, deckPart({ fromDecks }) + userPart);
    const keep = capFromDecks({ ...sorted[0], fromDecks, want: Math.max(1, want), updatedAt: now }, []);
    replaced.set(keep.id, keep);
    for (const d of sorted.slice(1)) replaced.set(d.id, null);
    combined.push({ keep, dropped: sorted.slice(1).map((d) => d.id) });
  }
  if (!combined.length) return { entries: [...entries], combined };
  const out: WishlistEntry[] = [];
  for (const e of entries) {
    const r = replaced.get(e.id);
    if (r === null) continue;
    out.push(r ?? e);
  }
  return { entries: out, combined };
}

/** WISH-074: the sentence added to the import's commit notice and an accepted trade's when e ≥ 1 entries left ('' when none). */
export function wishlistLeftSentence(removedCount: number): string {
  if (removedCount < 1) return '';
  return removedCount === 1
    ? ' 1 card removed from your wishlist: you have it now.'
    : ` ${removedCount.toLocaleString('en-US')} cards removed from your wishlist: you have them now.`;
}
