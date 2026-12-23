/**
 * H-1514: SPEC-007 0.46 COLL-135 (l) and COLL-137 (FOIL and PROMO chips, mark tiles in every Collection place) and
 * SPEC-003 0.35 IMP-083 (j). The view model only: tiles, names, the dialog heading, counts per place, and the
 * actions' kinds. Ion Arc (`copies-fixtures`) is the SPEC-015 example data; counts are invented.
 */
import { describe, expect, it } from 'vitest';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesInput } from '../../core/copies/types';
import type { CollectionCard, StoredCollection } from '../storage/records';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../deck-detail/copies-fixtures';
import { variantChipKey } from '../deck/variant-chip';
import {
  baseEntryId,
  buildCollectionView,
  cardDetail,
  markOfEntryId,
  sortTiles,
  tileAccessibleName,
} from './collection-view';
import { MASTER, actionMark, cardPlaceDetail, copyKeyOf, countIn, deckBandOf, moveSources, placeCountLine, placeTiles } from './places-view';
import { spreadMoves } from '../../pages/collection/collection-select';

const collection = (card: CollectionCard): StoredCollection => ({ schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: card } });

/** OGN-012 ×6 (1 foil, 1 promo, 1 promo foil), OGN-012a ×1 (foil). */
const MARKED = collection({ quantity: 7, byPrinting: { 'OGN-012': 6, 'OGN-012a': 1 }, marks: { 'OGN-012': { f: 1, p: 1, fp: 1 }, 'OGN-012a': { f: 1 } } });

function view(c: StoredCollection, splitMarks = true, decks = [] as PlacesInput['decks']) {
  return buildCollectionView({
    ownership: { catalog: ION_CATALOG, collection: c, tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} } },
    decks,
    locks: [],
    banData: null,
    today: '2026-12-14',
    splitMarks,
  });
}

const places = (c: StoredCollection, over: Partial<PlacesInput> = {}) =>
  computePlaces({ collection: c, tags: NO_TAGS, folders: ionFolders({}), decks: [], locks: NO_LOCKS, catalog: ION_CATALOG, ...over });

describe('SPEC-007 COLL-137 (a), (b): foil and promo copies are their own tiles (H-1514)', () => {
  it('COLL-137 (a), (b): a printing\'s tiles sit together in the order unmarked, FOIL, PROMO, PROMO foil, each with its own count; a kind with 0 copies has no tile', () => {
    const v = view(MARKED);
    expect(v.tiles.map((t) => [t.entryId, t.mark ?? null, t.count])).toEqual([
      ['p:OGN-012', null, 3],
      ['p:OGN-012~f', 'f', 1],
      ['p:OGN-012~p', 'p', 1],
      ['p:OGN-012~fp', 'fp', 1],
      ['p:OGN-012a~f', 'f', 1], // no unmarked OGN-012a copy: no unmarked tile
    ]);
    // COLL-137 (d): the count line is unchanged (copies and distinct cards).
    expect(v.totals).toEqual({ copies: 7, cards: 1 });
    expect(placeCountLine(v.tiles)).toBe('7 copies of 1 card');
  });

  it('COLL-137 (h): without splitting (a friend\'s collection, decks) a printing is one tile with all its copies', () => {
    const v = view(MARKED, false);
    expect(v.tiles.map((t) => [t.entryId, t.count, t.mark ?? null])).toEqual([
      ['p:OGN-012', 6, null],
      ['p:OGN-012a', 1, null],
    ]);
  });

  it('COLL-137 (b): the Copies sort keeps a printing\'s tiles together (they share the printing\'s count)', () => {
    const c = collection({ quantity: 5, byPrinting: { 'OGN-012': 2, 'OGN-012a': 3 }, marks: { 'OGN-012a': { f: 2 } } });
    const v = view(c);
    expect(sortTiles(v.tiles, 'copies').map((t) => t.entryId)).toEqual(['p:OGN-012a', 'p:OGN-012a~f', 'p:OGN-012']);
  });

  it('COLL-137 (g): a mark tile\'s tag target and copy key are its printing\'s', () => {
    expect(baseEntryId('p:OGN-012~fp')).toBe('p:OGN-012');
    expect(markOfEntryId('p:OGN-012~fp')).toBe('fp');
    expect(markOfEntryId('p:OGN-012')).toBeNull();
    expect(copyKeyOf('p:OGN-012~f')).toBe('OGN-012');
    expect(copyKeyOf('u:ion arc~p')).toBe('u');
  });
});

