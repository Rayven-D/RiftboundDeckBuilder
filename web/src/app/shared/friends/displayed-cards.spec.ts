/** SPEC-018 FRND-079 (d), FRND-080, FRND-081 (b) (H-1892): the rules behind the Your Displayed Cards picker. */
import type { StoredCollection } from '../storage/records';
import { addToPlaces, clearPlace, friendsSee, friendsSeeCard, hiddenReason, movePlace, pickedCards, placeOf, sameCards, toPlaces } from './displayed-cards';

const card = (cardKey: string, printingId = `${cardKey}-1`) => ({ cardKey, printingId });
const [A, B, C, D] = ['a', 'b', 'c', 'd'].map((k) => card(k));

describe('the three places (FRND-080)', () => {
  it('FRND-080 (c), (d) a new card takes the first empty place; with three taken there is none', () => {
    expect(addToPlaces(toPlaces([A]), B)).toEqual([A, B, null]);
    expect(addToPlaces(clearPlace(toPlaces([A, B, C]), 1), D)).toEqual([A, D, C]);
    expect(addToPlaces(toPlaces([A, B, C]), D)).toBeNull();
  });

  it('FRND-080 (e) a move swaps with the neighbour, also with an empty one', () => {
    expect(movePlace(toPlaces([A, B, C]), 0, 1)).toEqual([B, A, C]);
    expect(movePlace(toPlaces([A, B]), 1, 2)).toEqual([A, null, B]);
  });

  it('FRND-081 (b) what is saved has no gaps, so a gap alone is no change; another order is', () => {
    expect(pickedCards([A, null, B])).toEqual([A, B]);
    expect(sameCards(pickedCards([null, A, B]), [A, B])).toBe(true);
    expect(sameCards([B, A], [A, B])).toBe(false);
    expect(sameCards([A], [A, B])).toBe(false);
  });

  it('FRND-079 (b) two printings of one card are two picks', () => {
    expect(placeOf(toPlaces([card('a', 'x')]), card('a', 'y'))).toBe(-1);
    expect(placeOf(toPlaces([B, card('a', 'x')]), card('a', 'x'))).toBe(1);
  });
});

describe('what friends see (FRND-079 (d), FRND-080 (f))', () => {
  const collection: StoredCollection = {
    schemaVersion: 1,
    updatedAt: '',
    catalogVersion: '',
    cards: { a: { quantity: 3, byPrinting: { 'a-1': 2, 'a-2': 1 } }, b: { quantity: 1, byPrinting: { 'b-1': 1 } } },
  };
  const folders = {
    schemaVersion: 1 as const,
    updatedAt: '',
    folders: [{ id: 'f_1', name: 'Binder', icon: 'binder' as const, useForDecks: true, createdAt: '', updatedAt: '' }],
    placements: { f_1: { a: { 'a-2': 1 } } },
    copiesMigratedAt: null,
  };
  const sharing = { schemaVersion: 1 as const, updatedAt: '', hiddenDecks: {}, hiddenFolders: { f_1: { h: true, t: 1 } }, hiddenCards: { b: { h: true, t: 1 } } };

  it('FRND-079 (d) / AC 45 hidden: the card itself, or every copy of the printing in a hidden folder', () => {
    const view = friendsSee({ collection, folders, decks: [], sharing });
    expect(friendsSeeCard(view, card('a', 'a-1'))).toBe(true);
    expect(friendsSeeCard(view, card('a', 'a-2'))).toBe(false);
    expect(friendsSeeCard(view, B)).toBe(false);
  });

  it('FRND-080 (f) / AC 45 "Hidden from friends" while a copy is owned, else "Not in your collection"', () => {
    const view = friendsSee({ collection, folders, decks: [], sharing });
    expect(hiddenReason(view, collection, card('a', 'a-1'))).toBeNull();
    expect(hiddenReason(view, collection, card('a', 'a-2'))).toBe('Hidden from friends');
    expect(hiddenReason(view, collection, B)).toBe('Hidden from friends');
    expect(hiddenReason(view, collection, card('a', 'a-9'))).toBe('Not in your collection');
    expect(hiddenReason(view, collection, C)).toBe('Not in your collection');
    expect(hiddenReason(friendsSee({ collection: null, folders: null, decks: [], sharing: null }), null, A)).toBe('Not in your collection');
  });
});
