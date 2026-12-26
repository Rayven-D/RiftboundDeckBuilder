// SPEC-019 Trades (H-880): unit tests of the repo-root shared pure logic (`shared/trade-plan.ts`, `shared/trades.ts`)
// that the functions run on the server: availability, visibility, the accept plan, the line rules and the history.
import { printingIds } from '@shared/printing-ids';
import {
  offerShortLines,
  planTradeAccept,
  tradeAvailability,
  visibleAvailability,
  type PlanDeck,
  type TradeUserData,
} from '@shared/trade-plan';
import {
  allowedReceive,
  awaitingCount,
  checkLineRules,
  compactHistory,
  isSameExchange,
  offeredBefore,
  parseSides,
  swappedRevision,
  viewerSides,
  type TradeDoc,
  type TradeHistoryEntry,
  type TradeLine,
} from '@shared/trades';

// AC example data: Ari (a) and Bea (b).
const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const JINX = '11111111-1111-4111-8111-111111111111';
const KENNEN = '22222222-2222-4222-8222-222222222222';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1);

function deck(id: string, name: string, copies: PlanDeck['copies'], need: Record<string, number>, changed: number): PlanDeck {
  return { id, readable: true, live: true, name, createdAt: T0, updatedAt: changed, copiesUpdatedAt: null, copies, need };
}

function ari(): TradeUserData {
  return {
    ready: true,
    collection: { [ION]: { q: 5, t: T0, p: { 'OGN-012': 5 } } },
    folders: {
      f_mainbd: { live: true, useForDecks: true, createdAt: T0 },
      f_trade1: { live: true, useForDecks: false, createdAt: T0 + DAY },
    },
    placements: {
      [`f_mainbd|${ION}`]: { c: { 'OGN-012': 1 }, t: T0 },
      [`f_trade1|${ION}`]: { c: { 'OGN-012': 1 }, t: T0 },
    },
    lockedDeckIds: [KENNEN],
    decks: [
      deck(JINX, 'Jinx Aggro', { [ION]: { 'OGN-012': 1 } }, { [ION]: 2 }, T0 + 2 * DAY),
      deck(KENNEN, 'Kennen Tempo', { [ION]: { 'OGN-012': 1 } }, { [ION]: 1 }, T0 + 2 * DAY),
    ],
    excludedTargets: [],
    wishlist: {},
  };
}

function bea(): TradeUserData {
  return {
    ready: true,
    collection: { [RUSH]: { q: 2, t: T0, p: { 'OGN-030': 2 } } },
    folders: {},
    placements: {},
    lockedDeckIds: [],
    decks: [],
    excludedTargets: [],
    wishlist: {
      w_ionarc: { cardKey: ION, printingId: 'OGN-012', anyPrinting: true, want: 2, fromDecks: {}, createdAt: T0, updatedAt: T0 },
    },
  };
}

const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
const NOW = T0 + 10 * DAY;

/** AC 5's revision 2: Bea proposes Lightning Rush ×1 for Ion Arc ×4, awaiting Ari. */
const rev2 = (users = { a: ari(), b: bea() }) =>
  planTradeAccept({
    proposer: 'b',
    awaiting: 'a',
    sending: [line(RUSH, 'OGN-030', 1)],
    receiving: [line(ION, 'OGN-012', 4)],
    users,
    now: NOW,
  });

