/**
 * SPEC-003 IMP-085 "I own this deck" (H-1104; RJ 2026-12-25: only the missing copies, and they go to this deck). Pure: no
 * Angular, no storage. The list holds what one saved deck is short of after the user's free copies; `core/import/
 * collection-import.ts` (`commitOwnDeck`) writes it through the existing import commit, with the fill planned for this
 * deck only (SPEC-015 COPY-067 (l)).
 */
import { displayName } from '../../core/cards/display-names';
import { excludingTags, planImportFill } from '../../core/copies';
import type { ImportFillPlan, PlacesInput, PlacesView } from '../../core/copies';
import { countedEntries, deckNeeds } from '../../core/decks/shared-pool';
import type { CollectionCatalogView } from '../../core/decks/types';
import { isTestCollection, isTestDeck } from '../collection/test-data';
import type { CardKey, CollectionCard, PrintingId } from '../storage/records';
import type { PreparedOk } from './collection-commit';

/** One card to add (IMP-085 (b) to (d)): `amount` is a(k) = max(0, missing − free), `count` the user's number, 0 to `amount`. */
export interface OwnDeckCard {
  readonly cardKey: CardKey;
  readonly name: string;
  /** The card's default printing, for its picture only: the copies are added without a printing (c). */
  readonly printingId: PrintingId;
  readonly amount: number;
  readonly count: number;
}

/** IMP-085 (b): not in the card data (OWN-061), or its copies with no printing have an "exclude from decks" tag (COPY-040). */
export type OwnDeckLeftOutReason = 'not-in-card-data' | 'excluded-by-tag';

export interface OwnDeckLeftOut {
  readonly cardKey: CardKey;
  readonly name: string;
  readonly reason: OwnDeckLeftOutReason;
}

/** The review list (IMP-085 (d)): the cards with a(k) ≥ 1 and the cards left out, each in the missing list's order (OWN-051). */
export interface OwnDeckList {
  readonly cards: readonly OwnDeckCard[];
  readonly leftOut: readonly OwnDeckLeftOut[];
}

/** Why the action can't run on this deck (IMP-085 (h), (i)). `test-data`: the collection is test data, to be removed first. */
export type OwnDeckRefusal = 'gone' | 'read-only' | 'locked' | 'test-deck' | 'test-data' | 'unavailable';

/** What the press did (IMP-085 (e), (f)); nothing is written unless `written`. */
export type OwnDeckOutcome =
  | { readonly status: 'written' }
  /** The amounts or the cards left out differ from what was shown: the new list, lowered numbers kept where they can be. */
  | { readonly status: 'changed'; readonly list: OwnDeckList }
  /** Nothing is left to add, or every number is 0. */
  | { readonly status: 'nothing'; readonly list: OwnDeckList }
  | { readonly status: 'refused'; readonly reason: OwnDeckRefusal }
  /** The card data or the places can't be read, or the write failed (IMP-080). */
  | { readonly status: 'error'; readonly message: string };

/** IMP-085 (h), (i): why the action is refused on `deckId`, or null. */
export function ownDeckRefusal(input: PlacesInput, deckId: string): OwnDeckRefusal | null {
  if (!input.catalog || !input.locks) return 'unavailable';
  const deck = input.decks.find((d) => d.id === deckId);
  if (!deck) return 'gone';
  if (input.readOnlyDeckIds?.has(deckId) || (deck.schemaVersion as number) > 1) return 'read-only';
  if (input.locks.locks.some((l) => l.deckId === deckId)) return 'locked';
  if (isTestDeck(deck)) return 'test-deck';
  return isTestCollection(input.collection) ? 'test-data' : null;
}

