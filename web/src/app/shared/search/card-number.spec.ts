import { filterByNameOrNumber, parseCardNumber, printingMatchesNumber } from './card-number';
import { CardSearchInput, SearchItem, buildGroups, catalogItems, emptyFilters, matchItems } from './card-search';
import { FixtureCard, catalogOf, fixtureCard } from './search-fixtures';
import { searchItems } from '../collection/collection-view';
import { pickSearchItems } from '../trades/trade-screen';
import { wishlistSearchItems } from '../wishlist/wishlist-page-view';
import type { CardSet } from '../../core/decks';

const SETS: CardSet[] = ['OGN', 'OGS', 'RAD', 'SFD'].map((code, i) => ({
  code,
  name: code,
  setOrder: i,
  releaseStatus: 'released' as const,
  printingCount: 1,
}));

const cards: FixtureCard[] = [
  fixtureCard('Sample Card', { domains: ['Fury'] }, [
    { set: 'RAD', number: '090/167' },
    { set: 'RAD', number: '090a/167', variant: 'alt-art' },
  ]),
  fixtureCard('Other Card', { domains: ['Mind'] }, [{ set: 'RAD', number: '091/167' }]),
  fixtureCard('Yasuo, Windrider', {}, [
    { set: 'OGN', number: '205/298' },
    { set: 'OGN', number: '205a/298' },
    { set: 'OGN', number: '310*/298', variant: 'overnumbered' },
  ]),
  fixtureCard('Fury Rune', { category: 'rune' }, [
    { set: 'RAD', number: 'R01' },
    { set: 'RAD', number: 'R01a' },
  ]),
  fixtureCard('Promo Card', {}, [{ set: 'RAD', number: 'SP2/005' }]),
  fixtureCard('Mech', { category: 'token' }, [{ set: 'SFD', number: 'T01' }]),
  fixtureCard('Rad 090', {}, [{ set: 'SFD', number: '001' }]),
];
const catalog = catalogOf(cards, SETS);
const allPrintings = Object.values(catalog.printings);
const codes = SETS.map((s) => s.code);
const nums = (q: string): string[] => {
  const n = parseCardNumber(q, codes);
  return allPrintings.filter((p) => n && printingMatchesNumber(p, n)).map((p) => `${p.setCode}-${p.collectorNumber}`).sort();
};