describe('SPEC-019 availability (TRADE-080, TRADE-081)', () => {
  it('TRADE-080 any copy except one in a locked deck: Ari owns 5 Ion Arc, 1 in a locked deck, so 4 can be sent', () => {
    expect(tradeAvailability(ari(), ION, 'OGN-012')).toEqual({ owned: 5, inLockedDecks: 1, inUnreadableDecks: 0, available: 4 });
    expect(tradeAvailability(ari(), ION, 'u').available).toBe(0);
    expect(tradeAvailability(bea(), ION, 'OGN-012').available).toBe(0);
  });

  it('TRADE-080 copies in a deck the server cannot read are unavailable', () => {
    const u = ari();
    u.decks = [{ ...u.decks[0], readable: false }, u.decks[1]];
    expect(tradeAvailability(u, ION, 'OGN-012')).toMatchObject({ inUnreadableDecks: 1, inLockedDecks: 1, available: 3 });
  });

  it('TRADE-080 an unassigned copy (u) is owned as q − Σp', () => {
    const u = bea();
    u.collection = { [RUSH]: { q: 3, t: T0, p: { 'OGN-030': 2 } } };
    expect(tradeAvailability(u, RUSH, 'u').available).toBe(1);
  });

  it('TRADE-081 / AC 3 Sending Ion Arc ×5 is short with available 4; Receiving checks the friend', () => {
    expect(offerShortLines(ari(), bea(), [line(ION, 'OGN-012', 5)], [line(RUSH, 'OGN-030', 1)])).toEqual([
      { side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 4 },
    ]);
    expect(offerShortLines(ari(), bea(), [line(ION, 'OGN-012', 2)], [line(RUSH, 'OGN-030', 3)])).toEqual([
      { side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: 2 },
    ]);
  });
});

describe('SPEC-019 visibility (TRADE-012, TRADE-082, TRADE-083)', () => {
  it('TRADE-082 / AC 9 a hidden card answers exactly like a card the friend does not own (0)', () => {
    const hidden = bea();
    hidden.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [RUSH]: { h: true, t: 1 } } };
    const none = bea();
    none.collection = {};
    const ask = [line(RUSH, 'OGN-030', 1)];
    expect(offerShortLines(ari(), hidden, [], ask)).toEqual(offerShortLines(ari(), none, [], ask));
    expect(offerShortLines(ari(), hidden, [], ask)[0].available).toBe(0);
  });

  it('TRADE-012 hidden decks and folders drop their copies; visible locked decks are not available', () => {
    const u = ari();
    expect(visibleAvailability(u, ION, 'OGN-012')).toEqual({ visible: 5, inLockedDecks: 1, visibleAvailable: 4 });
    u.sharing = { hiddenDecks: { [JINX]: { h: true, t: 1 } }, hiddenFolders: { f_trade1: { h: true, t: 1 } }, hiddenCards: {} };
    expect(visibleAvailability(u, ION, 'OGN-012')).toEqual({ visible: 3, inLockedDecks: 1, visibleAvailable: 2 });
    // A shown-again tombstone (h: false) hides nothing.
    u.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [ION]: { h: false, t: 2 } } };
    expect(visibleAvailability(u, ION, 'OGN-012').visibleAvailable).toBe(4);
  });

  it('TRADE-019 allowedReceive = min(available, max(visibleAvailable, offered before))', () => {
    expect(allowedReceive(0, 2, 1)).toBe(1);
    expect(allowedReceive(3, 2, 0)).toBe(2);
    expect(allowedReceive(1, 5, 4)).toBe(4);
  });

  it('TRADE-019 offeredBefore takes the most the friend put in Sending in any revision', () => {
    const t = {
      proposer: 'a',
      sending: [line(ION, 'OGN-012', 1)],
      receiving: [],
      history: [
        { revision: 1, by: 'b', action: 'proposed', at: 0, sending: [line(RUSH, 'OGN-030', 2)], receiving: [] },
        { revision: 2, by: 'a', action: 'countered', at: 0, sending: [line(ION, 'OGN-012', 1)], receiving: [line(RUSH, 'OGN-030', 1)] },
      ] as TradeHistoryEntry[],
    };
    expect(offeredBefore(t, 'b', RUSH, 'OGN-030')).toBe(2);
    expect(offeredBefore(t, 'a', ION, 'OGN-012')).toBe(1);
    expect(offeredBefore(t, 'b', ION, 'OGN-012')).toBe(0);
  });
});

