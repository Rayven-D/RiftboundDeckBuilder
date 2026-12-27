import {
  CardFilters,
  CardSearchInput,
  FilterGroup,
  HOST_GROUPS,
  SearchItem,
  buildGroups,
  cardCountLine,
  catalogItems,
  emptyFilters,
  filterChips,
  filterParams,
  filterRecord,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  parseFilterParams,
  printingItems,
  pruneFilters,
  removeChip,
  searchCards,
  setDomainMode,
  showButtonText,
  toggleValue,
  urlValue,
} from './card-search';
import { buttonCount, searchButtons } from './search-sections';
import { FixtureCard, catalogOf, fixtureCard } from './search-fixtures';
import { TestBed } from '@angular/core/testing';
import { EMPTY } from 'rxjs';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { CardSearchBar } from './card-search-bar';
import { CardFiltersSheet } from './card-filters-sheet';
import { domainSwatchColor } from './domain-swatch';
import { RIOT_SYMBOLS } from '../card-text/card-symbols';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

const cardItems = (cards: readonly FixtureCard[]): SearchItem[] =>
  cards.map((c) => ({ id: c.card.cardKey, card: c.card, printings: c.printings }));

function input(cards: readonly FixtureCard[], extra: Partial<CardSearchInput> = {}): CardSearchInput {
  return { host: 'deck-editor', items: cardItems(cards), sets: catalogOf(cards).sets, banStatus: null, ...extra };
}

/** Runs a query and returns the matching card names. */
function names(inp: CardSearchInput, f: Partial<CardFilters> = {}, text = ''): string[] {
  const r = searchCards(inp, { ...emptyFilters(), ...f, text });
  const byId = new Map(inp.items.map((i) => [i.id, i.card.name]));
  return r.results.map((id) => byId.get(id)!);
}

const group = (groups: readonly FilterGroup[], id: string) => groups.find((g) => g.id === id);
const values = (g: FilterGroup | undefined) => g?.options.map((o) => o.value);

