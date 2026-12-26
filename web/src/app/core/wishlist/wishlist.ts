/**
 * SPEC-016 Wishlist engine: pure, framework-free (WISH-095). No Angular, no storage, no network, no clock: every
 * function that writes takes `now`, and new entry ids come from the `newId` argument.
 */
import { displayName } from '../cards/display-names';
import { deckCards } from '../../shared/storage/records';
import type {
  CardKey,
  CopyKey,
  IsoDateTime,
  PrintingId,
  StoredCollection,
  StoredTags,
  StoredWishlist,
  UserDeck,
  WishlistEntry,
  WishlistEntryId,
} from '../../shared/storage/records';
import {
  WISH_MAX_ENTRIES,
  WISH_MAX_WANT,
  capFromDecks,
  combineDuplicates,
  deckPart,
  dropGoneDecks,
  newWishlistEntryId,
  olderFirst,
  sameChoice,
} from '../../shared/storage/wishlist-entries';
export { wishlistLeftSentence } from '../../shared/storage/wishlist-entries';
import { printingCode, variantLabel } from '../../shared/collection/collection-view';
import { printingOf, sameAsId } from '../decks/printing-of';
import { canonicalJson } from '../../shared/sync/sync-log';
import { deckListOrder, excludingTags, ownedCopies, takeOrder } from '../copies';
import type { CollectionCatalogView } from '../decks/types';
import type {
  AddMissingResult,
  ArrivalResult,
  NeededFor,
  WishlistEntryView,
  WishlistInput,
  WishlistUndo,
  WishlistView,
} from './types';

export { WISH_MAX_ENTRIES, WISH_MAX_WANT } from '../../shared/storage/wishlist-entries';

/** A source of new entry ids (`w_` + 6 characters), unique among `taken`. */
export type NewEntryId = (taken: ReadonlySet<string>) => WishlistEntryId;
const defaultNewId: NewEntryId = (taken) => newWishlistEntryId(taken);

/** User-facing strings (SPEC-016; *Direction* proposals RJ approved 2026-11-30, H-725). */
export const WISH_TEXT = {
  // W5 / W7 (H-1423, RJ 2026-12-13 "all copy as proposed").
  atMax: 'Max 99.',
  full: 'Wishlist full (2,000).',
  unreadable: "Your wishlist couldn't be read.",
  addMissingUnreadable: 'Wishlist unreadable.',
  undidPart: 'Partly undone.',
  left: 'That card left your wishlist.',
  noNeed: 'None of your decks need this card right now.',
} as const;

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const emptyWishlist = (now: IsoDateTime): StoredWishlist => ({ schemaVersion: 1, updatedAt: now, entries: [] });

const takenIds = (w: StoredWishlist) => new Set(w.entries.map((e) => e.id));
const deckIds = (decks: readonly Pick<UserDeck, 'id' | 'updatedAt' | 'createdAt'>[]) => deckListOrder(decks).map((d) => d.id);

// ---------------------------------------------------------------------------------------------------------------
// View (WISH-005, WISH-033, WISH-060…062)
// ---------------------------------------------------------------------------------------------------------------

/** SPEC-007 COLL-101 (e): the printing code plus the variant label when it is not base or unknown. */
export function printingLabelOf(catalog: CollectionCatalogView, printingId: PrintingId, cardKey?: CardKey): string | null {
  const p = cardKey === undefined ? catalog.printings[printingId] : printingOf(catalog, cardKey, printingId);
  if (!p) return null;
  const v = variantLabel(p);
  return v ? `${printingCode(p)} ${v}` : printingCode(p);
}

/** WISH-060: "Needed for Jinx Aggro" | "Needed for 2 decks" | null. */
export function chipText(neededFor: readonly NeededFor[]): string | null {
  if (!neededFor.length) return null;
  return neededFor.length === 1 ? `Needed for ${neededFor[0].deckName}` : `Needed for ${neededFor.length} decks`;
}

/**
 * WISH-060 / WISH-061: the decks that miss the card now (missing ≥ 1; a locked deck never misses), Decks list order.
 * Computed from the current decks, never from `fromDecks`.
 */