describe('SPEC-019 planTradeAccept (TRADE-090…098, AC 7)', () => {
  it('TRADE-091 / AC 7 Ari gives 4 Ion Arc: Card Inbox, Trade binder, Main binder, then Jinx Aggro; Kennen Tempo untouched', () => {
    const plan = rev2();
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.receipts['a'].taken).toEqual([
      { place: { kind: 'none' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
      { place: { kind: 'folder', folderId: 'f_trade1' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
      { place: { kind: 'folder', folderId: 'f_mainbd' }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
      { place: { kind: 'deck', deckId: JINX }, cardKey: ION, copyKey: 'OGN-012', count: 1 },
    ]);
    const a = plan.writes['a'];
    expect(a.cards[ION]).toEqual({ q: 1, t: plan.stamp, p: { 'OGN-012': 1 } });
    expect(a.cards[RUSH]).toEqual({ q: 1, t: plan.stamp, p: { 'OGN-030': 1 } });
    expect(a.placements).toEqual({
      [`f_trade1|${ION}`]: { c: {}, t: plan.stamp },
      [`f_mainbd|${ION}`]: { c: {}, t: plan.stamp },
    });
    expect(a.decks).toEqual({ [JINX]: {} });
    expect(Object.keys(a.decks)).not.toContain(KENNEN);
    expect(plan.receipts['a'].decksShort).toEqual([{ deckId: JINX, deckName: 'Jinx Aggro', cardKey: ION, missing: 2 }]);
    expect(plan.receipts['a'].docs.sort()).toEqual(['collection', `deck:${JINX}`, 'folders'].sort());
  });

  it('TRADE-092 / TRADE-094 / AC 7 Bea: Lightning Rush 1, Ion Arc OGN-012 ×4 in Card Inbox, the Any entry is a tombstone', () => {
    const plan = rev2();
    if (!plan.ok) throw new Error(plan.reason);
    const b = plan.writes['b'];
    expect(b.cards[RUSH]).toEqual({ q: 1, t: plan.stamp, p: { 'OGN-030': 1 } });
    expect(b.cards[ION]).toEqual({ q: 4, t: plan.stamp, p: { 'OGN-012': 4 } });
    expect(b.placements).toEqual({});
    expect(b.wishlist).toEqual({ w_ionarc: { deleted: true, updatedAt: plan.stamp } });
    expect(plan.receipts['b'].wishlistRemoved).toBe(1);
    expect(plan.receipts['b'].deltas.wishlist).toEqual({ w_ionarc: { want: -2, removed: true } });
    expect(plan.receipts['b'].sent).toEqual([line(RUSH, 'OGN-030', 1)]);
    expect(plan.receipts['b'].received).toEqual([line(ION, 'OGN-012', 4)]);
    expect(plan.receipts['a'].wishlistRemoved).toBe(0);
  });

  it('TRADE-104 the receipts carry the signed delta per item key', () => {
    const plan = rev2();
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.receipts['a'].deltas).toEqual({
      cards: { [ION]: { q: -4, p: { 'OGN-012': -4 } }, [RUSH]: { q: 1, p: { 'OGN-030': 1 } } },
      placements: { [`f_trade1|${ION}`]: { 'OGN-012': -1 }, [`f_mainbd|${ION}`]: { 'OGN-012': -1 } },
      decks: { [JINX]: { [ION]: { 'OGN-012': -1 } } },
      wishlist: {},
    });
    expect(plan.receipts['b'].deltas.cards).toEqual({ [RUSH]: { q: -1, p: { 'OGN-030': -1 } }, [ION]: { q: 4, p: { 'OGN-012': 4 } } });
  });

  it('TRADE-095 S = max(now, 1 + the latest change time of any item or deck written)', () => {
    expect((rev2() as { stamp: number }).stamp).toBe(NOW);
    const users = { a: ari(), b: bea() };
    users.a.decks = [{ ...users.a.decks[0], copiesUpdatedAt: NOW + 5000 }, users.a.decks[1]];
    expect((rev2(users) as { stamp: number }).stamp).toBe(NOW + 5001);
  });

  it('TRADE-099 / AC 8 a short line on either side fails with every short line, the friend without counts', () => {
    const users = { a: ari(), b: bea() };
    users.a.collection = { [ION]: { q: 4, t: T0, p: { 'OGN-012': 4 } } };
    users.b.collection = {};
    expect(rev2(users)).toEqual({
      ok: false,
      reason: 'ACCEPT_UNAVAILABLE',
      lines: [
        { side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 3 },
        { side: 'friend', cardKey: RUSH, copyKey: 'OGN-030', available: null },
      ],
    });
  });

  it('TRADE-093 removals before additions: copies received in the trade cannot be sent in it (Bea owns 0, sends ×1, receives ×1)', () => {
    const plan = planTradeAccept({
      proposer: 'a',
      awaiting: 'b',
      sending: [line(ION, 'OGN-012', 1)],
      receiving: [line(ION, 'OGN-012', 1)],
      users: { a: ari(), b: bea() },
      now: NOW,
    });
    expect(plan).toEqual({ ok: false, reason: 'ACCEPT_UNAVAILABLE', lines: [{ side: 'self', cardKey: ION, copyKey: 'OGN-012', available: 0 }] });
  });

  it('TRADE-093 removals before additions: a party that gives and gets one card nets out (Ari 5 Ion Arc, gives OGN-012 ×4, gets ×1)', () => {
    const plan = planTradeAccept({
      proposer: 'b',
      awaiting: 'a',
      sending: [line(ION, 'OGN-012', 1)],
      receiving: [line(ION, 'OGN-012', 4)],
      users: { a: ari(), b: { ...bea(), collection: { [ION]: { q: 1, t: T0, p: { 'OGN-012': 1 } } } } },
      now: NOW,
    });
    expect(plan.ok).toBe(true);
    if (plan.ok) expect(plan.writes['a'].cards[ION]).toEqual({ q: 2, t: plan.stamp, p: { 'OGN-012': 2 } });
  });

  it('TRADE-162 planTradeAccept and tradeAvailability are pure: same inputs, same output, inputs unchanged, no card data', () => {
    const users = { a: ari(), b: bea() };
    const snapshot = structuredClone(users);
    const first = rev2(users);
    expect(rev2(users)).toEqual(first);
    expect(users).toEqual(snapshot);
    expect(rev2({ a: ari(), b: bea() })).toEqual(first);
    expect(tradeAvailability(users.a, ION, 'OGN-012')).toEqual(tradeAvailability(ari(), ION, 'OGN-012'));
  });

  it('TRADE-090 / TRADE-083 accept re-checks available(), not visibility: a card hidden since the proposal still moves', () => {
    const users = { a: ari(), b: bea() };
    users.b.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [RUSH]: { h: true, t: 1 } } };
    expect(rev2(users).ok).toBe(true);
  });

  it('TRADE-084 a party whose data is not ready fails with DATA_NOT_READY naming them', () => {
    const users = { a: ari(), b: { ...bea(), ready: false } };
    expect(rev2(users)).toEqual({ ok: false, reason: 'DATA_NOT_READY', whose: 'b' });
  });

  it('TRADE-098 a result over 6,000 cards fails with TOO_LARGE', () => {
    const users = { a: ari(), b: bea() };
    const many: Record<string, { q: number; t: number; p: Record<string, number> }> = { ...users.b.collection };
    for (let i = 0; many && Object.keys(many).length < 6000; i++) many[`card ${i}`] = { q: 1, t: T0, p: {} };
    users.b.collection = many;
    expect(rev2(users)).toEqual({ ok: false, reason: 'TOO_LARGE' });
  });

  it('TRADE-094 / AC 19 a printing swap counts as an arrival: Bea sends OGN-012, gets OGN-012a, the specific entry leaves', () => {
    const a: TradeUserData = { ...ari(), collection: { [ION]: { q: 1, t: T0, p: { 'OGN-012a': 1 } } }, placements: {}, decks: [], lockedDeckIds: [] };
    const b: TradeUserData = {
      ...bea(),
      collection: { [ION]: { q: 1, t: T0, p: { 'OGN-012': 1 } } },
      wishlist: {
        w_ion12a: { cardKey: ION, printingId: 'OGN-012a', anyPrinting: false, want: 1, fromDecks: {}, createdAt: T0, updatedAt: T0 },
      },
    };
    const plan = planTradeAccept({
      proposer: 'b',
      awaiting: 'a',
      sending: [line(ION, 'OGN-012', 1)],
      receiving: [line(ION, 'OGN-012a', 1)],
      users: { a, b },
      now: NOW,
    });
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.writes['b'].cards[ION]).toEqual({ q: 1, t: plan.stamp, p: { 'OGN-012a': 1 } });
    expect(plan.writes['b'].wishlist).toEqual({ w_ion12a: { deleted: true, updatedAt: plan.stamp } });
  });

  it('TRADE-094 WISH-072 a deck-linked Any entry counts only copies not excluded from decks; WISH-043 caps fromDecks', () => {
    const b: TradeUserData = {
      ...bea(),
      decks: [deck(JINX, 'Jinx Aggro', {}, { [ION]: 3 }, T0)],
      excludedTargets: ['p:OGN-012'],
      wishlist: {
        w_ionarc: { cardKey: ION, printingId: 'OGN-012', anyPrinting: true, want: 3, fromDecks: { [JINX]: 3 }, createdAt: T0, updatedAt: T0 },
      },
    };
    const gift = (copyKey: string) =>
      planTradeAccept({ proposer: 'a', awaiting: 'b', sending: [line(ION, copyKey, 1)], receiving: [], users: { a: { ...ari(), collection: { [ION]: { q: 5, t: T0, p: { 'OGN-012': 4 } } } }, b }, now: NOW });
    const excluded = gift('OGN-012');
    if (!excluded.ok) throw new Error(excluded.reason);
    expect(excluded.writes['b'].wishlist).toEqual({});
    const free = gift('u');
    if (!free.ok) throw new Error(free.reason);
    expect(free.writes['b'].wishlist['w_ionarc']).toMatchObject({ want: 2, fromDecks: { [JINX]: 2 }, updatedAt: free.stamp });
  });

  describe('SPEC-019 AC 38 / TRADE-094 with an old and a new id of one printing (CARD-088, H-1770, H-1851)', () => {
    const [OLD, NEW] = ['OGN-R01', 'OGN-R09'];
    const entry = { set: 'OGN', number: 'R09', name: 'Ion Arc (R09)', cardKey: ION, id: 900001 };
    const ids = (enabled = true) =>
      printingIds([{ printingId: 'OGN-012', cardKey: ION, setCode: 'OGN', collectorNumber: '012/298' }], ['OGN'], { enabled, s: { [NEW]: entry }, was: { [OLD]: NEW } });
    const wish = (printingId: string, want: number, over: object = {}) => ({ cardKey: ION, printingId, anyPrinting: false, want, fromDecks: {}, createdAt: T0, updatedAt: T0, ...over });
    const gift = (b: TradeUserData, sending: TradeLine[], same: ReturnType<typeof ids> | null) => {
      const a = { ...ari(), collection: { [ION]: { q: 15, t: T0, p: { 'OGN-012': 5, [NEW]: 5, [OLD]: 5 } } } };
      const plan = planTradeAccept({ proposer: 'a', awaiting: 'b', sending, receiving: [], users: { a, b }, now: NOW, printingIds: same });
      if (!plan.ok) throw new Error(plan.reason);
      return plan.writes['b'].wishlist;
    };

    it('TRADE-094 WISH-071: copies under the new id count for an entry on the old one, its own id first', () => {
      const b = { ...bea(), wishlist: { w_old: wish(OLD, 3) } };
      expect(gift(b, [line(ION, NEW, 2)], ids())['w_old']).toMatchObject({ want: 1 });
      expect(gift(b, [line(ION, NEW, 2), line(ION, OLD, 1)], ids())['w_old']).toMatchObject({ deleted: true });
      expect(gift(b, [line(ION, 'OGN-012', 2)], ids())).toEqual({});
      // Without the ids, or with the list off and no Riot printing known, each id stands for itself.
      expect(gift(b, [line(ION, NEW, 2)], null)).toEqual({});
      expect(gift(b, [line(ION, NEW, 2)], ids(false))).toEqual({});
    });

    it('TRADE-094 WISH-071: two entries on the two ids never count one copy twice', () => {
      const b = { ...bea(), wishlist: { w_old: wish(OLD, 2), w_new: wish(NEW, 2, { createdAt: T0 + 1 }) } };
      const w = gift(b, [line(ION, NEW, 3)], ids());
      expect(w['w_old']).toMatchObject({ deleted: true });
      expect(w['w_new']).toMatchObject({ want: 1 });
    });

    it('TRADE-094 WISH-072 COLL-020: a tag on the old id keeps the copies under the new id out of a deck-linked entry', () => {
      const linked = wish('OGN-012', 3, { anyPrinting: true, fromDecks: { [JINX]: 3 } });
      const b: TradeUserData = { ...bea(), decks: [deck(JINX, 'Jinx Aggro', {}, { [ION]: 3 }, T0)], excludedTargets: [`p:${OLD}`], wishlist: { w_any: linked } };
      expect(gift(b, [line(ION, NEW, 1)], ids())).toEqual({});
      expect(gift(b, [line(ION, NEW, 1)], null)['w_any']).toMatchObject({ want: 2 });
      // Another card has copies under the old id: the tag there is that card's.
      const other = { ...b, collection: { ...b.collection, [RUSH]: { q: 1, t: T0, p: { [OLD]: 1 } } } };
      expect(gift(other, [line(ION, NEW, 1)], ids())['w_any']).toMatchObject({ want: 2 });
    });
  });

  it('TRADE-092 a receiver with no state/collection gets the new cards (one-sided gift)', () => {
    const b: TradeUserData = { ...bea(), collection: null, wishlist: null };
    const plan = planTradeAccept({ proposer: 'a', awaiting: 'b', sending: [line(ION, 'OGN-012', 1)], receiving: [], users: { a: ari(), b }, now: NOW });
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.writes['b']).toMatchObject({ collectionExists: false, cards: { [ION]: { q: 1, t: plan.stamp, p: { 'OGN-012': 1 } } } });
    expect(plan.receipts['b'].sent).toEqual([]);
    expect(plan.receipts['a'].received).toEqual([]);
    expect(plan.receipts['a'].taken).toEqual([{ place: { kind: 'none' }, cardKey: ION, copyKey: 'OGN-012', count: 1 }]);
  });

  it('TRADE-091 a card given away entirely becomes the SYNC-013 tombstone', () => {
    const plan = planTradeAccept({ proposer: 'b', awaiting: 'a', sending: [], receiving: [line(RUSH, 'OGN-030', 2)], users: { a: bea(), b: ari() }, now: NOW });
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.writes['a'].cards[RUSH]).toEqual({ q: 0, t: plan.stamp, p: {} });
  });
});

