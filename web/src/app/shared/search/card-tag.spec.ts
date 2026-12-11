import { tagKey, tagMatcher } from './card-tag';
import { filterByNameOrNumber } from './card-number';
import {
  CardFilters,
  CardSearchInput,
  FILTER_PARAM_KEYS,
  GROUP_LABEL,
  HOST_GROUPS,
  SearchItem,
  buildGroups,
  catalogItems,
  emptyFilters,
  filterChips,
  filterParams,
  matchItems,
  parseFilterParams,
} from './card-search';
import { FixtureCard, catalogOf, fixtureCard } from './search-fixtures';
import { queryUnresolved, searchItems } from '../collection/collection-view';
import { pickSearchItems } from '../trades/trade-screen';
import { wishlistSearchItems } from '../wishlist/wishlist-page-view';
import type { CardSet, PlayableCard } from '../../core/decks';

/** AC 20 catalog: the snapshot's names and tags (data/cards.json, 2026-12-09), plus fixture cards for the edge cases. */
const SETS: CardSet[] = ['OGN', 'RAD', 'SFD'].map((code, i) => ({ code, name: code, setOrder: i, releaseStatus: 'released' as const, printingCount: 1 }));
const champ = (tag: string) => ({ category: 'champion' as const, isChampionUnit: true, championTag: tag });
const cards: FixtureCard[] = [
  fixtureCard('Nine-Tailed Fox', { category: 'legend', type: 'Legend', tags: ['ahri', 'ionia'], championTag: 'ahri' }, [
    { set: 'OGN', number: '259/298' },
    { set: 'OGN', number: '259*/298', variant: 'overnumbered' },
  ]),
  fixtureCard('Ahri, Alluring', { ...champ('ahri'), tags: ['ahri', 'ionia'] }, [{ set: 'OGN', number: '066/298' }]),
  fixtureCard('Ahri, Confident', { ...champ('ahri'), tags: ['ahri', 'ionia'] }, [{ set: 'SFD', number: '040/221' }]),
  fixtureCard('Ahri, Inquisitive', { ...champ('ahri'), tags: ['ahri', 'ionia'] }, [{ set: 'OGN', number: '117/298' }]),
  fixtureCard('Fox-Fire', { category: 'spell', type: 'Spell', tags: ['ahri'], championTag: 'ahri' }, [{ set: 'OGN', number: '120/298' }]),
  fixtureCard('Pride of Nazumah', { category: 'legend', type: 'Legend', tags: ['ksante'], championTag: 'ksante' }, [{ set: 'SFD', number: '245/221' }]),
  fixtureCard("K'Sante, Courageous", { ...champ('ksante'), tags: ['shurima', 'ksante'] }, [{ set: 'SFD', number: '100/221' }]),
  fixtureCard("K'Sante, Dauntless", { ...champ('ksante'), tags: ['shurima', 'ksante'] }, [{ set: 'SFD', number: '101/221' }]),
  fixtureCard('Ntofo Strikes', { category: 'spell', type: 'Spell', tags: ['ksante'], championTag: 'ksante' }, [{ set: 'SFD', number: '102/221' }]),
  fixtureCard('Dr. Mundo, Expert', { ...champ('dr.mundo'), tags: ['dr.mundo', 'zaun'] }, [{ set: 'SFD', number: '050/221' }]),
  fixtureCard('Jarvan IV, Royal Heir', { ...champ('jarvaniv'), tags: ['demacia', 'jarvaniv'] }, [{ set: 'OGN', number: '200/298' }]),
  fixtureCard('Master Yi, Honed', { ...champ('masteryi'), tags: ['masteryi', 'ionia'] }, [{ set: 'OGN', number: '201/298' }]),
  fixtureCard('Ionian Monk', { tags: ['ionia'] }, [{ set: 'OGN', number: '202/298' }]),
  fixtureCard('Void Seeker', { tags: ['thevoid'] }, [{ set: 'OGN', number: '203/298' }]),
  fixtureCard('Null Tag Card', { tags: null as unknown as string[] }, [{ set: 'OGN', number: '204/298' }]),
  fixtureCard('Empty Tag Card', { tags: [] }, [{ set: 'OGN', number: '205/298' }]),
  fixtureCard('Sample Card', { tags: ['sample'], text: 'Deal 2 to an Ahri.' }, [{ set: 'RAD', number: '090/167' }]),
];
// A card with the `tags` field missing altogether (SEARCH-016 (g)).
const missing = fixtureCard('Missing Tag Card', {}, [{ set: 'OGN', number: '206/298' }]);
delete (missing.card as Partial<PlayableCard>).tags;
cards.push(missing);