export function neededFor(input: Pick<WishlistInput, 'decks' | 'places'>, cardKey: CardKey): NeededFor[] {
  const out: NeededFor[] = [];
  for (const d of deckListOrder(input.decks)) {
    const dp = input.places.byDeck[d.id];
    if (!dp || dp.locked) continue;
    const h = dp.cards[cardKey];
    if (h && h.need > 0 && h.missing >= 1) out.push({ deckId: d.id, deckName: d.name, needs: h.missing });
  }
  return out;
}

/**
 * SPEC-016 `computeWishlistView()` (WISH-095): entries in stored order with their live labels, "Needed for", owned
 * counts and places. `cardCount` / `copiesWanted` count every entry (the page counts the matching ones, WISH-004 (b)).
 */
export function computeWishlistView(input: WishlistInput): WishlistView {
  const { catalog, places } = input;
  const needCache = new Map<CardKey, NeededFor[]>();
  const entries: WishlistEntryView[] = input.wishlist.entries.map((entry) => {
    const card = catalog.cards[entry.cardKey];
    let nf = needCache.get(entry.cardKey);
    if (!nf) needCache.set(entry.cardKey, (nf = neededFor(input, entry.cardKey)));
    const label = printingLabelOf(catalog, entry.printingId, entry.cardKey);
    const printing = printingOf(catalog, entry.cardKey, entry.printingId) ?? (card ? catalog.printings[card.defaultPrintingId] : undefined);
    const cp = places.byCard[entry.cardKey] ?? null;
    // CARD-088: copies under an old and a new id of the printing add up.
    const same = (id: string) => sameAsId(catalog, entry.cardKey, id);
    const thisPrinting = entry.anyPrinting
      ? null
      : (cp?.rows ?? []).filter((r) => same(r.copyKey) === same(entry.printingId)).reduce((s, r) => s + r.count, 0);
    return {
      entry,
      cardName: card ? displayName(card) : null,
      printingLabel: label ?? `Printing no longer found: ${entry.printingId.split('!')[0]}`, // CARD-082: never the part from "!"
      imageUrl: printing?.art.thumbnailUrl ?? null,
      variantKind: printing?.variant.kind ?? null,
      variantRecordTypes: printing?.recordTypes ?? null,
      ...(printing?.standIn && !entry.anyPrinting ? { standInPicture: true as const } : {}),
      deckLinked: deckPart(entry) >= 1,
      neededFor: nf,
      chipText: chipText(nf),
      owned: cp?.owned ?? 0,
      ownedThisPrinting: thisPrinting,
      places: cp,
      ban: input.banStatus(entry.cardKey),
    };
  });
  return {
    entries,
    cardCount: new Set(input.wishlist.entries.map((e) => e.cardKey)).size,
    copiesWanted: input.wishlist.entries.reduce((s, e) => s + e.want, 0),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// User edits (WISH-012…015, WISH-021, WISH-040…043)
// ---------------------------------------------------------------------------------------------------------------

export type AddCardOutcome = 'added' | 'max' | 'full';

/**
 * WISH-021 / WISH-013: Add (from Add cards) adds 1 to the card's Any entry, creating it with `want` 1 and the default
 * printing when there is none. At 99 nothing changes ('max'); with 2,000 entries a new entry is not created ('full').
 */
export function addCard(
  wishlist: StoredWishlist,
  card: { cardKey: CardKey; defaultPrintingId: PrintingId },
  now: IsoDateTime,
  newId: NewEntryId = defaultNewId,
): { wishlist: StoredWishlist; outcome: AddCardOutcome } {
  const any = wishlist.entries.find((e) => e.cardKey === card.cardKey && e.anyPrinting);
  if (any) {
    if (any.want >= WISH_MAX_WANT) return { wishlist, outcome: 'max' };
    return { wishlist: withEntry(wishlist, { ...any, want: any.want + 1, updatedAt: now }, now), outcome: 'added' };
  }
  if (wishlist.entries.length >= WISH_MAX_ENTRIES) return { wishlist, outcome: 'full' };
  const entry: WishlistEntry = {
    id: newId(takenIds(wishlist)),
    cardKey: card.cardKey,
    printingId: card.defaultPrintingId,
    anyPrinting: true,
    want: 1,
    fromDecks: {},
    createdAt: now,
    updatedAt: now,
  };
  return { wishlist: { ...wishlist, updatedAt: now, entries: [...wishlist.entries, entry] }, outcome: 'added' };
}

export type RemoveOneOutcome = 'lowered' | 'removed' | 'none';

/**
 * WISH-028 "Remove 1" (Add cards overlay): lowers one entry of the card by 1, the card's Any entry when it has one,
 * else its most recently updated specific entry (*default, proposed*). An entry at 1 leaves the list (no Undo record:
 * "Add 1" puts a copy back; its `fromDecks` are not restored). Lowering applies WISH-043 through `setWant`.
 */
export function removeOneCard(
  wishlist: StoredWishlist,
  cardKey: CardKey,
  decks: readonly UserDeck[],
  now: IsoDateTime,
  keptDeckIds: readonly string[] = [],
): { wishlist: StoredWishlist; outcome: RemoveOneOutcome } {
  const own = wishlist.entries.filter((e) => e.cardKey === cardKey);
  const target =
    own.find((e) => e.anyPrinting) ??
    [...own].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))[0];
  if (!target) return { wishlist, outcome: 'none' };
  if (target.want <= 1) {
    return { wishlist: { ...wishlist, updatedAt: now, entries: wishlist.entries.filter((e) => e.id !== target.id) }, outcome: 'removed' };
  }
  return { wishlist: setWant(wishlist, target.id, target.want - 1, decks, now, keptDeckIds), outcome: 'lowered' };
}