describe('SPEC-014 card search model (H-710)', () => {
  it('SPEC-014 AC 1 / SEARCH-010: name search is CARD-038 (token order free, optional "the", empty = everything)', () => {
    const inp = input([fixtureCard('The Dreaming Tree'), fixtureCard('Lightning Rush'), fixtureCard('Gust')]);
    expect(names(inp, {}, 'dreaming')).toContain('The Dreaming Tree');
    expect(names(inp, {}, 'the')).toContain('The Dreaming Tree');
    expect(names(inp, {}, 'rush light')).toEqual(['Lightning Rush']);
    expect(names(inp, {}, '')).toHaveLength(3);
    // CARD-038: a query with a leading article also finds a card named without it.
    const bare = input([fixtureCard('Dreaming Tree')]);
    expect(names(bare, {}, 'the dreaming tree')).toEqual(['Dreaming Tree']);
  });

  it("AC11 CARD-038 / SEARCH-010 H-1412: a Legend matches on its name or its friendlyName (evelynn agony, agony, master yi)", () => {
    const legend = (name: string, friendlyName: string) => fixtureCard(name, { category: 'legend', friendlyName });
    const inp = input([
      legend("Agony's Embrace", "Evelynn, Agony's Embrace"),
      legend('Wuju Bladesman', 'Master Yi, Wuju Bladesman'),
      legend('Wuju Master', 'Master Yi, Wuju Master'),
      fixtureCard('Evelynn, Siren', { isChampionUnit: true }),
      fixtureCard('Gust'),
    ]);
    expect(names(inp, {}, 'evelynn agony')).toEqual(["Agony's Embrace"]);
    expect(names(inp, {}, 'agony')).toEqual(["Agony's Embrace"]);
    expect(names(inp, {}, "Evelynn, Agony's Embrace")).toEqual(["Agony's Embrace"]);
    expect(names(inp, {}, 'master yi').sort()).toEqual(['Wuju Bladesman', 'Wuju Master']);
    expect(names(inp, {}, 'evelynn').sort()).toEqual(["Agony's Embrace", 'Evelynn, Siren']);
    // A card without a friendlyName matches on its cardKey only.
    expect(names(inp, {}, 'master yi gust')).toEqual([]);
  });

  describe('SPEC-014 AC 2 / SEARCH-020, SEARCH-021, SEARCH-005: Domain, Any of vs Fits', () => {
    const cards = [
      fixtureCard('A', { domains: ['Fury'] }),
      fixtureCard('B', { domains: ['Fury', 'Calm'] }),
      fixtureCard('C', { domains: [] }),
      fixtureCard('D', { domains: null }),
      fixtureCard('E', { domains: ['Mind'] }),
    ];
    const inp = input(cards);
    const domain = (vals: string[], mode: 'any' | 'fits' = 'any') => ({ domain: { values: vals, mode } });

    it('Any of: Fury and Calm match A and B', () => {
      expect(names(inp, domain(['Fury', 'Calm']))).toEqual(['A', 'B']);
    });

    it('Fits: A, B and C match, and the chip reads "Fits: Fury, Calm"', () => {
      expect(names(inp, domain(['Fury', 'Calm'], 'fits'))).toEqual(['A', 'B', 'C']);
      const f = { ...emptyFilters(), ...domain(['Fury', 'Calm'], 'fits') };
      expect(filterChips(f, buildGroups(inp)).map((c) => c.text)).toEqual(['Fits: Fury, Calm']);
    });

    it('Fits with Fury only: A and C (B also needs Calm)', () => {
      expect(names(inp, domain(['Fury'], 'fits'))).toEqual(['A', 'C']);
    });

    it('Unknown matches D only; D never matches another option in either mode', () => {
      expect(names(inp, domain(['_unknown']))).toEqual(['D']);
      expect(names(inp, domain(['_unknown'], 'fits'))).toEqual(['D']);
      for (const mode of ['any', 'fits'] as const) {
        const opts = mode === 'any' ? ['Fury', 'Calm', 'Mind', '_none'] : ['Fury', 'Calm', 'Mind'];
        for (const v of opts) expect(names(inp, domain([v], mode))).not.toContain('D');
      }
    });

    it('No domain matches C in Any of; Fits mode does not offer it', () => {
      expect(names(inp, domain(['_none']))).toEqual(['C']);
      const groups = buildGroups(inp);
      expect(values(group(groups, 'domain'))).toEqual(['Calm', 'Fury', 'Mind', '_none', '_unknown']);
      const fits = setDomainMode({ ...emptyFilters(), ...domain(['_none', 'Fury']) }, 'fits');
      expect(fits.domain.values).toEqual(['Fury']);
    });
  });

  describe('SPEC-014 AC 3 / SEARCH-026: Energy numbers and 7+', () => {
    const energies = [0, 2, 2, 3, 4, 9, null];
    const inp = input(energies.map((e, i) => fixtureCard(`Card ${i}`, { stats: { energy: e } })));

    it('SEARCH-041 (v0.4.12): the Energy row of the Cost group offers 0 to 6 and 7+, no Unknown', () => {
      const g = group(buildGroups(inp), 'energy');
      expect(values(g)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7plus']);
      expect(g?.options.find((o) => o.value === '7plus')?.label).toBe('7+');
      const cost = searchButtons(buildGroups(inp)).find((b) => b.id === 'cost');
      expect(cost?.label).toBe('Cost');
      expect(cost?.sections.map((s) => (s.kind === 'group' ? s.group.label : s.kind))).toEqual(['Energy']);
    });

    it('2 matches 2 cards; 2, 3 and 4 match 4 cards with one chip "Energy 2–4"; 7+ matches the 9', () => {
      expect(names(inp, { energy: ['2'] })).toHaveLength(2);
      expect(names(inp, { energy: ['2', '3', '4'] })).toHaveLength(4);
      const f = { ...emptyFilters(), energy: ['4', '2', '3'] };
      expect(filterChips(f, buildGroups(inp)).map((c) => c.text)).toEqual(['Energy 2–4']);
      expect(names(inp, { energy: ['7plus'] })).toEqual(['Card 5']);
    });

    it('with a largest value of 5 the row is 0 to 5 with no 7+', () => {
      const small = input([0, 5].map((e, i) => fixtureCard(`S ${i}`, { stats: { energy: e } })));
      expect(values(group(buildGroups(small), 'energy'))).toEqual(['0', '1', '2', '3', '4', '5']);
    });
  });

  describe('SPEC-014 AC 3b / SEARCH-041, SEARCH-005, SEARCH-026, SEARCH-070: no Unknown in Energy, Power and Might (H-974)', () => {
    const cards = [
      fixtureCard('Calm Rune', { category: 'rune', type: 'Rune', stats: { energy: null, power: null, might: null } }, [
        { set: 'OGN', number: '1', rarity: null },
      ]),
      fixtureCard('Fury Brute', { stats: { energy: 3, power: 1, might: 4 } }, [{ set: 'OGN', number: '2', rarity: 'Common' }]),
      fixtureCard('Jinx', { category: 'legend', type: 'Legend', stats: { energy: null, might: null } }, [
        { set: 'OGN', number: '3', rarity: 'Rare' },
      ]),
    ];
    for (const host of ['deck-editor', 'collection', 'wishlist'] as const) {
      it(`SEARCH-041 ${host}: Energy, Power and Might show only numbers, never Unknown; Rarity keeps its Unknown`, () => {
        const groups = buildGroups(input(cards, { host }));
        expect(values(group(groups, 'energy'))).toEqual(['0', '1', '2', '3']);
        expect(values(group(groups, 'power'))).toEqual(['0', '1']);
        expect(values(group(groups, 'might'))).toEqual(['0', '1', '2', '3', '4']);
        for (const id of ['energy', 'power', 'might'] as const) {
          expect(group(groups, id)!.options.map((o) => o.label)).not.toContain('Unknown');
        }
        expect(values(group(groups, 'rarity'))).toContain('_unknown');
      });
    }

    it('SEARCH-005: a card with no value drops out of any pick in that group; nothing picked shows all three', () => {
      const inp = input(cards);
      expect(names(inp, { energy: ['3'] })).toEqual(['Fury Brute']);
      expect(names(inp, { might: ['4'] })).toEqual(['Fury Brute']);
      expect(names(inp, { power: ['0', '1'] })).toEqual(['Fury Brute']);
      expect(names(inp).sort()).toEqual(['Calm Rune', 'Fury Brute', 'Jinx']);
    });

    it('SEARCH-070: /collection?might=_unknown (or energy, power) drops the value with the "not found" count and no "Unknown might" chip', () => {
      const groups = buildGroups(input(cards, { host: 'collection' }));
      for (const key of ['might', 'energy', 'power']) {
        const parsed = parseFilterParams((k) => (k === key ? '_unknown' : null), groups);
        expect(parsed.dropped).toBe(1);
        expect(parsed.filters[key as 'might']).toEqual([]);
        expect(filterChips(parsed.filters, groups).map((c) => c.text)).toEqual([]);
      }
      // A stale value that got through still never makes an "Unknown …" chip for a number group.
      const stale = { ...emptyFilters(), might: ['_unknown', '4'] };
      expect(filterChips(stale, groups).map((c) => c.text)).toEqual(['Might 4']);
    });
  });

  describe('SPEC-014 AC 3a / SEARCH-026: Energy and Power together', () => {
    const cards = [
      fixtureCard('A', { stats: { energy: 2, power: 1 } }),
      fixtureCard('B', { stats: { energy: 2, power: 0 } }),
      fixtureCard('C', { stats: { energy: 3, power: 1 } }),
    ];
    const inp = input(cards);

    it('Energy 2 → A, B; adding Power 1 → A only with chips "Energy 2", "Power 1"; removing Energy 2 → A, C', () => {
      let f = { ...emptyFilters(), energy: ['2'] };
      expect(names(inp, f)).toEqual(['A', 'B']);
      f = { ...f, power: ['1'] };
      expect(names(inp, f)).toEqual(['A']);
      const chips = filterChips(f, buildGroups(inp));
      expect(chips.map((c) => c.text)).toEqual(['Energy 2', 'Power 1']);
      const energy = chips.find((c) => c.text === 'Energy 2')!;
      expect(names(inp, removeChip(f, energy.key))).toEqual(['A', 'C']);
      expect(buttonCount(searchButtons(buildGroups(inp)).find((b) => b.id === 'cost')!, f)).toBe(2);
    });

    it('no power value: the Power row is hidden and Cost shows only Energy', () => {
      const noPower = input([fixtureCard('A', { stats: { energy: 2 } })]);
      const groups = buildGroups(noPower);
      expect(group(groups, 'power')).toBeUndefined();
      const cost = searchButtons(groups).find((b) => b.id === 'cost')!;
      expect(cost.sections).toHaveLength(1);
    });

    it('both rows empty: there is no Cost button at all (SEARCH-004)', () => {
      expect(searchButtons(buildGroups(input([fixtureCard('A')]))).map((b) => b.id)).not.toContain('cost');
    });
  });

  it('SPEC-014 AC 4 / SEARCH-040: OR within a group, AND across groups and with the name', () => {
    const inp = input([
      fixtureCard('Fury Bolt', { domains: ['Fury'], category: 'spell', type: 'Spell', stats: { energy: 2 } }),
      fixtureCard('Fury Unit', { domains: ['Fury'], category: 'unit', stats: { energy: 2 } }),
      fixtureCard('Fury Big', { domains: ['Fury'], category: 'unit', stats: { energy: 5 } }),
      fixtureCard('Calm Bolt', { domains: ['Calm'], category: 'spell', type: 'Spell', stats: { energy: 2 } }),
      fixtureCard('Fury Gear', { domains: ['Fury'], category: 'gear', type: 'Gear', stats: { energy: 2 } }),
    ]);
    const f = { domain: { values: ['Fury'], mode: 'any' as const }, cat: ['unit', 'spell'], energy: ['2'] };
    expect(names(inp, f)).toEqual(['Fury Bolt', 'Fury Unit']);
    expect(names(inp, f, 'bolt')).toEqual(['Fury Bolt']);
  });

  describe('SPEC-014 AC 5 / SEARCH-002, SEARCH-025, SEARCH-027: printing-level filters per host', () => {
    const rush = fixtureCard('Lightning Rush', {}, [
      { set: 'OGN', number: '010', rarity: 'Common' },
      { set: 'SFD', number: '020', rarity: 'Rare' },
    ]);
    const gust = fixtureCard('Gust', {}, [{ set: 'OGN', number: '030', rarity: 'Common' }]);

    it('the deck editor (card-level): Set = SFD gives Lightning Rush once', () => {
      const inp = input([rush, gust]);
      expect(names(inp, { set: ['SFD'] })).toEqual(['Lightning Rush']);
      // SEARCH-027: "<set name> (<CODE>)", newest first.
      expect(group(buildGroups(inp), 'set')?.options.map((o) => o.label)).toEqual(['Spiritforged (SFD)', 'Origins (OGN)']);
    });

    it('Collection (per entry): Rarity = Rare is only the SFD entry; an unassigned entry matches only Unknown', () => {
      const items: SearchItem[] = [
        { id: 'p:ogn', card: rush.card, printings: [rush.printings[0]] },
        { id: 'p:sfd', card: rush.card, printings: [rush.printings[1]] },
        { id: 'u:rush', card: rush.card, printings: [] },
      ];
      const inp: CardSearchInput = { host: 'collection', items, sets: catalogOf([rush]).sets, banStatus: null };
      const ids = (f: Partial<CardFilters>) => searchCards(inp, { ...emptyFilters(), ...f, text: '' }).results;
      expect(ids({ rarity: ['Rare'] })).toEqual(['p:sfd']);
      expect(ids({ rarity: ['_unknown'] })).toEqual(['u:rush']);
      expect(ids({ set: ['_unknown'] })).toEqual(['u:rush']);
      expect(ids({ rarity: ['Common', 'Rare'] })).not.toContain('u:rush');
    });
  });

  it('SPEC-014 AC 6 / SEARCH-004, SEARCH-063: groups without data are hidden and their keys ignored without a count', () => {
    const inp = input([fixtureCard('A'), fixtureCard('B')]); // domains, isChampionUnit, might all null
    const groups = buildGroups(inp);
    for (const id of ['domain', 'champ', 'might', 'energy', 'power', 'kw', 'rarity']) expect(group(groups, id)).toBeUndefined();
    const parsed = parseFilterParams((k) => ({ domain: 'Fury', might: '3' })[k] ?? null, groups);
    expect(parsed.dropped).toBe(0);
    expect(filterParams(parsed.filters)).toEqual([]);
    // The query model ignores a hidden group's values even if one is set.
    expect(names(inp, { domain: { values: ['Fury'], mode: 'any' } })).toEqual(['A', 'B']);
  });

  it('SPEC-014 AC 7 / SEARCH-023: Type Champion also matches a Champion Unit; Unit matches both units', () => {
    const inp = input([
      fixtureCard('F', { category: 'unit', isChampionUnit: true }),
      fixtureCard('G', { category: 'unit', isChampionUnit: null }),
    ]);
    expect(names(inp, { cat: ['champion'] })).toEqual(['F']);
    expect(names(inp, { cat: ['unit'] })).toEqual(['F', 'G']);
    expect(group(buildGroups(inp), 'cat')?.options.map((o) => o.label)).toEqual(['Champion', 'Unit']);
  });

  describe('SPEC-014 AC 8 / SEARCH-033: Ban status', () => {
    const cards = [
      fixtureCard('Nocturne, Horrifying'),
      fixtureCard('Upcoming Card'),
      fixtureCard('Unknown Card'),
      fixtureCard('Plain Card'),
    ];
    // today 2026-11-23: Nocturne banned since Nov 23, 2026 (Standard); one upcoming ban; one with ban status unknown.
    const status = (k: string) =>
      k === 'nocturne horrifying' ? 'banned' : k === 'upcoming card' ? 'upcoming' : k === 'unknown card' ? 'unknown' : 'not-banned';
    const inp = input(cards, { banStatus: status });

    it('Banned only: only Nocturne; Hide banned keeps the upcoming and the unknown cards', () => {
      expect(names(inp, { ban: 'only' })).toEqual(['Nocturne, Horrifying']);
      expect(names(inp, { ban: 'hide' })).toEqual(['Upcoming Card', 'Unknown Card', 'Plain Card']);
      expect(filterChips({ ...emptyFilters(), ban: 'hide' }, buildGroups(inp)).map((c) => c.text)).toEqual(['Hide banned']);
    });

    it('ban data not loaded: the group is hidden', () => {
      expect(group(buildGroups(input(cards)), 'ban')).toBeUndefined();
      expect(group(buildGroups(inp), 'ban')?.more).toBe(true);
    });
  });

  describe('SPEC-014 AC 9 / SEARCH-034, SEARCH-060, SEARCH-061: Owned in the editor', () => {
    const cards = [fixtureCard('Lightning Rush'), fixtureCard('Gust')];
    // 3 Lightning Rush owned (2 of them tagged "exclude from decks" still count), 0 Gust.
    const qty = (k: string) => (k === 'lightning rush' ? 3 : 0);

    it('Owned shows Lightning Rush, Not owned shows Gust', () => {
      const inp = input(cards, { ownedQuantity: qty });
      expect(names(inp, { owned: 'owned' })).toEqual(['Lightning Rush']);
      expect(names(inp, { owned: 'not-owned' })).toEqual(['Gust']);
    });

    it('Collection offers no Owned group (and no Location group)', () => {
      const inp: CardSearchInput = { ...input(cards, { ownedQuantity: qty }), host: 'collection' };
      const ids = buildGroups(inp).map((g) => g.id as string);
      expect(ids).not.toContain('owned');
      expect(ids).not.toContain('location');
    });
  });

  it('SPEC-014 AC 10 / SEARCH-011: rules text is off by default; with the toggle the text matches and a chip shows', () => {
    const inp = input([fixtureCard('Ion Arc', { text: 'Deal 2 damage to a unit.' })]);
    expect(emptyFilters().includeRulesText).toBe(false);
    expect(names(inp, {}, 'damage')).toEqual([]);
    expect(names(inp, { includeRulesText: true }, 'damage')).toEqual(['Ion Arc']);
    expect(filterChips({ ...emptyFilters(), includeRulesText: true }, buildGroups(inp)).map((c) => c.text)).toEqual([
      'Rules text',
    ]);
    // The switch lives under More (brief A3), after Ban status.
    const more = searchButtons(buildGroups(inp)).find((b) => b.id === 'more')!;
    expect(more.sections.some((s) => s.kind === 'rules')).toBe(true);
  });

  it('SPEC-014 AC 10a / SEARCH-011 (H-1799): with "Include rules text" a gear is also found by its `effect`', () => {
    const inp = input([fixtureCard('Test Shield', { text: '[Equip] [C]', effect: 'When I conquer, draw 1.' })]);
    expect(names(inp, {}, 'conquer')).toEqual([]);
    expect(names(inp, { includeRulesText: true }, 'conquer')).toEqual(['Test Shield']);
    expect(names(inp, { includeRulesText: true }, 'equip conquer')).toEqual(['Test Shield']);
  });

  it('SPEC-014 AC 11 / SEARCH-053: the sheet button reads "Show 12 cards", "Show 1 card", and "No cards match" at 0', () => {
    expect(showButtonText(12)).toBe('Show 12 cards');
    expect(showButtonText(1)).toBe('Show 1 card');
    expect(showButtonText(0)).toBe('No cards match');
  });

  it('SPEC-014 AC 12 / SEARCH-050, SEARCH-052: chips name each filter; removing one keeps the rest; Clear all is the defaults', () => {
    const inp = input([
      fixtureCard('Lightning Rush', { domains: ['Calm'], stats: { energy: 3 } }),
      fixtureCard('Fury Bolt', { domains: ['Fury'], stats: { energy: 1 } }),
    ]);
    const groups = buildGroups(inp);
    const f = { ...emptyFilters(), domain: { values: ['Fury'], mode: 'any' as const }, energy: ['2'] };
    expect(names(inp, f, 'rush')).toEqual([]);
    const chips = filterChips(f, groups);
    expect(chips.map((c) => c.text)).toEqual(['Fury', 'Energy 2']);
    const left = removeChip(f, chips[1].key);
    expect(filterChips(left, groups).map((c) => c.text)).toEqual(['Fury']);
    // Clear all is emptyFilters(): the name text is not part of the filters, so it stays (RJ, H-715).
    expect(filterChips(emptyFilters(), groups)).toEqual([]);
  });

  it('SPEC-022 A9 / SEARCH-011: rules text search reads the stored tokens as typed, never the hidden words of the symbols', () => {
    // Lee Sin, Ascetic (data/cards.json, first two lines): shows the exhaust and Might symbols, holds neither word.
    const text = "[Shield] (+1 [S] while I'm a defender.)\n[T]: Buff me. (I get a +1 [S] buff.)";
    const inp = input([fixtureCard('Lee Sin, Ascetic', { text }), fixtureCard('Blazing Scorcher', { text: 'You may pay [1][C] as an additional cost.' })]);
    const rules = { includeRulesText: true };
    for (const word of ['exhaust', 'might', '1 energy', 'fury power']) expect(names(inp, rules, word), word).toEqual([]);
    expect(names(inp, rules, '[1][C]')).toEqual(['Blazing Scorcher']);
    expect(names(inp, rules, 'shield')).toEqual(['Lee Sin, Ascetic']);
  });

  it('SPEC-014 AC 24 / SEARCH-052 (c): Include rules text alone and a Fits / All mode with no value are not filters for the no-match state', () => {
    const none = emptyFilters();
    expect(hasNoMatchFilters(none)).toBe(false);
    // Include rules text only: still the text-only state (Clear search).
    expect(hasNoMatchFilters({ ...none, includeRulesText: true })).toBe(false);
    // Domain mode Fits, no domain selected; Keywords mode Has all, no keyword selected.
    expect(hasNoMatchFilters({ ...none, domain: { values: [], mode: 'fits' } })).toBe(false);
    expect(hasNoMatchFilters({ ...none, kw: { values: [], mode: 'all' } })).toBe(false);
    expect(hasNoMatchFilters({ ...none, includeRulesText: true, domain: { values: [], mode: 'fits' }, kw: { values: [], mode: 'all' } })).toBe(false);
    // Fits + Domain = Fury, a Type, a ban or owned setting: the filters state (Clear all).
    expect(hasNoMatchFilters({ ...none, domain: { values: ['Fury'], mode: 'fits' } })).toBe(true);
    expect(hasNoMatchFilters({ ...none, type: ['Spell'], includeRulesText: true })).toBe(true);
    expect(hasNoMatchFilters({ ...none, ban: 'hide' })).toBe(true);
    expect(hasNoMatchFilters({ ...none, owned: 'not-owned' })).toBe(true);
    // hasFilters' other uses (the count line) are unchanged: the mode and the toggle still count there.
    expect(hasFilters({ ...none, domain: { values: [], mode: 'fits' } })).toBe(true);
    expect(hasFilters({ ...none, includeRulesText: true })).toBe(true);
  });

  describe('SPEC-014 AC 13 / SEARCH-070: URL keys', () => {
    const cards = [
      fixtureCard('Fury Card', { domains: ['Fury'], stats: { energy: 2 } }),
      fixtureCard('Calm Card', { domains: ['Calm'], stats: { energy: 9 } }),
    ];
    const inp: CardSearchInput = { ...input(cards, { banStatus: () => 'not-banned' }), host: 'collection' };
    const groups = buildGroups(inp);

    it('Fury and Calm in Fits mode, Energy 2 and 7+, Hide banned: keys in SEARCH-070 order, defaults omitted', () => {
      const f: CardFilters = {
        ...emptyFilters(),
        domain: { values: ['Fury', 'Calm'], mode: 'fits' },
        energy: ['2', '7plus'],
        ban: 'hide',
      };
      expect(filterParams(f).map(([k, v]) => `${k}=${v}`).join('&')).toBe(
        'domain=Fury,Calm&domainMode=fits&energy=2,7plus&ban=hide',
      );
      const get = (k: string) => new URLSearchParams('domain=Fury,Calm&domainMode=fits&energy=2,7plus&ban=hide').get(k);
      expect(parseFilterParams(get, groups)).toEqual({ filters: f, dropped: 0 });
    });

    it('AC 13 as written (`cost=2,7plus`) is read as the Cost group\'s Energy row (H-742)', () => {
      const get = (k: string) => new URLSearchParams('domain=Fury,Calm&domainMode=fits&cost=2,7plus&ban=hide').get(k);
      const parsed = parseFilterParams(get, groups);
      expect(parsed.dropped).toBe(0);
      expect(parsed.filters.energy).toEqual(['2', '7plus']);
    });

    it('a value not in the data is dropped and counted (set=ZZZ), a bad mode too; a hidden group is silent', () => {
      const withSet = buildGroups({ ...inp });
      const get = (k: string) => ({ set: 'ZZZ', domainMode: 'odd', kw: 'Shield' })[k] ?? null;
      const parsed = parseFilterParams(get, withSet);
      expect(parsed.dropped).toBe(2); // ZZZ and domainMode=odd; kw is a hidden group
      expect(filterParams(parsed.filters)).toEqual([]);
    });

    it('SEARCH-043: after the data changes, a value no longer offered drops out with a count', () => {
      const f = { ...emptyFilters(), domain: { values: ['Fury', 'Mind'], mode: 'any' as const } };
      const pruned = pruneFilters(f, groups);
      expect(pruned.dropped).toBe(1);
      expect(pruned.filters.domain.values).toEqual(['Fury']);
    });
  });

  it('SPEC-014 AC 14 / SEARCH-037, SEARCH-051: the editor base set leaves tokens out; the count line reads "<n> cards"', () => {
    const catalog = catalogOf([
      fixtureCard('Lightning Rush', { category: 'spell' }),
      fixtureCard('Gust', { category: 'spell' }),
      fixtureCard('Sprite', { category: 'token', type: 'Token' }),
    ]);
    const items = catalogItems(catalog, 'deck-editor');
    expect(items.map((i) => i.card.name)).toEqual(['Lightning Rush', 'Gust']);
    const inp: CardSearchInput = { host: 'deck-editor', items, sets: catalog.sets, banStatus: null };
    const r = searchCards(inp, { ...emptyFilters(), text: '' });
    expect(cardCountLine(r.results.length, r.total, false)).toBe('2 cards');
    expect(cardCountLine(1, 2, true)).toBe('Showing 1 of 2 cards');
    // The editor's query starts empty each time it opens (SEARCH-072): the default query is emptyFilters() + ''.
    expect(filterChips(emptyFilters(), null)).toEqual([]);
    // Wishlist add mode keeps tokens (SEARCH-062).
    expect(catalogItems(catalog, 'wishlist')).toHaveLength(3);
  });

  it('SEARCH-041, SEARCH-042, SEARCH-003: options come from the data, Unknown last and only when present, with counts', () => {
    const inp = input([
      fixtureCard('A', {}, [{ set: 'OGN', number: '1', rarity: 'Rare' }]),
      fixtureCard('B', {}, [{ set: 'OGN', number: '2', rarity: 'Common' }]),
      fixtureCard('C', {}, [{ set: 'OGN', number: '3', rarity: null }]),
      fixtureCard('D', {}, [{ set: 'OGN', number: '4', rarity: 'Common' }]),
    ]);
    const rarity = group(buildGroups(inp), 'rarity')!;
    expect(rarity.options).toEqual([
      { value: 'Common', label: 'Common', count: 2 },
      { value: 'Rare', label: 'Rare', count: 1 },
      { value: '_unknown', label: 'Unknown', count: 1 },
    ]);
    const known = input([fixtureCard('A', {}, [{ set: 'OGN', number: '1', rarity: 'Rare' }])]);
    expect(values(group(buildGroups(known), 'rarity'))).toEqual(['Rare']);
  });

  it('SEARCH-028: Keywords Has any (default) and Has all, with the "All of" chip', () => {
    const inp = input([
      fixtureCard('Both', { keywords: ['Shield', 'Tank'] }),
      fixtureCard('Shield Only', { keywords: ['Shield'] }),
      fixtureCard('None', { keywords: [] }),
    ]);
    const any = { kw: { values: ['Shield', 'Tank'], mode: 'any' as const } };
    expect(names(inp, any)).toEqual(['Both', 'Shield Only']);
    const all = { kw: { values: ['Shield', 'Tank'], mode: 'all' as const } };
    expect(names(inp, all)).toEqual(['Both']);
    expect(filterChips({ ...emptyFilters(), ...all }, buildGroups(inp)).map((c) => c.text)).toEqual([
      'All of: Shield, Tank',
    ]);
  });

  it('SEARCH-029, SEARCH-030: flags and Variant under More, with "Champion Unit: yes" and "Variant: Showcase" chips', () => {
    const cards = [
      fixtureCard('Jinx', { isChampionUnit: true }, [{ set: 'OGN', number: '1', variant: 'showcase' }]),
      fixtureCard('Grunt', { isChampionUnit: false }, [{ set: 'OGN', number: '2', variant: 'base' }]),
    ];
    const inp: CardSearchInput = { ...input(cards), host: 'collection' };
    const groups = buildGroups(inp);
    expect(group(groups, 'champ')?.more).toBe(true);
    let f = toggleValue(emptyFilters(), 'champ', 'yes');
    f = toggleValue(f, 'variant', 'showcase');
    expect(names(inp, f)).toEqual(['Jinx']);
    expect(filterChips(f, groups).map((c) => c.text)).toEqual(['Champion Unit: yes', 'Variant: Showcase']);
    // The deck editor has no Variant (a deck stores no printing, DECK-096).
    expect(group(buildGroups(input(cards)), 'variant')).toBeUndefined();
  });

  it('SEARCH-006: matching never changes its input', () => {
    const cards = [fixtureCard('A', { domains: ['Fury'] })];
    const inp = input(cards);
    const before = JSON.stringify(inp.items);
    matchItems(inp, buildGroups(inp), { ...emptyFilters(), domain: { values: ['Fury'], mode: 'fits' }, text: 'a' });
    expect(JSON.stringify(inp.items)).toBe(before);
  });
});

describe('H-744 a filter value with a comma survives the URL and the remembered state (SEARCH-070, SEARCH-071)', () => {
  const kwCard = fixtureCard('Comma Card', { keywords: ['Fury, Fire', 'Shield'] });
  const inp = input([kwCard]);
  const groups = buildGroups(inp);

  it('SEARCH-070: filterParams writes %2C inside the value, urlValue keeps the separating comma, parse reads it back', () => {
    const f = { ...emptyFilters(), kw: { values: ['Fury, Fire', 'Shield'], mode: 'any' as const } };
    const [[key, value]] = filterParams(f);
    expect(key).toBe('kw');
    expect(value).toBe('Fury%2C%20Fire,Shield');
    expect(urlValue(value)).toBe('Fury%252C%2520Fire,Shield');
    // `get` of a URL (one decode of the wire text) hands back `value`:
    const wire = new URLSearchParams(`kw=${urlValue(value)}`);
    expect(parseFilterParams((k) => wire.get(k), groups).filters.kw.values).toEqual(['Fury, Fire', 'Shield']);
    expect(parseFilterParams((k) => filterRecord(f)[k] ?? null, groups).dropped).toBe(0);
    expect(pruneFilters(f, groups).filters.kw.values).toEqual(['Fury, Fire', 'Shield']);
  });
});

describe('H-864 the trade host (TRADE-011, TRADE-012 pickers; brief H-830 §7.2)', () => {
  const cards = [
    fixtureCard('Ion Arc', { domains: ['Fury'], category: 'unit', stats: { energy: 2 }, keywords: ['Swift'] }, [
      { set: 'OGN', number: '012', rarity: 'Rare' },
    ]),
    fixtureCard('Lone Card', { domains: ['Calm'], category: 'spell' }, [{ set: 'SFD', number: '001', rarity: 'Common' }]),
  ];

  it('SEARCH-001 / SEARCH-034 the trade host shows only Domain, Type and Set (Owned is off: everything listed is owned)', () => {
    const groups = buildGroups({ ...input(cards), host: 'trade', ownedQuantity: () => 1 });
    expect(groups.map((g) => g.id)).toEqual(['domain', 'cat', 'set']);
    expect(groups.map((g) => g.label)).toEqual(['Domain', 'Type', 'Set']);
    expect(searchButtons(groups).map((b) => b.label)).toEqual(['Domain', 'Type', 'Set', 'More']);
  });

  it('SEARCH-020 / SEARCH-023 / SEARCH-027 / SEARCH-040 the trade host matches Domain, Type and Set, AND across groups', () => {
    const inp = { ...input(cards), host: 'trade' as const };
    expect(names(inp, { domain: { values: ['Calm'], mode: 'any' } })).toEqual(['Lone Card']);
    expect(names(inp, { cat: ['unit'] })).toEqual(['Ion Arc']);
    expect(names(inp, { set: ['SFD'] })).toEqual(['Lone Card']);
    expect(names(inp, { set: ['SFD'], cat: ['unit'] })).toEqual([]);
    // Groups the host doesn't show are ignored (SEARCH-063), e.g. a Rarity left in the query.
    expect(names(inp, { rarity: ['Rare'] })).toEqual(['Ion Arc', 'Lone Card']);
  });
});

describe('H-998 one label "Search" (SEARCH-010, SPEC-014 0.4.15 AC 18)', () => {
  async function field(phone: boolean) {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    const fixture = TestBed.createComponent(CardSearchBar);
    fixture.componentRef.setInput('phone', phone);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="search"]')!;
  }

  it('SEARCH-010 / AC 18: at 40rem and below the placeholder and accessible name are "Search" (no "Search cards")', async () => {
    const input = await field(true);
    expect(input.placeholder).toBe('Search');
    expect(input.getAttribute('aria-label')).toBe('Search');
  });

  it('SEARCH-010 / AC 18: above 40rem the placeholder and accessible name are "Search" (no "Search cards by name")', async () => {
    const input = await field(false);
    expect(input.placeholder).toBe('Search');
    expect(input.getAttribute('aria-label')).toBe('Search');
  });
});

