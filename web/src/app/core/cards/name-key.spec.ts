/**
 * SPEC-001 name keys and the name lookup (CARD-030, CARD-033, CARD-034), with the names of acceptance scenarios 6
 * and 21 (hypothetical names where the spec says so).
 */
import { legendAliases, looseKey, nameKey, nameLookup } from './name-key';

const lookupOver = (...names: string[]) => nameLookup(names.map(nameKey));

describe('SPEC-001 name lookup (CARD-033, CARD-034)', () => {
  it('CARD-034: looseKey drops one leading "a" or "the" token and keeps a bare article', () => {
    expect(looseKey('The Dreaming Tree')).toBe('dreaming tree');
    expect(looseKey('  the   dreaming tree ')).toBe('dreaming tree');
    expect(looseKey('A Pit')).toBe('pit');
    expect(looseKey('Dreaming Tree')).toBe('dreaming tree');
    expect(looseKey('The The Pit')).toBe('the pit'); // one token only
    expect(looseKey('Theater')).toBe('theater'); // a whole token, not a prefix
    expect(looseKey('An Offer')).toBe('an offer'); // only "a" and "the"
    expect(looseKey('The')).toBe('the'); // nothing would remain: looseKey = nameKey
    expect(looseKey('a')).toBe('a');
  });

  it('CARD-034 / SPEC-001 AC 17: Dreaming Tree, dreaming tree and The Dreaming Tree all find The Dreaming Tree', () => {
    const lookup = lookupOver('The Dreaming Tree', 'Lightning Rush');
    expect(lookup('Dreaming Tree')).toEqual({ status: 'found', cardKey: 'the dreaming tree', method: 'article' });
    expect(lookup('dreaming tree')).toEqual({ status: 'found', cardKey: 'the dreaming tree', method: 'article' });
    expect(lookup('The Dreaming Tree')).toEqual({ status: 'found', cardKey: 'the dreaming tree', method: 'exact' });
    expect(lookupOver('Lightning Rush')('Dreaming Tree')).toEqual({ status: 'not-found' });
  });

  it('CARD-034 / SPEC-001 AC 17: The Dreaming Tree finds a card named Dreaming Tree (both ways)', () => {
    expect(lookupOver('Dreaming Tree')('The Dreaming Tree')).toEqual({
      status: 'found',
      cardKey: 'dreaming tree',
      method: 'article',
    });
    expect(lookupOver('Dreaming Tree')('A Dreaming Tree')).toEqual({
      status: 'found',
      cardKey: 'dreaming tree',
      method: 'article',
    });
  });

  it('CARD-034 / SPEC-001 AC 17: an exact match wins over the article rule (The Mirror / Mirror, The Echo / Echo)', () => {
    const mirror = lookupOver('The Mirror', 'Mirror');
    expect(mirror('Mirror')).toEqual({ status: 'found', cardKey: 'mirror', method: 'exact' });
    expect(mirror('The Mirror')).toEqual({ status: 'found', cardKey: 'the mirror', method: 'exact' });
    expect(lookupOver('The Echo', 'Echo')('Echo')).toEqual({ status: 'found', cardKey: 'echo', method: 'exact' });
  });

  it('CARD-033 / CARD-034 / SPEC-001 AC 17: a partial name is not an article match (Echo, Twice)', () => {
    expect(lookupOver('Echo, Twice', 'The Echo')('Echo')).toEqual({
      status: 'found',
      cardKey: 'the echo',
      method: 'article',
    });
    expect(lookupOver('Echo, Twice')('Echo')).toEqual({ status: 'not-found' });
  });

  it('CARD-034 / SPEC-001 AC 17 (article ambiguity): A Pit and The Pit make Pit ambiguous; each full name is exact', () => {
    const lookup = lookupOver('The Pit', 'A Pit');
    expect(lookup('Pit')).toEqual({ status: 'ambiguous', cardKeys: ['a pit', 'the pit'] });
    expect(lookup('The Pit')).toEqual({ status: 'found', cardKey: 'the pit', method: 'exact' });
    expect(lookup('A Pit')).toEqual({ status: 'found', cardKey: 'a pit', method: 'exact' });
    expect(lookupOver('The Pit', 'Pit, Twice')('Pit')).toEqual({ status: 'found', cardKey: 'the pit', method: 'article' });
  });

  it('CARD-034: a bare "The" is its own key and does not match every card with an article', () => {
    const lookup = lookupOver('The Pit', 'The Dreaming Tree');
    expect(lookup('The')).toEqual({ status: 'not-found' });
    expect(lookupOver('The', 'The Pit')('the')).toEqual({ status: 'found', cardKey: 'the', method: 'exact' });
    expect(lookup('')).toEqual({ status: 'not-found' });
  });
});

describe('SPEC-001 0.5 CARD-039 Legend by champion name', () => {
  const card = (name: string, category: string, isChampionUnit: boolean, championTag: string | null, riotName = name) => ({
    cardKey: nameKey(name),
    name,
    riotName,
    category,
    isChampionUnit,
    championTag,
  });
  const cards = [
    card("Kai'Sa, Survivor", 'unit', true, 'kaisa', "Kai'Sa"),
    card("Kai'Sa, Evolutionary", 'unit', true, 'kaisa', "Kai'Sa"),
    card('Daughter of the Void', 'legend', false, 'kaisa'),
    card('Icathian Rain', 'spell', false, 'kaisa'),
    card('Riven, Deserter', 'unit', true, 'riven', 'Riven'),
    card('The Exile', 'legend', false, 'riven'),
    card('Vi, Destructive', 'unit', true, 'vi', 'Vi'),
    card('Karma, Channeler', 'unit', true, 'vi', 'Karma'),
    card('Piltover Enforcer', 'legend', false, 'vi'),
  ];
  const lookup = nameLookup(cards.map((c) => c.cardKey), legendAliases(cards));

  it(`AC 11: "Kai'Sa, Daughter of the Void" finds the Legend; its own name still finds it exactly`, () => {
    expect(legendAliases(cards)).toContainEqual({ alias: "Kai'Sa, Daughter of the Void", cardKey: 'daughter of the void' });
    expect(lookup("Kai'Sa, Daughter of the Void")).toEqual({ status: 'found', cardKey: 'daughter of the void', method: 'legend' });
    expect(lookup('Daughter of the Void')).toEqual({ status: 'found', cardKey: 'daughter of the void', method: 'exact' });
    expect(lookup('Riven, The Exile')).toEqual({ status: 'found', cardKey: 'the exile', method: 'legend' });
  });

  it('CARD-039: only Legends get aliases, and only when every unit of the tag shares one name', () => {
    expect(lookup("Kai'Sa, Icathian Rain")).toEqual({ status: 'not-found' });
    expect(lookup('Vi, Piltover Enforcer')).toEqual({ status: 'not-found' });
    expect(lookup("Kai'Sa")).toEqual({ status: 'not-found' });
  });

  it('CARD-039: two Legends behind one alias are ambiguous; without aliases the lookup is the 0.4 one', () => {
    const l = nameLookup(['a', 'b'], [{ alias: 'Ahri, Fox', cardKey: 'a' }, { alias: 'Ahri, Fox', cardKey: 'b' }]);
    expect(l('Ahri, Fox')).toEqual({ status: 'ambiguous', cardKeys: ['a', 'b'] });
    expect(nameLookup(cards.map((c) => c.cardKey))("Kai'Sa, Daughter of the Void")).toEqual({ status: 'not-found' });
  });
});