/** IMP-085 (b): the list for one deck, every number at its amount. `places` = `computePlaces(input)`. */
export function ownDeckList(input: PlacesInput, places: PlacesView, deckId: string): OwnDeckList {
  const cards: OwnDeckCard[] = [];
  const leftOut: OwnDeckLeftOut[] = [];
  const deck = input.decks.find((d) => d.id === deckId);
  const held = places.byDeck[deckId];
  const catalog = input.catalog;
  if (!deck || !held || !catalog) return { cards, leftOut };
  const seen = new Set<CardKey>();
  /** Copies the deck has of each card, not yet given to an entry (OWN-022: in zone order). */
  const left = new Map<CardKey, number>();
  for (const { entry } of countedEntries(deck)) {
    const k = entry.cardKey;
    if (seen.has(k)) continue;
    const holding = held.cards[k];
    const missing = holding?.missing ?? 0;
    if (!holding || missing < 1) continue;
    // The missing list names a card at its first entry that is short, not at one its copies cover.
    const has = left.get(k) ?? holding.need - missing;
    if (has >= entry.qty) {
      left.set(k, has - entry.qty);
      continue;
    }
    seen.add(k);
    const card = catalog.cards[k];
    if (!card) {
      // Its free copies, if any, can't go into the deck either (OWN-061), so it is always named.
      leftOut.push({ cardKey: k, name: entry.name, reason: 'not-in-card-data' });
      continue;
    }
    const amount = Math.max(0, missing - (places.byCard[k]?.free ?? 0));
    if (amount < 1) continue;
    const name = displayName(card);
    if (excludingTags(input, k, 'u').length) leftOut.push({ cardKey: k, name, reason: 'excluded-by-tag' });
    else cards.push({ cardKey: k, name, printingId: card.defaultPrintingId, amount, count: amount });
  }
  return { cards, leftOut };
}

/** IMP-085 (d): a card's number, kept between 0 and its amount (never raised above it). */
export function setOwnDeckCount(list: OwnDeckList, cardKey: CardKey, count: number): OwnDeckList {
  return { ...list, cards: list.cards.map((c) => (c.cardKey === cardKey ? { ...c, count: clampCount(count, c.amount) } : c)) };
}

const clampCount = (count: number, amount: number): number => Math.min(amount, Math.max(0, Math.trunc(count) || 0));

/** IMP-085 (f): both lists show the same amounts and the same cards left out, whatever the numbers and the order. */
export function sameOwnDeckList(a: OwnDeckList, b: OwnDeckList): boolean {
  return listKey(a) === listKey(b);
}

const listKey = (l: OwnDeckList): string =>
  JSON.stringify([
    l.cards.map((c) => JSON.stringify([c.cardKey, c.amount])).sort(),
    l.leftOut.map((c) => JSON.stringify([c.cardKey, c.reason])).sort(),
  ]);

/** IMP-085 (f): `next` with the numbers of `shown` on every card whose amount is unchanged. */
export function carryOwnDeckCounts(shown: OwnDeckList, next: OwnDeckList): OwnDeckList {
  const before = new Map(shown.cards.map((c) => [c.cardKey, c] as const));
  const cards = next.cards.map((c) => {
    const s = before.get(c.cardKey);
    return s && s.amount === c.amount ? { ...c, count: clampCount(s.count, c.amount) } : c;
  });
  return { ...next, cards };
}

/** The copies and cards the numbers add up to, counted as the commit notice does (IMP-073). */
export function ownDeckTotals(list: OwnDeckList): { readonly copies: number; readonly cards: number } {
  return { copies: list.cards.reduce((s, c) => s + c.count, 0), cards: list.cards.filter((c) => c.count > 0).length };
}

/**
 * IMP-085 (c), (e): the list as the import commit's input. A deck doesn't know which printing the user owns, so each card
 * is added as unassigned copies (copy key `u`), like a list pasted by name, with no mark.
 */
export function preparedFromOwnDeck(list: OwnDeckList, catalog: CollectionCatalogView): PreparedOk {
  const cards: Record<CardKey, CollectionCard> = {};
  for (const c of list.cards) {
    if (c.count > 0) cards[c.cardKey] = { quantity: c.count, byPrinting: {} };
  }
  const { copies, cards: cardCount } = ownDeckTotals(list);
  return {
    status: 'ok',
    catalog,
    resolved: { cards, copies, cardCount, leftOut: [], toPick: [], notes: [], catalogVersion: catalog.catalogVersion },
  };
}

/**
 * SPEC-015 COPY-067 (l): the import fill for `deckId` only, over every card it is short of (added or not). `input` is the
 * state as the commit would leave it. Every other deck is read-only here: it takes nothing, and what it holds still counts
 * as held, so its copies are never free.
 */
export function planOwnDeckFill(input: PlacesInput, deckId: string): ImportFillPlan {
  const deck = input.decks.find((d) => d.id === deckId);
  if (!deck) return { decks: [], taken: 0 };
  const others = input.decks.filter((d) => d.id !== deckId).map((d) => d.id);
  const readOnlyDeckIds = new Set([...(input.readOnlyDeckIds ?? []), ...others]);
  return planImportFill({ ...input, readOnlyDeckIds }, new Set(deckNeeds(deck).keys()));
}