describe('SPEC-007 COLL-137 (c): names and the dialog heading (H-1514)', () => {
  it('COLL-137 (c) / AC 92: the tile name adds ", foil" / ", promo" / ", promo foil" after the printing label', () => {
    const v = view(MARKED);
    const card = v.cards.get(ION);
    const names = v.tiles.map((t) => tileAccessibleName(t, card));
    expect(names[0]).toBe('Ion Arc, OGN-012, 3 copies');
    expect(names[1]).toBe('Ion Arc, OGN-012, foil, 1 copy');
    expect(names[2]).toBe('Ion Arc, OGN-012, promo, 1 copy');
    expect(names[3]).toBe('Ion Arc, OGN-012, promo foil, 1 copy');
    expect(names[4]).toBe('Ion Arc, OGN-012a Showcase, foil, 1 copy');
  });

  it('COLL-137 (c) / AC 92: the dialog heading adds "Foil"; the "You own" lines count each printing\'s copies together', () => {
    const v = view(MARKED);
    const d = cardDetail(v, 'p:OGN-012~f')!;
    expect(d.printingLabel).toBe('OGN-012 Foil');
    expect(d.printingCount).toBe('1 copy');
    expect(cardDetail(v, 'p:OGN-012~fp')!.printingLabel).toBe('OGN-012 Promo foil');
    expect(cardDetail(v, 'p:OGN-012')!.printingLabel).toBe('OGN-012');
    expect(d.ownedHeading).toBe('You own 7 across all printings');
    expect(d.printings.map((p) => [p.text, p.current, p.entryId])).toEqual([
      ['6 × OGN-012', true, 'p:OGN-012'],
      ['1 × OGN-012a Showcase', false, 'p:OGN-012a~f'],
    ]);
  });
});

describe('SPEC-007 COLL-135 (l): FOIL and PROMO chips (H-1514)', () => {
  it('COLL-135 (l) (2): SIG > ULT > SP > AA > ON > PROMO > FOIL; a foil-and-promo tile shows PROMO', () => {
    expect(variantChipKey(null, 'base', 'f')).toBe('foil');
    expect(variantChipKey(null, 'base', 'p')).toBe('promo');
    expect(variantChipKey(null, 'base', 'fp')).toBe('promo');
    expect(variantChipKey(['Alt Art'], 'alt-art', 'f')).toBe('aa');
    expect(variantChipKey(['Overnumber'], 'overnumbered', 'p')).toBe('on');
    expect(variantChipKey(null, 'showcase', null)).toBeNull();
  });
});

