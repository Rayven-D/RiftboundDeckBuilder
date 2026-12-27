/**
 * H-1775 (SPEC-001 CARD-088; SPEC-007 COLL-019, COLL-081, COLL-084, COLL-127; SPEC-015 COPY-040): tags follow a
 * renumbered stand-in, for its own card only, and every copy is counted once. Invented stand-in list on the committed
 * card data: TCGplayer renumbers Fury Rune's `SFD-R01` to `SFD-R09`.
 */
import { withStandIns } from '../cards/stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import { autoFill, computePlaces, deckPlace } from '../../core/copies';
import { deckOwnership, ownedForDecksOf } from '../../core/decks';
import { tagTargets } from '../../core/decks/tag-targets';
import type { CollectionCatalogView } from '../../core/decks/types';
import { JINX, ionDeck, ionFolders } from '../deck-detail/copies-fixtures';
import { emptyFilters, searchCards } from '../search/card-search';
import type { StoredCollection, StoredTags, UserDeck } from '../storage/records';
import { buildCollectionView, searchItems } from './collection-view';
import {
  type BulkDone,
  addTagByLabel,
  assignTag,
  bulkCount,
  bulkFlagEffect,
  bulkNotice,
  bulkRemoveOptions,
  bulkTag,
  bulkTitle,
  bulkUndo,
  flagEffect,
  ownedTargets,
  tagSuggestions,
  tagUsage,
  tagsOn,
  unassignTag,
} from './tag-edit';

const NOW = '2026-12-25T10:00:00.000Z';
const R09 = 'SFD-R09';
const [OLD, NEW] = [`p:${R01}`, `p:${R09}`];
const TAG = 't_keep00';
const { [R01]: rune, ...rest } = ENTRIES;
/** `SFD-R01` is now `SFD-R09`; the old id still reads as it. */
const MOVED = withStandIns(REAL, listDoc({ s: { ...rest, [R09]: { ...rune, number: 'R09' } }, was: { [R01]: R09 } })).view;
const SHARED = 'RAD-179*/167';
/** Riot gave Aphelios's id to Jarvan IV. */
const TAKEN = withStandIns(catalogWith(riotPrinting(SHARED, JARVAN, 'RAD-176/167')), listDoc()).view;

const own = (cards: Record<string, Record<string, number>>): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: NOW,
  catalogVersion: '',
  cards: Object.fromEntries(Object.entries(cards).map(([k, byPrinting]) => [k, { quantity: Object.values(byPrinting).reduce((s, n) => s + n, 0), byPrinting }])),
});
const tagged = (assignments: StoredTags['assignments'], excludeFromDecks = true): StoredTags => ({
  schemaVersion: 3,
  updatedAt: NOW,
  tags: [{ id: TAG, label: 'Keep', key: 'keep', colour: null, excludeFromDecks, createdAt: NOW }],
  assignments,
});
const ownership = (collection: StoredCollection, tags: StoredTags, catalog: CollectionCatalogView) => ({
  collection, tags, catalog, printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} },
});
/** 2 copies under the old id, 1 under the new one, 1 of another printing. */
const RUNES = { [FURY]: { [R01]: 2, [R09]: 1, [RUNE]: 1 } };
/** ... and another card with a copy under the new id. */
const BOTH = own({ ...RUNES, gust: { [R09]: 1 } });

