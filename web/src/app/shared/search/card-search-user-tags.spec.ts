/**
 * SPEC-014 SEARCH-036 "Your tags" (v0.4.21, H-1027; RJ 2026-12-09: "1021 just collection. It'll only affect the
 * collection search and deck card search. Not wishlist card search"). AC 22 fixture: Trade bait on OGN-007a (Kai'Sa)
 * and OGN-012 (Ion Arc), Collector (excluded from decks) on OGN-007a, Old deck on a printing no longer owned.
 */
import { cachedDeckOwnership, type DeckOwnershipInput } from '../../core/decks';
import type { StoredTags, Tag } from '../storage/records';
import {
  CardSearchInput,
  CardSearchHost,
  FILTER_PARAM_KEYS,
  SearchItem,
  buildGroups,
  emptyFilters,
  filterChips,
  filterParams,
  hasFilters,
  parseFilterParams,
  pruneFilters,
  removeChip,
  searchCards,
} from './card-search';
import { buttonCount, searchButtons } from './search-sections';
import { catalogOf, fixtureCard, ownAll } from './search-fixtures';

const kaisa = fixtureCard("Kai'Sa, Survivor", { type: 'Unit', category: 'unit' }, [
  { set: 'OGN', number: '007' },
  { set: 'OGN', number: '007a', variant: 'alt-art' },
]);
const ionArc = fixtureCard('Ion Arc', { type: 'Spell', category: 'spell' }, [{ set: 'OGN', number: '012' }]);
const gust = fixtureCard('Gust', { type: 'Spell', category: 'spell' }, [{ set: 'OGN', number: '020' }]);
const zap = fixtureCard('Zap', { type: 'Spell', category: 'spell' }, [{ set: 'OGN', number: '030' }]);
const oldie = fixtureCard('Old Card', { type: 'Gear', category: 'gear' }, [{ set: 'OGN', number: '040' }]);
const all = [kaisa, ionArc, gust, zap, oldie];
const catalog = catalogOf(all);

const P007 = kaisa.printings[0].printingId;
const P007A = kaisa.printings[1].printingId;
const P012 = ionArc.printings[0].printingId;
const P040 = oldie.printings[0].printingId;

const tag = (id: string, label: string, excludeFromDecks = false): Tag => ({
  id,
  label,
  key: label.toLowerCase(),
  colour: null,
  excludeFromDecks,
  createdAt: '2026-12-01T00:00:00.000Z',
});
const TRADE = 't_trade1';
const COLLECTOR = 't_coll01';
const OLD = 't_old001';
const TAGS: StoredTags = {
  schemaVersion: 3,
  updatedAt: '2026-12-01T00:00:00.000Z',
  tags: [tag(TRADE, 'Trade bait'), tag(COLLECTOR, 'Collector', true), tag(OLD, 'Old deck')],
  assignments: { [`p:${P007A}`]: [TRADE, COLLECTOR], [`p:${P012}`]: [TRADE], [`p:${P040}`]: [OLD] },
};
const collection = ownAll([
  { card: kaisa, copies: [2, 3] },
  { card: ionArc, copies: [1] },
  { card: gust, copies: [0], unassigned: 2 },
]);
const ownership: DeckOwnershipInput = {
  collection,
  tags: TAGS,
  printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} },
  catalog,
};

/** Collection entries: one per owned printing (`p:<id>`) plus the unassigned entry (`u:<cardKey>`). */
function collectionItems(): SearchItem[] {
  const out: SearchItem[] = [];
  for (const [cardKey, rec] of Object.entries(collection.cards)) {
    const card = catalog.cards[cardKey];
    for (const pid of Object.keys(rec.byPrinting)) out.push({ id: `p:${pid}`, card, printings: [catalog.printings[pid]] });
    const assigned = Object.values(rec.byPrinting).reduce((s, n) => s + n, 0);
    if (rec.quantity > assigned) out.push({ id: `u:${cardKey}`, card, printings: [] });
  }
  return out;
}

function collectionInput(tags: StoredTags | null = TAGS): CardSearchInput {
  return { host: 'collection', items: collectionItems(), sets: catalog.sets, banStatus: null, tags };
}

const ownedTargets = (k: string) => (collection.cards[k] ? cachedDeckOwnership(ownership, k).entries.map((e) => e.entryId) : []);

