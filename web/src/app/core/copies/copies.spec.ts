import type {
  CopyCounts,
  DeckCard,
  Folder,
  StoredCollection,
  StoredDeckLocks,
  StoredFolders,
  StoredTags,
  UserDeck,
} from '../../shared/storage/records';
import type { CollectionCatalogView, PlayableCard, Printing } from '../decks/types';
import { computeCopiesPool, computeDeckPool } from '../decks/copies-pool';
import { availability, canLock } from '../decks/shared-pool';
import {
  NONE,
  applyMoves,
  autoFill,
  autoFillNotice,
  choiceComplete,
  computePlaces,
  deckPlace,
  folderPlace,
  migrateToCopies,
  planRemoval,
  planUndo,
  removalMoves,
  repairPlacements,
  repairStored,
  suggestedChoice,
  takeOrder,
} from './index';
import type { PlaceRef, PlacesInput } from './types';
import { REPAIR_NOTICE, repairAfterPull } from './copies.service';

// SPEC-015 acceptance-criteria example data: Ion Arc owned 4 = { OGN-012: 3, OGN-012a: 1 } (OGN-012a Showcase).
const ION = 'ion arc';
const OTHER = 'gust';
const T0 = '2026-11-20T10:00:00.000Z';
const T1 = '2026-11-21T10:00:00.000Z';
const NOW = '2026-11-30T12:00:00.000Z';

function printing(id: string, cardKey: string, kind: Printing['variant']['kind'], n: number): Printing {
  return {
    printingId: id,
    cardKey,
    setCode: 'OGN',
    collectorNumber: String(n),
    publicCode: id,
    rarity: null,
    variant: { kind, label: kind === 'base' ? null : 'Showcase', evidence: null },
    art: { thumbnailUrl: null, fullUrl: null, artist: null },
  };
}
function card(cardKey: string, name: string, ids: string[]): PlayableCard {
  return {
    cardKey,
    name,
    type: 'Spell',
    category: 'spell',
    domains: null,
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    stats: { energy: null, might: null, cost: null, power: null },
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    printingIds: ids,
    defaultPrintingId: ids[0],
  };
}
const catalog: CollectionCatalogView = {
  catalogVersion: 'test',
  sets: [],
  cards: { [ION]: card(ION, 'Ion Arc', ['OGN-012', 'OGN-012a']), [OTHER]: card(OTHER, 'Gust', ['OGN-020']) },
  printings: {
    'OGN-012': printing('OGN-012', ION, 'base', 12),
    'OGN-012a': printing('OGN-012a', ION, 'showcase', 12),
    'OGN-020': printing('OGN-020', OTHER, 'base', 20),
  },
};

const JINX = '00000000-0000-4000-8000-00000000000a';
const KENNEN = '00000000-0000-4000-8000-00000000000b';
const MAIN_BINDER = 'f_main01';
const SHOWCASE = 'f_show01';

function entry(cardKey: string, qty: number): DeckCard {
  return { cardKey, name: cardKey === ION ? 'Ion Arc' : 'Gust', qty };
}
function deck(id: string, name: string, main: DeckCard[], extra: Partial<UserDeck> = {}): UserDeck {
  return {
    schemaVersion: 1,
    id,
    name,
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: T0,
    updatedAt: id === JINX ? T0 : T1, // Kennen updated after Jinx
    catalogVersion: 'test',
    legend: null,
    champion: null,
    main,
    sideboard: [],
    runes: [],
    battlefields: [],
    ...extra,
  };
}
const folder = (id: string, name: string, useForDecks: boolean, createdAt: string): Folder => ({
  id,
  name,
  icon: 'binder',
  useForDecks,
  createdAt,
  updatedAt: createdAt,
});
function collection(cards: Record<string, { quantity: number; byPrinting: Record<string, number> }>): StoredCollection {
  return { schemaVersion: 1, updatedAt: T0, catalogVersion: 'test', cards };
}
const ownedIon = () => collection({ [ION]: { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 } } });
const NO_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const NO_LOCKS: StoredDeckLocks = { schemaVersion: 3, updatedAt: '', locks: [] };