// SPEC-022 A10: with the symbol switch off; card-search-symbols.spec.ts has it on.
describe('SEARCH-056 / SPEC-014 AC 16 to 16f: Domain colour swatches (H-965)', () => {
  const cards = [
    fixtureCard('A', { domains: ['Fury'] }),
    fixtureCard('B', { domains: ['Calm', 'Mind'] }),
    fixtureCard('C', { domains: [] }),
    fixtureCard('D', { domains: null }),
    fixtureCard('E', { domains: ['Zeta'] }), // a domain in the data with no colour token
  ];
  const groups = buildGroups(input(cards));
  const swatchColors = (el: Element) =>
    Array.from(el.querySelectorAll<HTMLElement>('app-domain-swatch')).map((s) => s.style.backgroundColor);

  function bar(filters: CardFilters, phone = false) {
    TestBed.configureTestingModule({
      providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, { provide: RIOT_SYMBOLS, useValue: false }],
    });
    const fixture = TestBed.createComponent(CardSearchBar);
    fixture.componentRef.setInput('groups', groups);
    fixture.componentRef.setInput('phone', phone);
    fixture.componentRef.setInput('filters', filters);
    return fixture;
  }

  it('SEARCH-056 (b), AC 16b: a domain name maps to its --chart token case-insensitively; others get none', () => {
    expect(domainSwatchColor('Fury')).toBe('var(--chart-fury)');
    expect(domainSwatchColor('CALM')).toBe('var(--chart-calm)');
    expect(domainSwatchColor('mind')).toBe('var(--chart-mind)');
    for (const n of ['Body', 'Chaos', 'Order']) expect(domainSwatchColor(n)).toBe(`var(--chart-${n.toLowerCase()})`);
    for (const n of ['_none', '_unknown', 'Zeta', '', null, undefined]) expect(domainSwatchColor(n)).toBeNull();
  });

  it('SEARCH-056 AC 16 (desktop): Domain options show an aria-hidden swatch in their token colour; No domain and Unknown show none but keep their space; names unchanged', async () => {
    const fixture = bar(emptyFilters());
    await fixture.whenStable();
    fixture.nativeElement.querySelector('[data-group="domain"]').click();
    await fixture.whenStable();
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.search-menu [role="menuitemcheckbox"]'));
    const row = (label: string) => rows.find((r) => r.textContent!.trim().startsWith(label))!;
    for (const [name, token] of [['Fury', 'fury'], ['Calm', 'calm'], ['Mind', 'mind']]) {
      const sw = row(name).querySelector<HTMLElement>('app-domain-swatch')!;
      expect(sw.getAttribute('aria-hidden')).toBe('true');
      expect(sw.style.backgroundColor).toBe(`var(--chart-${token})`);
      expect(sw.hasAttribute('tabindex')).toBe(false);
      expect(sw.textContent).toBe('');
      expect(row(name).hasAttribute('aria-label')).toBe(false);
    }
    // No domain, Unknown and an unknown name: the swatch element holds the space but has no colour (AC 16, AC 16c).
    for (const name of ['No domain', 'Unknown', 'Zeta']) {
      const sw = row(name).querySelector<HTMLElement>('app-domain-swatch')!;
      expect(sw, name).not.toBeNull();
      expect(sw.style.backgroundColor, name).toBe('');
    }
  });

  it('SEARCH-056 AC 16a: a domain chip shows its swatch before the text and keeps "Remove filter: Fury"', async () => {
    const fixture = bar({ ...emptyFilters(), domain: { values: ['Fury'], mode: 'any' } });
    await fixture.whenStable();
    const chip = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.chip')!;
    expect(swatchColors(chip)).toEqual(['var(--chart-fury)']);
    expect(chip.firstElementChild!.tagName).toBe('APP-DOMAIN-SWATCH');
    expect(chip.getAttribute('aria-label')).toBe('Remove filter: Fury');
    expect(chip.querySelector('app-domain-swatch')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('SEARCH-056 AC 16a / SEARCH-021: a Fits chip shows one swatch per domain in order and keeps its name', async () => {
    const fixture = bar({ ...emptyFilters(), domain: { values: ['Fury', 'Calm'], mode: 'fits' } });
    await fixture.whenStable();
    const chip = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.chip')!;
    expect(swatchColors(chip)).toEqual(['var(--chart-fury)', 'var(--chart-calm)']);
    expect(chip.getAttribute('aria-label')).toBe('Remove filter: Fits: Fury, Calm');
  });

  it('SEARCH-056 AC 16a / AC 16c: No domain, Unknown and a colourless domain chip have no swatch', async () => {
    const fixture = bar({ ...emptyFilters(), domain: { values: ['_none', '_unknown', 'Zeta'], mode: 'any' } });
    await fixture.whenStable();
    const chips = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.chip'));
    expect(chips.length).toBe(3);
    expect(chips.flatMap(swatchColors)).toEqual([]);
    expect(chips.map((c) => c.getAttribute('aria-label'))).toContain('Remove filter: Zeta');
  });

  it('SEARCH-056 (d) model: filterChips lists the swatch domains of a one-domain and a Fits chip only', () => {
    const one = filterChips({ ...emptyFilters(), domain: { values: ['Fury', '_none'], mode: 'any' } }, groups);
    expect(one.map((c) => c.swatches)).toEqual([['Fury'], undefined]);
    const fits = filterChips({ ...emptyFilters(), domain: { values: ['Fury', 'Calm'], mode: 'fits' } }, groups);
    expect(fits[0].swatches).toEqual(['Fury', 'Calm']);
  });

  it('SEARCH-056 AC 16 (phone Filters sheet) and AC 16f: swatches look the same selected or not; labels unchanged', async () => {
    const make = async (f: CardFilters) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
          { provide: RIOT_SYMBOLS, useValue: false },
          { provide: MAT_DIALOG_DATA, useValue: { groups, filters: f, count: () => 1 } },
          { provide: MatDialogRef, useValue: { close: () => undefined, afterClosed: () => EMPTY, backdropClick: () => EMPTY, keydownEvents: () => EMPTY } },
        ],
      });
      const fixture = TestBed.createComponent(CardFiltersSheet);
      await fixture.whenStable();
      const opts = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.opt'));
      return opts.filter((o) => o.querySelector('app-domain-swatch'));
    };
    const off = await make(emptyFilters());
    const on = await make({ ...emptyFilters(), domain: { values: ['Fury'], mode: 'any' } });
    const text = (o: HTMLElement) => o.textContent!.trim();
    expect(off.map(text)).toEqual(expect.arrayContaining(['Fury', 'Calm', 'Mind', 'No domain', 'Unknown']));
    const fury = (list: HTMLElement[]) => list.find((o) => text(o) === 'Fury')!;
    expect(fury(off).querySelector<HTMLElement>('app-domain-swatch')!.style.backgroundColor).toBe('var(--chart-fury)');
    expect(fury(on).querySelector<HTMLElement>('app-domain-swatch')!.style.backgroundColor).toBe('var(--chart-fury)');
    expect(fury(on).getAttribute('aria-checked')).toBe('true');
    expect(fury(on).hasAttribute('aria-label')).toBe(false);
    for (const n of ['No domain', 'Unknown', 'Zeta']) {
      const sw = off.find((o) => text(o) === n)!.querySelector<HTMLElement>('app-domain-swatch')!;
      expect(sw.style.backgroundColor, n).toBe('');
    }
    expect(off.every((o) => o.querySelector('app-domain-swatch')!.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('SEARCH-056 AC 16 / 16c: only a coloured sheet swatch carries the ring class; No domain, Unknown and a colourless name draw nothing', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: RIOT_SYMBOLS, useValue: false },
        { provide: MAT_DIALOG_DATA, useValue: { groups, filters: emptyFilters(), count: () => 1 } },
        { provide: MatDialogRef, useValue: { close: () => undefined, afterClosed: () => EMPTY, backdropClick: () => EMPTY, keydownEvents: () => EMPTY } },
      ],
    });
    const fixture = TestBed.createComponent(CardFiltersSheet);
    await fixture.whenStable();
    const swatch = (label: string) =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.opt'))
        .find((o) => o.textContent!.trim() === label)!
        .querySelector('app-domain-swatch')!;
    for (const n of ['Fury', 'Calm', 'Mind']) expect(swatch(n).classList.contains('has-color'), n).toBe(true);
    for (const n of ['No domain', 'Unknown', 'Zeta']) expect(swatch(n).classList.contains('has-color'), n).toBe(false);
  });

  it('SEARCH-056 AC 16e / SEARCH-054: nothing depends on the swatch (forced-colors may drop it): labels are plain text and the swatch is empty and aria-hidden', async () => {
    const fixture = bar({ ...emptyFilters(), domain: { values: ['Fury'], mode: 'any' } });
    await fixture.whenStable();
    fixture.nativeElement.querySelector('[data-group="domain"]').click();
    await fixture.whenStable();
    const row = Array.from(document.querySelectorAll<HTMLElement>('.search-menu [role="menuitemcheckbox"]')).find((r) =>
      r.textContent!.includes('Fury'),
    )!;
    expect(row.querySelector('.row-label')!.textContent!.trim()).toBe('Fury'); // SEARCH-054: the text label carries the meaning
    expect(row.querySelector('.row-label')!.querySelector('img, svg')).toBeNull(); // no domain icons or drawn look-alikes
    const sw = row.querySelector('app-domain-swatch')!;
    expect(sw.textContent).toBe('');
    expect(sw.getAttribute('aria-hidden')).toBe('true');
    const chip = (fixture.nativeElement as HTMLElement).querySelector('.chip')!;
    expect(chip.getAttribute('aria-label')).toBe('Remove filter: Fury');
    expect(chip.querySelector('span:not(app-domain-swatch)')!.textContent).toBe('Fury');
  });
});