/** WISH-024: the ×N count of an Add cards result: Σ want over the card's entries (0 = no badge). */
export const wantedCopies = (wishlist: StoredWishlist, cardKey: CardKey): number =>
  wishlist.entries.filter((e) => e.cardKey === cardKey).reduce((s, e) => s + e.want, 0);

/**
 * WISH-040 / WISH-043: the Want stepper sets `want` (clamped to 1..99) and, when it goes down, caps `fromDecks`
 * (least recently updated deck first; `decks` gives the Decks list order and which decks still exist).
 */
export function setWant(
  wishlist: StoredWishlist,
  id: WishlistEntryId,
  want: number,
  decks: readonly UserDeck[],
  now: IsoDateTime,
  keptDeckIds: readonly string[] = [],
): StoredWishlist {
  const e = wishlist.entries.find((x) => x.id === id);
  if (!e) return wishlist;
  const w = Math.max(1, Math.min(WISH_MAX_WANT, Math.trunc(want)));
  if (w === e.want) return wishlist;
  const next = written({ ...e, want: w, updatedAt: now }, decks, deckIds(decks), existingDeckIds(decks, keptDeckIds));
  return withEntry(wishlist, next, now);
}

/**
 * WISH-012 / WISH-014: the Printing select. `choice` 'any' makes it an Any entry at the default printing; a printing id
 * makes it specific. When that makes a second entry of the same choice, the two merge into the older one (`want` summed,
 * capped at 99; `fromDecks` summed per deck, then WISH-043) and `mergedInto` names it (the details stay on it) with the
 * notice "Combined with your other <label> entry.".
 */