describe('SPEC-007 COLL-137 (e), (f) / SPEC-015 COPY-108: mark tiles in every place (H-1514)', () => {
  // AC 92's shape on Ion Arc: OGN-012 ×3 (1 foil); Main binder holds the 2 unmarked; Card Inbox the foil one.
  const AC92 = collection({ quantity: 3, byPrinting: { 'OGN-012': 3 }, marks: { 'OGN-012': { f: 1 } } });
  const inBinder = ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } });

  it('COLL-137 (e) / AC 92: Main binder shows one unmarked tile ×2 and no FOIL tile; Card Inbox shows the FOIL tile and no unmarked tile', () => {
    const v = view(AC92);
    const p = places(AC92, { folders: inBinder });
    expect(placeTiles(v, p, { kind: 'folder', folderId: MAIN_BINDER }).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 2]]);
    expect(placeTiles(v, p, { kind: 'none' }).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012~f', 1]]);
    expect(placeTiles(v, p, MASTER).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 2], ['p:OGN-012~f', 1]]);
  });

  it('COLL-137 (e) / AC 92: after the foil copy moves to Main binder, the binder shows ×2 and a FOIL tile; Card Inbox has no OGN-012 tile', () => {
    const v = view(AC92);
    const p = places(AC92, {
      folders: { ...ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 3 } } }), placementMarks: { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } } },
    });
    expect(placeTiles(v, p, { kind: 'folder', folderId: MAIN_BINDER }).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 2], ['p:OGN-012~f', 1]]);
    expect(placeTiles(v, p, { kind: 'none' })).toEqual([]);
  });

  it('COLL-137 (e): In decks shows a deck\'s marked copies as their own tile (copyMarks)', () => {
    const jinx = { ...ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), copyMarks: { [ION]: { 'OGN-012': { f: 1 } } } };
    const v = view(AC92, true, [jinx]);
    const p = places(AC92, { decks: [jinx] });
    expect(placeTiles(v, p, { kind: 'decks' }).map((t) => [t.entryId, t.count])).toEqual([['p:OGN-012', 1], ['p:OGN-012~f', 1]]);
    const names = new Map([[JINX, 'Jinx Aggro']]);
    expect(deckBandOf(p, names, ION, 'OGN-012', 'f')).toEqual({ copies: 1, decks: ['Jinx Aggro'] });
    expect(deckBandOf(p, names, ION, 'OGN-012')).toEqual({ copies: 2, decks: ['Jinx Aggro'] });
  });

  it('COLL-137 (f): the card dialog\'s counts and Remove maximum are the tile\'s kind in that place', () => {
    const p = places(AC92, {
      folders: { ...ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 3 } } }), placementMarks: { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } } },
    });
    const names = { folders: ionFolders({}).folders, decks: [], locked: new Set<string>(), tags: NO_TAGS, printingLabel: () => 'OGN-012' };
    const sel = { kind: 'folder' as const, folderId: MAIN_BINDER };
    expect(countIn(p, sel, ION, 'OGN-012', 'f')).toBe(1);
    expect(countIn(p, sel, ION, 'OGN-012', 'n')).toBe(2);
    expect(cardPlaceDetail(p, names, sel, ION, 'OGN-012', 'f')).toMatchObject({ lead: 'In this folder: 1 copy', remove: 1 });
    expect(cardPlaceDetail(p, names, sel, ION, 'OGN-012', 'n')).toMatchObject({ lead: 'In this folder: 2 copies', remove: 2 });
    // COPY-108 (c): the Move dialog's sources carry the place's marked copies.
    expect(moveSources(p, ION, names).map((s) => [s.name, [...s.byKey], s.marks ? [...s.marks] : null])).toEqual([
      ['Main binder', [['OGN-012', 3]], [['OGN-012', { f: 1 }]]],
    ]);
  });

  it('COLL-137 (f): an action names the tile\'s kind; an unmarked tile names `n` only where the place holds marked copies', () => {
    expect(actionMark('f', undefined)).toBe('f');
    expect(actionMark('n', { f: 1 })).toBe('n');
    expect(actionMark('n', undefined)).toBeUndefined();
    expect(actionMark(undefined, { f: 1 })).toBeUndefined();
  });

  it('COPY-024 (a) / COPY-108 (c): Select mode\'s Move to… spreads each tile\'s kind only over sources of that kind', () => {
    const sources = [
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n' as const, count: 2, from: { kind: 'none' as const }, to: { kind: 'none' as const } },
      { cardKey: ION, copyKey: 'OGN-012', mark: 'f' as const, count: 1, from: { kind: 'none' as const }, to: { kind: 'none' as const } },
    ];
    const to = { kind: 'folder' as const, folderId: MAIN_BINDER };
    expect(spreadMoves([{ cardKey: ION, copyKey: 'OGN-012', mark: 'f', count: 1, from: { kind: 'none' }, to }], sources)).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', mark: 'f', count: 1, from: { kind: 'none' }, to },
    ]);
    expect(spreadMoves([{ cardKey: ION, copyKey: 'OGN-012', count: 5, from: { kind: 'none' }, to }], sources)).toEqual([
      { cardKey: ION, copyKey: 'OGN-012', mark: 'n', count: 2, from: { kind: 'none' }, to },
    ]);
  });
});
