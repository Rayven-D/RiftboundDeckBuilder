/**
 * SPEC-019 Trades 0.1.15 AC 27 (TRADE-091, TRADE-092, TRADE-104, TRADE-106; SPEC-003 IMP-083; H-1168): a traded copy
 * keeps its foil and promo marks. RJ 2026-12-10: foil and promo tracked, "Not display for it yet"; that marks travel,
 * the order and the delta *default, proposed*. Own example data on the live printing `OGN-007a/298` (Fury Rune alt
 * art). The functions emulator test is in `functions/test/trades.test.ts`.
 */
import { planTradeAccept, type TradeUserData } from '@shared/trade-plan';
import { applyCardDelta, rebaseOnReceipt, type RebaseCloud, type RebaseLog, type RebaseReceipt } from '@shared/trade-rebase';
import type { TradeLine } from '@shared/trades';

const FURY = 'fury rune';
const P = 'OGN-007a/298';
const T0 = Date.UTC(2026, 11, 1);
const NOW = Date.UTC(2026, 11, 10);

const user = (collection: TradeUserData['collection']): TradeUserData => ({
  ready: true,
  collection,
  folders: {},
  placements: {},
  lockedDeckIds: [],
  decks: [],
  excludedTargets: [],
  wishlist: null,
});
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });

function accept() {
  const ari = user({ [FURY]: { q: 3, t: T0, p: { [P]: 3 }, m: { [P]: { f: 2 } } } });
  const bea = user(null);
  const plan = planTradeAccept({ proposer: 'ari', awaiting: 'bea', sending: [line(FURY, P, 2)], receiving: [], users: { ari, bea }, now: NOW });
  if (!plan.ok) throw new Error(plan.reason);
  return plan;
}

describe('SPEC-019 AC 27: a traded copy keeps its marks (TRADE-091, TRADE-092, TRADE-104, TRADE-106)', () => {
  it('AC 27 / TRADE-091 / TRADE-092: Ari sends 2 of 3 (2 foil): his unmarked copy leaves first, then one foil; Bea gets 2 with 1 foil', () => {
    const plan = accept();
    expect(plan.writes['ari'].cards[FURY]).toStrictEqual({ q: 1, t: plan.stamp, p: { [P]: 1 }, m: { [P]: { f: 1 } } });
    expect(plan.writes['bea'].cards[FURY]).toStrictEqual({ q: 2, t: plan.stamp, p: { [P]: 2 }, m: { [P]: { f: 1 } } });
  });

  it('AC 27 / TRADE-104: the receipts\' deltas.cards["fury rune"].m are { OGN-007a/298: { f: -1 } } (Ari) and { f: 1 } (Bea)', () => {
    const plan = accept();
    expect(plan.receipts['ari'].deltas.cards[FURY]).toStrictEqual({ q: -2, p: { [P]: -2 }, m: { [P]: { f: -1 } } });
    expect(plan.receipts['bea'].deltas.cards[FURY]).toStrictEqual({ q: 2, p: { [P]: 2 }, m: { [P]: { f: 1 } } });
  });

  it('TRADE-091: a card that reaches 0 is the tombstone with no m; an unmarked trade writes and carries no m', () => {
    const ari = user({ [FURY]: { q: 1, t: T0, p: { [P]: 1 }, m: { [P]: { fp: 1 } } }, gust: { q: 2, t: T0, p: {} } });
    const plan = planTradeAccept({
      proposer: 'ari',
      awaiting: 'bea',
      sending: [line(FURY, P, 1), line('gust', 'u', 2)],
      receiving: [],
      users: { ari, bea: user(null) },
      now: NOW,
    });
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.writes['ari'].cards[FURY]).toStrictEqual({ q: 0, t: plan.stamp, p: {} });
    expect(plan.writes['bea'].cards[FURY].m).toStrictEqual({ [P]: { fp: 1 } });
    expect(plan.writes['bea'].cards['gust']).toStrictEqual({ q: 2, t: plan.stamp, p: {} });
    expect(plan.receipts['bea'].deltas.cards['gust']).toStrictEqual({ q: 2, p: {} });
  });

  it('AC 27 / TRADE-106 (a): Bea had a pending local edit of Fury Rune: the rebase adds the same m delta', () => {
    const plan = accept();
    const r: RebaseReceipt = { tradeId: 't1', stamp: plan.stamp, docs: ['collection'], deltas: plan.receipts['bea'].deltas };
    const log: RebaseLog = {
      pending: { cards: [FURY], placements: [], decks: [], wishlist: [] },
      stamps: { cards: { [FURY]: { t: plan.stamp - 5, h: 'mine' } }, placements: {}, decks: {}, wishlist: {} },
    };
    const cloud: RebaseCloud = { docs: ['collection'], stamps: { cards: { [FURY]: { t: plan.stamp, h: 'trade' } }, placements: {}, decks: {}, wishlist: {} } };
    // Bea's pending edit: 1 Fury Rune OGN-007a she added herself, foil.
    const local = { cards: { [FURY]: { q: 1, p: { [P]: 1 }, m: { [P]: { f: 1 } } } }, placements: {}, decks: {}, wishlist: {}, deckOrder: [] };
    const out = rebaseOnReceipt(local, cloud, log, r, NOW);
    expect(out.cases[`cards:${FURY}`]).toBe('a');
    expect(out.rebased.cards[FURY].value).toStrictEqual({ q: 3, p: { [P]: 3 }, m: { [P]: { f: 2 } } });
  });

  it('TRADE-106: mark counts add, a count ≤ 0 is removed, and f, then p, then fp are lowered until they fit the copies', () => {
    expect(applyCardDelta({ q: 1, p: { [P]: 1 }, m: { [P]: { f: 1 } } }, { q: -1, p: { [P]: -1 }, m: { [P]: { f: -1 } } })).toBeNull();
    expect(applyCardDelta({ q: 2, p: { [P]: 2 } }, { q: 0, p: {}, m: { [P]: { f: -1 } } })).toStrictEqual({ q: 2, p: { [P]: 2 } });
    // 2 copies, marks f 1, p 1, fp 1 after the delta → over by 1 → f goes first.
    expect(applyCardDelta({ q: 2, p: { [P]: 2 }, m: { [P]: { p: 1, fp: 1 } } }, { q: 0, p: {}, m: { [P]: { f: 1 } } })).toStrictEqual({
      q: 2,
      p: { [P]: 2 },
      m: { [P]: { p: 1, fp: 1 } },
    });
    // A delta with no m keeps the device's marks.
    expect(applyCardDelta({ q: 1, p: {}, m: { u: { p: 1 } } }, { q: 1, p: {} })).toStrictEqual({ q: 2, p: {}, m: { u: { p: 1 } } });
  });
});