export function setPrinting(
  wishlist: StoredWishlist,
  id: WishlistEntryId,
  choice: PrintingId | 'any',
  catalog: CollectionCatalogView,
  decks: readonly UserDeck[],
  now: IsoDateTime,
  keptDeckIds: readonly string[] = [],
): { wishlist: StoredWishlist; mergedInto: WishlistEntryId | null; notice: string | null } {
  const e = wishlist.entries.find((x) => x.id === id);
  const card = e ? catalog.cards[e.cardKey] : undefined;
  if (!e || !card) return { wishlist, mergedInto: null, notice: null };
  const anyPrinting = choice === 'any';
  const printingId = anyPrinting ? card.defaultPrintingId : choice;
  if (e.anyPrinting === anyPrinting && e.printingId === printingId) return { wishlist, mergedInto: null, notice: null };
  const changed: WishlistEntry = { ...e, anyPrinting, printingId, updatedAt: now };
  const other = wishlist.entries.find((x) => x.id !== id && sameChoice(x, changed));
  if (!other) return { wishlist: withEntry(wishlist, changed, now), mergedInto: null, notice: null };
  const [keep, drop] = [changed, other].sort(olderFirst);
  const fromDecks = { ...keep.fromDecks };
  for (const [d, n] of Object.entries(drop.fromDecks)) fromDecks[d] = (fromDecks[d] ?? 0) + n;
  const merged = written(
    { ...keep, anyPrinting, printingId, want: Math.min(WISH_MAX_WANT, keep.want + drop.want), fromDecks, updatedAt: now },
    decks,
    deckIds(decks),
    existingDeckIds(decks, keptDeckIds),
  );
  const label = anyPrinting ? 'Any printing' : (printingLabelOf(catalog, printingId, e.cardKey) ?? printingId.split('!')[0]); // CARD-082
  return {
    wishlist: {
      ...wishlist,
      updatedAt: now,
      entries: wishlist.entries.filter((x) => x.id !== drop.id).map((x) => (x.id === merged.id ? merged : x)),
    },
    mergedInto: merged.id,
    notice: `Combined with your other ${label} entry.`,
  };
}

/** WISH-042: Remove (no confirmation). `undo` puts the entry back as it was (same id, createdAt, counts). */
export function removeEntry(
  wishlist: StoredWishlist,
  id: WishlistEntryId,
  now: IsoDateTime,
): { wishlist: StoredWishlist; removed: WishlistEntry | null; undo: WishlistUndo } {
  const removed = wishlist.entries.find((x) => x.id === id) ?? null;
  if (!removed) return { wishlist, removed: null, undo: [] };
  const next = { ...wishlist, updatedAt: now, entries: wishlist.entries.filter((x) => x.id !== id) };
  return { wishlist: next, removed, undo: undoRecord(wishlist, next) };
}

/** WISH-042 / W7 (H-1423): "Removed <card name>." (the wishlist screen says where). */
export const removedNotice = (cardName: string): string => `Removed ${cardName}.`;

// ---------------------------------------------------------------------------------------------------------------
// Undo (WISH-042, WISH-054 (a), WISH-076)
// ---------------------------------------------------------------------------------------------------------------

/** Every entry an action created, changed or removed: its value before and right after the action. */
export function undoRecord(before: StoredWishlist, after: StoredWishlist): WishlistUndo {
  const a = new Map(before.entries.map((e) => [e.id, e]));
  const b = new Map(after.entries.map((e) => [e.id, e]));
  const out: WishlistUndo = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(id) ?? null;
    const y = b.get(id) ?? null;
    if (canonicalJson(x) !== canonicalJson(y)) out.push({ id, before: x, after: y });
  }
  return out;
}

/**
 * Undo of an action: each entry the action touched goes back to its value before it, unless the entry has changed
 * since (it no longer equals its value right after the action): then it is left as it is and `partial` is true. Two
 * entries of the same choice that the restore would leave combine into the older one (WISH-014).
 */
export function undoWishlist(
  current: StoredWishlist,
  undo: WishlistUndo,
  now: IsoDateTime,
): { wishlist: StoredWishlist; partial: boolean; restored: number } {
  const byId = new Map(current.entries.map((e) => [e.id, e]));
  let partial = false;
  let restored = 0;
  for (const u of undo) {
    const cur = byId.get(u.id) ?? null;
    if (canonicalJson(cur) !== canonicalJson(u.after)) {
      partial = true;
      continue;
    }
    if (u.before) byId.set(u.id, { ...u.before, updatedAt: now });
    else byId.delete(u.id);
    restored += 1;
  }
  if (!restored) return { wishlist: current, partial, restored };
  const order = [...current.entries.map((e) => e.id), ...undo.filter((u) => u.before && !u.after).map((u) => u.id)];
  const entries = [...new Set(order)].map((id) => byId.get(id)).filter((e): e is WishlistEntry => !!e);
  return { wishlist: { ...current, updatedAt: now, entries: combineDuplicates(entries, now).entries }, partial, restored };
}