const catalog = catalogOf(cards, SETS);
const byName = (n: string) => cards.find((c) => c.card.name === n)!;
const AHRI = ['Nine-Tailed Fox', 'Ahri, Alluring', 'Ahri, Confident', 'Ahri, Inquisitive', 'Fox-Fire'];
const KSANTE = ['Pride of Nazumah', "K'Sante, Courageous", "K'Sante, Dauntless", 'Ntofo Strikes'];
const IONIA = ['Nine-Tailed Fox', 'Ahri, Alluring', 'Ahri, Confident', 'Ahri, Inquisitive', 'Master Yi, Honed', 'Ionian Monk'];

const view = (items: SearchItem[], host: CardSearchInput['host']): CardSearchInput => ({ host, items, sets: SETS, banStatus: null });
const names = (input: CardSearchInput, text: string, f: CardFilters = emptyFilters()): string[] =>
  matchItems(input, buildGroups(input), { ...f, text }).map((id) => input.items.find((i) => i.id === id)!.card.name);
/** Cards found by tag only (SEARCH-016 (c), (d)), whatever the name match says. */
const byTag = (q: string): string[] => {
  const m = tagMatcher(q);
  return m ? cards.filter((c) => m(c.card)).map((c) => c.card.name) : [];
};
const editor = () => view(catalogItems(catalog, 'deck-editor'), 'deck-editor');

describe('SEARCH-016 card-tag key and match (AC 20 table)', () => {
  it('SEARCH-016 AC 20: the tag key is NFKC, lower-case, letters and digits only', () => {
    expect(tagKey("K'Sante")).toBe('ksante');
    expect(tagKey('K’Sante')).toBe('ksante');
    expect(tagKey('Dr. Mundo')).toBe('drmundo');
    expect(tagKey('dr.mundo')).toBe('drmundo');
    expect(tagKey('Jarvan IV')).toBe('jarvaniv');
    expect(tagKey('ＡＨＲＩ')).toBe('ahri'); // full-width letters fold under NFKC
    expect(tagKey(" . ' - ")).toBe('');
  });
  it('SEARCH-016 AC 20: "ahri" finds Nine-Tailed Fox, the three Ahri units and Fox-Fire', () => expect(byTag('ahri')).toEqual(AHRI));
  it('SEARCH-016 AC 20: "ksante" and "KSANTE" find Pride of Nazumah, the two K\'Sante units and Ntofo Strikes', () => {
    expect(byTag('ksante')).toEqual(KSANTE);
    expect(byTag('KSANTE')).toEqual(KSANTE);
  });
  it("SEARCH-016 AC 20: K'Sante, K’Sante, k sante, k-sante equal ksante", () => {
    for (const q of ["K'Sante", 'K’Sante', 'k sante', 'k-sante']) expect(byTag(q), q).toEqual(KSANTE);
  });
  it('SEARCH-016 AC 20: Dr. Mundo, dr mundo, dr-mundo, drmundo find the dr.mundo card', () => {
    for (const q of ['Dr. Mundo', 'dr mundo', 'dr-mundo', 'drmundo']) expect(byTag(q), q).toEqual(['Dr. Mundo, Expert']);
  });
  it('SEARCH-016 AC 20: Jarvan IV and jarvan-iv find the jarvaniv card; Master Yi finds the masteryi card', () => {
    expect(byTag('Jarvan IV')).toEqual(['Jarvan IV, Royal Heir']);
    expect(byTag('jarvan-iv')).toEqual(['Jarvan IV, Royal Heir']);
    expect(byTag('Master Yi')).toEqual(['Master Yi, Honed']);
  });
  it('SEARCH-016 AC 20: "ionia" finds every ionia card (region tags are intended)', () => expect(byTag('ionia')).toEqual(IONIA));
  it('SEARCH-016 AC 20: ahr, a, io, the find nothing by tag (whole tag, no prefix)', () => {
    for (const q of ['ahr', 'a', 'io', 'the', 'thev', 'ksant']) expect(byTag(q), q).toEqual([]);
  });
  it("SEARCH-016 AC 20: 'ahri ally', '.', and spaces find nothing by tag (one key; an empty key matches no tag)", () => {
    expect(byTag('ahri ally')).toEqual([]);
    expect(tagMatcher('.')).toBeNull();
    expect(tagMatcher('   ')).toBeNull();
  });
  it('SEARCH-016 (b): championTag counts as a tag', () => {
    const c = fixtureCard('Only Champion Tag', { tags: [], championTag: 'kennen' }).card;
    expect(tagMatcher('Kennen')!(c)).toBe(true);
  });
});

