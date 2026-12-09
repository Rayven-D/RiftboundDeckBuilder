/**
 * H-999, SPEC-001 CARD-058 (d) / AC 20 and SPEC-014 AC 19: every slug-valued filter label is capitalised through
 * `slugDisplayName` (rarity, variant, printed type, champion tag, card tags), while option values, URL values and
 * exports keep the slugs and URL values match case-insensitively.
 */
import { SearchItem, UNKNOWN, buildGroups, emptyFilters, filterChips, filterParams, parseFilterParams, searchCards } from './card-search';
import { FixtureCard, catalogOf, fixtureCard } from './search-fixtures';

const items = (cards: readonly FixtureCard[]): SearchItem[] =>
  cards.map((c) => ({ id: c.card.cardKey, card: c.card, printings: c.printings }));

describe('CARD-058 (d) / SPEC-014 AC 19 slug-valued labels capitalised (H-999)', () => {
  const cards = [
    fixtureCard('Ash Card', { type: 'spell', category: 'spell', championTag: 'masteryi', tags: ['masteryi'] }, [
      { set: 'OGN', number: '001', rarity: 'common', variant: 'base' },
      { set: 'OGN', number: '001a', rarity: 'epic', variant: 'alt-art' },
    ]),
    fixtureCard('Void Card', { championTag: 'thevoid', tags: ['thevoid'] }, [
      { set: 'OGN', number: '002', rarity: 'showcase', variant: 'special-alt' },
    ]),
    fixtureCard('Null Card', {}, [{ set: 'OGN', number: '003', rarity: null, variant: 'base' }]),
  ];
  const inp = { host: 'collection' as const, items: items(cards), sets: catalogOf(cards).sets, banStatus: null };
  const groups = buildGroups(inp);
  const group = (id: string) => groups.find((g) => g.id === id)!;
  const labels = (id: string) => group(id).options.map((o) => o.label);
  const values = (id: string) => group(id).options.map((o) => o.value);

  it('SPEC-014 AC 19 / CARD-058 AC 20: Rarity options read Common, Epic, Showcase, Unknown; values stay the slugs', () => {
    expect(labels('rarity')).toEqual(['Common', 'Epic', 'Showcase', 'Unknown']);
    expect(values('rarity')).toEqual(['common', 'epic', 'showcase', UNKNOWN]);
  });

  it('SPEC-014 AC 19 / CARD-058 AC 20: Variant options read Base, Alt Art, Special Alt (never "Alt art")', () => {
    expect(labels('variant')).toEqual(['Base', 'Alt Art', 'Special Alt']);
    expect(values('variant')).toEqual(['base', 'alt-art', 'special-alt']);
  });

  it('SPEC-014 AC 19 / CARD-058 AC 20: printed type "spell" reads Spell; Champion tag and Card tags read Masteryi, Thevoid', () => {
    expect(labels('type')).toContain('Spell');
    expect(values('type')).toContain('spell');
    expect(labels('ctag')).toEqual(['Masteryi', 'Thevoid', 'Unknown']); // Null Card has no champion tag
    expect(labels('ctags')).toEqual(['Masteryi', 'Thevoid']);
    expect(values('ctags')).toEqual(['masteryi', 'thevoid']);
  });

  it('CARD-058 AC 20: an empty printed type is Unknown', () => {
    const c = [fixtureCard('Typed', { type: 'spell' }), fixtureCard('Untyped', { type: '' })];
    const g = buildGroups({ ...inp, items: items(c), sets: catalogOf(c).sets }).find((x) => x.id === 'type')!;
    expect(g.options.map((o) => o.label)).toEqual(['Spell', 'Unknown']);
  });

  it('SPEC-014 AC 19: a selected option\'s chip reads the same ("Epic", "Variant: Alt Art", "Champion tag: Masteryi"), with and without groups', () => {
    const f = { ...emptyFilters(), rarity: ['epic'], variant: ['alt-art'], ctag: ['masteryi'] };
    expect(filterChips(f, groups).map((c) => c.text)).toEqual(['Epic', 'Champion tag: Masteryi', 'Variant: Alt Art']);
    expect(filterChips(f, null).map((c) => c.text)).toContain('Epic');
    expect(filterChips(f, null).map((c) => c.text)).toContain('Variant: Alt Art');
  });

  it('SPEC-014 AC 19 / CARD-058 AC 20 (d3): selecting Epic writes ?rarity=epic', () => {
    expect(filterParams({ ...emptyFilters(), rarity: ['epic'] })).toEqual([['rarity', 'epic']]);
  });

  it('SPEC-014 AC 19 / CARD-058 AC 20 (d4): ?rarity=Epic and ?rarity=epic return the same printings, nothing dropped', () => {
    const run = (key: string, v: string) => {
      const parsed = parseFilterParams((k) => (k === key ? v : null), groups);
      expect(parsed.dropped).toBe(0);
      return { filters: parsed.filters, results: searchCards(inp, { ...parsed.filters, text: '' }).results };
    };
    const lower = run('rarity', 'epic');
    const upper = run('rarity', 'Epic');
    expect(upper.filters.rarity).toEqual(['epic']);
    expect(upper.results).toEqual(lower.results);
    expect(lower.results.length).toBe(1);
    expect(run('variant', 'Alt-Art').filters.variant).toEqual(['alt-art']);
    expect(run('ctag', 'MasterYi').filters.ctag).toEqual(['masteryi']);
    expect(run('ctags', 'TheVoid').filters.ctags).toEqual(['thevoid']);
    expect(run('type', 'Spell').filters.type).toEqual(['spell']);
    expect(run('cat', 'Spell').filters.cat).toEqual(['spell']);
  });
});