describe('Decks and copies: a tag under another id of the same printing (H-1775)', () => {
  for (const [name, on] of [['old', OLD], ['new', NEW]] as const)
    it(`AC 112 / CARD-088, COLL-081: with the exclude tag on the ${name} id, the copies under both ids don't count for decks; another printing does`, () => {
      const input = ownership(own(RUNES), tagged({ [on]: [TAG] }), MOVED);
      const fury = deckOwnership(input, FURY);
      expect([fury.owned, fury.ownedExcluded, fury.ownedForDecks]).toEqual([4, 3, 1]);
      expect(fury.entries.filter((e) => e.excluded).map((e) => [e.printingId, e.excludedByTagIds]).sort()).toEqual([[R01, [TAG]], [R09, [TAG]]]);
      expect(ownedForDecksOf({ ...input })(FURY)).toBe(1);
      expect(ownedForDecksOf({ collection: input.collection, tags: input.tags })(FURY)).toBe(on === OLD ? 2 : 3); // no catalog: its own id only
    });

  it('CARD-088, COLL-081: with the exclude tag on the old id, another card with a copy under the new id still counts for decks', () => {
    expect(deckOwnership(ownership(BOTH, tagged({ [OLD]: [TAG] }), MOVED), 'gust')).toMatchObject({ owned: 1, ownedExcluded: 0, ownedForDecks: 1 });
  });

  it('AC 112 / COPY-040, CARD-088: the places say the same, and Fill takes no copy under either id', () => {
    const deck: UserDeck = { ...ionDeck(JINX, 'Jinx Aggro', 1), main: [], runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 4 }] };
    const input = { collection: BOTH, tags: tagged({ [OLD]: [TAG] }), folders: ionFolders({}), decks: [deck], locks: null, catalog: MOVED };
    const rows = (k: string) => Object.fromEntries(computePlaces(input).byCard[k].rows.map((r) => [r.copyKey, r.excluded]));
    expect(rows(FURY)).toEqual({ [R01]: true, [R09]: true, [RUNE]: false });
    expect(rows('gust')).toEqual({ [R09]: false });
    expect(autoFill(input, JINX).moves).toMatchObject([{ cardKey: FURY, copyKey: RUNE, count: 1, to: deckPlace(JINX) }]);
  });

  it('AC 112 / CARD-082, CARD-088: a tag on Aphelios’s stand-in never reaches Jarvan IV’s, whose id has the same code', () => {
    const c = own({ [APHELIOS]: { [SHARED]: 1 }, [JARVAN]: { [JARVAN_ID]: 1 } });
    const input = ownership(c, tagged({ [`p:${SHARED}`]: [TAG] }), MOVED);
    expect([deckOwnership(input, APHELIOS).ownedForDecks, deckOwnership(input, JARVAN).ownedForDecks]).toEqual([0, 1]);
  });

  it('CARD-088, COLL-019: a printing with no other id, and unassigned copies, have only their own target, with or without the list', () => {
    const view = withStandIns(REAL, listDoc()).view;
    for (const card of Object.values(REAL.cards))
      for (const id of card.printingIds)
        for (const catalog of [null, REAL, view]) if (tagTargets({ collection: BOTH, catalog }, card.cardKey, id).join() !== `p:${id}`) throw new Error(`targets of ${id}`);
    expect(tagTargets({ collection: BOTH, catalog: MOVED }, FURY, null)).toEqual([`u:${FURY}`]);
    expect(tagTargets({ collection: BOTH, catalog: MOVED }, 'gust', R09)).not.toContain(OLD);
    expect(tagTargets({ collection: BOTH, catalog: null }, FURY, R09)).toEqual([NEW]);
  });

  it('CARD-091: with the list off the ids’ real printing isn’t known, so a tag counts for its own id only', () => {
    const off = withStandIns(REAL, listDoc({ enabled: false, s: { ...rest, [R09]: { ...rune, number: 'R09' } }, was: { [R01]: R09 } })).view;
    expect(deckOwnership(ownership(BOTH, tagged({ [OLD]: [TAG] }), off), FURY).ownedExcluded).toBe(2);
  });
});

describe('Your tags filter (H-1775)', () => {
  it('AC 112 / SEARCH-036 (d), CARD-088: Collection finds the tiles of both ids, not the other card’s', () => {
    const tags = tagged({ [OLD]: [TAG] });
    const view = buildCollectionView({ ownership: ownership(BOTH, tags, MOVED), decks: [], locks: [], banData: null, today: '2026-12-25' });
    const input = { host: 'collection' as const, items: searchItems(view, MOVED), sets: MOVED.sets, banStatus: null, tags };
    expect([...searchCards(input, { ...emptyFilters(), tag: [TAG], text: '' }).results].sort()).toEqual([OLD, NEW]);
  });
});

