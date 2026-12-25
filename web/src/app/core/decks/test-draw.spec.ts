/** SPEC-023 Test draw: the hand and the mulligan (DRAW-001 to DRAW-006). */
import { statsFixtureDeck } from './deck-stats-fixtures';
import { drawHand, drawPile, mulligan, mulliganLimit, type DrawCard, type TestHand } from './test-draw';

/** Never swaps: the hand is the first four cards of the pile. */
const inOrder = () => 0.999999;
/** A small repeatable generator (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pileOf = (n: number): DrawCard[] => drawPile([{ cardKey: 'a', name: 'A', qty: n }]);
const ids = (cards: readonly DrawCard[]) => cards.map((c) => c.id);
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

describe('SPEC-023 test draw', () => {
  it('DRAW-002 / AC 1 every Main Deck copy is its own card; Champion, Legend, Sideboard, runes and battlefields are not in the pile', () => {
    const deck = statsFixtureDeck();
    const pile = drawPile(deck.main);
    expect(pile).toHaveLength(12);
    expect(new Set(ids(pile)).size).toBe(12);
    expect(pile.filter((c) => c.cardKey === 'st-a')).toHaveLength(3);
    expect(pile.some((c) => ['st-h', 'st-legend', 'st-x', 'st-rune', 'st-bf'].includes(c.cardKey))).toBe(false);
  });

  it('DRAW-001 / AC 1 a hand is 4 different cards and the rest is the remaining deck', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const h = drawHand(pileOf(39), seeded(seed))!;
      expect(h.cards).toHaveLength(4);
      expect(sorted([...ids(h.cards), ...ids(h.rest)])).toEqual(ids(pileOf(39)));
      expect(h.mulliganed).toBe(false);
    }
  });

  it('DRAW-001 every card is about equally likely to be in the hand', () => {
    const random = seeded(7);
    const seen = new Array<number>(10).fill(0);
    for (let i = 0; i < 10_000; i++) for (const c of drawHand(pileOf(10), random)!.cards) seen[c.id]++;
    // Expected 4,000 each; the standard deviation is about 49.
    for (const n of seen) expect(Math.abs(n - 4000)).toBeLessThan(300);
  });

  it('DRAW-003 / DRAW-004 / AC 2 a mulligan replaces the set-aside cards in place, never with a set-aside card, and keeps the others', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const h = drawHand(pileOf(6), seeded(seed))!; // only 2 left: the tightest full mulligan
      const [a, b, c, d] = ids(h.cards);
      const m = mulligan(h, new Set([b, d]));
      expect(m.mulliganed).toBe(true);
      expect(ids(m.cards)).toEqual([a, h.rest[0].id, c, h.rest[1].id]);
      expect(ids(m.cards)).not.toContain(b);
      expect(ids(m.cards)).not.toContain(d);
    }
  });

  it('DRAW-003 / AC 2 one mulligan per hand, at most 2 cards, at least 1, and only cards of the hand', () => {
    const h = drawHand(pileOf(20), inOrder)!;
    expect(ids(h.cards)).toEqual([0, 1, 2, 3]);
    expect(mulligan(h, new Set())).toBe(h);
    expect(mulligan(h, new Set([0, 1, 2]))).toBe(h);
    expect(mulligan(h, new Set([0, 9]))).toBe(h);
    const once = mulligan(h, new Set([0]));
    expect(ids(once.cards)).toEqual([4, 1, 2, 3]);
    expect(mulliganLimit(once)).toBe(0);
    expect(mulligan(once, new Set([1]))).toBe(once);
  });

  it('DRAW-006 / AC 3 fewer than 4 cards give no hand; 4, 5 and 6 cards allow 0, 1 and 2 set aside', () => {
    for (const n of [0, 1, 3]) expect(drawHand(pileOf(n), inOrder)).toBeNull();
    expect([4, 5, 6, 39].map((n) => mulliganLimit(drawHand(pileOf(n), inOrder) as TestHand))).toEqual([0, 1, 2, 2]);
  });

  it('DRAW-005 drawing changes neither the deck nor the pile', () => {
    const deck = statsFixtureDeck();
    const pile = drawPile(deck.main);
    const before = structuredClone(pile);
    mulligan(drawHand(pile, seeded(3))!, new Set([0]));
    expect(pile).toEqual(before);
    expect(deck).toEqual(statsFixtureDeck());
  });
});