describe('SEARCH-016 hosts (AC 20a, 20b)', () => {
  it('SEARCH-016 AC 20a: deck editor "ahri" lists the five cards once each, and the count counts them', () => {
    const input = editor();
    const found = names(input, 'ahri');
    expect([...found].sort()).toEqual([...AHRI].sort());
    expect(new Set(found).size).toBe(found.length); // the Ahri units match by name and by tag, shown once
    expect(found.length).toBe(5);
  });
  it('SEARCH-016 AC 20a: deck editor "ksante" lists the Legend, both units and the spell', () => {
    expect(names(editor(), 'ksante').sort()).toEqual([...KSANTE].sort());
    expect(names(editor(), "K'Sante").sort()).toEqual([...KSANTE].sort());
  });

  const fox = byName('Nine-Tailed Fox');
  const foxFire = byName('Fox-Fire');
  const monk = byName('Ionian Monk');
  const tile = (p: { printingId: string; cardKey: string }, n: number) => ({ entryId: `p:${p.printingId}`, kind: 'printing', cardKey: p.cardKey, printingId: p.printingId, order: n });
  // The user owns Nine-Tailed Fox as two printings, Fox-Fire as one, and Ionian Monk (no ahri tag); no Ahri unit.
  const owned = [tile(fox.printings[0], 0), tile(fox.printings[1], 1), tile(foxFire.printings[0], 2), tile(monk.printings[0], 3)];
  const collectionView = {
    tiles: owned,
    cards: new Map([fox, foxFire, monk].map((c) => [c.card.cardKey, { card: c.card }])),
  } as never;

  it('SEARCH-016 AC 20b: Collection "ahri" shows exactly the three owned entries; an unowned Ahri unit does not show', () => {
    const input = view(searchItems(collectionView, catalog.printings), 'collection');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'ahri' })).toEqual(owned.slice(0, 3).map((t) => t.entryId));
  });
  it('SEARCH-016 AC 20b: an unresolved Collection record named Zzz matches only by name', () => {
    const zzz = [{ cardKey: 'zzz' }] as never;
    expect(queryUnresolved(zzz, 'ahri')).toEqual([]);
    expect(queryUnresolved(zzz, 'zzz')).toHaveLength(1);
  });
  it('SEARCH-016 AC 20b: Wishlist page "ahri" shows the entries of the tagged cards, any printing or a specific one', () => {
    const views = [
      { entry: { id: 'w1', cardKey: fox.card.cardKey, anyPrinting: false, printingId: fox.printings[1].printingId } },
      { entry: { id: 'w2', cardKey: foxFire.card.cardKey, anyPrinting: true, printingId: null } },
      { entry: { id: 'w3', cardKey: monk.card.cardKey, anyPrinting: true, printingId: null } },
    ] as never;
    const input = view(wishlistSearchItems(views, catalog), 'wishlist');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'ahri' })).toEqual(['w1', 'w2']);
  });
  it('SEARCH-016 AC 20b: Wishlist Add cards dialog "ahri" shows all five cards', () => {
    expect(names(view(catalogItems(catalog, 'wishlist'), 'wishlist'), 'ahri').sort()).toEqual([...AHRI].sort());
  });
  it('SEARCH-016 AC 20b: Sending and Receiving trade pickers show one result per listed printing of the five', () => {
    const rows = [fox.printings[0], fox.printings[1], foxFire.printings[0], monk.printings[0], byName('Ahri, Alluring').printings[0]].map((p) => ({
      cardKey: p.cardKey,
      copyKey: p.printingId,
      name: catalog.cards[p.cardKey].name,
    }));
    rows.push({ cardKey: 'zzz', copyKey: 'u', name: 'Zzz' }); // an unresolved row: name only
    const input = view(pickSearchItems(rows, catalog), 'trade');
    const ids = (text: string) => matchItems(input, buildGroups(input), { ...emptyFilters(), text });
    expect(ids('ahri')).toEqual([0, 1, 2, 4].map((i) => `${rows[i].cardKey}|${rows[i].copyKey}`));
    expect(ids('zzz')).toEqual(['zzz|u']);
  });
  it("SEARCH-016 AC 20b: the friend collection's Search finds the friend's printings of the tagged cards", () => {
    const tiles = [fox.printings[0], fox.printings[1], foxFire.printings[0], monk.printings[0]].map((p) => ({ cardKey: p.cardKey, name: catalog.cards[p.cardKey].name, printingId: p.printingId }));
    tiles.push({ cardKey: 'zzz', name: 'Zzz', printingId: '' }); // not in the card data: name only
    const fold = (s: string) => s.toLocaleLowerCase('en');
    const run = (q: string) =>
      filterByNameOrNumber(tiles, q, SETS.map((s) => s.code), (t) => t.name, (t) => catalog.printings[t.printingId], fold, (t) => catalog.cards[t.cardKey]).map((t) => t.name);
    expect(run('ahri')).toEqual(['Nine-Tailed Fox', 'Nine-Tailed Fox', 'Fox-Fire']);
    expect(run('Ahri')).toEqual(['Nine-Tailed Fox', 'Nine-Tailed Fox', 'Fox-Fire']);
    expect(run('ahr')).toEqual([]); // no prefix tag match; no Ahri unit owned
    expect(run('zzz')).toEqual(['Zzz']);
    expect(run('')).toHaveLength(5);
  });
});

