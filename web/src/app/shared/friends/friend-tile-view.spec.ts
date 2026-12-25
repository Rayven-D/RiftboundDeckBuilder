/** SPEC-018 FRND-075 (c), FRND-076 (H-1883): the counts and pictures of a friend's tile. */
import type { CollectionCatalogView } from '../../core/decks';
import { fixtureCard } from '../search/search-fixtures';
import type { FriendDeckView, FriendView } from './friend-view';
import { tileCounts, tilePictures } from './friend-tile-view';

const legends = ['L1', 'L2', 'L3', 'L4'].map((n) => fixtureCard(n, { category: 'legend', type: 'Legend' }));
const arc = fixtureCard('Ion Arc', {}, [{ set: 'OGN', number: '012' }, { set: 'OGN', number: '013' }]);
const field = fixtureCard('Rift Field', { category: 'battlefield', type: 'Battlefield' });
const known = [...legends, arc, field];
const catalog: CollectionCatalogView = {
  catalogVersion: 'fixture',
  sets: [],
  cards: Object.fromEntries(known.map((l) => [l.card.cardKey, l.card])),
  printings: Object.fromEntries(known.flatMap((l) => l.printings).map((p) => [p.printingId, p])),
};

let n = 0;
const deck = (legend: string | null): FriendDeckView => ({
  id: `d${++n}`,
  name: 'Deck',
  format: 'standard',
  legend: legend ? { cardKey: legend.toLowerCase(), name: legend, qty: 1 } : null,
  champion: null,
  main: [],
  sideboard: [],
  runes: [],
  battlefields: [],
  copies: {},
  locked: false,
  hiddenCount: 0,
});
const wish = (want: number) => ({ id: `w${++n}`, cardKey: 'l1', printingId: 'p', anyPrinting: true, want });
const view = (over: Partial<FriendView> = {}): FriendView => ({
  uid: 'uB',
  username: 'Bo',
  collection: {},
  folders: [],
  decks: [],
  wishlist: [],
  partial: false,
  asOf: '2026-12-25T00:00:00.000Z',
  ...over,
});
const names = (v: FriendView) => tilePictures(v, catalog).map((p) => p.name);

describe('SPEC-018 a friend tile’s counts and pictures (H-1883)', () => {
  it('FRND-075 (c) / AC 40 "3 decks", "306 copies" (every printing), "7 wanted" (copies, not entries)', () => {
    const v = view({ decks: [deck(null), deck(null), deck(null)], collection: { a: { x: 300, u: 2 }, b: { y: 4 } }, wishlist: [wish(4), wish(3)] });
    expect(tileCounts(v)).toEqual(['3 decks', '306 copies', '7 wanted']);
  });

  it('FRND-075 (c) / AC 40 singular "1 deck", "1 copy"; a part at 0 is left out; thousands have a comma', () => {
    expect(tileCounts(view({ decks: [deck(null)], collection: { a: { x: 1 } } }))).toEqual(['1 deck', '1 copy']);
    expect(tileCounts(view({ collection: { a: { x: 1204 } } }))).toEqual(['1,204 copies']);
  });

  it('FRND-075 (c) / AC 40 all at 0: "Nothing shared yet."', () => {
    expect(tileCounts(view())).toEqual(['Nothing shared yet.']);
    expect(tileCounts({ ...view(), partial: true })).toEqual([]); // parts couldn't be read: not known to be nothing
  });

  it('FRND-076 (b) / AC 41 Legends L1, L1, none, L2, L3, L4: L1, L2, L3 in deck order, each once, default printing', () => {
    const v = view({ decks: ['L1', 'L1', null, 'L2', 'L3', 'L4'].map(deck) });
    expect(names(v)).toEqual(['L1', 'L2', 'L3']);
    expect(tilePictures(v, catalog)[0].imageUrl).toBe(legends[0].printings[0].art.thumbnailUrl);
  });

  it('FRND-076 / AC 41 one or two Legends give one or two pictures; an unknown card gives none', () => {
    expect(names(view({ decks: [deck('L2')] }))).toEqual(['L2']);
    expect(names(view({ decks: [deck('Gone'), deck('L2'), deck('L1')] }))).toEqual(['L2', 'L1']);
  });

  it('FRND-076 (c) / AC 41 no deck, or none with a Legend: no picture, also with a collection (never its cards)', () => {
    const collection = { l1: { x: 3 } };
    expect(names(view({ collection }))).toEqual([]);
    expect(names(view({ collection, decks: [deck(null)] }))).toEqual([]);
  });

  const pick = (c: typeof arc, i = 0) => ({ cardKey: c.card.cardKey, printingId: c.printings[i].printingId });

  it('FRND-076 (a) / AC 41 (H-1892) the friend’s picks come first, in their order, exactly the picked printing, and no Legend fills up', () => {
    const v = view({ decks: [deck('L1'), deck('L2')], profileCards: [pick(arc, 1), pick(legends[2])] });
    expect(names(v)).toEqual(['Ion Arc', 'L3']);
    expect(tilePictures(v, catalog)[0].imageUrl).toBe(arc.printings[1].art.thumbnailUrl);
    expect(names(view({ decks: [deck('L1')], profileCards: [pick(arc)] }))).toEqual(['Ion Arc']);
  });

  it('FRND-076 (a) (H-1892) two printings of one card are two pictures; only a Battlefield is turned', () => {
    const pictures = tilePictures(view({ profileCards: [pick(arc), pick(field), pick(arc, 1)] }), catalog);
    expect(pictures.map((p) => [p.name, p.turned])).toEqual([['Ion Arc', false], ['Rift Field', true], ['Ion Arc', false]]);
    expect(new Set(pictures.map((p) => p.printingId)).size).toBe(3);
  });

  it('FRND-076 (a) (H-1892) a pick the card data doesn’t know is skipped, never an address made from its id; with none left the Legends show', () => {
    const gone = [{ cardKey: 'gone', printingId: 'X-1' }, { cardKey: arc.card.cardKey, printingId: 'X-2' }];
    expect(names(view({ decks: [deck('L1')], profileCards: [...gone, pick(field)] }))).toEqual(['Rift Field']);
    expect(names(view({ decks: [deck('L1')], profileCards: gone }))).toEqual(['L1']);
  });
});
