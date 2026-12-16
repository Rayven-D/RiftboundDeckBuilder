import {
  applyCardDelta,
  applyCopiesDelta,
  applyDeckCopiesDelta,
  applyWishDelta,
  rebaseCase,
  rebaseOnReceipt,
  type RebaseCloud,
  type RebaseKind,
  type RebaseLocal,
  type RebaseLog,
  type RebaseReceipt,
  type WishValue,
} from '@shared/trade-rebase';

/**
 * SPEC-019 section H (H-881): the shared `rebaseOnReceipt()` (TRADE-106, TRADE-162) and its delta rules, per item kind
 * (card, placement, deck copies, wishlist entry) and per case (a) to (d) (TRADE-109). The merge and the engine around it
 * are tested in `shared/sync/merge-trade-rebase.spec.ts` and `shared/sync/sync-engine-trade-receipts.spec.ts`.
 */
const S = 10_000;
const NOW = 20_000;
const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const PLACE = `f_Bnd001|${ION}`;
const DECK = 'deck-1';
const WISH = 'w_ionarc';

const receipt: RebaseReceipt = {
  tradeId: 't1',
  stamp: S,
  docs: ['collection', 'folders', 'wishlist', `deck:${DECK}`],
  deltas: {
    cards: { [ION]: { q: 4, p: { 'OGN-012': 4 } } },
    placements: { [PLACE]: { 'OGN-012': -1 } },
    decks: { [DECK]: { [ION]: { 'OGN-012': -1 } } },
    wishlist: { [WISH]: { want: -1, removed: false } },
  },
};

const wish = (want: number, fromDecks: Record<string, number> = {}): WishValue => ({
  cardKey: ION,
  printingId: 'OGN-012',
  anyPrinting: true,
  want,
  fromDecks,
  createdAt: 1,
  updatedAt: 2,
});

function local(): RebaseLocal {
  return {
    cards: { [ION]: { q: 1, p: { 'OGN-012': 1 } } },
    placements: { [PLACE]: { 'OGN-012': 2 } },
    decks: { [DECK]: { [ION]: { 'OGN-012': 2 } } },
    wishlist: { [WISH]: wish(3) },
    deckOrder: [DECK],
  };
}

const keyOf: Record<RebaseKind, string> = { cards: ION, placements: PLACE, decks: DECK, wishlist: WISH };
const docOf: Record<RebaseKind, string> = { cards: 'collection', placements: 'folders', decks: `deck:${DECK}`, wishlist: 'wishlist' };

/** One item of `kind`, in the given situation. */
function situation(kind: RebaseKind, opts: { pending?: boolean; cloudT: number; logT?: number; logH?: string; cloudH?: string }) {
  const key = keyOf[kind];
  const log: RebaseLog = {
    pending: { cards: [], placements: [], decks: [], wishlist: [] },
    stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} },
  };
  if (opts.pending) log.pending[kind] = [key];
  if (opts.logT !== undefined) log.stamps[kind][key] = { t: opts.logT, h: opts.logH ?? 'h1' };
  const cloud: RebaseCloud = { docs: [docOf[kind]], stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} } };
  cloud.stamps[kind][key] = { t: opts.cloudT, h: opts.cloudH ?? 'h1' };
  return { log, cloud, key };
}

/** The rebased value each kind gets from `local()` plus `receipt`. */
const expected: Record<RebaseKind, unknown> = {
  cards: { q: 5, p: { 'OGN-012': 5 } },
  placements: { 'OGN-012': 1 },
  decks: { [ION]: { 'OGN-012': 1 } },
  wishlist: wish(2),
};

