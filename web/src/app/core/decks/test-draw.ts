/**
 * Test draw (SPEC-023): an opening hand from a deck's Main Deck, with one mulligan. Pure: the caller gives the random
 * source, nothing is stored and the deck is never changed (DRAW-005).
 */
import type { DeckCard } from './types';

/** Core Rules 116: the opening hand. */
export const HAND_SIZE = 4;
/** Core Rules 117.1: the most cards a mulligan sets aside. */
export const MULLIGAN_MAX = 2;

/** A number from 0 up to, not including, 1 (`Math.random`). */
export type RandomSource = () => number;

/** One physical card: two copies of a card are two `DrawCard`s with their own `id`. */
export interface DrawCard {
  id: number;
  cardKey: string;
  name: string;
}

export interface TestHand {
  cards: readonly DrawCard[];
  /** The rest of the shuffled deck, next card first. */
  rest: readonly DrawCard[];
  mulliganed: boolean;
}

/** DRAW-002: every Main Deck copy as its own card. The Chosen Champion is a separate zone of the deck, so it isn't here. */
export function drawPile(main: readonly DeckCard[]): DrawCard[] {
  return main
    .flatMap((e) => Array.from({ length: Math.max(0, e.qty) }, () => ({ cardKey: e.cardKey, name: e.name })))
    .map((c, id) => ({ id, ...c }));
}

/** DRAW-001: shuffles the whole pile (Fisher-Yates) and draws 4; null with fewer than 4 cards (DRAW-006). */
export function drawHand(pile: readonly DrawCard[], random: RandomSource): TestHand | null {
  if (pile.length < HAND_SIZE) return null;
  const deck = [...pile];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { cards: deck.slice(0, HAND_SIZE), rest: deck.slice(HAND_SIZE), mulliganed: false };
}

/** DRAW-003: how many cards may be set aside now: up to 2, never more than the deck can replace, 0 after the mulligan. */
export function mulliganLimit(hand: TestHand): number {
  return hand.mulliganed ? 0 : Math.min(MULLIGAN_MAX, hand.rest.length);
}

/**
 * DRAW-003 / DRAW-004: the set-aside cards are replaced, each in its place, by the next cards of the deck. They are
 * recycled only after that draw (Core Rules 117.2, 117.3), so they can't come back; nothing is drawn later, so the
 * recycled cards aren't kept. An invalid choice returns the hand unchanged.
 */
export function mulligan(hand: TestHand, setAside: ReadonlySet<number>): TestHand {
  const chosen = hand.cards.filter((c) => setAside.has(c.id));
  if (chosen.length === 0 || chosen.length !== setAside.size || chosen.length > mulliganLimit(hand)) return hand;
  const drawn = [...hand.rest];
  return { cards: hand.cards.map((c) => (setAside.has(c.id) ? drawn.shift()! : c)), rest: drawn, mulliganed: true };
}