describe('SPEC-019 line rules (TRADE-034, TRADE-053, TRADE-140, TRADE-060 (3))', () => {
  const one = [line(ION, 'OGN-012', 1)];
  it('TRADE-034 one side may be empty only when marked, never both, and a marked side must be empty', () => {
    expect(checkLineRules(one, one, 'none')).toBeNull();
    expect(checkLineRules(one, [], 'receiving')).toBeNull();
    expect(checkLineRules([], one, 'sending')).toBeNull();
    expect(checkLineRules([], [], 'sending')).toBe('EMPTY_TRADE');
    expect(checkLineRules([], one, 'none')).toBe('SENDING_REQUIRED');
    expect(checkLineRules(one, [], 'none')).toBe('RECEIVING_REQUIRED');
    expect(checkLineRules(one, one, 'receiving')).toBe('SIDE_NOT_EMPTY');
  });

  it('TRADE-140 / AC 16 51 lines: TOO_MANY_LINES; a count of 100: COUNT_TOO_HIGH', () => {
    const many = Array.from({ length: 51 }, (_, i) => line(`c${i}`, 'u', 1));
    expect(checkLineRules(many, [], 'receiving')).toBe('TOO_MANY_LINES');
    expect(checkLineRules([line(ION, 'OGN-012', 100)], [], 'receiving')).toBe('COUNT_TOO_HIGH');
    expect(checkLineRules([line(ION, 'OGN-012', 99)], [], 'receiving')).toBeNull();
  });

  it('TRADE-053 a duplicate (cardKey, copyKey) on one side is BAD_LINE, never merged', () => {
    expect(checkLineRules([line(ION, 'OGN-012', 1), line(ION, 'OGN-012', 2)], [], 'receiving')).toBe('BAD_LINE');
    expect(checkLineRules([line(ION, 'OGN-012', 1), line(ION, 'u', 2)], [], 'receiving')).toBeNull();
  });

  it('TRADE-060 (3) parseSides refuses a wrong shape (BAD_LINE) and keeps only the three fields', () => {
    expect(parseSides([{ cardKey: ION, copyKey: 'u', count: 1, extra: 1 }], [], 'receiving')).toEqual({
      sending: [line(ION, 'u', 1)],
      receiving: [],
      emptySide: 'receiving',
    });
    expect(parseSides([{ cardKey: ION, copyKey: 'u', count: 0 }], [], 'none')).toBeNull();
    expect(parseSides([{ cardKey: '', copyKey: 'u', count: 1 }], [], 'none')).toBeNull();
    expect(parseSides([], [], 'gift')).toBeNull();
    expect(parseSides('x', [], 'none')).toBeNull();
  });
});