describe('SEARCH-016 filters, union, user tags, order, robustness (AC 20c to 20h)', () => {
  const wish = () => view(catalogItems(catalog, 'wishlist'), 'wishlist');
  it('SEARCH-016 AC 20c: "ahri" with Type = Spell shows only Fox-Fire; with Type = Legend only Nine-Tailed Fox', () => {
    expect(names(editor(), 'ahri', { ...emptyFilters(), cat: ['spell'] })).toEqual(['Fox-Fire']);
    expect(names(editor(), 'ahri', { ...emptyFilters(), cat: ['legend'] })).toEqual(['Nine-Tailed Fox']);
  });
  it('SEARCH-016 AC 20d: "ahr" shows the three Ahri units by name, not Nine-Tailed Fox or Fox-Fire; "ahri" shows all five', () => {
    expect(names(editor(), 'ahr')).toEqual(['Ahri, Alluring', 'Ahri, Confident', 'Ahri, Inquisitive']);
    expect(names(editor(), 'ahri').sort()).toEqual([...AHRI].sort());
  });
  it('SEARCH-016 AC 20d: "io" and "the" do not pull in the tags that start with them (ionia, thevoid)', () => {
    expect(names(editor(), 'io')).toEqual(['Ionian Monk']); // by name only; Master Yi and Nine-Tailed Fox carry `ionia`
    expect(names(editor(), 'the')).not.toContain('Void Seeker');
    expect(names(editor(), 'thevoid')).toEqual(['Void Seeker']);
  });
  it("SEARCH-016 AC 20e: the user's own printing tag `ahri` on an unrelated card is not searched", () => {
    const monk = byName('Ionian Monk');
    const p = monk.printings[0];
    // The Collection base set carries no user tags into the text match; the entry's card has no Riot `ahri` tag.
    const v = { tiles: [{ entryId: `p:${p.printingId}`, kind: 'printing', cardKey: p.cardKey, printingId: p.printingId, order: 0, tags: ['ahri'] }], cards: new Map([[p.cardKey, { card: monk.card }]]) } as never;
    const input = view(searchItems(v, catalog.printings), 'collection');
    expect(matchItems(input, [], { ...emptyFilters(), text: 'ahri' })).toEqual([]);
  });
  it('SEARCH-016 AC 20f: results keep the base-set order (tag matches are not moved), and no filter key is added', () => {
    const items = catalogItems(catalog, 'deck-editor').reverse();
    const input = view(items, 'deck-editor');
    const order = items.map((i) => i.card.name).filter((n) => AHRI.includes(n));
    expect(names(input, 'ahri')).toEqual(order);
    // SEARCH-017: no Riot tag filter key; the only tag key is the user's own (SEARCH-036, H-1027).
    expect(Object.keys(emptyFilters()).filter((k) => /tag/i.test(k))).toEqual(['tag']);
  });
  it('SEARCH-016 AC 20g: tags null, [] or missing have no tag match and nothing throws; a number query still matches by number', () => {
    const odd = ['Null Tag Card', 'Empty Tag Card', 'Missing Tag Card'];
    for (const q of ['ahri', 'null', 'tag', 'RAD-090', "K'Sante", '...']) {
      expect(() => names(wish(), q), q).not.toThrow();
    }
    expect(names(wish(), 'ahri').filter((n) => odd.includes(n))).toEqual([]);
    expect(tagMatcher('ahri')!(null)).toBe(false);
    expect(tagMatcher('ahri')!({ tags: null, championTag: null })).toBe(false);
    expect(names(wish(), 'RAD-090')).toEqual(['Sample Card']);
  });
  it('SEARCH-016 AC 20h: with Include rules text off "ahri" finds the tagged cards; on, the rules-text match is added', () => {
    expect(names(wish(), 'ahri').sort()).toEqual([...AHRI].sort());
    expect(names(wish(), 'ahri', { ...emptyFilters(), includeRulesText: true }).sort()).toEqual([...AHRI, 'Sample Card'].sort());
  });
});

