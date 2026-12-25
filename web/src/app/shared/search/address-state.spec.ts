/** SPEC-018 FRND-058 (b) (H-1880): a list's query in the address, next to the other keys. The page tests are pages/friend/friend-queries.spec.ts. */
import { FRIEND_COLLECTION_QUERY, FRIEND_DECK_QUERY, FRIEND_DECK_SORTS, FRIEND_WISH_QUERY, FRIEND_WISH_SORTS, withoutHiddenVerdicts } from '../friends/friend-queries';
import { type DeckListEntry, DEFAULT_DECK_QUERY, queryDecks } from '../deck/deck-list';
import { withQuery } from './address-state';
import { NO_PRICE_RANGE } from '../collection/price-filter';

const from = (query: string) => {
  const p = new URLSearchParams(query);
  return (k: string) => p.get(k);
};

describe('withQuery', () => {
  it('FRND-058 (b): replaces the list\'s own keys and keeps the others (the place)', () => {
    expect(withQuery('/f/u/collection?in=none&q=old', ['q', 'sort'], [['q', 'new'], ['sort', 'name']])).toBe('/f/u/collection?in=none&q=new&sort=name');
    expect(withQuery('/f/u/collection?in=none&q=old', ['q', 'sort'], [])).toBe('/f/u/collection?in=none');
    expect(withQuery('/f/u/collection?q=old', ['q'], [])).toBe('/f/u/collection');
  });

  it('SEARCH-070: spaces, "?" and "&" in the text survive a round trip; commas between values stay readable', () => {
    const to = withQuery('/c', ['q', 'set'], [['q', 'what? a & b + c'], ['set', 'GNA,GNB']]);
    expect(to).toContain('set=GNA,GNB');
    expect(to).not.toContain('+');
    expect(new URLSearchParams(to.slice(to.indexOf('?') + 1)).get('q')).toBe('what? a & b + c');
  });
});

describe('friend query codecs (FRND-058 (b) to (e))', () => {
  it('FRND-058 (c): the Collection keys round trip with the price range; defaults leave no key', () => {
    const q = FRIEND_COLLECTION_QUERY.parse(from('q=jinx&sort=price-asc&set=GNA&priceMax=1'));
    expect(q).toEqual({ text: 'jinx', sort: 'price-asc', filters: { set: 'GNA' }, price: { min: null, max: 100, noPrice: false } });
    expect(FRIEND_COLLECTION_QUERY.params(q)).toEqual([['q', 'jinx'], ['sort', 'price-asc'], ['set', 'GNA'], ['priceMax', '1']]);
    expect(FRIEND_COLLECTION_QUERY.params({ text: ' ', sort: 'set', filters: {}, price: NO_PRICE_RANGE })).toEqual([]);
  });

  it('FRND-058 (e): the Wishlist has no Deck sort; one in the address reads as Recently added', () => {
    expect(FRIEND_WISH_SORTS.map((s) => s.label)).toEqual(['Recently added', 'Name', 'Set & number']);
    expect(FRIEND_WISH_QUERY.parse(from('sort=deck')).sort).toBe('recent');
    expect(FRIEND_WISH_QUERY.parse(from('sort=name')).sort).toBe('name');
  });

  it('FRND-058 (d): Decks have no Source filter and no "Date added"; both in the address are not read', () => {
    expect(FRIEND_DECK_SORTS.map((s) => s.label)).toEqual(['Last updated', 'Name A–Z']);
    expect(FRIEND_DECK_QUERY.parse(from('source=user&sort=added&own=ready'))).toEqual({ ...DEFAULT_DECK_QUERY, own: 'ready' });
    expect(FRIEND_DECK_QUERY.params({ ...DEFAULT_DECK_QUERY, text: 'x', own: 'ready', source: 'user' })).toEqual([['q', 'x'], ['own', 'ready']]);
  });

  it('FRND-058 (d), FRND-053 (b), AC 32: a deck with hidden cards matches none of the three legality filters; one without still does', () => {
    const entry = (id: string, legalityVerdict: string) =>
      ({ deck: { id, name: id, updatedAt: '', createdAt: '' }, view: { lock: null }, summary: { legalityShown: true, legalityVerdict } }) as unknown as DeckListEntry;
    for (const verdict of ['legal', 'illegal', 'incomplete'] as const) {
      const all = withoutHiddenVerdicts([entry('hides', verdict), entry('open', verdict)], (id) => (id === 'hides' ? 2 : 0));
      expect(queryDecks(all, DEFAULT_DECK_QUERY)).toHaveLength(2);
      expect(queryDecks(all, { ...DEFAULT_DECK_QUERY, legality: verdict }).map((e) => e.deck.id)).toEqual(['open']);
    }
  });
});