// ---------------------------------------------------------------------------------------------------------------
// Add missing (WISH-050…056)
// ---------------------------------------------------------------------------------------------------------------

/**
 * SPEC-016 `addMissing()` (WISH-051…053): for each counted card k of the deck with missing ≥ 1, the shortfall
 * s = max(0, missing − free) is added to the card's Any entry as far as it exceeds what this deck already added
 * (c = Σ fromDecks[deck] over the card's entries). A card not in the card data is skipped (OWN-061). New entries are not
 * created past 2,000 (WISH-015). Builder choice (*default, proposed*): when 99 caps `want`, `fromDecks[deck]` grows only
 * by the copies actually added, so Σ fromDecks ≤ want holds without lowering another deck's contribution.
 */
export function addMissing(
  input: WishlistInput,
  deckId: string,
  now: IsoDateTime,
  newId: NewEntryId = defaultNewId,
): { wishlist: StoredWishlist; result: AddMissingResult } {
  const result: AddMissingResult = {
    changes: [],
    addedCopies: 0,
    addedCards: 0,
    coveredByFree: 0,
    skippedUnknown: 0,
    didNotFit: 0,
  };
  const deck = input.decks.find((d) => d.id === deckId);
  const dp = input.places.byDeck[deckId];
  if (!deck || !dp || dp.locked) return { wishlist: input.wishlist, result };
  const existing = existingDeckIds(input.decks, input.keptDeckIds);
  const entries = [...input.wishlist.entries];
  const taken = takenIds(input.wishlist);
  const seen = new Set<CardKey>();
  for (const c of deckCards(deck)) {
    const k = c.cardKey;
    if (seen.has(k)) continue;
    seen.add(k);
    const h = dp.cards[k];
    if (!h || h.need < 1 || h.missing < 1) continue;
    const card = input.catalog.cards[k];
    if (!card) {
      result.skippedUnknown += 1;
      continue;
    }
    const free = input.places.byCard[k]?.free ?? 0;
    result.coveredByFree += Math.min(h.missing, free);
    const s = Math.max(0, h.missing - free);
    const already = entries.filter((e) => e.cardKey === k).reduce((sum, e) => sum + (e.fromDecks[deckId] ?? 0), 0);
    if (s <= already) continue;
    const add = s - already;
    const i = entries.findIndex((e) => e.cardKey === k && e.anyPrinting);
    if (i < 0) {
      if (entries.length >= WISH_MAX_ENTRIES) {
        result.didNotFit += 1;
        continue;
      }
      const want = Math.min(WISH_MAX_WANT, add);
      const id = newId(taken);
      taken.add(id);
      entries.push({
        id,
        cardKey: k,
        printingId: card.defaultPrintingId,
        anyPrinting: true,
        want,
        fromDecks: { [deckId]: want },
        createdAt: now,
        updatedAt: now,
      });
      result.changes.push({ entryId: null, cardKey: k, added: want });
      result.addedCopies += want;
      result.addedCards += 1;
      continue;
    }
    const e = entries[i];
    const want = Math.min(WISH_MAX_WANT, e.want + add);
    const added = want - e.want;
    if (added < 1) continue;
    const fromDecks = { ...e.fromDecks, [deckId]: (e.fromDecks[deckId] ?? 0) + added };
    entries[i] = dropGoneDecks({ ...e, want, fromDecks, updatedAt: now }, existing);
    result.changes.push({ entryId: e.id, cardKey: k, added });
    result.addedCopies += added;
    result.addedCards += 1;
  }
  if (!result.changes.length) return { wishlist: input.wishlist, result };
  return { wishlist: { ...input.wishlist, updatedAt: now, entries }, result };
}

/**
 * WISH-054: the Add missing notice (deck page). (a) something added: success, "Added <m> cards." with Undo (W7,
 * H-1423: the deck-page variant drops the copies); (b) nothing added: info, "Already on your wishlist."; (c) then the
 * free-copies, unknown-cards and didn't-fit sentences, in that order, when they apply.
 */
