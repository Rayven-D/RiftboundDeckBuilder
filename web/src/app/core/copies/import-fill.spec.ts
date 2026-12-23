import type { CopyCounts, DeckCard, StoredCollection, StoredTags, UserDeck } from '../../shared/storage/records';
import type { CollectionCatalogView } from '../decks/types';
import {
  ION,
  ION_CATALOG,
  MAIN_BINDER,
  NO_LOCKS,
  NO_TAGS,
  SHOWCASE,
  ionFolders,
  lockedDecks,
} from '../../shared/deck-detail/copies-fixtures';
import { NONE, addedCardKeys, deckPlace, folderPlace, planImportFill } from './index';
import type { PlacesInput } from './types';

/**
 * H-960: SPEC-015 COPY-067 `planImportFill` (v0.4, H-958), ACs 24 to 33 (engine part). Example data of the ACs: decks
 * each needing 2 Ion Arc, Jinx Aggro created 2026-11-01 (edited 2026-12-01), Kennen Tempo created 2026-11-10 (edited
 * 2026-12-08), Rakan Midrange created 2026-11-20; Main binder (used for decks) and Showcase (not used).
 */

const GUST = 'gust';
const JINX = 'deck-jinx';
const KENNEN = 'deck-kennen';
const RAKAN = 'deck-rakan';

const catalog: CollectionCatalogView = {
  ...ION_CATALOG,
  cards: {
    ...ION_CATALOG.cards,
    [GUST]: { ...ION_CATALOG.cards[ION], cardKey: GUST, name: 'Gust', printingIds: ['OGN-020'], defaultPrintingId: 'OGN-020' },
  },
  printings: { ...ION_CATALOG.printings, 'OGN-020': { ...ION_CATALOG.printings['OGN-012'], printingId: 'OGN-020', cardKey: GUST, publicCode: 'OGN-020' } },
};

const entry = (cardKey: string, qty: number): DeckCard => ({ cardKey, name: cardKey === ION ? 'Ion Arc' : 'Gust', qty });

function deck(id: string, name: string, createdAt: string, updatedAt: string, copies?: CopyCounts, main: DeckCard[] = [entry(ION, 2)]): UserDeck {
  return {
    schemaVersion: 1,
    id,
    name,
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt,
    updatedAt,
    catalogVersion: 'test',
    legend: null,
    champion: null,
    main,
    sideboard: [],
    runes: [],
    battlefields: [],
    ...(copies ? { copies } : {}),
  };
}
const jinx = (copies?: CopyCounts) => deck(JINX, 'Jinx Aggro', '2026-11-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', copies);
const kennen = (copies?: CopyCounts, main?: DeckCard[]) =>
  deck(KENNEN, 'Kennen Tempo', '2026-11-10T00:00:00.000Z', '2026-12-08T00:00:00.000Z', copies, main);
const rakan = (copies?: CopyCounts) => deck(RAKAN, 'Rakan Midrange', '2026-11-20T00:00:00.000Z', '2026-11-20T00:00:00.000Z', copies);

function owned(cards: Record<string, Record<string, number>>): StoredCollection {
  return {
    schemaVersion: 1,
    updatedAt: '2026-12-09T00:00:00.000Z',
    catalogVersion: 'test',
    cards: Object.fromEntries(
      Object.entries(cards).map(([k, byPrinting]) => [k, { quantity: Object.values(byPrinting).reduce((a, b) => a + b, 0), byPrinting }]),
    ),
  };
}
const EMPTY: StoredCollection = { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: {} };

/** The state as the commit would leave it (COPY-067 (j)). */
function input(over: Partial<PlacesInput> & Pick<PlacesInput, 'collection' | 'decks'>): PlacesInput {
  return { tags: NO_TAGS, folders: ionFolders({}), locks: NO_LOCKS, catalog, ...over };
}
const ADDED_ION = new Set([ION]);
const summary = (p: ReturnType<typeof planImportFill>) => p.decks.map((d) => [d.deckName, d.taken]);