function editorInput(tags: StoredTags | null = TAGS, host: CardSearchHost = 'deck-editor'): CardSearchInput {
  return {
    host,
    items: all.map((c) => ({ id: c.card.cardKey, card: c.card, printings: c.printings })),
    sets: catalog.sets,
    banStatus: null,
    ownedQuantity: (k) => collection.cards[k]?.quantity ?? 0,
    tags,
    ownedTargets,
  };
}

const tagGroup = (inp: CardSearchInput) => buildGroups(inp).find((g) => g.id === 'tag');
const run = (inp: CardSearchInput, tag: string[], extra: object = {}) =>
  searchCards(inp, { ...emptyFilters(), ...extra, tag, text: '' }).results;

describe('SEARCH-036 Your tags, the user-created tag filter (SPEC-014 AC 22, H-1027)', () => {
  it('COLL-044 / AC 22a / SEARCH-036 (a), (b): Collection lists "Your tags" under More, labels as typed, sorted by key, counts = entries', () => {
    const g = tagGroup(collectionInput());
    expect(g?.label).toBe('Your tags');
    expect(g?.more).toBe(true);
    expect(g?.options).toEqual([
      { value: COLLECTOR, label: 'Collector', count: 1 },
      { value: TRADE, label: 'Trade bait', count: 2 },
    ]);
    expect(g?.options.some((o) => o.value === '_unknown' || /untagged/i.test(o.label))).toBe(false);
    // Under the More button (desktop menu and phone sheet share searchButtons).
    const more = searchButtons(buildGroups(collectionInput())).find((b) => b.id === 'more')!;
    expect(more.ids).toContain('tag');
  });

  it('AC 22a / SEARCH-036 (d), (h), (i): Trade bait shows OGN-007a and OGN-012 entries; chip "Tag: Trade bait"; URL tag=<id>', () => {
    const inp = collectionInput();
    expect(run(inp, [TRADE])).toEqual([`p:${P007A}`, `p:${P012}`]);
    const f = { ...emptyFilters(), tag: [TRADE] };
    const chips = filterChips(f, buildGroups(inp));
    expect(chips).toEqual([{ key: `tag=${TRADE}`, text: 'Tag: Trade bait', group: 'tag' }]);
    // The bar names a chip "Remove filter: <text>" (card-search-bar.html).
    expect(`Remove filter: ${chips[0].text}`).toBe('Remove filter: Tag: Trade bait');
    expect(filterParams(f)).toEqual([['tag', TRADE]]);
    expect(hasFilters(f)).toBe(true);
  });

  it('AC 22b / SEARCH-036 (e): the deck editor counts cards and matches a card by any owned target; Gust and Zap are out', () => {
    const inp = editorInput();
    expect(tagGroup(inp)?.options).toEqual([
      { value: COLLECTOR, label: 'Collector', count: 1 },
      { value: TRADE, label: 'Trade bait', count: 2 },
    ]);
    expect(run(inp, [TRADE])).toEqual([kaisa.card.cardKey, ionArc.card.cardKey]);
  });

  it('AC 22c / SEARCH-036 (c), SEARCH-040: OR within Your tags, AND with Type; no "has all" mode', () => {
    const inp = editorInput();
    expect(run(inp, [COLLECTOR, TRADE])).toEqual([kaisa.card.cardKey, ionArc.card.cardKey]);
    expect(run(inp, [COLLECTOR, TRADE], { cat: ['spell'] })).toEqual([ionArc.card.cardKey]);
    expect('tagMode' in emptyFilters()).toBe(false);
  });

  it('COLL-044 / COLL-020 / AC 22d / SEARCH-036 (d): matching is per entry: a tag on OGN-007a does not match the OGN-007 entry in Collection, but the card matches in the editor', () => {
    expect(run(collectionInput(), [TRADE])).not.toContain(`p:${P007}`);
    expect(run(editorInput(), [TRADE])).toContain(kaisa.card.cardKey);
  });

  it('AC 22e / SEARCH-036 (b), (e): a dormant tag (Old deck) is never an option; Collector (excluded) is a plain option', () => {
    for (const inp of [collectionInput(), editorInput()]) {
      const g = tagGroup(inp)!;
      expect(g.options.map((o) => o.value)).not.toContain(OLD);
      expect(g.options.find((o) => o.value === COLLECTOR)?.label).toBe('Collector');
    }
    // A URL naming the dormant tag drops it with the notice (SEARCH-043).
    const parsed = parseFilterParams((k) => (k === 'tag' ? OLD : null), buildGroups(collectionInput()));
    expect(parsed.filters.tag).toEqual([]);
    expect(parsed.dropped).toBe(1);
  });

  it('COLL-044 / AC 22f / 22h / SEARCH-036 (f), SEARCH-063: the Wishlist and trade hosts have no Your tags group and ignore tag= silently', () => {
    for (const host of ['wishlist', 'trade'] as const) {
      const inp = editorInput(TAGS, host);
      expect(tagGroup(inp)).toBeUndefined();
      const parsed = parseFilterParams((k) => (k === 'tag' ? TRADE : null), buildGroups(inp));
      expect(parsed.filters.tag).toEqual([]);
      expect(parsed.dropped).toBe(0);
      // A stray tag value in a hidden group never filters.
      expect(run(inp, [TRADE]).length).toBe(all.length);
    }
  });

  it('AC 22g / SEARCH-036 (k), SEARCH-016 (b): search text never matches the user tag; options are user tags only', () => {
    const inp = editorInput();
    expect(searchCards(inp, { ...emptyFilters(), text: 'trade bait' }).results).toEqual([]);
    const ids = new Set(TAGS.tags.map((t) => t.id));
    expect(tagGroup(inp)!.options.every((o) => ids.has(o.value))).toBe(true);
  });

  it('AC 22i / SEARCH-036 (g): no tags, or tags not loaded, hides the group; tag=t_zzzzzz is ignored with no notice', () => {
    const none: StoredTags = { ...TAGS, tags: [], assignments: {} };
    for (const inp of [collectionInput(null), collectionInput(none), editorInput(null), editorInput(none)]) {
      expect(tagGroup(inp)).toBeUndefined();
      const parsed = parseFilterParams((k) => (k === 'tag' ? 't_zzzzzz' : null), buildGroups(inp));
      expect(parsed.filters.tag).toEqual([]);
      expect(parsed.dropped).toBe(0);
    }
    // Editor without owned targets (collection unreadable): hidden too.
    expect(tagGroup({ ...editorInput(), ownedTargets: undefined })).toBeUndefined();
  });

  it('AC 22j / SEARCH-036 (j): a rename keeps the id (chip shows the new label); a delete drops the id with the notice', () => {
    const f = { ...emptyFilters(), tag: [TRADE] };
    const renamed: StoredTags = { ...TAGS, tags: TAGS.tags.map((t) => (t.id === TRADE ? { ...t, label: 'Trades', key: 'trades' } : t)) };
    const rg = buildGroups(collectionInput(renamed));
    expect(pruneFilters(f, rg)).toEqual({ filters: f, dropped: 0 });
    expect(filterChips(f, rg)[0].text).toBe('Tag: Trades');
    expect(filterParams(f)).toEqual([['tag', TRADE]]);
    const deleted: StoredTags = {
      ...TAGS,
      tags: TAGS.tags.filter((t) => t.id !== TRADE),
      assignments: { [`p:${P007A}`]: [COLLECTOR], [`p:${P040}`]: [OLD] },
    };
    const pruned = pruneFilters(f, buildGroups(collectionInput(deleted)));
    expect(pruned.filters.tag).toEqual([]);
    expect(pruned.dropped).toBe(1);
  });

  it('AC 22k / SEARCH-050: Clear all drops the selected tags; a chip removes its tag; the More button counts tags', () => {
    const f = { ...emptyFilters(), tag: [TRADE, COLLECTOR] };
    const more = searchButtons(buildGroups(collectionInput())).find((b) => b.id === 'more')!;
    expect(buttonCount(more, f)).toBe(2);
    expect(removeChip(f, `tag=${TRADE}`).tag).toEqual([COLLECTOR]);
    expect(hasFilters(emptyFilters())).toBe(false);
  });

  it('SEARCH-070: tag is a Collection URL key; tagMode is recognised and ignored silently', () => {
    expect(FILTER_PARAM_KEYS).toContain('tag');
    expect(FILTER_PARAM_KEYS).toContain('tagMode');
    const parsed = parseFilterParams(
      (k) => (k === 'tag' ? `${TRADE},${COLLECTOR}` : k === 'tagMode' ? 'all' : null),
      buildGroups(collectionInput()),
    );
    expect(parsed.filters.tag).toEqual([TRADE, COLLECTOR]);
    expect(parsed.dropped).toBe(0);
    expect(filterParams(parsed.filters)).toEqual([['tag', `${TRADE},${COLLECTOR}`]]);
  });
});