describe('H-1106 the collection-add host (SPEC-014 SEARCH-065 (b), (c); AC 23a to 23c, 23i)', () => {
  const ion = fixtureCard('Ion Arc', { domains: ['fury'] }, [{ set: 'OGN', number: '012', variant: 'base' }]);
  const kai = fixtureCard("Kai'Sa, Survivor", { domains: ['chaos'] }, [
    { set: 'OGN', number: '007a', variant: 'alt-art' },
    { set: 'OGN', number: '007', variant: 'base' },
  ]);
  const token = fixtureCard('Sand Soldier', { category: 'token', type: 'Token Unit' }, [{ set: 'SFD', number: 'T01', variant: 'base' }]);
  const catalog = catalogOf([token, kai, ion]);

  it('SEARCH-065 (b) / AC 23a: one item per printing of the whole catalog (tokens included), in name order then printing order, each with its own printing only', () => {
    const items = printingItems(catalog);
    expect(items.map((i) => [i.card.name, i.id])).toEqual([
      ['Ion Arc', ion.printings[0].printingId],
      ["Kai'Sa, Survivor", kai.printings[1].printingId], // OGN-007 before OGN-007a
      ["Kai'Sa, Survivor", kai.printings[0].printingId],
      ['Sand Soldier', token.printings[0].printingId],
    ]);
    for (const i of items) expect(i.printings.map((p) => p.printingId)).toEqual([i.id]);
  });

  it('SEARCH-065 (c) / AC 23b, 23c: Domain, Type, Set and Variant (Variant on the main row, not under More); the number search lands on one printing', () => {
    const input = { host: 'collection-add' as const, items: printingItems(catalog), sets: catalog.sets, banStatus: null };
    const groups = buildGroups(input);
    expect(groups.map((g) => [g.id, g.more])).toEqual([
      ['domain', false],
      ['cat', false],
      ['set', false],
      ['variant', false],
    ]);
    // A printing-level group counts each printing once.
    expect(groups.find((g) => g.id === 'variant')!.options.map((o) => [o.value, o.count])).toEqual([
      ['base', 3],
      ['alt-art', 1],
    ]);
    const q = (text: string) => matchItems(input, groups, { ...emptyFilters(), text });
    expect(q('ogn-007a')).toEqual([kai.printings[0].printingId]);
    expect(q('OGN007')).toEqual([kai.printings[1].printingId, kai.printings[0].printingId]);
  });

  it('SEARCH-065 / AC 23i: the other hosts keep their groups (Variant stays under More in Collection and the Wishlist)', () => {
    expect(HOST_GROUPS.trade).toEqual(['domain', 'cat', 'set']);
    expect(HOST_GROUPS.wishlist).toContain('variant');
    const wish = buildGroups({ host: 'wishlist', items: catalogItems(catalog, 'wishlist'), sets: catalog.sets, banStatus: null });
    expect(wish.find((g) => g.id === 'variant')?.more).toBe(true);
    const coll = buildGroups({ host: 'collection', items: catalogItems(catalog, 'collection'), sets: catalog.sets, banStatus: null });
    expect(coll.find((g) => g.id === 'variant')?.more).toBe(true);
  });
});
