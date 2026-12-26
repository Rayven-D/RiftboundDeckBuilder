import { computePlaces } from '../../core/copies';
import type { PlacesInput } from '../../core/copies';
import type { CollectionCatalogView } from '../../core/decks/types';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionEntry, ionFolders, lockedDecks } from '../deck-detail/copies-fixtures';
import type { StoredCollection, StoredTags, UserDeck } from '../storage/records';
import {
  type OwnDeckList,
  carryOwnDeckCounts,
  ownDeckList,
  ownDeckRefusal,
  ownDeckTotals,
  planOwnDeckFill,
  preparedFromOwnDeck,
  sameOwnDeckList,
  setOwnDeckCount,
} from './own-deck';

/** H-1104: SPEC-003 IMP-085 and SPEC-015 COPY-067 (l), the pure part. The commit is in `core/import/collection-import-own-deck.spec.ts`. */

const GUST = 'gust';
const CATALOG: CollectionCatalogView = {
  ...ION_CATALOG,
  cards: { ...ION_CATALOG.cards, [GUST]: { ...ION_CATALOG.cards[ION], cardKey: GUST, name: 'Gust', printingIds: ['OGN-169'], defaultPrintingId: 'OGN-169' } },
  printings: { ...ION_CATALOG.printings, 'OGN-169': { ...ION_CATALOG.printings['OGN-012'], printingId: 'OGN-169', cardKey: GUST, publicCode: 'OGN-169' } },
};
const gustEntry = (qty: number) => ({ cardKey: GUST, name: 'Gust', qty });

/** Jinx Aggro is the older deck. */
const jinx = (): UserDeck => ({ ...ionDeck(JINX, 'Jinx Aggro', 2), createdAt: '2026-11-01T00:00:00.000Z' });
const kennen = (extra: Partial<UserDeck> = {}): UserDeck => ({
  ...ionDeck(KENNEN, 'Kennen Tempo', 3),
  createdAt: '2026-11-10T00:00:00.000Z',
  main: [ionEntry(3), gustEntry(2)],
  ...extra,
});
const owned = (ion: number, gust: number): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: '2026-11-24T00:00:00.000Z',
  catalogVersion: 'test',
  cards: {
    ...(ion ? { [ION]: { quantity: ion, byPrinting: { 'OGN-012': ion } } } : {}),
    ...(gust ? { [GUST]: { quantity: gust, byPrinting: { 'OGN-169': gust } } } : {}),
  },
});
/** 1 Ion Arc in Main binder, 2 Gust in Card Inbox. */
const input = (extra: Partial<PlacesInput> = {}): PlacesInput => ({
  collection: owned(1, 2),
  tags: NO_TAGS,
  folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }),
  decks: [jinx(), kennen()],
  locks: NO_LOCKS,
  catalog: CATALOG,
  ...extra,
});
const excluded = (target: `u:${string}` | `p:${string}`): StoredTags => ({
  ...NO_TAGS,
  tags: [{ id: 't_abc123', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: '2026-11-01T00:00:00.000Z' }],
  assignments: { [target]: ['t_abc123'] },
});
const list = (i: PlacesInput, id = KENNEN): OwnDeckList => ownDeckList(i, computePlaces(i), id);
const amounts = (l: OwnDeckList) => l.cards.map((c) => [c.name, c.amount, c.count]);

