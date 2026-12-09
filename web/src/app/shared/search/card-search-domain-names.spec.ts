/**
 * H-980, SPEC-001 CARD-058 (a): the Domain filter shows capitalised names while the values (and URLs) keep the stored
 * lower-case slugs, and a URL value matches case-insensitively. Kept in its own file so the SEARCH-056 restyle of the
 * Domain filter (another branch) merges cleanly.
 */
import { SearchItem, buildGroups, emptyFilters, filterChips, parseFilterParams, searchCards } from './card-search';
import { FixtureCard, catalogOf, fixtureCard } from './search-fixtures';

const items = (cards: readonly FixtureCard[]): SearchItem[] => cards.map((c) => ({ id: c.card.cardKey, card: c.card, printings: c.printings }));

describe('CARD-058 (a) domain display names in the Domain filter (H-980)', () => {
  const cards = [fixtureCard('A', { domains: ['fury'] }), fixtureCard('B', { domains: ['fury', 'calm'] }), fixtureCard('C', { domains: ['mind'] })];
  const inp = { host: 'deck-editor' as const, items: items(cards), sets: catalogOf(cards).sets, banStatus: null };
  const groups = buildGroups(inp);
  const domain = groups.find((g) => g.id === 'domain')!;

  it('CARD-058 (a): the options read Calm, Fury, Mind; their values stay calm, fury, mind', () => {
    expect(domain.options.map((o) => o.label)).toEqual(['Calm', 'Fury', 'Mind']);
    expect(domain.options.map((o) => o.value)).toEqual(['calm', 'fury', 'mind']);
  });

  it('CARD-058 (a): the chips are capitalised, in Any of and in Fits mode', () => {
    const any = { ...emptyFilters(), domain: { values: ['fury', 'calm'], mode: 'any' as const } };
    expect(filterChips(any, groups).map((c) => c.text)).toEqual(['Calm', 'Fury']);
    expect(filterChips(any, null).map((c) => c.text)).toEqual(['Fury', 'Calm']);
    const fits = { ...emptyFilters(), domain: { values: ['fury', 'calm'], mode: 'fits' as const } };
    expect(filterChips(fits, groups).map((c) => c.text)).toEqual(['Fits: Fury, Calm']);
  });

  it('CARD-058 / AC 19: ?domain=fury and ?domain=Fury return the same cards', () => {
    const run = (v: string) => {
      const parsed = parseFilterParams((k) => (k === 'domain' ? v : null), groups);
      expect(parsed.dropped).toBe(0);
      expect(parsed.filters.domain.values).toEqual(['fury']);
      return searchCards(inp, { ...parsed.filters, text: '' }).results;
    };
    expect(run('Fury')).toEqual(run('fury'));
    expect(run('FURY')).toEqual(['a', 'b'].map((n) => cards.find((c) => c.card.name === n.toUpperCase())!.card.cardKey));
  });
});