describe('TRADE-106 / TRADE-109 rebaseOnReceipt(): the four cases for each item kind', () => {
  for (const kind of ['cards', 'placements', 'decks', 'wishlist'] as const) {
    it(`TRADE-106 (a) ${kind}: pending on this device → the device's value ⊕ the delta, stamped newer than both, to stay pending`, () => {
      const { log, cloud, key } = situation(kind, { pending: true, logT: S - 500, cloudT: S });
      const out = rebaseOnReceipt(local(), cloud, log, receipt, NOW);
      expect(out.cases[`${kind}:${key}`]).toBe('a');
      expect(out.rebased[kind][key]).toEqual({ value: expected[kind], t: NOW });
    });

    it(`TRADE-106 (a) ${kind}: a local stamp after S still gets the delta, stamped after both sides`, () => {
      const { log, cloud, key } = situation(kind, { pending: true, logT: NOW + 50, cloudT: S });
      const out = rebaseOnReceipt(local(), cloud, log, receipt, NOW);
      expect(out.rebased[kind][key]).toEqual({ value: expected[kind], t: NOW + 51 });
    });

    it(`TRADE-106 (b) ${kind}: the cloud carries the receipt's stamp S → the normal merge (nothing rebased)`, () => {
      const { log, cloud, key } = situation(kind, { logT: S - 500, logH: 'old', cloudT: S });
      const out = rebaseOnReceipt(local(), cloud, log, receipt, NOW);
      expect(out.cases[`${kind}:${key}`]).toBe('b');
      expect(out.rebased[kind]).toEqual({});
    });

    it(`TRADE-106 (c) ${kind}: the cloud is this device's own last push (same stamp) → rebased and pending`, () => {
      const { log, cloud, key } = situation(kind, { logT: S + 300, cloudT: S + 300 });
      const out = rebaseOnReceipt(local(), cloud, log, receipt, NOW);
      expect(out.cases[`${kind}:${key}`]).toBe('c');
      expect(out.rebased[kind][key]).toEqual({ value: expected[kind], t: NOW });
    });

    it(`TRADE-106 (d) ${kind}: another device wrote it after S → the normal merge (that device rebases)`, () => {
      const { log, cloud, key } = situation(kind, { logT: S - 500, cloudT: S + 300, cloudH: 'theirs' });
      const out = rebaseOnReceipt(local(), cloud, log, receipt, NOW);
      expect(out.cases[`${kind}:${key}`]).toBe('d');
      expect(out.rebased[kind]).toEqual({});
    });
  }

  it('TRADE-106 (c), v0.1.24: the same stamp with another value (a mark relabel keeps the time) is still this device\'s own value → (c)', () => {
    const { log, cloud } = situation('cards', { logT: S + 300, logH: 'mine', cloudT: S + 300, cloudH: 'other' });
    expect(rebaseOnReceipt(local(), cloud, log, receipt, NOW).cases[`cards:${ION}`]).toBe('c');
  });

  it('TRADE-106 only the documents this pull returned after the write are handled', () => {
    const { log, cloud } = situation('cards', { pending: true, logT: S - 500, cloudT: S });
    const out = rebaseOnReceipt(local(), { ...cloud, docs: ['folders'] }, log, receipt, NOW);
    expect(Object.keys(out.cases)).toEqual([`placements:${PLACE}`]); // the card's document wasn't returned: not handled
    expect(out.rebased.cards).toEqual({});
  });

  it('TRADE-106 rebaseOnReceipt() is pure: its inputs are unchanged', () => {
    const l = local();
    const { log, cloud } = situation('cards', { pending: true, logT: S - 500, cloudT: S });
    const before = JSON.stringify([l, log, cloud, receipt]);
    rebaseOnReceipt(l, cloud, log, receipt, NOW);
    expect(JSON.stringify([l, log, cloud, receipt])).toBe(before);
  });

  it('TRADE-106 rebaseCase(): pending wins first, then S, then own push', () => {
    expect(rebaseCase({ pending: true, cloud: { t: S, h: 'x' }, log: { t: S, h: 'x' } }, S)).toBe('a');
    expect(rebaseCase({ pending: false, cloud: { t: S, h: 'x' }, log: { t: S, h: 'x' } }, S)).toBe('b');
    expect(rebaseCase({ pending: false, cloud: { t: 7, h: 'x' }, log: { t: 7, h: 'x' } }, S)).toBe('c');
    expect(rebaseCase({ pending: false, cloud: { t: 7, h: 'x' }, log: undefined }, S)).toBe('d');
    expect(rebaseCase({ pending: false, cloud: undefined, log: { t: 7, h: 'x' } }, S)).toBe('d');
  });
});