describe('SPEC-019 revisions (TRADE-019, TRADE-051, TRADE-056, TRADE-062, TRADE-110)', () => {
  const trade = {
    proposer: 'a',
    sending: [line(ION, 'OGN-012', 2)],
    receiving: [line(RUSH, 'OGN-030', 1)],
    emptySide: 'none' as const,
  };

  it('TRADE-019 the counter pre-fill swaps the sides and emptySide', () => {
    expect(swappedRevision(trade)).toEqual({ sending: trade.receiving, receiving: trade.sending, emptySide: 'none' });
    expect(swappedRevision({ ...trade, receiving: [], emptySide: 'receiving' }).emptySide).toBe('sending');
  });

  it('TRADE-062 / AC 5 the swapped revision with nothing changed is the same exchange (NO_CHANGE)', () => {
    expect(isSameExchange(trade, { sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 2)] })).toBe(true);
    expect(isSameExchange(trade, { sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)] })).toBe(false);
  });

  it('TRADE-010 / TRADE-051 the columns are always from the viewer’s side', () => {
    expect(viewerSides(trade, 'a')).toEqual({ give: trade.sending, get: trade.receiving, emptySide: 'none' });
    expect(viewerSides({ ...trade, receiving: [], emptySide: 'receiving' }, 'b')).toEqual({ give: [], get: trade.sending, emptySide: 'sending' });
  });

  it('TRADE-056 / AC 22 after 25 counters the newest 20 offers keep their lines, the older ones only their labels', () => {
    const history: TradeHistoryEntry<number>[] = [];
    for (let r = 1; r <= 26; r++) {
      history.push({ revision: r, by: r % 2 ? 'a' : 'b', action: r === 1 ? 'proposed' : 'countered', at: r, sending: [], receiving: [line(ION, 'OGN-012', 1)], emptySide: 'sending' });
    }
    const out = compactHistory(history);
    expect(out.filter((h) => h.receiving).map((h) => h.revision)).toEqual(Array.from({ length: 20 }, (_, i) => i + 7));
    expect(out[0]).toEqual({ revision: 1, by: 'a', action: 'proposed', at: 1, emptySide: 'sending' });
    expect(history[0].receiving).toBeDefined(); // input unchanged
  });

  it('TRADE-110 / AC 14 the badge counts pending trades awaiting me only', () => {
    const rows = [
      { status: 'pending', awaiting: 'b' },
      { status: 'pending', awaiting: 'b' },
      { status: 'pending', awaiting: 'a' },
      { status: 'declined', awaiting: null },
    ] as Pick<TradeDoc, 'status' | 'awaiting'>[];
    expect(awaitingCount(rows, 'b')).toBe(2);
    expect(awaitingCount(rows, 'a')).toBe(1);
  });
});