describe('SEARCH-015 card-number parse (AC 17 table)', () => {
  const base = ['RAD-090/167', 'RAD-090a/167'];
  it('SEARCH-015 AC 17: RAD-090 matches the base printing and every variant', () => expect(nums('RAD-090')).toEqual(base));
  it('SEARCH-015 AC 17: RAD-090a and its case, space and hyphen forms match the a printing only', () => {
    for (const q of ['RAD-090a', 'rad-090A', 'RAD 090a', 'rad090a', ' Rad - 090 A ']) expect(nums(q)).toEqual(['RAD-090a/167']);
  });
  it('SEARCH-015 AC 17: rad 090, rad090, RAD-90, RAD-0090 equal RAD-090', () => {
    for (const q of ['rad 090', 'rad090', 'RAD-90', 'RAD-0090']) expect(nums(q)).toEqual(base);
  });
  it('SEARCH-015 AC 17: a /total ending is ignored, never checked', () => {
    expect(nums('RAD-090/167')).toEqual(base);
    expect(nums('RAD-090/999')).toEqual(base);
    expect(nums('RAD-090a/167')).toEqual(['RAD-090a/167']);
  });
  it('SEARCH-015 AC 17: RAD-091 matches one number', () => expect(nums('RAD-091')).toEqual(['RAD-091/167']));
  it('SEARCH-015 AC 17: * is a suffix (OGN-310*, OGN-310*/298)', () => {
    expect(nums('OGN-310*')).toEqual(['OGN-310*/298']);
    expect(nums('OGN-310*/298')).toEqual(['OGN-310*/298']);
  });
  it('SEARCH-015 AC 17: OGS-205a style: set prefix longest first, OGN-205 shows base and variant', () => {
    expect(nums('OGN-205')).toEqual(['OGN-205/298', 'OGN-205a/298']);
    expect(nums('OGN-205a')).toEqual(['OGN-205a/298']);
    expect(parseCardNumber('OGS-205a/298', codes)).toMatchObject({ setCode: 'OGS', number: 205, suffix: 'A' });
    expect(parseCardNumber('OGS-205', ['OG', 'OGS'])?.setCode).toBe('OGS');
  });
  it('SEARCH-015 AC 17: runes RAD-R01 (both) and RAD-R01a (variant)', () => {
    expect(nums('RAD-R01')).toEqual(['RAD-R01', 'RAD-R01a']);
    expect(nums('RAD-R01a')).toEqual(['RAD-R01a']);
  });
  it('SEARCH-015 AC 17: block form RAD-SP2/005 and RAD-SP2 match RAD-SP2/005', () => {
    expect(nums('RAD-SP2/005')).toEqual(['RAD-SP2/005']);
    expect(nums('RAD-SP2')).toEqual(['RAD-SP2/005']);
  });
  it('SEARCH-015 AC 17: SFD-T01 matches the token printing', () => expect(nums('SFD-T01')).toEqual(['SFD-T01']));
  it('SEARCH-015 AC 17: no set means no number query (090, 310*/298, SP2/005, R01)', () => {
    for (const q of ['090', '310*/298', 'SP2/005', 'R01', '', '   ']) expect(parseCardNumber(q, codes)).toBeNull();
  });
  it('SEARCH-015 AC 17: unknown set or number finds nothing by number', () => {
    expect(parseCardNumber('ZZZ-090', codes)).toBeNull();
    expect(nums('RAD-999')).toEqual([]);
    expect(parseCardNumber('RAD-', codes)).toBeNull();
    expect(parseCardNumber('RAD-NAME', codes)).toBeNull(); // form d never makes a number query
  });
});

const view = (items: SearchItem[], host: CardSearchInput['host'] = 'deck-editor'): CardSearchInput => ({ host, items, sets: SETS, banStatus: null });
const find = (input: CardSearchInput, text: string, f = emptyFilters()): string[] =>
  matchItems(input, buildGroups(input), { ...f, text }).map((id) => input.items.find((i) => i.id === id)!.card.name);
const P = (id: string) => catalog.printings[Object.keys(catalog.printings).find((k) => k.endsWith(`:${id}`))!];