describe('TRADE-106 applying a delta', () => {
  it('TRADE-106 / AC 11 a card: counts add (Bea imported 1 Ion Arc offline, the trade added 4 → 5)', () => {
    expect(applyCardDelta({ q: 1, p: { 'OGN-012': 1 } }, { q: 4, p: { 'OGN-012': 4 } })).toEqual({ q: 5, p: { 'OGN-012': 5 } });
  });

  it('TRADE-106 / AC 12 a card at 0 is a tombstone (1 + (−1) = 0)', () => {
    expect(applyCardDelta({ q: 1, p: { 'OGN-030': 1 } }, { q: -1, p: { 'OGN-030': -1 } })).toBeNull();
  });

  it('TRADE-106 / TRADE-108 (c) a result below 0 becomes 0 (the giver deleted the same copies offline)', () => {
    expect(applyCardDelta(null, { q: -2, p: { 'OGN-030': -2 } })).toBeNull();
    expect(applyCardDelta({ q: 3, p: { a: 1, b: 2 } }, { q: -2, p: { b: -3 } })).toEqual({ q: 1, p: { a: 1 } });
  });

  it('TRADE-106 when Σp > q, q is raised to Σp (COLL-002)', () => {
    expect(applyCardDelta({ q: 2, p: { a: 2 } }, { q: -2, p: { b: 1 } })).toEqual({ q: 3, p: { a: 2, b: 1 } });
  });

  it('TRADE-106 a u-only delta changes q alone; a received copy adds to a local tombstone', () => {
    expect(applyCardDelta({ q: 2, p: {} }, { q: 1, p: {} })).toEqual({ q: 3, p: {} });
    expect(applyCardDelta(null, { q: 1, p: { x: 1 } })).toEqual({ q: 1, p: { x: 1 } });
  });

  it('TRADE-106 a placement: a count ≤ 0 is removed and an empty placement is the tombstone', () => {
    expect(applyCopiesDelta({ a: 2, b: 1 }, { b: -1 })).toEqual({ a: 2 });
    expect(applyCopiesDelta({ a: 1 }, { a: -2 })).toBeNull();
    expect(applyCopiesDelta(null, { a: -1 })).toBeNull();
  });

  it('TRADE-106 deck copies: a count ≤ 0 is removed per card; the deck keeps its other cards', () => {
    expect(applyDeckCopiesDelta({ [ION]: { a: 1 }, [RUSH]: { b: 2 } }, { [ION]: { a: -1 } })).toEqual({ [RUSH]: { b: 2 } });
    expect(applyDeckCopiesDelta({}, { [ION]: { a: -1 } })).toEqual({});
  });

  it('TRADE-106 a wishlist entry: want plus the delta; want ≤ 0 is the tombstone; a local tombstone stays deleted', () => {
    expect(applyWishDelta(wish(3), { want: -1 }, [])).toEqual(wish(2));
    expect(applyWishDelta(wish(1), { want: -2 }, [])).toBeNull();
    expect(applyWishDelta(null, { want: 2 }, [])).toBeNull();
  });

  it('TRADE-106 a wishlist entry: fromDecks is capped by WISH-043, least recently updated deck first', () => {
    // Decks list order, most recent first: d1, d2. want 4 → 2: lower d2 (least recent) first.
    const e = applyWishDelta(wish(4, { d1: 2, d2: 2 }), { want: -2 }, ['d1', 'd2']);
    expect(e?.want).toBe(2);
    expect(e?.fromDecks).toEqual({ d1: 2 });
  });
});