describe('Tag counts (H-1775)', () => {
  const owned = ownedTargets(BOTH, MOVED);

  it('AC 113 / COLL-127 (b), (d), CARD-088: copies under both ids are counted, each once, also when the tag is stored on both', () => {
    for (const assignments of [{ [OLD]: [TAG] }, { [OLD]: [TAG], [`${NEW}!${FURY}`]: [TAG] }]) {
      expect(tagUsage(tagged(assignments), owned, TAG)).toEqual({ cards: 1, copies: 3 });
      expect(flagEffect(tagged(assignments), owned, TAG)).toEqual({ cards: 1, copies: 3 });
    }
  });

  it('COLL-127 (d): copies another excluded tag already excludes, under the other id, are left out', () => {
    const stored = tagged({ [OLD]: [TAG], [NEW]: ['t_other0'] });
    stored.tags.push({ ...stored.tags[0], id: 't_other0', label: 'Other', key: 'other' });
    const alone = ownedTargets(own(RUNES), MOVED);
    expect(tagUsage(stored, alone, TAG)).toEqual({ cards: 1, copies: 3 });
    expect(flagEffect(stored, alone, TAG)).toEqual({ cards: 0, copies: 0 });
  });

  it('AC 113 / COLL-127 (b), (d), CARD-087 (d): two cards that share one id are both counted, each once', () => {
    const c = own({ [JARVAN]: { [SHARED]: 3 }, [APHELIOS]: { [SHARED]: 2 } });
    for (const catalog of [null, TAKEN]) {
      expect(tagUsage(tagged({ [`p:${SHARED}`]: [TAG] }), ownedTargets(c, catalog), TAG)).toEqual({ cards: 2, copies: 5 });
      expect(flagEffect(tagged({ [`p:${SHARED}`]: [TAG] }), ownedTargets(c, catalog), TAG)).toEqual({ cards: 2, copies: 5 });
    }
  });

  it('COLL-127 (b): without other ids the counts are the ones of the stored targets; a tag on nothing owned counts 0', () => {
    const c = own({ [FURY]: { [RUNE]: 2 }, gust: { 'OGN-169/298': 3 } });
    const stored = tagged({ [`p:${RUNE}`]: [TAG], 'p:OGN-169/298': [TAG], 'p:gone': [TAG] });
    for (const catalog of [null, REAL, MOVED]) expect(tagUsage(stored, ownedTargets(c, catalog), TAG)).toEqual({ cards: 2, copies: 5 });
    expect(tagUsage(tagged({ 'p:gone': [TAG] }), ownedTargets(c, MOVED), TAG)).toEqual({ cards: 0, copies: 0 });
  });
});