export function addMissingNotice(result: AddMissingResult): { kind: 'success' | 'info'; text: string } {
  let text =
    result.addedCopies > 0
      ? `Added ${plural(result.addedCards, 'card', 'cards')}.`
      : 'Already on your wishlist.';
  const f = result.coveredByFree;
  if (f > 0) {
    text += ` ${plural(f, 'missing copy', 'missing copies')} ${f === 1 ? "wasn't" : "weren't"} added because you already have ${f === 1 ? 'it' : 'them'} free.`;
  }
  const u = result.skippedUnknown;
  if (u > 0) {
    text += ` ${plural(u, 'card', 'cards')} ${u === 1 ? "isn't" : "aren't"} in the card data and ${u === 1 ? "wasn't" : "weren't"} added.`;
  }
  const x = result.didNotFit;
  if (x > 0) text += ` ${plural(x, 'card', 'cards')} didn't fit: your wishlist is full.`;
  return { kind: result.addedCopies > 0 ? 'success' : 'info', text };
}

// ---------------------------------------------------------------------------------------------------------------
// Automatic update on an import commit (WISH-070…076)
// ---------------------------------------------------------------------------------------------------------------

/**
 * SPEC-016 `applyArrivals()` (WISH-070…073). Per card k: N = max(0, quantity after − quantity before) copies arrived
 * (a re-key with no net increase satisfies nothing); they are attributed to the copy keys whose count rose, in COPY-033
 * (b) order (`catalog` gives it; without one, `u` then printing ids), until N are attributed. Then (1) specific entries
 * of k, oldest first, take up to their `want` from arrived copies of their own printing, and (2) the Any entry takes the
 * rest up to its `want`; a deck-linked Any entry counts only copies whose copy key is not excluded from decks
 * (COPY-040). Each arrived copy satisfies at most one entry. An entry at 0 leaves; otherwise WISH-043 caps `fromDecks`.
 * With a catalog, an entry whose card is no longer in it is never matched (WISH-082 (b)), and copies under any id of a
 * printing are copies of that printing (SPEC-001 CARD-088, H-1770).
 */
