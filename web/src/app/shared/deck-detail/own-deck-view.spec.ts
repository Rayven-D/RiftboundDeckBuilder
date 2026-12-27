import { computeDeckOwnership, computeDeckPool } from '../../core/decks';
import { computePlaces } from '../../core/copies';
import type { PlacesInput } from '../../core/copies/types';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders, lockedDecks } from './copies-fixtures';
import { OWN_DECK_TEXT, leftOutLines, ownDeckAbout, ownDeckOffer } from './own-deck-view';

/** H-1104: the pure part of SPEC-005 OWN-174 to OWN-176. Kennen needs 3 Ion Arc and holds none; 1 is free in Main binder. */
const input = (over: Partial<PlacesInput> = {}): PlacesInput => ({
  collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } } },
  tags: NO_TAGS,
  folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }),
  decks: [ionDeck(KENNEN, 'Kennen Tempo', 3)],
  locks: NO_LOCKS,
  catalog: ION_CATALOG,
  ...over,
});
const offer = (i: PlacesInput) => ownDeckOffer(i, computePlaces(i), KENNEN);

function about(i: PlacesInput) {
  const deck = i.decks.find((d) => d.id === KENNEN)!;
  const own = { collection: i.collection, tags: i.tags, printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} }, catalog: i.catalog! };
  const shared = computeDeckPool({ decks: i.decks, locks: i.locks!.locks, folders: i.folders, ownership: own });
  return ownDeckAbout(computeDeckOwnership(deck, { status: 'ok', input: own, shared }, i.catalog, null, '2026-12-25'), shared.places!);
}

describe('own-deck-view (H-1104)', () => {
  it('OWN-174 (c) AC 101: offered while a card has copies to add', () => {
    expect(offer(input())).toMatchObject({ testData: false, list: { cards: [{ name: 'Ion Arc', amount: 2, count: 2 }] } });
  });

  it('OWN-174 (c) AC 101: not offered for nothing missing, enough free copies, a locked or read-only deck, unreadable locks or no card data', () => {
    const three = { ...input().collection, cards: { [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 } } } };
    expect(offer(input({ collection: three, folders: ionFolders({}), decks: [ionDeck(KENNEN, 'Kennen Tempo', 3, { [ION]: { 'OGN-012': 3 } })] }))).toBeNull();
    expect(offer(input({ collection: three, folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 3 } } }) }))).toBeNull();
    expect(offer(input({ locks: lockedDecks(KENNEN) }))).toBeNull();
    expect(offer(input({ readOnlyDeckIds: new Set([KENNEN]) }))).toBeNull();
    expect(offer(input({ locks: null }))).toBeNull();
    expect(offer(input({ catalog: null }))).toBeNull();
  });

  it('OWN-174 (c) AC 101 / IMP-085 (i): only a card outside the card data missing is no offer, except over test data', () => {
    const old = { ...ionDeck(KENNEN, 'Kennen Tempo', 1), main: [{ cardKey: 'old card', name: 'Old Card', qty: 1 }] };
    expect(offer(input({ decks: [old] }))).toBeNull();
    const test = { ...input().collection, catalogVersion: 'test-data-150' };
    expect(offer(input({ decks: [old], collection: test }))).toMatchObject({ testData: true });
  });

  it('OWN-175 (b), (e) AC 102: the free copies, and the copies other decks hold', () => {
    const cards = { [ION]: { quantity: 4, byPrinting: { 'OGN-012': 4 } } };
    const jinx = ionDeck(JINX, 'Jinx Aggro', 3, { [ION]: { 'OGN-012': 3 } });
    const a = about(input({ collection: { ...input().collection, cards }, decks: [jinx, ionDeck(KENNEN, 'Kennen Tempo', 3)] }));
    expect(a.free).toBe(1);
    expect(a.cards.get(ION)).toEqual({ imageUrl: null, landscape: false, note: '3 in other decks' });
    expect(about(input()).cards.get(ION)!.note).toBeNull();
  });

  it('OWN-175 (e): with none in other decks, the copies excluded from decks', () => {
    const tag = { id: 't_1', label: 'Signed', key: 'signed', colour: null, excludeFromDecks: true, createdAt: '' };
    const i = input({ tags: { ...NO_TAGS, tags: [tag], assignments: { 'p:OGN-012': ['t_1'] } } });
    expect(about(i).cards.get(ION)!.note).toBe('1 excluded from decks');
  });

  it('OWN-175 (b), (f) AC 102: the sentences', () => {
    expect(OWN_DECK_TEXT.lede(0)).toBe('These go into your collection and this deck.');
    expect(OWN_DECK_TEXT.lede(1)).toBe('These go into your collection and this deck. 1 free copy goes in too.');
    expect(OWN_DECK_TEXT.lede(3)).toBe('These go into your collection and this deck. 3 free copies go in too.');
    expect(
      leftOutLines([
        { cardKey: 'gust', name: 'Gust', reason: 'excluded-by-tag' },
        { cardKey: 'old card', name: 'Old Card', reason: 'not-in-card-data' },
      ]),
    ).toEqual(['Not in the card data, so not added: Old Card.', 'Excluded from decks, so not added: Gust.']);
    expect(leftOutLines([])).toEqual([]);
  });
});