describe('SEARCH-017 Riot tags are not filters; "master yi" finds masteryi (AC 21, H-1020)', () => {
  const yi = byName('Master Yi, Honed');
  const MASTER_YI = ['master yi', 'Master-Yi', 'MASTERYI'];

  it('SEARCH-017 AC 21a: no host lists a Champion tag or Card tags group, label or chip', () => {
    for (const host of Object.keys(HOST_GROUPS) as (keyof typeof HOST_GROUPS)[]) {
      expect(HOST_GROUPS[host] as readonly string[], host).not.toContain('ctag');
      expect(HOST_GROUPS[host] as readonly string[], host).not.toContain('ctags');
      const input = view(host === 'trade' ? catalogItems(catalog, 'wishlist') : catalogItems(catalog, host), host);
      const labels = buildGroups(input).map((g) => g.label);
      expect(labels, host).not.toContain('Champion tag');
      expect(labels, host).not.toContain('Card tags');
    }
    expect(Object.values(GROUP_LABEL)).not.toContain('Champion tag');
    expect(Object.values(GROUP_LABEL)).not.toContain('Card tags');
    expect(filterChips(emptyFilters(), null)).toEqual([]);
  });

  it('SEARCH-017 AC 21b: "master yi" is one tag key (masteryi), never split into tokens for the tag match', () => {
    for (const q of MASTER_YI) expect(tagKey(q), q).toBe('masteryi');
    for (const q of MASTER_YI) expect(byTag(q), q).toEqual(['Master Yi, Honed']);
    expect(byTag('yi master')).toEqual([]);
    expect(byTag('master')).toEqual([]);
  });

  it('SEARCH-017 AC 21b: deck editor "master yi" finds the masteryi card', () => {
    for (const q of MASTER_YI) expect(names(editor(), q), q).toEqual(['Master Yi, Honed']);
  });

  it('SEARCH-017 AC 21b: Collection "master yi" finds the owned masteryi entry', () => {
    const p = yi.printings[0];
    const v = {
      tiles: [{ entryId: `p:${p.printingId}`, kind: 'printing', cardKey: p.cardKey, printingId: p.printingId, order: 0 }],
      cards: new Map([[yi.card.cardKey, { card: yi.card }]]),
    } as never;
    const input = view(searchItems(v, catalog.printings), 'collection');
    for (const q of MASTER_YI) expect(matchItems(input, [], { ...emptyFilters(), text: q }), q).toEqual([`p:${p.printingId}`]);
  });

  it('SEARCH-017 AC 21b: Wishlist page and Wishlist Add cards "master yi" find the masteryi card', () => {
    const views = [
      { entry: { id: 'w1', cardKey: yi.card.cardKey, anyPrinting: true, printingId: null } },
      { entry: { id: 'w2', cardKey: byName('Ionian Monk').card.cardKey, anyPrinting: true, printingId: null } },
    ] as never;
    const page = view(wishlistSearchItems(views, catalog), 'wishlist');
    for (const q of MASTER_YI) expect(matchItems(page, [], { ...emptyFilters(), text: q }), q).toEqual(['w1']);
    for (const q of MASTER_YI) expect(names(view(catalogItems(catalog, 'wishlist'), 'wishlist'), q), q).toEqual(['Master Yi, Honed']);
  });

  it('SEARCH-017 AC 21b: Sending and Receiving trade pickers "master yi" find the masteryi printing', () => {
    const rows = [yi.printings[0], byName('Ionian Monk').printings[0]].map((p) => ({ cardKey: p.cardKey, copyKey: p.printingId, name: catalog.cards[p.cardKey].name }));
    const input = view(pickSearchItems(rows, catalog), 'trade');
    for (const q of MASTER_YI) {
      expect(matchItems(input, buildGroups(input), { ...emptyFilters(), text: q }), q).toEqual([`${rows[0].cardKey}|${rows[0].copyKey}`]);
    }
  });

  it("SEARCH-017 AC 21b: the friend collection's Search \"master yi\" finds the masteryi printing", () => {
    const tiles = [yi.printings[0], byName('Ionian Monk').printings[0]].map((p) => ({ cardKey: p.cardKey, name: catalog.cards[p.cardKey].name, printingId: p.printingId }));
    const fold = (s: string) => s.toLocaleLowerCase('en');
    for (const q of MASTER_YI) {
      const found = filterByNameOrNumber(tiles, q, SETS.map((s) => s.code), (t) => t.name, (t) => catalog.printings[t.printingId], fold, (t) => catalog.cards[t.cardKey]);
      expect(found.map((t) => t.name), q).toEqual(['Master Yi, Honed']);
    }
  });

  it('SEARCH-017 AC 21d: an old link with ctag= or ctags= is ignored silently (no filter, no notice) and cleared from the URL', () => {
    const groups = buildGroups(view(catalogItems(catalog, 'wishlist'), 'wishlist'));
    for (const [key, value] of [['ctag', 'masteryi'], ['ctags', 'thevoid'], ['ctag', 'MasterYi,ahri']]) {
      const parsed = parseFilterParams((k) => (k === key ? value : null), groups);
      expect(parsed.filters, key).toEqual(emptyFilters());
      expect(parsed.dropped, key).toBe(0);
    }
    // Still recognised as filter keys (so the page treats the link as carrying filters and drops them from the URL)…
    expect(FILTER_PARAM_KEYS).toContain('ctag');
    expect(FILTER_PARAM_KEYS).toContain('ctags');
    // …but never written back.
    expect(filterParams(emptyFilters())).toEqual([]);
    const withRarity = parseFilterParams((k) => ({ ctag: 'masteryi', rarity: 'common' })[k] ?? null, groups);
    expect(filterParams(withRarity.filters).map(([k]) => k)).not.toContain('ctag');
  });

  it('SEARCH-017 AC 21e: championTag stays on the card data', () => {
    expect(yi.card.championTag).toBe('masteryi');
  });
});