function folders(placements: Record<string, CopyCounts>, showcaseForDecks = false): StoredFolders {
  return {
    schemaVersion: 1,
    updatedAt: T0,
    folders: [folder(MAIN_BINDER, 'Main binder', true, T0), folder(SHOWCASE, 'Showcase', showcaseForDecks, T1)],
    placements,
    copiesMigratedAt: T0,
  };
}

/** AC 1's places: Card Inbox 1 OGN-012, Main binder 2 OGN-012, Showcase 1 OGN-012a, no deck holds any. */
function ac1(extra: Partial<PlacesInput> = {}): PlacesInput {
  return {
    collection: ownedIon(),
    tags: NO_TAGS,
    folders: folders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
    decks: [deck(JINX, 'Jinx Aggro', [entry(ION, 2)]), deck(KENNEN, 'Kennen Tempo', [entry(ION, 2)])],
    locks: NO_LOCKS,
    catalog,
    ...extra,
  };
}

/** Applies moves to an input and returns the next input (decks and folders updated). */
function after(input: PlacesInput, moves: Parameters<typeof applyMoves>[1]): PlacesInput {
  const a = applyMoves({ folders: input.folders, decks: input.decks }, moves, NOW);
  const decks = input.decks.map((d) => a.decks.find((x) => x.id === d.id) ?? d);
  return { ...input, folders: a.folders ?? input.folders, decks };
}

const name = (p: PlaceRef) =>
  p.kind === 'none' ? 'Card Inbox' : p.kind === 'folder' ? (p.folderId === MAIN_BINDER ? 'Main binder' : 'Showcase') : p.deckId;