describe('H-1104 "I own this deck": SPEC-003 IMP-085 list', () => {
  it('IMP-085 (b), (d) AC 86: only the copies missing after free ones; a card the free copies cover is not listed', () => {
    const l = list(input());
    expect(l).toEqual({ cards: [{ cardKey: ION, name: 'Ion Arc', printingId: 'OGN-012', amount: 2, count: 2 }], leftOut: [] });
    expect(ownDeckTotals(l)).toEqual({ copies: 2, cards: 1 });
  });

  it('IMP-085 (b), COPY-067 (l): copies another deck holds are not free; copies this deck holds are not missing', () => {
    const holds = (d: UserDeck, n: number): UserDeck => ({ ...d, copies: { [ION]: { 'OGN-012': n } } });
    const i = input({ collection: owned(3, 2), folders: ionFolders({}), decks: [holds(jinx(), 2), holds(kennen(), 1)] });
    expect(amounts(list(i))).toEqual([['Ion Arc', 2, 2]]);
  });

  it('IMP-085 (b): a card in two zones is one row, counted over both', () => {
    const i = input({ decks: [kennen({ main: [ionEntry(2)], sideboard: [ionEntry(2)] })] });
    expect(amounts(list(i))).toEqual([['Ion Arc', 3, 3]]);
  });

  it('OWN-175 (c), OWN-051: a card comes at its first entry that is short, not at one its copies cover', () => {
    const deck = kennen({ champion: ionEntry(1), main: [gustEntry(2), ionEntry(2)] });
    const withCopies = (n: number) => list(input({ collection: owned(n, 0), folders: ionFolders({}), decks: [n ? { ...deck, copies: { [ION]: { 'OGN-012': n } } } : deck] }));
    expect(amounts(withCopies(1))).toEqual([['Gust', 2, 2], ['Ion Arc', 2, 2]]);
    expect(amounts(withCopies(0))).toEqual([['Ion Arc', 3, 3], ['Gust', 2, 2]]);
  });

  it('IMP-085 (b) AC 88: a card not in the card data is left out and named', () => {
    const l = list(input({ decks: [kennen({ main: [ionEntry(3), { cardKey: 'lost card', name: 'Lost Card', qty: 1 }] })] }));
    expect(amounts(l)).toEqual([['Ion Arc', 2, 2]]);
    expect(l.leftOut).toEqual([{ cardKey: 'lost card', name: 'Lost Card', reason: 'not-in-card-data' }]);
  });

  it('IMP-085 (b) AC 88, COPY-040: a card whose copies with no printing are excluded from decks is left out and named', () => {
    const l = list(input({ tags: excluded(`u:${ION}`) }));
    expect(l).toEqual({ cards: [], leftOut: [{ cardKey: ION, name: 'Ion Arc', reason: 'excluded-by-tag' }] });
  });

  it('IMP-085 (b), (c): an excluding tag on the default printing leaves nothing out (added copies have no printing), and its copies are not free', () => {
    const l = list(input({ tags: excluded('p:OGN-012') }));
    expect(amounts(l)).toEqual([['Ion Arc', 3, 3]]);
    expect(l.leftOut).toEqual([]);
  });

  it('IMP-085 (h) AC 88: 3 free Ion Arc and 2 free Gust leave nothing to add', () => {
    expect(list(input({ collection: owned(3, 2) }))).toEqual({ cards: [], leftOut: [] });
  });

  it('IMP-085 (h), (i) AC 88, AC 89: refused when the deck is gone, read-only, locked or a test deck, on test data, and when locks or card data are unavailable', () => {
    expect(ownDeckRefusal(input(), KENNEN)).toBeNull();
    expect(ownDeckRefusal(input(), 'no-such-deck')).toBe('gone');
    expect(ownDeckRefusal(input({ decks: [{ ...kennen(), schemaVersion: 2 } as unknown as UserDeck] }), KENNEN)).toBe('read-only');
    expect(ownDeckRefusal(input({ readOnlyDeckIds: new Set([KENNEN]) }), KENNEN)).toBe('read-only');
    expect(ownDeckRefusal(input({ locks: lockedDecks(KENNEN) }), KENNEN)).toBe('locked');
    const testId = '00000000-0000-4000-8000-000000000001';
    expect(ownDeckRefusal(input({ decks: [kennen({ id: testId, catalogVersion: 'test-data-150' })] }), testId)).toBe('test-deck');
    expect(ownDeckRefusal(input({ collection: { ...owned(1, 2), catalogVersion: 'test-data-150' } }), KENNEN)).toBe('test-data');
    expect(ownDeckRefusal(input({ locks: null }), KENNEN)).toBe('unavailable');
    expect(ownDeckRefusal(input({ catalog: null }), KENNEN)).toBe('unavailable');
  });

  it('IMP-085 (d) AC 87: a number goes down to 0 and never above its amount', () => {
    const l = list(input());
    expect(amounts(setOwnDeckCount(l, ION, 1))).toEqual([['Ion Arc', 2, 1]]);
    expect(amounts(setOwnDeckCount(l, ION, -4))).toEqual([['Ion Arc', 2, 0]]);
    expect(amounts(setOwnDeckCount(l, ION, 3))).toEqual([['Ion Arc', 2, 2]]);
    expect(ownDeckTotals(setOwnDeckCount(l, ION, 0))).toEqual({ copies: 0, cards: 0 });
  });

  it('IMP-085 (f) AC 87: lists differ by amounts or cards left out, not by lowered numbers; a lowered number stays where the amount is unchanged', () => {
    const shown = list(input({ collection: owned(1, 0) })); // Ion Arc 2, Gust 2
    const lowered = setOwnDeckCount(setOwnDeckCount(shown, ION, 1), GUST, 1);
    expect(sameOwnDeckList(shown, lowered)).toBe(true);
    const next = list(input({ collection: owned(2, 0) })); // Ion Arc 1, Gust 2
    expect(sameOwnDeckList(lowered, next)).toBe(false);
    expect(amounts(carryOwnDeckCounts(setOwnDeckCount(lowered, ION, 0), next))).toEqual([['Ion Arc', 1, 1], ['Gust', 2, 1]]);
    expect(sameOwnDeckList(shown, { ...shown, leftOut: [{ cardKey: 'x', name: 'X', reason: 'not-in-card-data' }] })).toBe(false);
  });

  it('IMP-085 (c), (e): the commit entry has the numbers with no printing and no mark, no card at 0, and no cut at 99', () => {
    const shown = list(input({ decks: [kennen({ main: [ionEntry(121), gustEntry(3)] })] }));
    expect(amounts(shown)).toEqual([['Ion Arc', 120, 120], ['Gust', 1, 1]]);
    const { resolved } = preparedFromOwnDeck(setOwnDeckCount(shown, GUST, 0), CATALOG);
    expect(resolved.cards).toEqual({ [ION]: { quantity: 120, byPrinting: {} } });
    expect([resolved.copies, resolved.cardCount]).toEqual([120, 1]);
  });

  it('COPY-067 (l) AC 44: the fill is for this deck only, over every card it is short of; the older short deck takes nothing', () => {
    const plan = planOwnDeckFill(input({ collection: owned(5, 2) }), KENNEN);
    expect(plan.decks.map((d) => [d.deckName, d.taken])).toEqual([['Kennen Tempo', 5]]);
    expect(plan.taken).toBe(5);
    expect(planOwnDeckFill(input({ locks: lockedDecks(KENNEN) }), KENNEN).taken).toBe(0); // (h)
  });
});