describe('H-960 SPEC-015 COPY-067 planImportFill (import fill, v0.4)', () => {
  it('COPY-067 AC 24 (b), (d): oldest createdAt first (not the most recently edited), each deck to the full before the next', () => {
    const plan = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 3 } }), decks: [kennen(), rakan(), jinx()] }), ADDED_ION);
    expect(summary(plan)).toEqual([
      ['Jinx Aggro', 2],
      ['Kennen Tempo', 1],
    ]); // Rakan Midrange takes 0 and isn't listed
    expect(plan.taken).toBe(3);
    expect(plan.decks[0].moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 2, from: NONE, to: deckPlace(JINX) }]);
    expect(plan.decks[1].moves).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(KENNEN) }]);
  });

  it('COPY-067 (b): equal createdAt falls back to id; never ordered by updatedAt', () => {
    const a = { ...rakan(), id: 'b-deck', name: 'B', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' };
    const b = { ...rakan(), id: 'a-deck', name: 'A', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-12-09T00:00:00.000Z' };
    const plan = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [a, b] }), ADDED_ION);
    expect(summary(plan)).toEqual([['A', 2]]);
  });

  it('COPY-067 AC 26 (a), (c), COPY-031: any free copy of an added card, Card Inbox then Main binder; Showcase (not for decks) untouched', () => {
    const plan = planImportFill(
      input({
        collection: owned({ [ION]: { 'OGN-012': 2, 'OGN-012a': 1 } }), // 1 just added (Card Inbox), 1 in Main binder, 1 in Showcase
        folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
        decks: [kennen()],
      }),
      ADDED_ION,
    );
    expect(plan.decks).toEqual([
      {
        deckId: KENNEN,
        deckName: 'Kennen Tempo',
        taken: 2,
        moves: [
          { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(KENNEN) },
          { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(KENNEN) },
        ],
      },
    ]);
  });

  it('COPY-067 AC 27 (c), COPY-040: an excluded copy is never taken, and a copy in a folder not used for decks is not either', () => {
    const tags: StoredTags = {
      schemaVersion: 3,
      updatedAt: '',
      tags: [{ id: 't_abc123', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: '2026-11-01T00:00:00.000Z' }],
      assignments: { 'p:OGN-012': ['t_abc123'] },
    };
    const excluded = planImportFill(
      input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), tags, decks: [kennen({ [ION]: { 'OGN-012': 1 } })] }),
      ADDED_ION,
    );
    expect(excluded).toEqual({ decks: [], taken: 0 });
    const inShowcase = planImportFill(
      input({
        collection: owned({ [ION]: { 'OGN-012': 1, 'OGN-012a': 1 } }),
        tags,
        folders: ionFolders({ [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }),
        decks: [kennen()],
      }),
      ADDED_ION,
    );
    expect(inShowcase).toEqual({ decks: [], taken: 0 });
  });

  it('COPY-067 AC 28 (b), (h), COPY-051: a locked deck and a read-only deck never take and are not listed', () => {
    const plan = planImportFill(
      input({
        collection: owned({ [ION]: { 'OGN-012': 5 } }), // 4 held, 1 added (Card Inbox)
        decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen({ [ION]: { 'OGN-012': 1 } }), rakan({ [ION]: { 'OGN-012': 1 } })],
        locks: lockedDecks(JINX),
        readOnlyDeckIds: new Set([KENNEN]),
      }),
      ADDED_ION,
    );
    expect(summary(plan)).toEqual([['Rakan Midrange', 1]]);
  });

  it('COPY-067 (h): a locked deck that stored data shows short still takes nothing', () => {
    const plan = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [jinx()], locks: lockedDecks(JINX) }), ADDED_ION);
    expect(plan).toEqual({ decks: [], taken: 0 });
  });

  it('COPY-067 AC 29 (a), (b): a deck imported before the cards arrived takes them on the later import', () => {
    const plan = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [kennen()] }), ADDED_ION);
    expect(summary(plan)).toEqual([['Kennen Tempo', 2]]);
  });

  it('COPY-067 AC 30 (a): only the cards the import added; a free Gust the import did not add stays in Card Inbox', () => {
    const plan = planImportFill(
      input({
        collection: owned({ [ION]: { 'OGN-012': 2 }, [GUST]: { 'OGN-020': 1 } }),
        decks: [kennen({ [ION]: { 'OGN-012': 1 } }, [entry(ION, 2), entry(GUST, 1)])],
      }),
      ADDED_ION,
    );
    expect(plan.decks.flatMap((d) => d.moves)).toEqual([{ cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 1, from: NONE, to: deckPlace(KENNEN) }]);
  });

  it('COPY-067 AC 31 (i): no deck short, or no free copy of an added card, gives an empty plan', () => {
    const full = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 3 } }), decks: [kennen({ [ION]: { 'OGN-012': 2 } })] }), ADDED_ION);
    expect(full).toEqual({ decks: [], taken: 0 });
    const noneFree = planImportFill(
      input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen()] }),
      ADDED_ION,
    );
    expect(noneFree).toEqual({ decks: [], taken: 0 });
    expect(planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [kennen()] }), new Set())).toEqual({ decks: [], taken: 0 });
  });

  it('COPY-067 AC 32 (a), COPY-063: Replace fills only the added part; a re-key with no net increase adds no card', () => {
    const before = owned({ [ION]: { 'OGN-012': 2 } });
    const after = owned({ [ION]: { 'OGN-012': 4 } });
    expect([...addedCardKeys(before, after)]).toEqual([ION]);
    const plan = planImportFill(input({ collection: after, decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen()] }), addedCardKeys(before, after));
    expect(summary(plan)).toEqual([['Kennen Tempo', 2]]);
    const reKeyed = addedCardKeys(owned({ [ION]: { u: 3 } }), owned({ [ION]: { 'OGN-012': 3 } }));
    expect(reKeyed.size).toBe(0);
  });

  it('COPY-067 (a): addedCardKeys are the cards whose quantity rose (a new card from an empty collection counts)', () => {
    expect([...addedCardKeys(null, owned({ [ION]: { 'OGN-012': 1 } }))]).toEqual([ION]);
    expect([...addedCardKeys(EMPTY, owned({ [ION]: { 'OGN-012': 1 }, [GUST]: { 'OGN-020': 1 } }))].sort()).toEqual([GUST, ION]);
    expect(addedCardKeys(owned({ [ION]: { 'OGN-012': 3 } }), owned({ [ION]: { 'OGN-012': 1 } })).size).toBe(0);
  });

  it('COPY-067 (e): take only; a deck holding extra or excluded copies keeps them and no copy leaves a deck', () => {
    const plan = planImportFill(
      input({
        collection: owned({ [ION]: { 'OGN-012': 5 } }),
        decks: [jinx({ [ION]: { 'OGN-012': 3 } }), kennen()], // Jinx holds 1 extra
      }),
      ADDED_ION,
    );
    expect(plan.decks.flatMap((d) => d.moves).every((m) => m.to.kind === 'deck' && m.from.kind !== 'deck')).toBe(true);
    expect(summary(plan)).toEqual([['Kennen Tempo', 2]]);
  });

  it('COPY-067 (j), COPY-034: pure and deterministic; the input is not changed', () => {
    const i = input({ collection: owned({ [ION]: { 'OGN-012': 3 } }), decks: [kennen(), jinx()] });
    const copy = structuredClone({ ...i, readOnlyDeckIds: undefined });
    const a = planImportFill(i, ADDED_ION);
    const b = planImportFill(i, ADDED_ION);
    expect(a).toEqual(b);
    expect({ ...i, readOnlyDeckIds: undefined }).toEqual(copy);
  });

  it('COPY-067 (c), OWN-061: a card the catalog no longer has is never taken', () => {
    const noIon = { ...catalog, cards: { [GUST]: catalog.cards[GUST] } };
    const plan = planImportFill(input({ collection: owned({ [ION]: { 'OGN-012': 2 } }), decks: [kennen()], catalog: noIon }), ADDED_ION);
    expect(plan).toEqual({ decks: [], taken: 0 });
  });
});