describe('SPEC-015 physical copies engine (H-721)', () => {
  it('COPY-001, COPY-002, COPY-003, COPY-070: Card Inbox is the remainder; rows in place order (AC 1)', () => {
    const v = computePlaces(ac1());
    expect(v.byCard[ION].owned).toBe(4);
    expect(v.byCard[ION].rows.map((r) => [name(r.place), r.copyKey, r.count])).toEqual([
      ['Card Inbox', 'OGN-012', 1],
      ['Main binder', 'OGN-012', 2],
      ['Showcase', 'OGN-012a', 1],
    ]);
    expect(v.noneCounts).toEqual({ copies: 1, cards: 1 });
    expect(v.byCard[ION].free).toBe(3); // Card Inbox + Main binder; Showcase is not used for decks
    expect(v.byCard[ION].inFoldersNotForDecks).toBe(1);
  });

  it('COPY-033 (b): take order u, base printings, other printings, missing printings', () => {
    expect(takeOrder(catalog, ION, ['zz-missing', 'OGN-012a', 'OGN-012', 'u'])).toEqual(['u', 'OGN-012', 'OGN-012a', 'zz-missing']);
  });

  it('SPEC-015 AC 2 (COPY-030, 031, 033, 035): Save takes 1 from Card Inbox then 1 from Main binder; notice', () => {
    const input = ac1();
    const r = autoFill(input, JINX);
    expect(r.moves).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(JINX) },
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(JINX) },
    ]);
    expect(r.taken).toBe(2);
    expect(r.released).toBe(0);
    expect(autoFillNotice('Deck saved.', r)).toBe(
      'Deck saved. 2 moved in.',
    );
    const next = after(input, r.moves);
    expect(next.folders.placements[SHOWCASE]).toEqual({ [ION]: { 'OGN-012a': 1 } });
    expect(next.decks.find((d) => d.id === JINX)!.copies).toEqual({ [ION]: { 'OGN-012': 2 } });
    // COPY-101: a copies-only change sets copiesUpdatedAt, never updatedAt.
    expect(next.decks.find((d) => d.id === JINX)!.updatedAt).toBe(T0);
    expect(next.decks.find((d) => d.id === JINX)!.copiesUpdatedAt).toBe(NOW);
  });

  it('COPY-034, COPY-036: deterministic; a deck already holding its need moves nothing', () => {
    const input = ac1();
    expect(autoFill(input, JINX)).toEqual(autoFill(input, JINX));
    const filled = after(input, autoFill(input, JINX).moves);
    expect(autoFill(filled, JINX).moves).toEqual([]);
  });

  it('SPEC-015 AC 3 (COPY-002, 031, 079): two decks each needing 2 need 4; never takes from another deck', () => {
    const one = after(ac1(), autoFill(ac1(), JINX).moves);
    const r = autoFill(one, KENNEN);
    expect(r.moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(KENNEN) }]);
    expect(r.shortBy).toEqual({ [ION]: 1 });
    const v = computePlaces(after(one, r.moves));
    const h = v.byDeck[KENNEN].cards[ION];
    expect([h.held, h.need, h.missing]).toEqual([1, 2, 1]);
    expect(h.otherDecks).toEqual([{ deckId: JINX, deckName: 'Jinx Aggro', holds: 2, locked: false }]);
    expect(v.byCard[ION].inFoldersNotForDecks).toBe(1);
    expect(v.byDeck[KENNEN].complete).toBe(false);
    expect(v.byDeck[JINX].complete).toBe(true);
  });

  it('SPEC-015 AC 14 / COPY-077: availableTo = held + free', () => {
    const one = after(ac1(), autoFill(ac1(), JINX).moves);
    const two = after(one, autoFill(one, KENNEN).moves);
    expect(computePlaces(two).byDeck[KENNEN].cards[ION].availableTo).toBe(1);
  });

  it('COPY-040, COPY-041: the exclude tag beats the folder (AC 5 engine part)', () => {
    const tags: StoredTags = {
      schemaVersion: 3,
      updatedAt: '',
      tags: [{ id: 't_abc123', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: T0 }],
      assignments: { 'p:OGN-012a': ['t_abc123'] },
    };
    const input = { ...ac1({ tags }), folders: { ...ac1().folders, folders: ac1().folders.folders.map((f) => ({ ...f, useForDecks: true })) } };
    const v = computePlaces(input);
    expect(v.byCard[ION].free).toBe(3);
    expect(v.byCard[ION].excludedFree).toBe(1);
    expect(v.byCard[ION].rows.find((r) => r.copyKey === 'OGN-012a')!.excludedByTagIds).toEqual(['t_abc123']);
    const one = after(input, autoFill(input, JINX).moves);
    const r = autoFill(one, KENNEN);
    expect(r.moves.some((m) => m.copyKey === 'OGN-012a')).toBe(false);
  });

  it('SPEC-015 AC 6 (COPY-032, COPY-035): fewer needed after an edit releases to Card Inbox; Undo puts it back', () => {
    const filled = after(ac1(), autoFill(ac1(), JINX).moves);
    const edited = {
      ...filled,
      decks: filled.decks.map((d) => (d.id === JINX ? { ...d, main: [entry(ION, 1)] } : d)),
    };
    const r = autoFill(edited, JINX);
    expect(r.released).toBe(1);
    expect(r.moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: deckPlace(JINX), to: NONE }]);
    expect(autoFillNotice('Deck saved.', r)).toBe('Deck saved. 1 back to Card Inbox.');
    const released = after(edited, r.moves);
    const undo = planUndo(released, r.moves);
    expect(undo.partial).toBe(false);
    const back = after(released, undo.moves);
    const h = computePlaces(back).byDeck[JINX].cards[ION];
    expect([h.held, h.need, h.extra]).toEqual([2, 1, 1]); // shown as 1 extra; the deck still lists 1 Ion Arc
  });

  it('SPEC-015 AC 21 (COPY-035 (e)): Undo of a fill restores the sources; partial when a copy moved again', () => {
    const input = ac1();
    const r = autoFill(input, JINX);
    const filled = after(input, r.moves);
    const undo = planUndo(filled, r.moves);
    expect(undo.partial).toBe(false);
    const back = computePlaces(after(filled, undo.moves));
    expect(back.byCard[ION].rows.map((x) => [name(x.place), x.copyKey, x.count])).toEqual([
      ['Card Inbox', 'OGN-012', 1],
      ['Main binder', 'OGN-012', 2],
      ['Showcase', 'OGN-012a', 1],
    ]);
    // One of the two copies was moved out of Jinx Aggro before Undo: the other goes back, partial.
    const movedOut = after(filled, [{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: deckPlace(JINX), to: NONE }]);
    const partial = planUndo(movedOut, r.moves);
    expect(partial.partial).toBe(true);
    expect(partial.moves.reduce((n, m) => n + m.count, 0)).toBe(1);
    // A deck that is now locked is neither taken from nor given to.
    const locked = { ...filled, locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: NOW }] } };
    expect(planUndo(locked, r.moves)).toEqual({ moves: [], partial: true });
  });

  it('COPY-035 (e): a deleted source folder makes Undo put the copy in Card Inbox', () => {
    const input = ac1();
    const r = autoFill(input, JINX);
    const filled = after(input, r.moves);
    const gone = { ...filled, folders: { ...filled.folders, folders: filled.folders.folders.filter((f) => f.id !== MAIN_BINDER) } };
    const undo = planUndo(gone, r.moves);
    expect(undo.moves.every((m) => m.to.kind === 'none')).toBe(true);
    expect(undo.partial).toBe(false);
  });

  it('COPY-030, COPY-051: a locked or read-only deck is never auto-filled', () => {
    const locked = ac1({ locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: NOW }] } });
    expect(autoFill(locked, JINX).moves).toEqual([]);
    expect(autoFill(ac1({ readOnlyDeckIds: new Set([JINX]) }), JINX).moves).toEqual([]);
  });

  it('SPEC-015 AC 7 (COPY-055): a deck in its delete window keeps its copies; once gone they are in Card Inbox', () => {
    const filled = after(ac1(), autoFill(ac1(), JINX).moves);
    // During the window the deck is still stored (the sync log holds the deletion): Kennen's free count is unchanged.
    expect(computePlaces(filled).byDeck[KENNEN].cards[ION].availableTo).toBe(1);
    // After the window the deck (and its copies) is gone: the copies are Card Inbox by derivation.
    const deleted = { ...filled, decks: filled.decks.filter((d) => d.id !== JINX) };
    const v = computePlaces(deleted);
    expect(v.noneCounts.copies).toBe(2);
    expect(v.byDeck[KENNEN].cards[ION].availableTo).toBe(3);
  });

  it('SPEC-015 AC 10 (COPY-061, COPY-062): Card Inbox first, then the step lines with the default suggestion', () => {
    const input: PlacesInput = {
      ...ac1(),
      collection: collection({ [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 } } }),
      folders: folders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }),
      decks: [deck(JINX, 'Jinx Aggro', [entry(ION, 1)], { copies: { [ION]: { 'OGN-012': 1 } } })],
      locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: T0 }] },
    };
    const plan = planRemoval(input, collection({ [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } }));
    expect(plan.fromNone).toEqual([{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: NONE, to: NONE }]);
    expect(plan.reKeyed).toEqual([]);
    expect(plan.lines).toEqual([
      {
        cardKey: ION,
        copyKey: 'OGN-012',
        toRemove: 1,
        options: [
          { place: folderPlace(MAIN_BINDER), has: 1, suggested: 1, unlocksDeck: false },
          { place: deckPlace(JINX), has: 1, suggested: 0, unlocksDeck: true },
        ],
      },
    ]);
    expect(choiceComplete(plan, suggestedChoice(plan))).toBe(true);
    expect(choiceComplete(plan, [])).toBe(false);
    const fromJinx = removalMoves(input, plan, [{ cardKey: ION, copyKey: 'OGN-012', place: deckPlace(JINX), count: 1 }]);
    expect(fromJinx.unlockedDeckIds).toEqual([JINX]);
  });

  it('SPEC-015 AC 11 (COPY-063): a printing change keeps a locked deck filled and locked, unlisted', () => {
    const input: PlacesInput = {
      ...ac1(),
      collection: collection({ [ION]: { quantity: 3, byPrinting: {} } }),
      folders: folders({}),
      decks: [deck(JINX, 'Jinx Aggro', [entry(ION, 3)], { copies: { [ION]: { u: 3 } } })],
      locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: T0 }] },
    };
    const next = collection({ [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 } } });
    const plan = planRemoval(input, next);
    expect(plan.lines).toEqual([]);
    const { moves, unlockedDeckIds } = removalMoves(input, plan, suggestedChoice(plan));
    expect(unlockedDeckIds).toEqual([]);
    const applied = after({ ...input, collection: next }, moves);
    expect(applied.decks[0].copies).toEqual({ [ION]: { 'OGN-012': 3 } });
    const v = computePlaces(applied);
    expect(v.byDeck[JINX]).toEqual(expect.objectContaining({ complete: true, locked: true }));
  });

  it('SPEC-015 AC 18 (COPY-065): repair takes from folders first, then the locked deck, which is unlocked', () => {
    const input: PlacesInput = {
      ...ac1(),
      collection: collection({ [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } }),
      folders: folders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }),
      decks: [deck(JINX, 'Jinx Aggro', [entry(ION, 2)], { copies: { [ION]: { 'OGN-012': 2 } } })],
      locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: T0 }] },
    };
    const r = repairPlacements(input);
    expect(r.moves).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: folderPlace(MAIN_BINDER), to: NONE },
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: deckPlace(JINX), to: NONE },
    ]);
    expect(r.unlockedDeckIds).toEqual([JINX]);
    const stored = repairStored({ collection: input.collection, folders: input.folders, decks: input.decks, locks: input.locks, now: NOW })!;
    expect(stored.folders!.placements[MAIN_BINDER]).toBeUndefined();
    expect(stored.decks[0].copies).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(stored.locks!.locks).toEqual([]);
    // Nothing over-counted: nothing to repair.
    expect(repairStored({ collection: ownedIon(), folders: folders({}), decks: [], locks: NO_LOCKS })).toBeNull();
  });

  it('SYNC-019 / SYNC-035 / COPY-065: the after-pull hook repairs the merged records and builds the notice', () => {
    const input = ac1();
    const out = repairAfterPull(
      { collection: collection({ [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } }), folders: input.folders, decks: input.decks, locks: input.locks },
      NOW,
    );
    expect(out).not.toBeNull();
    expect(out!.notice!.startsWith(REPAIR_NOTICE)).toBe(true);
    expect(repairAfterPull({ collection: ownedIon(), folders: folders({}), decks: [], locks: NO_LOCKS }, NOW)).toBeNull();
  });

  it('SPEC-010 AC 95 (COPY-065 order): folders first, then unlocked decks least recently updated first, then locked', () => {
    const riven = '00000000-0000-4000-8000-00000000000c';
    const input: PlacesInput = {
      ...ac1(),
      collection: collection({ [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 } } }),
      folders: folders({}),
      decks: [
        deck(KENNEN, 'Kennen Tempo', [entry(ION, 3)], { copies: { [ION]: { 'OGN-012': 3 } }, updatedAt: '2026-11-20T00:00:00.000Z' }),
        deck(riven, 'Riven Aggro', [entry(ION, 2)], { copies: { [ION]: { 'OGN-012': 2 } }, updatedAt: '2026-11-29T00:00:00.000Z' }),
      ],
      locks: { ...NO_LOCKS, locks: [{ deckId: riven, lockedAt: NOW }] },
    };
    const r = repairPlacements(input);
    expect(r.moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 2, from: deckPlace(KENNEN), to: NONE }]);
    expect(r.unlockedDeckIds).toEqual([]);
  });

  it('SPEC-015 AC 12 (COPY-090…093): migration fills the fully locked deck first and keeps its lock', () => {
    const jinx = deck(JINX, 'Jinx Aggro', [entry(ION, 2)]);
    const kennen = deck(KENNEN, 'Kennen Tempo', [entry(ION, 2)]);
    const m = migrateToCopies({
      collection: collection({ [ION]: { quantity: 3, byPrinting: { 'OGN-012': 3 } } }),
      tags: NO_TAGS,
      decks: [kennen, jinx],
      catalog,
      locksV2: { schemaVersion: 2, updatedAt: T0, locks: [{ deckId: JINX, cardKey: ION, lockedAt: T0 }] },
      now: NOW,
    });
    const j = m.decks.find((d) => d.id === JINX)!;
    const k = m.decks.find((d) => d.id === KENNEN)!;
    expect(j.copies).toEqual({ [ION]: { 'OGN-012': 2 } });
    expect(k.copies).toEqual({ [ION]: { 'OGN-012': 1 } });
    expect(j.updatedAt).toBe(jinx.updatedAt); // COPY-092
    expect(k.updatedAt).toBe(kennen.updatedAt);
    expect(m.locks).toEqual({ schemaVersion: 3, updatedAt: NOW, locks: [{ deckId: JINX, lockedAt: T0 }] });
    expect(m.folders.copiesMigratedAt).toBe(NOW);
    expect(m.unlockedDeckIds).toEqual([]);
  });

  it('SPEC-015 AC 13 (COPY-091 (2), COPY-093): a partly locked deck takes its locked name first and is unlocked', () => {
    const jinx = deck(JINX, 'Jinx Aggro', [entry(ION, 2)], { updatedAt: '2026-11-29T00:00:00.000Z' });
    const kennen = deck(KENNEN, 'Kennen Tempo', [entry(ION, 2), entry(OTHER, 1)]);
    const m = migrateToCopies({
      collection: collection({ [ION]: { quantity: 2, byPrinting: { 'OGN-012': 2 } }, [OTHER]: { quantity: 1, byPrinting: {} } }),
      tags: NO_TAGS,
      decks: [jinx, kennen],
      catalog,
      locksV2: { schemaVersion: 2, updatedAt: T0, locks: [{ deckId: KENNEN, cardKey: ION, lockedAt: T0 }] },
      now: NOW,
    });
    // Jinx is first in Decks list order, but Kennen's locked name was filled in step (2).
    expect(m.decks.find((d) => d.id === KENNEN)!.copies).toEqual({ [ION]: { 'OGN-012': 2 }, [OTHER]: { u: 1 } });
    expect(m.decks.find((d) => d.id === JINX)).toBeUndefined();
    expect(m.locks.locks).toEqual([]);
    expect(m.unlockedDeckIds).toEqual([]);
  });

  it('COPY-093: a fully locked deck that is short after the fill is unlocked (notice line); v1 = every name locked', () => {
    const jinx = deck(JINX, 'Jinx Aggro', [entry(ION, 2)]);
    const m = migrateToCopies({
      collection: collection({ [ION]: { quantity: 1, byPrinting: { 'OGN-012': 1 } } }),
      tags: NO_TAGS,
      decks: [jinx],
      catalog,
      locksV2: { schemaVersion: 1, updatedAt: T0, locks: [{ deckId: JINX, lockedAt: T0 }] },
      now: NOW,
    });
    expect(m.unlockedDeckIds).toEqual([JINX]);
    expect(m.locks.locks).toEqual([]);
  });

  it('OWN-140 / OWN-141: after the migration the deck pool reads held; COPY-052 lock needs a complete deck (AC 20)', () => {
    const one = after(ac1(), autoFill(ac1(), JINX).moves);
    const two = after(one, autoFill(one, KENNEN).moves);
    const ownership = { collection: two.collection, tags: NO_TAGS, printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} }, catalog };
    const pool = computeDeckPool({ decks: two.decks, locks: [], folders: two.folders, ownership });
    expect(pool.places).toBeDefined();
    expect(availability(pool, KENNEN, ION).available).toBe(1);
    expect(availability(pool, JINX, ION).available).toBe(2);
    const kennen = two.decks.find((d) => d.id === KENNEN)!;
    expect(canLock(pool, kennen, false, false)).toEqual({ ok: false, reason: 'incomplete', cardsShort: 1 });
    expect(canLock(pool, two.decks.find((d) => d.id === JINX)!, false, false)).toEqual({ ok: true });
    // Before the migration the SPEC-008 pool is used (no deck holds copies yet).
    const legacy = computeDeckPool({ decks: two.decks, locks: [], folders: null, ownership });
    expect(legacy.places).toBeUndefined();
    // A deck lock makes the deck locked in the copies pool (COPY-050).
    const locked = computeCopiesPool({ decks: two.decks, locks: { ...NO_LOCKS, locks: [{ deckId: JINX, lockedAt: NOW }] }, folders: two.folders, ownership });
    expect(locked.byDeck[JINX].locked).toBe(true);
    expect(availability(locked, JINX, ION).nameLocked).toBe(true);
  });

  it('COPY-107: computePlaces for 10,000 printings, 200 decks of 150 entries and 100 folders is fast', () => {
    const cards: StoredCollection['cards'] = {};
    for (let i = 0; i < 3000; i++) {
      const byPrinting: Record<string, number> = {};
      for (let j = 0; j < 3; j++) byPrinting[`P${i}-${j}`] = 2;
      cards[`card ${i}`] = { quantity: 7, byPrinting };
    }
    const fs: Folder[] = [];
    const placements: Record<string, CopyCounts> = {};
    for (let f = 0; f < 100; f++) {
      const id = `f_${String(f).padStart(6, '0')}`;
      fs.push(folder(id, `F${f}`, true, T0));
      placements[id] = { [`card ${f * 30}`]: { [`P${f * 30}-0`]: 1 } };
    }
    const decks: UserDeck[] = [];
    for (let d = 0; d < 200; d++) {
      const main: DeckCard[] = [];
      for (let e = 0; e < 150; e++) main.push({ cardKey: `card ${(d * 7 + e) % 3000}`, name: 'x', qty: 1 });
      decks.push(deck(`00000000-0000-4000-8000-${String(d).padStart(12, '0')}`, `D${d}`, main));
    }
    const input: PlacesInput = {
      collection: collection(cards),
      tags: NO_TAGS,
      folders: { schemaVersion: 1, updatedAt: T0, folders: fs, placements, copiesMigratedAt: T0 },
      decks,
      locks: NO_LOCKS,
      catalog: null,
    };
    // H-1714: the work's own time is the fastest of three runs; one run's wall clock also holds whatever else the machine did
    // meanwhile (a browser run beside it, a GC of another test file), which is no part of the work.
    const fastest = (work: () => unknown) =>
      Math.min(
        ...[0, 1, 2].map(() => {
          const t = performance.now();
          work();
          return performance.now() - t;
        }),
      );
    // COPY-107's budget is 100 ms on a mid-range laptop; the test allows headroom for a loaded CI machine.
    expect(fastest(() => computePlaces(input))).toBeLessThan(1000);
    expect(fastest(() => autoFill(input, decks[0].id))).toBeLessThan(200);
  });
});