describe('SEARCH-015 hosts', () => {
  it('SEARCH-015 AC 17d: deck editor shows the card once, and leaves out tokens (SEARCH-037)', () => {
    const input = view(catalogItems(catalog, 'deck-editor'));
    expect(find(input, 'RAD-090a')).toEqual(['Sample Card']);
    expect(find(input, 'RAD-090')).toEqual(['Sample Card']);
    expect(find(input, 'SFD-T01')).toEqual([]);
  });
  it('SEARCH-015 AC 17d: Wishlist add mode finds the card and the token', () => {
    const input = view(catalogItems(catalog, 'wishlist'), 'wishlist');
    expect(find(input, 'RAD-090a')).toEqual(['Sample Card']);
    expect(find(input, 'SFD-T01')).toEqual(['Mech']);
  });
  it('SEARCH-015 AC 17a, 17d: Collection matches an entry by its own printing only', () => {
    const tile = (p: ReturnType<typeof P>, n: number) => ({ entryId: `p:${p.printingId}`, kind: 'printing', cardKey: p.cardKey, printingId: p.printingId, order: n });
    const base = P('RAD-090/167');
    const alt = P('RAD-090a/167');
    const v = { tiles: [tile(base, 0), tile(alt, 1)], cards: new Map([[base.cardKey, { card: catalog.cards[base.cardKey] }]]) } as never;
    const input = view(searchItems(v, catalog.printings), 'collection');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'RAD-090a' })).toEqual([`p:${alt.printingId}`]);
    expect(matchItems(input, [], { ...emptyFilters(), text: 'RAD-090' })).toHaveLength(2);
    const onlyAlt = view(searchItems({ ...(v as object), tiles: [tile(alt, 1)] } as never, catalog.printings), 'collection');
    expect(matchItems(onlyAlt, [], { ...emptyFilters(), text: 'RAD-090' })).toEqual([`p:${alt.printingId}`]); // 17a
  });
  it('SEARCH-015 AC 17d: trade pickers show the matching printing; an unresolved row matches by name only', () => {
    const rows = [
      { cardKey: P('RAD-090/167').cardKey, copyKey: P('RAD-090/167').printingId, name: 'Sample Card' },
      { cardKey: P('RAD-090/167').cardKey, copyKey: P('RAD-090a/167').printingId, name: 'Sample Card' },
      { cardKey: 'ghost', copyKey: 'u', name: 'Ghost' },
    ];
    const input = view(pickSearchItems(rows, catalog), 'trade');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'rad 090a' })).toEqual([`${rows[1].cardKey}|${rows[1].copyKey}`]);
    expect(matchItems(input, [], { ...emptyFilters(), text: 'SFD-T01' })).toEqual([]);
  });
  it('SEARCH-015 AC 17d: Wishlist page matches a specific entry by its printing and an Any entry by every printing', () => {
    const key = P('RAD-090/167').cardKey;
    const views = [
      { entry: { id: 'w1', cardKey: key, anyPrinting: false, printingId: P('RAD-090/167').printingId } },
      { entry: { id: 'w2', cardKey: key, anyPrinting: true, printingId: null } },
    ] as never;
    const input = view(wishlistSearchItems(views, catalog), 'wishlist');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'RAD-090a' })).toEqual(['w2']);
    expect(matchItems(input, [], { ...emptyFilters(), text: 'RAD-090' })).toEqual(['w1', 'w2']);
  });
});

describe('SEARCH-015 union and filters', () => {
  it('SEARCH-015 AC 17b: a number match OR a name match (typed "rad 090"; CARD-038 drops the hyphen of "rad-090", see report)', () => {
    const input = view(catalogItems(catalog, 'wishlist'), 'wishlist');
    expect(find(input, 'rad 090').sort()).toEqual(['Rad 090', 'Sample Card']);
  });
  it('SEARCH-015 AC 17c: a number match still has to pass the filters', () => {
    const input = view(catalogItems(catalog, 'wishlist'), 'wishlist');
    const fury = { ...emptyFilters(), domain: { mode: 'any' as const, values: ['Fury'] } };
    const mind = { ...emptyFilters(), domain: { mode: 'any' as const, values: ['Mind'] } };
    expect(find(input, 'RAD-090', fury)).toEqual(['Sample Card']);
    expect(find(input, 'RAD-090', mind)).toEqual([]);
  });
  it('SEARCH-015 AC 17e: the query adds no filter, so no chip, group or URL key is involved', () => {
    const f = emptyFilters();
    expect(Object.keys(f)).not.toContain('number');
  });
});

describe('SEARCH-015 friend collection filter', () => {
  const tiles = [P('RAD-090/167'), P('RAD-090a/167'), P('RAD-091/167')].map((p) => ({ name: catalog.cards[p.cardKey].name, printingId: p.printingId }));
  const fold = (s: string) => s.toLocaleLowerCase('en');
  const run = (q: string) =>
    filterByNameOrNumber(tiles, q, codes, (t) => t.name, (t) => catalog.printings[t.printingId], fold).map((t) => catalog.printings[t.printingId].collectorNumber);
  it('SEARCH-015 AC 17d: friend collection RAD-090 finds the base and the a variant', () => expect(run('RAD-090')).toEqual(['090/167', '090a/167']));
  it('SEARCH-015 AC 17d: friend collection "rad 090a" finds only the variant', () => expect(run('rad 090a')).toEqual(['090a/167']));
  it('SEARCH-015 AC 17d: friend collection keeps the name search and an empty query', () => {
    expect(run('other')).toEqual(['091/167']);
    expect(run('')).toHaveLength(3);
  });
});