describe('Tag edits on a printing with an old id (H-1775)', () => {
  const owned = ownedTargets(own(RUNES), MOVED);
  const start = tagged({ [OLD]: [TAG] });
  const done = (r: ReturnType<typeof bulkTag>): BulkDone => {
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  const undone = (r: BulkDone) => {
    const u = bulkUndo(r.tags, r, NOW);
    if (!u.ok) throw new Error(u.error);
    return u.tags.assignments;
  };

  it('COLL-128 (b), (c), CARD-088: the copy under the new id shows the tag, isn’t offered it again and isn’t given it twice', () => {
    expect(tagsOn(start, NEW, owned).map((t) => t.id)).toEqual([TAG]);
    expect(tagSuggestions(start, NEW, '', owned)).toEqual([]);
    expect(assignTag(start, NEW, TAG, NOW, owned)).toMatchObject({ ok: true, tags: start });
    expect(addTagByLabel(start, NEW, 'keep', NOW, undefined, undefined, owned)).toMatchObject({ ok: true, tags: start });
    expect(tagsOn(start, `p:${RUNE}`, owned)).toEqual([]);
  });

  it('AC 112 / COLL-128 (b), CARD-088: taking it off under either id takes it off the printing, and its copies count for decks again', () => {
    const twice = tagged({ [OLD]: [TAG], [NEW]: [TAG], [`p:${RUNE}`]: [TAG] });
    for (const target of [OLD, NEW]) {
      const r = unassignTag(twice, target, TAG, NOW, owned);
      if (!r.ok) throw new Error(r.error);
      expect(r.tags.assignments).toEqual({ [`p:${RUNE}`]: [TAG] });
      expect(deckOwnership(ownership(BOTH, r.tags, MOVED), FURY).ownedForDecks).toBe(3);
    }
    expect(twice.assignments).toEqual({ [OLD]: [TAG], [NEW]: [TAG], [`p:${RUNE}`]: [TAG] }); // never mutated
  });

  it('AC 113 / COLL-022, CARD-088: the limit of 20 tags counts the tags under all ids of the printing', () => {
    const ids = Array.from({ length: 21 }, (_, i) => `t_many${String(i).padStart(2, '0')}`);
    const full: StoredTags = {
      ...tagged({ [OLD]: ids.slice(0, 12), [NEW]: ids.slice(12, 20) }),
      tags: ids.map((id) => ({ id, label: id, key: id, colour: null, excludeFromDecks: false, createdAt: NOW })),
    };
    const error = 'A printing can have at most 20 tags.';
    expect(assignTag(full, NEW, ids[20], NOW, owned)).toEqual({ ok: false, error });
    expect(addTagByLabel(full, NEW, 'One more', NOW, undefined, undefined, owned)).toEqual({ ok: false, error });
    expect(bulkTag(full, [NEW], 'add', { id: ids[20] }, NOW, undefined, undefined, owned).ok).toBe(false);
    expect(assignTag({ ...full, assignments: { [OLD]: ids.slice(0, 12), [NEW]: ids.slice(12, 19) } }, NEW, ids[20], NOW, owned).ok).toBe(true);
  });

  it('AC 113 / COLL-027 (d) to (g), CARD-088: removing it in bulk from the new id’s tile counts every copy, and Undo puts it back where it was stored', () => {
    expect(bulkCount(start, [NEW, `p:${RUNE}`], TAG, owned)).toBe(1);
    expect(bulkRemoveOptions(start, [NEW], owned).map((o) => o.k)).toEqual([1]);
    const r = done(bulkTag(start, [NEW], 'remove', { id: TAG }, NOW, undefined, undefined, owned));
    expect([r.changed, r.written, r.tags.assignments]).toEqual([[NEW], [OLD], {}]);
    expect(bulkFlagEffect(start, owned, r)).toEqual({ cards: 1, copies: 3 });
    expect(undone(r)).toEqual({ [OLD]: [TAG] });
  });

  it('AC 113 / COLL-027 (c), (d), (g), CARD-088: removing it with both ids’ tiles selected reads "Tags for 2 cards", the notice says 2 cards, and Undo puts it back on the old id only', () => {
    const both = [OLD, NEW];
    expect([bulkTitle(both.length), bulkCount(start, both, TAG, owned)]).toEqual(['Tags for 2 cards', 2]);
    const r = done(bulkTag(start, both, 'remove', { id: TAG }, NOW, undefined, undefined, owned));
    expect(bulkNotice(r)).toBe('Tag “Keep” removed from 2 cards.');
    expect(r.tags.assignments).toEqual({});
    expect(bulkFlagEffect(start, owned, r)).toEqual({ cards: 1, copies: 3 });
    expect(undone(r)).toEqual({ [OLD]: [TAG] });
  });

  it('COLL-027 (d) to (g), CARD-088: adding it in bulk to the new id’s tile counts the old id’s copies too, and Undo takes it off', () => {
    const none = tagged({});
    const r = done(bulkTag(none, [NEW], 'add', { id: TAG }, NOW, undefined, undefined, owned));
    expect(r.tags.assignments).toEqual({ [NEW]: [TAG] });
    expect(bulkFlagEffect(none, owned, r)).toEqual({ cards: 1, copies: 3 });
    expect(undone(r)).toEqual({});
    expect(bulkTag(start, [NEW], 'add', { id: TAG }, NOW, undefined, undefined, owned)).toEqual({ ok: false, error: 'Already tagged.' });
  });
});

describe('No tag is lost or moves to another card (H-1775)', () => {
  const LIST = withStandIns(REAL, listDoc()).view;
  const APHELIOS_ID = `${SHARED}!${APHELIOS}`;
  const [S, A, J] = [`p:${SHARED}`, `p:${APHELIOS_ID}`, `p:${JARVAN_ID}`];
  /** Before Riot took the code each card's copies were stored so. */
  const BEFORE = own({ [APHELIOS]: { [SHARED]: 2 }, [JARVAN]: { [JARVAN_ID]: 1 } });
  /** The other way round: Jarvan IV under the id Riot gave him, Aphelios under his `!` id. */
  const AFTER = own({ [APHELIOS]: { [APHELIOS_ID]: 2 }, [JARVAN]: { [SHARED]: 1 } });
  const excluded = (c: StoredCollection, on: string, catalog = TAKEN) =>
    [APHELIOS, JARVAN].map((k) => deckOwnership(ownership(c, tagged({ [on]: [TAG] }), catalog), k).ownedExcluded);
  const left = (r: ReturnType<typeof unassignTag>) => {
    if (!r.ok) throw new Error(r.error);
    return r.tags.assignments;
  };

  it('AC 114 / CARD-087 (d), COLL-081: a tag stored on RAD-179*/167 before Riot took the code still excludes the Aphelios copies there, and not Jarvan IV’s under his own id', () => {
    for (const catalog of [LIST, TAKEN]) {
      expect(excluded(BEFORE, S, catalog)).toEqual([2, 0]);
      expect(tagUsage(tagged({ [S]: [TAG] }), ownedTargets(BEFORE, catalog), TAG)).toEqual({ cards: 1, copies: 2 });
      expect(tagsOn(tagged({ [S]: [TAG] }), J, ownedTargets(BEFORE, catalog))).toEqual([]);
    }
  });

  it('CARD-087 (d), COLL-081: a tag on one card’s "!" id never reaches the other card', () => {
    for (const c of [BEFORE, AFTER]) {
      expect(excluded(c, A)).toEqual([2, 0]);
      expect(excluded(c, J)).toEqual([0, 1]);
    }
  });

  it('AC 114 / CARD-087 (d), COLL-128 (b): taking a tag off one card’s copies, under its "!" id or RAD-179*/167, leaves the other card’s tags alone', () => {
    const before = ownedTargets(BEFORE, TAKEN);
    expect(left(unassignTag(tagged({ [S]: [TAG], [J]: [TAG] }), J, TAG, NOW, before))).toEqual({ [S]: [TAG] });
    expect(left(unassignTag(tagged({ [S]: [TAG], [J]: [TAG] }), S, TAG, NOW, before))).toEqual({ [J]: [TAG] });
    const after = ownedTargets(AFTER, TAKEN);
    expect(left(unassignTag(tagged({ [S]: [TAG], [A]: [TAG] }), A, TAG, NOW, after))).toEqual({ [S]: [TAG] });
    expect(left(unassignTag(tagged({ [S]: [TAG], [A]: [TAG] }), S, TAG, NOW, after))).toEqual({ [A]: [TAG] });
  });

  it('CARD-087 (d), COLL-029: the tag of a card that is no longer owned stays when the other card’s is taken off', () => {
    const jarvan = ownedTargets(own({ [JARVAN]: { [JARVAN_ID]: 1 } }), TAKEN);
    expect(left(unassignTag(tagged({ [S]: [TAG], [J]: [TAG] }), J, TAG, NOW, jarvan))).toEqual({ [S]: [TAG] });
  });

  it('CARD-088, COLL-070: reading (decks, counts, the tile’s tags, the filter) never changes the stored tags', () => {
    for (const [c, catalog] of [[BEFORE, TAKEN], [AFTER, TAKEN], [BOTH, MOVED]] as const) {
      const tags = tagged({ [S]: [TAG], [A]: [TAG], [J]: [TAG], [OLD]: [TAG], [NEW]: [TAG] });
      const copy = structuredClone(tags);
      const input = ownership(c, tags, catalog);
      for (const k of Object.keys(c.cards)) deckOwnership(input, k);
      const owned = ownedTargets(c, catalog);
      tagUsage(tags, owned, TAG);
      flagEffect(tags, owned, TAG);
      for (const t of owned.keys()) tagsOn(tags, t, owned);
      const view = buildCollectionView({ ownership: input, decks: [], locks: [], banData: null, today: '2026-12-25' });
      searchCards({ host: 'collection', items: searchItems(view, catalog), sets: catalog.sets, banStatus: null, tags }, { ...emptyFilters(), tag: [TAG], text: '' });
      expect(tags).toEqual(copy);
    }
  });

  describe('A device whose snapshot doesn’t know yet that Riot gave SFD-R01 to another card', () => {
    const F = `${R01}!${FURY}`;
    const theirs = tagged({ [OLD]: [TAG] });
    /** Another device stored Fury Rune under its "!" id. The other card's copies, or only its tag, are on SFD-R01. */
    const synced = own({ [FURY]: { [F]: 1 }, gust: { [R01]: 1 } });
    const resting = own({ [FURY]: { [F]: 1 } });
    /** Here the list has renumbered Fury Rune to SFD-R09, with SFD-R01 as its old id. */
    const renumbered = own({ [FURY]: { [R09]: 1 }, gust: { [R01]: 1 } });

    for (const [name, c, catalog, id] of [
      ['a "!" id', synced, LIST, F],
      ['a "!" id, the other card not owned', resting, LIST, F],
      ['its new number', renumbered, MOVED, R09],
    ] as const) {
      it(`CARD-087, CARD-088, COLL-020, COLL-081, COPY-040: Fury Rune under ${name}: the other card’s exclude tag doesn’t reach it in decks, places or Fill, which leaves it in its deck`, () => {
        const input = ownership(c, theirs, catalog);
        expect(deckOwnership(input, FURY)).toMatchObject({ ownedExcluded: 0, ownedForDecks: 1 });
        if (c.cards['gust']) expect(deckOwnership(input, 'gust')).toMatchObject({ ownedExcluded: 1, ownedForDecks: 0 });
        const deck: UserDeck = { ...ionDeck(JINX, 'Jinx Aggro', 1, { [FURY]: { [id]: 1 } }), main: [], runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 1 }] };
        const at = { collection: c, tags: theirs, folders: ionFolders({}), decks: [deck], locks: null, catalog };
        expect(computePlaces(at).byCard[FURY].rows.map((r) => [r.copyKey, r.excluded])).toEqual([[id, false]]);
        expect(autoFill(at, JINX)).toMatchObject({ moves: [], released: 0 });
        expect(autoFill({ ...at, decks: [{ ...deck, copies: {} }] }, JINX).moves).toMatchObject([{ copyKey: id, count: 1 }]);
      });

      it(`CARD-087, CARD-088, SEARCH-036 (d), COLL-128 (b), COLL-127 (b): Fury Rune under ${name}: the filter, the tile and the counts agree, and an edit leaves the other card’s tag`, () => {
        const view = buildCollectionView({ ownership: ownership(c, theirs, catalog), decks: [], locks: [], banData: null, today: '2026-12-25' });
        const input = { host: 'collection' as const, items: searchItems(view, catalog), sets: catalog.sets, banStatus: null, tags: theirs };
        const { groups, results } = searchCards(input, { ...emptyFilters(), tag: [TAG], text: '' });
        const tagOptions = groups.find((g) => g.id === 'tag')?.options.map((o) => [o.value, o.count]);
        // No tile carries the tag: the filter doesn't offer it, and a pick of it does nothing (SEARCH-036 (b), SEARCH-043).
        expect(tagOptions).toEqual(c.cards['gust'] ? [[TAG, 1]] : undefined);
        if (c.cards['gust']) expect(results.map((x) => input.items.find((i) => i.id === x)!.card.cardKey)).toEqual(['gust']);
        const owned = ownedTargets(c, catalog);
        expect(tagsOn(theirs, `p:${id}`, owned)).toEqual([]);
        expect(tagUsage(theirs, owned, TAG).copies).toBe(c.cards['gust'] ? 1 : 0);
        expect(left(unassignTag(tagged({ [OLD]: [TAG], [`p:${id}`]: [TAG] }), `p:${id}`, TAG, NOW, owned))).toEqual({ [OLD]: [TAG] });
      });
    }
  });

  it('CARD-082, CARD-088 / SPEC-001 AC 31: Fury Rune renumbered to SFD-R09 keeps its tag from SFD-R01, also when Body Rune then takes that code as SFD-R01!body rune', () => {
    const body = `${R01}!body rune`;
    const s = { ...rest, [R09]: { ...rune, number: 'R09' }, [body]: { ...rune, cardKey: 'body rune', id: 900050 } };
    const catalog = withStandIns(REAL, listDoc({ s, was: { [R01]: R09 } })).view;
    const input = ownership(own({ [FURY]: { [R09]: 1 }, 'body rune': { [body]: 1 } }), tagged({ [OLD]: [TAG] }), catalog);
    expect(catalog.printings[body]).toMatchObject({ cardKey: 'body rune', standIn: true });
    expect([FURY, 'body rune'].map((k) => deckOwnership(input, k).ownedExcluded)).toEqual([1, 0]);
  });

  describe('Fury Rune owned under SFD-R01 only, another card under SFD-R09', () => {
    const collection = own({ [FURY]: { [R01]: 2 }, gust: { [R09]: 1 } });
    const owned = ownedTargets(collection, MOVED);
    const both = tagged({ [OLD]: [TAG], [NEW]: [TAG] });
    const theirs = tagged({ [NEW]: [TAG] });
    const bulk = (tags: StoredTags, mode: 'add' | 'remove'): BulkDone => {
      const r = bulkTag(tags, [OLD], mode, { id: TAG }, NOW, undefined, undefined, owned);
      if (!r.ok) throw new Error(r.error);
      return r;
    };

    it('CARD-088, COLL-128 (b), COLL-027 (e), (g): taking the tag off Fury Rune, also in bulk with Undo, leaves the other card’s', () => {
      expect(left(unassignTag(both, OLD, TAG, NOW, owned))).toEqual({ [NEW]: [TAG] });
      const r = bulk(both, 'remove');
      expect([r.written, r.tags.assignments]).toEqual([[OLD], { [NEW]: [TAG] }]);
      expect(bulkFlagEffect(both, owned, r)).toEqual({ cards: 1, copies: 2 });
      expect(left(bulkUndo(r.tags, r, NOW))).toEqual(both.assignments);
    });

    it('CARD-088, COLL-020, COLL-081: the other card’s exclude tag doesn’t count for Fury Rune in decks; its own does', () => {
      const excludedOf = (tags: StoredTags) => [FURY, 'gust'].map((k) => deckOwnership(ownership(collection, tags, MOVED), k).ownedExcluded);
      expect([excludedOf(theirs), excludedOf(tagged({ [OLD]: [TAG] })), excludedOf(both)]).toEqual([[0, 1], [2, 0], [2, 1]]);
    });

    it('CARD-088, COLL-128 (b), (c), COLL-127 (b): the other card’s tag isn’t shown or counted on Fury Rune, and can be added to it and undone', () => {
      expect(tagsOn(theirs, OLD, owned)).toEqual([]);
      expect(tagUsage(theirs, owned, TAG)).toEqual({ cards: 1, copies: 1 });
      expect(bulkRemoveOptions(theirs, [OLD], owned)).toEqual([]);
      const r = bulk(theirs, 'add');
      expect(r.tags.assignments).toEqual(both.assignments);
      expect(bulkFlagEffect(theirs, owned, r)).toEqual({ cards: 1, copies: 2 });
      expect(left(bulkUndo(r.tags, r, NOW))).toEqual({ [NEW]: [TAG] });
    });
  });
});
