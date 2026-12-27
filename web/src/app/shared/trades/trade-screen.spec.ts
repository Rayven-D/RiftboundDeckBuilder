// SPEC-019 Trades 0.1.4 (H-834): the trade screens' pure rules and words. Example data: the spec's ACs (Ari `uA`,
// Bea `uB`; Ion Arc OGN-012, Lightning Rush OGN-030).
import type { PlacesView } from '../../core/copies/types';
import type { FriendView } from '../friends/friend-view';
import { catalogOf, fixtureCard } from '../search/search-fixtures';
import {
  acceptBody,
  acceptDoneText,
  addCopy,
  clampLines,
  closedStatus,
  counterDraft,
  deckLossLines,
  draftChanged,
  draftOffer,
  draftTotals,
  emptyDraft,
  friendActionText,
  friendCountText,
  friendCounts,
  friendName,
  historyRounds,
  lineTag,
  liveChange,
  myCountText,
  myCounts,
  nothingDisabled,
  oneSidedSentence,
  pickBlocked,
  pickId,
  pickSearchItems,
  prefillFromQuery,
  relativeTime,
  removeLine,
  removeCopy,
  reviewBlock,
  roundText,
  rowSummary,
  setCount,
  shownLines,
  signInNoticeText,
  sourceNote,
  statusText,
  takeSources,
  takenText,
  toggleNothing,
  tradeTitle,
  type TakeOrderInfo,
  type TradeDraft,
} from './trade-screen';
import type { TradeLine, TradeRow } from './trades';

const ION = 'Ion Arc';
const RUSH = 'Lightning Rush';
const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });

/** Ari's Ion Arc (AC example): 1 Card Inbox, 1 Main binder (for decks, 12-01), 1 Trade binder (not for decks, 12-02), 1 Jinx Aggro, 1 Kennen Tempo (locked). */
const ariPlaces = {
  byCard: {
    [ION]: {
      cardKey: ION,
      owned: 5,
      rows: [
        { place: { kind: 'none' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'folder', folderId: 'main0001' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'folder', folderId: 'trade001' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'deck', deckId: 'jinx' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'deck', deckId: 'kennen' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
      ],
    },
  },
  byDeck: { jinx: { locked: false }, kennen: { locked: true } },
} as unknown as PlacesView;

const ariInfo: TakeOrderInfo = {
  folders: {
    main0001: { name: 'Main binder', useForDecks: true, createdAt: '2026-12-01T00:00:00.000Z' },
    trade001: { name: 'Trade binder', useForDecks: false, createdAt: '2026-12-02T00:00:00.000Z' },
  },
  decks: {
    jinx: { name: 'Jinx Aggro', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-02T00:00:00.000Z', locked: false },
    kennen: { name: 'Kennen Tempo', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', locked: true },
  },
};

/** Bea as Ari sees her: 2 Lightning Rush in Card Inbox; plus 3 Storm Caller, 2 of them in a locked deck. */
const beaView = {
  uid: 'uB',
  username: 'Bea',
  collection: { [RUSH]: { 'OGN-030': 2 }, 'Storm Caller': { 'SGP-007': 3 } },
  folders: [],
  decks: [{ id: 'd1', locked: true, copies: { 'Storm Caller': { 'SGP-007': 2 } } }],
  wishlist: [],
  partial: false,
  asOf: '2026-12-05T00:00:00.000Z',
} as unknown as FriendView;

function trade(over: Partial<TradeRow> = {}): TradeRow {
  return {
    id: 't1',
    schemaVersion: 1,
    parties: ['uA', 'uB'],
    partyNames: { uA: 'Ari', uB: 'Bea' },
    initiator: 'uA',
    proposer: 'uA',
    awaiting: 'uB',
    status: 'pending',
    cancelReason: null,
    revision: 1,
    sending: [line(ION, 'OGN-012', 2)],
    receiving: [line(RUSH, 'OGN-030', 1)],
    emptySide: 'none',
    history: [{ revision: 1, by: 'uA', action: 'proposed', at: 1, sending: [line(ION, 'OGN-012', 2)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' }],
    createdAt: 1,
    updatedAt: 1,
    closedAt: null,
    expireAt: null,
    ...over,
  };
}

describe('SPEC-019 the draft (TRADE-014, TRADE-015, TRADE-016, TRADE-140)', () => {
  const withGet: TradeDraft = { ...emptyDraft(), give: [line(ION, 'OGN-012', 1)], get: [line(RUSH, 'OGN-030', 1)] };

  it('TRADE-014 / AC 4 ticking Bea\'s box empties Receiving; unticking brings Lightning Rush ×1 back with no confirm', () => {
    const ticked = toggleNothing(withGet, 'get');
    expect(ticked.getNothing).toBe(true);
    expect(shownLines(ticked, 'get')).toEqual([]);
    expect(draftOffer(ticked)).toEqual({ sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    const back = toggleNothing(ticked, 'get');
    expect(back.getNothing).toBe(false);
    expect(shownLines(back, 'get')).toEqual([line(RUSH, 'OGN-030', 1)]);
  });

  it('TRADE-014 only one box can be ticked: the other is disabled and a toggle on it changes nothing', () => {
    const ticked = toggleNothing(emptyDraft(), 'give');
    expect(nothingDisabled(ticked, 'get')).toBe(true);
    expect(nothingDisabled(ticked, 'give')).toBe(false);
    expect(toggleNothing(ticked, 'get')).toBe(ticked);
    expect(draftOffer(ticked).emptySide).toBe('sending');
  });

  it('TRADE-015 / AC 1 Sending filled, Receiving empty, both unticked: "Add a card from Bea, or tick \'Bea sends nothing\'."', () => {
    expect(reviewBlock({ ...emptyDraft(), give: [line(ION, 'OGN-012', 2)] }, 'Bea')).toBe("Add a card from Bea, or tick 'Bea sends nothing'.");
  });

  it('TRADE-015 / AC 4 Sending empty, unticked, Receiving filled: "Add a card to send, or tick \'I send nothing\'."', () => {
    expect(reviewBlock({ ...emptyDraft(), get: [line(RUSH, 'OGN-030', 1)] }, 'Bea')).toBe("Add a card to send, or tick 'I send nothing'.");
  });

  it('TRADE-015 / AC 4 Sending empty while Bea\'s box is ticked: the message drops the tick hint', () => {
    expect(reviewBlock({ ...emptyDraft(), getNothing: true }, 'Bea')).toBe('Add a card to send. A trade needs cards on at least one side.');
    expect(reviewBlock({ ...emptyDraft(), giveNothing: true }, 'Bea')).toBe('Add a card from Bea. A trade needs cards on at least one side.');
  });

  it('TRADE-015 the first empty column decides (Sending first); both empty and unticked asks for a card to send', () => {
    expect(reviewBlock(emptyDraft(), 'Bea')).toBe("Add a card to send, or tick 'I send nothing'.");
  });

  it('TRADE-015 Review trade works when each column has a card or its box ticked (both sides, a gift, a request)', () => {
    expect(reviewBlock(withGet, 'Bea')).toBeNull();
    expect(reviewBlock({ ...emptyDraft(), give: [line(ION, 'OGN-012', 1)], getNothing: true }, 'Bea')).toBeNull();
    expect(reviewBlock({ ...emptyDraft(), get: [line(RUSH, 'OGN-030', 1)], giveNothing: true }, 'Bea')).toBeNull();
  });

  it('TRADE-034 the offer: sorted lines and the ticked box as emptySide ("none" when neither)', () => {
    const d: TradeDraft = { ...emptyDraft(), give: [line('b', 'x', 1), line('a', 'y', 2), line('a', 'b', 1)], get: [line(RUSH, 'OGN-030', 1)] };
    expect(draftOffer(d)).toEqual({ sending: [line('a', 'b', 1), line('a', 'y', 2), line('b', 'x', 1)], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'none' });
  });

  it('TRADE-016 totals: "You give a" and "You get b" as items, plus the "Gift" / "One-sided" chip with 0 on the empty side; plain text with commas', () => {
    expect(draftTotals({ ...emptyDraft(), give: [line(ION, 'OGN-012', 3)], get: [line(RUSH, 'OGN-030', 2)] })).toEqual({ items: ['You give 3', 'You get 2'], chip: null, text: 'You give 3, you get 2' });
    expect(draftTotals({ ...emptyDraft(), give: [line(ION, 'OGN-012', 1)], get: [line(RUSH, 'OGN-030', 2)], getNothing: true })).toEqual({ items: ['You give 1', 'You get 0'], chip: 'Gift', text: 'You give 1, you get 0 (gift)' });
    expect(draftTotals({ ...emptyDraft(), get: [line(RUSH, 'OGN-030', 2)], giveNothing: true })).toEqual({ items: ['You give 0', 'You get 2'], chip: 'One-sided', text: 'You give 0, you get 2 (one-sided)' });
  });

  it('TRADE-013 / TRADE-140 Add: one more up to the max (and never past 99), a new line of 1, no 51st line', () => {
    let d = addCopy(emptyDraft(), 'give', ION, 'OGN-012', 2);
    d = addCopy(d, 'give', ION, 'OGN-012', 2);
    expect(d.give).toEqual([line(ION, 'OGN-012', 2)]);
    expect(addCopy(d, 'give', ION, 'OGN-012', 2)).toBe(d);
    expect(addCopy(emptyDraft(), 'give', ION, 'OGN-012', 0)).toEqual(emptyDraft());
    const big = { ...emptyDraft(), give: [line(ION, 'OGN-012', 99)] };
    expect(addCopy(big, 'give', ION, 'OGN-012', 500)).toBe(big);
    const fifty = { ...emptyDraft(), give: Array.from({ length: 50 }, (_, i) => line(`c${i}`, 'p', 1)) };
    expect(addCopy(fifty, 'give', 'new', 'p', 3)).toBe(fifty);
  });

  it('TRADE-013 the stepper stays in 1..min(max, 99); ✕ removes the line', () => {
    const d = { ...emptyDraft(), get: [line(RUSH, 'OGN-030', 1)] };
    expect(setCount(d, 'get', RUSH, 'OGN-030', 5, 2).get[0].count).toBe(2);
    expect(setCount(d, 'get', RUSH, 'OGN-030', 0, 2).get[0].count).toBe(1);
    expect(setCount(d, 'get', RUSH, 'OGN-030', 150, 500).get[0].count).toBe(99);
    expect(removeLine(d, 'get', RUSH, 'OGN-030').get).toEqual([]);
  });

  it('SEARCH-069 (e) / AC 25i / TRADE-011 (H-1201): the picker\'s Remove 1 lowers the line by 1 and removes it at 0; no line, no change', () => {
    const d = { ...emptyDraft(), get: [line(RUSH, 'OGN-030', 2)] };
    const one = removeCopy(d, 'get', RUSH, 'OGN-030');
    expect(one.get[0].count).toBe(1);
    expect(removeCopy(one, 'get', RUSH, 'OGN-030').get).toEqual([]);
    expect(removeCopy(d, 'give', RUSH, 'OGN-030')).toBe(d);
  });

  it('TRADE-017 the draft is changed only when its lines or boxes differ from where it started', () => {
    const start = { ...emptyDraft(), give: [line(ION, 'OGN-012', 2)] };
    expect(draftChanged(start, { ...start, give: [line(ION, 'OGN-012', 2)] })).toBe(false);
    expect(draftChanged(start, { ...start, give: [line(ION, 'OGN-012', 3)] })).toBe(true);
    expect(draftChanged(start, { ...start, getNothing: true })).toBe(true);
  });
});

describe('SPEC-019 pickers and the source note (TRADE-011, TRADE-012, TRADE-013, TRADE-091)', () => {
  it('TRADE-011 / AC 1 the Sending picker\'s Ion Arc reads "4 of 5 can be sent" with the chip "1 in locked decks"', () => {
    const c = myCounts(ariPlaces, ION, 'OGN-012');
    expect(c).toEqual({ owned: 5, locked: 1, available: 4 });
    // T13 (H-1423): one form everywhere, "n available" (+ the locked chip only when some are locked).
    expect(myCountText(c)).toEqual({ text: '4 available', chip: '1 in locked decks' });
    expect(myCountText({ owned: 2, locked: 0, available: 2 })).toEqual({ text: '2 available', chip: null });
    expect(myCountText({ owned: 3, locked: 3, available: 0 })).toEqual({ text: '', chip: '3 in locked decks' });
  });

  it('TRADE-011 / FRND-C10 all copies locked: Add is blocked with "Locked"', () => {
    expect(pickBlocked({ owned: 3, locked: 3, available: 0 })).toBe('Locked');
    expect(pickBlocked({ owned: 3, locked: 1, available: 2 })).toBeNull();
  });

  it('TRADE-012 / FRND-C10 / T13 the friend\'s counts come from the view: picker "Can send 1" with the chip "2 in locked decks", editor line "1 available"; all locked: "Locked" + the chip only', () => {
    const c = friendCounts(beaView, 'Storm Caller', 'SGP-007');
    expect(c).toEqual({ owned: 3, locked: 2, available: 1 });
    expect(friendCountText(c)).toEqual({ text: 'Can send 1', chip: '2 in locked decks' });
    expect(friendCountText(c, false)).toEqual({ text: '1 available', chip: '2 in locked decks' });
    expect(friendCountText(friendCounts(beaView, RUSH, 'OGN-030'))).toEqual({ text: 'Can send 2', chip: null });
    expect(friendCountText({ owned: 2, locked: 2, available: 0 })).toEqual({ text: '', chip: '2 in locked decks' });
    expect(pickBlocked({ owned: 2, locked: 2, available: 0 })).toBe('Locked');
  });

  it('TRADE-012 / TRADE-082 a hidden card is not in the view, so it counts as 0 (the same as not owned)', () => {
    expect(friendCounts(beaView, 'Hidden Card', 'X-001')).toEqual({ owned: 0, locked: 0, available: 0 });
  });

  it('TRADE-013 / TRADE-091 / AC 1 ×2 comes from Card Inbox then Trade binder (not used for decks, first): no deck warning', () => {
    const rows = ariPlaces.byCard[ION].rows;
    const s = takeSources(rows, 'OGN-012', 2, ariInfo);
    expect(s.map((x) => x.place)).toEqual([{ kind: 'none' }, { kind: 'folder', folderId: 'trade001' }]);
    expect(sourceNote(s, ariInfo)).toEqual({ text: 'From Card Inbox and Trade binder', warning: false });
  });

  it('TRADE-013 / AC 1 at ×4 the line reads "1 comes from Jinx Aggro" with the warning; the locked Kennen Tempo is never used', () => {
    const rows = ariPlaces.byCard[ION].rows;
    const s = takeSources(rows, 'OGN-012', 4, ariInfo);
    expect(s.map((x) => x.place)).toEqual([{ kind: 'none' }, { kind: 'folder', folderId: 'trade001' }, { kind: 'folder', folderId: 'main0001' }, { kind: 'deck', deckId: 'jinx' }]);
    expect(sourceNote(s, ariInfo)).toEqual({ text: '1 comes from Jinx Aggro', warning: true });
    expect(takeSources(rows, 'OGN-012', 5, ariInfo).some((x) => x.place.kind === 'deck' && x.place.deckId === 'kennen')).toBe(false);
  });

  it('TRADE-013 only Card Inbox reads "From Card Inbox"', () => {
    expect(sourceNote(takeSources(ariPlaces.byCard[ION].rows, 'OGN-012', 1, ariInfo), ariInfo)).toEqual({ text: 'From Card Inbox', warning: false });
  });

  it('TRADE-091 unlocked decks: least recently changed first (max(updatedAt, copiesUpdatedAt))', () => {
    const rows = [
      { place: { kind: 'deck', deckId: 'new' }, copyKey: 'p', count: 1, excluded: false, excludedByTagIds: [] },
      { place: { kind: 'deck', deckId: 'old' }, copyKey: 'p', count: 1, excluded: false, excludedByTagIds: [] },
    ] as PlacesView['byCard'][string]['rows'];
    const info: TakeOrderInfo = {
      folders: {},
      decks: {
        new: { name: 'New', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', copiesUpdatedAt: '2026-06-01T00:00:00Z', locked: false },
        old: { name: 'Old', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-03-01T00:00:00Z', locked: false },
      },
    };
    expect(takeSources(rows, 'p', 1, info)[0].place).toEqual({ kind: 'deck', deckId: 'old' });
  });

  it('TRADE-018 / AC 7 the accept confirm\'s deck line: "Jinx Aggro will be missing 1 Ion Arc."', () => {
    expect(deckLossLines([{ deck: 'Jinx Aggro', card: ION, count: 1 }])).toEqual(['Jinx Aggro will be missing 1 Ion Arc.']);
    expect(deckLossLines([{ deck: 'D', card: ION, count: 1 }, { deck: 'D', card: ION, count: 2 }])).toEqual(['D will be missing 3 Ion Arc.']);
  });
});

describe('SPEC-019 pre-fills (TRADE-004, TRADE-019, TRADE-099)', () => {
  it('TRADE-004 (b) / AC 1 a wishlist Trade fills Sending with Ion Arc (OGN-012) ×2; Receiving empty; both boxes unticked', () => {
    const d = prefillFromQuery({ with: 'uB', card: ION, ask: null, printing: 'OGN-012', count: '2' }, ['OGN-012'], (c) => myCounts(ariPlaces, ION, c).available);
    expect(d).toEqual({ give: [line(ION, 'OGN-012', 2)], get: [], giveNothing: false, getNothing: false });
  });

  it('TRADE-004 (b) an Any entry: copies across printings, the linked one first, up to the count', () => {
    const avail: Record<string, number> = { a: 1, b: 3 };
    const d = prefillFromQuery({ with: 'uB', card: ION, ask: null, printing: 'a', count: '3' }, ['b', 'a'], (c) => avail[c] ?? 0);
    expect(d.give).toEqual([line(ION, 'a', 1), line(ION, 'b', 2)]);
  });

  it('TRADE-004 (b), CARD-088 (H-1811): copies under two ids of the wanted printing: both ids before another printing, never more of an id than you can send', () => {
    const avail: Record<string, number> = { other: 5, old: 1, new: 1 };
    const fill = (count: string) =>
      prefillFromQuery({ with: 'uB', card: ION, ask: null, printing: 'new', count }, ['other', 'old', 'new'], (c) => avail[c] ?? 0, (c) => c === 'old').give;
    expect(fill('2')).toEqual([line(ION, 'new', 1), line(ION, 'old', 1)]);
    expect(fill('4')).toEqual([line(ION, 'new', 1), line(ION, 'old', 1), line(ION, 'other', 2)]); // an Any entry
  });

  it('TRADE-004 (c) / AC 24 Ask for this card: the shown printing ×1 in Receiving, Sending empty, "I send nothing" unticked', () => {
    const d = prefillFromQuery({ with: 'uA', card: ION, ask: 'OGN-012', printing: null, count: null }, [], () => 0);
    expect(d).toEqual({ give: [], get: [line(ION, 'OGN-012', 1)], giveNothing: false, getNothing: false });
    expect(reviewBlock(d, 'Ari')).toBe("Add a card to send, or tick 'I send nothing'.");
  });

  it('TRADE-004 (a) only `with`: an empty trade', () => {
    expect(prefillFromQuery({ with: 'uB', card: null, ask: null, printing: null, count: null }, [], () => 0)).toEqual(emptyDraft());
  });

  it('TRADE-019 / AC 5 Counter: Bea\'s Sending is Lightning Rush ×1, her Receiving Ion Arc ×2', () => {
    const d = counterDraft(trade(), 'uB');
    expect(d).toEqual({ give: [line(RUSH, 'OGN-030', 1)], get: [line(ION, 'OGN-012', 2)], giveNothing: false, getNothing: false });
  });

  it('TRADE-019 / AC 5 countering a gift: Bea\'s Sending is empty with "I send nothing" ticked (emptySide swaps)', () => {
    const gift = trade({ sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
    const d = counterDraft(gift, 'uB');
    expect(d).toEqual({ give: [], get: [line(ION, 'OGN-012', 1)], giveNothing: true, getNothing: false });
    const more = { ...d, get: [line(ION, 'OGN-012', 2)] };
    expect(draftOffer(more)).toEqual({ sending: [], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'sending' });
  });

  it('TRADE-019 the "changed" / "new" tags against the offer (text, not colour)', () => {
    const original = [line(ION, 'OGN-012', 2)];
    expect(lineTag(original, line(ION, 'OGN-012', 4))).toBe('changed');
    expect(lineTag(original, line(ION, 'OGN-012', 2))).toBeNull();
    expect(lineTag(original, line(RUSH, 'OGN-030', 1))).toBe('new');
  });

  it('TRADE-019 / TRADE-099 the reduced pre-fill: amounts cut to what can be sent now; lines at 0 dropped', () => {
    expect(clampLines([line(ION, 'OGN-012', 4), line(RUSH, 'OGN-030', 1)], (l) => (l.cardKey === ION ? 3 : 0))).toEqual([line(ION, 'OGN-012', 3)]);
  });
});

describe('SPEC-019 a trade from the viewer\'s side (TRADE-014a, TRADE-018, TRADE-111, TRADE-112)', () => {
  const gift = trade({ sending: [line(ION, 'OGN-012', 1)], receiving: [], emptySide: 'receiving' });
  const request = trade({ sending: [], receiving: [line(RUSH, 'OGN-030', 1)], emptySide: 'sending' });

  it('TRADE-014a / AC 4 / T10 gift: Review "A gift: nothing back."; headers for each; Bea\'s confirm', () => {
    expect(oneSidedSentence('review', 'receiving', true, 'Ari', 'Bea', 1)).toBe("A gift: nothing back.");
    expect(oneSidedSentence('header', 'receiving', true, 'Ari', 'Bea', 1)).toBe("You're giving these cards. Bea sends nothing back.");
    expect(oneSidedSentence('header', 'receiving', false, 'Ari', 'Ari', 1)).toBe('A gift from Ari: you send nothing back.');
    expect(oneSidedSentence('confirm', 'receiving', false, 'Ari', 'Ari', 1)).toBe('Gift: 1 card goes to your Card Inbox.');
    expect(oneSidedSentence('confirm', 'receiving', false, 'Ari', 'Ari', 2)).toBe('Gift: 2 cards go to your Card Inbox.');
  });

  it('TRADE-014a / AC 4 request: Review "You\'re asking Bea for these cards and sending nothing back."; headers; Bea\'s confirm', () => {
    expect(oneSidedSentence('review', 'sending', true, 'Ari', 'Bea', 1)).toBe("Sending nothing back.");
    expect(oneSidedSentence('header', 'sending', true, 'Ari', 'Bea', 1)).toBe('You asked for these cards and send nothing back.');
    expect(oneSidedSentence('header', 'sending', false, 'Ari', 'Ari', 1)).toBe('Ari is asking for these cards and sends nothing back.');
    expect(oneSidedSentence('confirm', 'sending', false, 'Ari', 'Ari', 1)).toBe('Ari sends nothing back. 1 card leaves your collection.');
    expect(oneSidedSentence('header', 'none', true, 'Ari', 'Bea', 1)).toBeNull();
  });

  it('TRADE-014a / TRADE-111 / AC 4 / finding 9 the Trades rows: gift and request for both people, always "You give" then "You get"', () => {
    expect(rowSummary(gift, 'uA')).toMatchObject({ items: ['You give 1', 'You get 0'], chip: 'Gift' });
    expect(rowSummary(gift, 'uB')).toMatchObject({ items: ['You give 0', 'You get 1'], chip: 'Gift' });
    expect(rowSummary(request, 'uA')).toMatchObject({ items: ['You give 0', 'You get 1'], chip: 'One-sided' });
    expect(rowSummary(request, 'uB')).toMatchObject({ items: ['You give 1', 'You get 0'], chip: 'One-sided' });
    expect(rowSummary(trade(), 'uB')).toEqual({ items: ['You give 1', 'You get 2'], chip: null, text: 'You give 1, you get 2' });
  });

  it('TRADE-018 / AC 7 the accept confirm body (singular forms); a one-sided trade starts with its TRADE-014a line instead', () => {
    const r2 = trade({ proposer: 'uB', awaiting: 'uA', revision: 2, sending: [line(RUSH, 'OGN-030', 1)], receiving: [line(ION, 'OGN-012', 4)] });
    expect(acceptBody(r2, 'uA', 'Bea', 'Bea')).toBe('4 cards leave your collection and 1 card arrives in your Card Inbox.');
    expect(acceptBody(trade({ sending: [line(ION, 'OGN-012', 1)], receiving: [line(RUSH, 'OGN-030', 2)] }), 'uB', 'Ari', 'Ari')).toBe(
      '2 cards leave your collection and 1 card arrives in your Card Inbox.',
    );
    expect(acceptBody(trade({ sending: [line(ION, 'OGN-012', 3)], receiving: [line(RUSH, 'OGN-030', 1)] }), 'uB', 'Ari', 'Ari')).toBe(
      '1 card leaves your collection and 3 arrive in your Card Inbox.',
    );
    expect(acceptBody(gift, 'uB', 'Ari', 'Ari')).toBe('Gift: 1 card goes to your Card Inbox.');
    expect(acceptBody(request, 'uB', 'Ari', 'Ari')).toBe('Ari sends nothing back. 1 card leaves your collection.');
  });

  it('TRADE-018 title, round and status from each side', () => {
    expect(tradeTitle(trade(), 'uA', 'Bea')).toBe('Trade with Bea');
    expect(tradeTitle(trade(), 'uB', 'Ari')).toBe('Trade from Ari');
    expect(roundText(1)).toBe('New trade');
    expect(roundText(2)).toBe('Counter-offer, round 2');
    expect(roundText(3, true)).toBe('Counter-offer');
    expect(statusText(trade(), 'uB', 'Ari')).toBe('Waiting for you');
    expect(statusText(trade(), 'uA', 'Bea')).toBe('Waiting for Bea');
  });

  it('TRADE-111 History labels: Accepted, You declined / Declined by, You cancelled / Cancelled by, unfriended, account deleted (each with an icon)', () => {
    const closed = (over: Partial<TradeRow>, by: string) =>
      trade({ ...over, history: [...trade().history, { revision: 1, by, action: over.status === 'declined' ? 'declined' : 'cancelled', at: 2 }] });
    // FRND-C15 (H-1423): "Declined" / "Cancelled" (the bold name sits beside the chip).
    expect(closedStatus(trade({ status: 'accepted' }), 'uA')).toEqual({ text: 'Accepted', icon: 'check_circle' });
    expect(closedStatus(closed({ status: 'declined' }, 'uB'), 'uB')?.text).toBe('You declined');
    expect(closedStatus(closed({ status: 'declined' }, 'uB'), 'uA')).toEqual({ text: 'Declined', icon: 'block' });
    expect(closedStatus(closed({ status: 'cancelled', cancelReason: 'byProposer' }, 'uA'), 'uA')?.text).toBe('You cancelled');
    expect(closedStatus(closed({ status: 'cancelled', cancelReason: 'byProposer' }, 'uA'), 'uB')).toEqual({ text: 'Cancelled', icon: 'close' });
    expect(closedStatus(closed({ status: 'cancelled', cancelReason: 'unfriended' }, 'system'), 'uA')?.text).toBe("Cancelled: you're no longer friends");
    expect(closedStatus(closed({ status: 'cancelled', cancelReason: 'accountDeleted' }, 'system'), 'uB')?.text).toBe('Cancelled: account deleted');
    expect(closedStatus(trade(), 'uA')).toBeNull();
  });

  it('TRADE-054 / TRADE-131 the friend\'s name: the current username, else partyNames, "Deleted account" for null or a removed party', () => {
    expect(friendName(trade(), 'uA', 'Bea B.')).toBe('Bea B.');
    expect(friendName(trade(), 'uA')).toBe('Bea');
    expect(friendName(trade({ partyNames: { uA: 'Ari', uB: null } }), 'uA')).toBe('Deleted account');
    expect(friendName(trade({ parties: ['uA'] }), 'uA')).toBe('Deleted account');
  });

  it('TRADE-112 / AC 22 History newest first with "You"; rounds keep their lines; compacted rounds have none (Offer details not kept)', () => {
    const t = trade({
      history: [
        { revision: 1, by: 'uA', action: 'proposed', at: 1, emptySide: 'none' },
        { revision: 2, by: 'uB', action: 'countered', at: 2, sending: [], receiving: [line(ION, 'OGN-012', 2)], emptySide: 'sending' },
        { revision: 2, by: 'uA', action: 'accepted', at: 3 },
      ],
    });
    const r = historyRounds(t, 'uA', 'Bea');
    expect(r.map((x) => `${x.round} | ${x.label}`)).toEqual(['Round 2 | You accepted', 'Round 2 | Bea countered', 'Round 1 | You proposed']);
    expect(r[1].sends).toEqual([]);
    expect(r[1].gets).toEqual([line(ION, 'OGN-012', 2)]);
    expect(r[1].sendsLabel).toBe('Bea sends');
    expect(r[1].oneSided).toBe(true);
    expect(r[2].offer).toBe(true);
    expect(r[2].sends).toBeNull();
    expect(r[0].offer).toBe(false);
  });

  it('TRADE-112 a system cancellation names the reason', () => {
    const t = trade({ history: [{ revision: 1, by: 'system', action: 'cancelled', at: 2, reason: 'unfriended' }] });
    expect(historyRounds(t, 'uA', 'Bea')[0]).toMatchObject({ round: 'Round 1', label: "Cancelled (you're no longer friends)" });
  });

  it('TRADE-114 "Taken from: Card Inbox 1, Trade binder 1, Jinx Aggro 1" (my own places)', () => {
    const taken = [
      { place: { kind: 'none' as const }, count: 1 },
      { place: { kind: 'folder' as const, folderId: 'trade001' }, count: 1 },
      { place: { kind: 'deck' as const, deckId: 'jinx' }, count: 1 },
    ];
    expect(takenText(taken, ariInfo)).toBe('Card Inbox (1), Trade binder (1), Jinx Aggro (1)');
  });

  it('TRADE-111 relative times: just now, minutes, hours, then the date', () => {
    const now = Date.UTC(2026, 11, 6, 12);
    expect(relativeTime(now - 10_000, now)).toBe('just now');
    expect(relativeTime(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(relativeTime(now - 2 * 3600_000, now)).toBe('2 h ago');
    expect(relativeTime(Date.UTC(2026, 11, 3, 12), now)).toBe('Dec 3');
  });
});

describe('SPEC-019 notices (TRADE-110a, TRADE-113, TRADE-115)', () => {
  it('TRADE-110a (d) / AC 25 two waiting: "You have 2 trades waiting for you."; one counter: "Ari sent you a counter-offer."; one new: "… a trade."; none: no notice', () => {
    expect(signInNoticeText([trade(), trade({ id: 't2' })], 'uB')).toBe('You have 2 trades waiting for you.');
    expect(signInNoticeText([trade({ revision: 2 })], 'uB')).toBe('Ari sent you a counter-offer.');
    expect(signInNoticeText([trade()], 'uB')).toBe('Ari sent you a trade.');
    expect(signInNoticeText([trade()], 'uB', () => 'Ari Current')).toBe('Ari Current sent you a trade.');
    expect(signInNoticeText([], 'uB')).toBeNull();
  });

  it('TRADE-113 / AC 7 the accept notice: "Done. 1 card in your Card Inbox. Jinx Aggro is now 2 copies short."', () => {
    expect(acceptDoneText({ received: [line(RUSH, 'OGN-030', 1)], wishlistRemoved: 0, decksShort: [{ deckName: 'Jinx Aggro', missing: 2 }] })).toBe(
      'Done. 1 card in your Card Inbox. Jinx Aggro is now 2 copies short.',
    );
    expect(acceptDoneText({ received: [line(ION, 'OGN-012', 4)], wishlistRemoved: 1, decksShort: [] })).toBe(
      'Done. 4 cards in your Card Inbox. 1 card removed from your wishlist: you have it now.',
    );
    expect(acceptDoneText({ received: [line(ION, 'OGN-012', 4)], wishlistRemoved: 5, decksShort: [] })).toBe(
      'Done. 4 cards in your Card Inbox. 5 cards removed from your wishlist: you have them now.',
    );
    expect(acceptDoneText({ received: [line(ION, 'OGN-012', 1)], wishlistRemoved: 0, decksShort: [{ deckName: 'D', missing: 1 }] })).toBe(
      'Done. 1 card in your Card Inbox. D is now 1 copy short.',
    );
  });

  it('TRADE-113 the other party: accepted, declined, a counter-offer and cancelled; my own actions give none', () => {
    const by = (who: string, action: 'accepted' | 'declined' | 'cancelled') => [...trade().history, { revision: 1, by: who, action, at: 2 }];
    const before = trade();
    expect(friendActionText(before, trade({ status: 'accepted', history: by('uB', 'accepted') }), 'uA', 'Bea')).toBe('Bea accepted your trade.');
    expect(friendActionText(before, trade({ status: 'declined', history: by('uB', 'declined') }), 'uA', 'Bea')).toBe('Bea declined your trade.');
    expect(friendActionText(before, trade({ status: 'cancelled', cancelReason: 'byProposer', history: by('uB', 'cancelled') }), 'uA', 'Bea')).toBe(
      'Bea cancelled the trade.',
    );
    const countered = trade({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...trade().history, { revision: 2, by: 'uB', action: 'countered', at: 2 }] });
    expect(friendActionText(before, countered, 'uA', 'Bea')).toBe('Bea sent a counter-offer.');
    expect(friendActionText(before, trade({ status: 'declined', history: by('uA', 'declined') }), 'uA', 'Bea')).toBeNull();
    expect(friendActionText(before, null, 'uA', 'Bea')).toBeNull();
  });

  it('TRADE-115 live changes: cancelled, a counter-offer (Show it), unfriended; nothing for my own change or no change', () => {
    const shown = trade();
    expect(liveChange(shown, trade(), 'uB', 'Ari')).toBeNull();
    expect(liveChange(shown, trade({ status: 'cancelled', cancelReason: 'byProposer', history: [...shown.history, { revision: 1, by: 'uA', action: 'cancelled', at: 2 }] }), 'uB', 'Ari')).toEqual({
      text: 'Ari cancelled this trade.',
      showIt: false,
    });
    expect(liveChange(shown, trade({ status: 'cancelled', cancelReason: 'unfriended', history: [...shown.history, { revision: 1, by: 'system', action: 'cancelled', at: 2 }] }), 'uB', 'Ari')).toEqual({
      text: "You're no longer friends with Ari.",
      showIt: false,
    });
    const countered = trade({ revision: 2, proposer: 'uB', awaiting: 'uA', history: [...shown.history, { revision: 2, by: 'uB', action: 'countered', at: 2 }] });
    expect(liveChange(shown, countered, 'uA', 'Bea')).toEqual({ text: 'Bea sent a counter-offer.', showIt: true });
    expect(liveChange(shown, countered, 'uB', 'Ari')).toBeNull();
    expect(liveChange(shown, null, 'uB', 'Ari')).toEqual({ text: 'Ari cancelled this trade.', showIt: false });
  });
});

describe('H-864 the pickers\' search items (TRADE-011, TRADE-012; SEARCH-002, SEARCH-005)', () => {
  const ion = fixtureCard('Ion Arc', { domains: ['Fury'] }, [{ set: 'OGN', number: '012' }, { set: 'SFD', number: '040' }]);
  const catalog = catalogOf([ion]);
  const [ogn, sfd] = ion.printings;

  it('TRADE-011 / SEARCH-002 one search item per printing, holding only that printing (id "cardKey|copyKey")', () => {
    const items = pickSearchItems(
      [
        { cardKey: ion.card.cardKey, copyKey: ogn.printingId, name: 'Ion Arc' },
        { cardKey: ion.card.cardKey, copyKey: sfd.printingId, name: 'Ion Arc' },
      ],
      catalog,
    );
    expect(items.map((i) => i.id)).toEqual([pickId({ cardKey: ion.card.cardKey, copyKey: ogn.printingId }), `${ion.card.cardKey}|${sfd.printingId}`]);
    expect(items.map((i) => i.printings.map((p) => p.setCode))).toEqual([['OGN'], ['SFD']]);
    expect(items[0].card).toBe(ion.card);
  });

  it('TRADE-012 / SEARCH-005 "u" (no printing) and an unknown printing have no printing (Set is Unknown); a card the card data doesn\'t know keeps its name with every field Unknown', () => {
    const items = pickSearchItems(
      [
        { cardKey: ion.card.cardKey, copyKey: 'u', name: 'Ion Arc' },
        { cardKey: ion.card.cardKey, copyKey: 'XYZ-999', name: 'Ion Arc' },
        { cardKey: 'Mystery', copyKey: 'u', name: 'Mystery Card' },
      ],
      catalog,
    );
    expect(items.map((i) => i.printings)).toEqual([[], [], []]);
    expect(items[2].card.name).toBe('Mystery Card');
    expect(items[2].card.cardKey).toBe('mystery card');
    expect(items[2].card.domains).toBeNull();
    expect(items[2].card.category).toBe('unknown');
    expect(pickSearchItems([{ cardKey: 'Mystery', copyKey: 'u', name: 'Mystery Card' }], null)[0].card.name).toBe('Mystery Card');
  });
});