export function applyArrivals(
  wishlist: StoredWishlist,
  before: StoredCollection | null,
  after: StoredCollection,
  tags: StoredTags,
  decks: readonly UserDeck[],
  now: IsoDateTime,
  catalog: CollectionCatalogView | null = null,
  keptDeckIds: readonly string[] = [],
): { wishlist: StoredWishlist; result: ArrivalResult } {
  const result: ArrivalResult = { changes: [], removedCount: 0 };
  const byCard = new Map<CardKey, WishlistEntry[]>();
  for (const e of wishlist.entries) {
    if (catalog && !catalog.cards[e.cardKey]) continue;
    const list = byCard.get(e.cardKey);
    if (list) list.push(e);
    else byCard.set(e.cardKey, [e]);
  }
  if (!byCard.size) return { wishlist, result };
  const order = deckIds(decks);
  const existing = existingDeckIds(decks, keptDeckIds);
  const emptyCollection: StoredCollection = { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} };
  const was = before ?? emptyCollection;
  const updated = new Map<WishlistEntryId, WishlistEntry | null>();

  for (const [k, list] of byCard) {
    const n = Math.max(0, Math.trunc(after.cards[k]?.quantity ?? 0) - Math.trunc(was.cards[k]?.quantity ?? 0));
    if (n < 1) continue;
    const a = ownedCopies(after, k);
    const b = ownedCopies(was, k);
    const arrived = new Map<CopyKey, number>();
    let left = n;
    for (const ck of takeOrder(catalog, k, a.keys())) {
      if (left < 1) break;
      const rise = (a.get(ck) ?? 0) - (b.get(ck) ?? 0);
      if (rise < 1) continue;
      const take = Math.min(rise, left);
      arrived.set(ck, take);
      left -= take;
    }
    const settle = (e: WishlistEntry, take: number) => {
      if (take < 1) return;
      const want = e.want - take;
      result.changes.push({ entryId: e.id, before: e.want, after: Math.max(0, want) });
      if (want < 1) {
        updated.set(e.id, null);
        result.removedCount += 1;
      } else {
        updated.set(e.id, written({ ...e, want, updatedAt: now }, decks, order, existing));
      }
    };
    for (const e of list.filter((x) => !x.anyPrinting).sort(olderFirst)) {
      let take = 0;
      // CARD-088 (H-1770): its own id first, then the printing's other ids.
      const want = sameAsId(catalog, k, e.printingId);
      const others = takeOrder(catalog, k, arrived.keys()).filter((ck) => ck !== e.printingId && sameAsId(catalog, k, ck) === want);
      for (const ck of [e.printingId, ...others]) {
        const t = Math.min(arrived.get(ck) ?? 0, e.want - take);
        if (t < 1) continue;
        arrived.set(ck, arrived.get(ck)! - t);
        take += t;
      }
      settle(e, take);
    }
    const any = list.find((x) => x.anyPrinting);
    if (!any) continue;
    const linked = deckPart(any) >= 1;
    let take = 0;
    for (const ck of takeOrder(catalog, k, arrived.keys())) {
      if (take >= any.want) break;
      const avail = arrived.get(ck) ?? 0;
      if (avail < 1 || (linked && excludingTags({ tags, collection: after, catalog }, k, ck).length > 0)) continue;
      const t = Math.min(avail, any.want - take);
      arrived.set(ck, avail - t);
      take += t;
    }
    settle(any, take);
  }
  if (!updated.size) return { wishlist, result };
  const entries = wishlist.entries
    .map((e) => (updated.has(e.id) ? updated.get(e.id)! : e))
    .filter((e): e is WishlistEntry => e !== null);
  return { wishlist: { ...wishlist, updatedAt: now, entries }, result };
}

// ---------------------------------------------------------------------------------------------------------------
// Merge (WISH-090, WISH-091)
// ---------------------------------------------------------------------------------------------------------------

/**
 * SPEC-016 `mergeWishlist()`: per entry, the newer `updatedAt` wins as a whole (ties go to the cloud, SYNC-061); an
 * entry on one side only is kept. Then two live entries of the same choice combine into the older (WISH-091). The
 * sync engine merges the cloud document with tombstones (`shared/sync/merge.ts`), with the same two rules.
 */
export function mergeWishlist(local: StoredWishlist, cloud: StoredWishlist, now: IsoDateTime): StoredWishlist {
  const byId = new Map<WishlistEntryId, WishlistEntry>();
  for (const e of local.entries) byId.set(e.id, e);
  for (const e of cloud.entries) {
    const mine = byId.get(e.id);
    if (!mine || Date.parse(e.updatedAt) >= Date.parse(mine.updatedAt)) byId.set(e.id, e);
  }
  const { entries } = combineDuplicates([...byId.values()], now);
  return { schemaVersion: 1, updatedAt: now, entries };
}

// ---------------------------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------------------------

/**
 * WISH-043: the decks that still exist, so their keys stay: the readable ones and `keptDeckIds`, the records the deck
 * list leaves out because this version can't read them (a newer, read-only deck, DECK-091; H-758).
 */
function existingDeckIds(decks: readonly UserDeck[], keptDeckIds: readonly string[] = []): ReadonlySet<string> {
  return new Set([...decks.map((d) => d.id), ...keptDeckIds]);
}

/** An entry as it is written: WISH-043 cap (Decks list order) and gone deck keys dropped. */
function written(
  e: WishlistEntry,
  decks: readonly UserDeck[],
  order: readonly string[] = deckIds(decks),
  existing: ReadonlySet<string> = existingDeckIds(decks),
): WishlistEntry {
  return dropGoneDecks(capFromDecks(e, order), existing);
}

function withEntry(w: StoredWishlist, e: WishlistEntry, now: IsoDateTime): StoredWishlist {
  return { ...w, updatedAt: now, entries: w.entries.map((x) => (x.id === e.id ? e : x)) };
}
