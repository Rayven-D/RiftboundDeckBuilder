/**
 * SPEC-007 0.47 COLL-139 (b), (c), (d), (f), COLL-140, AC 96 (H-1641; RJ 2026-12-23: "Only show it if that specific card
 * print has a non foil version"; the data rule and the strings are *default, proposed*, Open question 32). The document
 * entries are the AC's examples: OGN-012 Normal and Foil, OGN-012a Foil only, UNL-T01 no entry.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { computePlaces } from '../../core/copies/copies';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../deck-detail/copies-fixtures';
import { FOIL_TEXT, foilCopiesIn, hasNonFoilVersion, typedFoil } from './foil-option';

const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-22T20:00:00+0000',
  syncedAt: '2026-12-22T21:00:00.000Z',
  p: { 'OGN-012': { id: 1, n: 0.4, f: 0.7 }, 'OGN-012a': { id: 2, f: 3.1 }, 'OGN-030': { id: 3, n: 0.1 } },
  stats: { linked: 3, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};
const print = (printingId: string, kind: string) => ({ printingId, variant: { kind } });

describe('SPEC-007 0.47 COLL-140 / AC 96: when a print has a non-foil version (H-1641)', () => {
  it('COLL-140 (1) / AC 96: with a usable document, an entry with a Normal price shows the control, an entry with only a Foil price hides it', () => {
    expect(hasNonFoilVersion(print('OGN-012', 'base'), DOC)).toBe(true);
    expect(hasNonFoilVersion(print('OGN-012a', 'alt-art'), DOC)).toBe(false);
    // The document wins over the kind both ways: a base print that is Foil only hides, an alt-art with a Normal price shows.
    expect(hasNonFoilVersion(print('OGN-012a', 'base'), DOC)).toBe(false);
    expect(hasNonFoilVersion(print('OGN-030', 'alt-art'), DOC)).toBe(true);
  });

  it('COLL-140 (2) / AC 96: no entry (UNL-T01) or no usable document (switch off, enabled false: the caller passes null): by variant kind, base shows; alt-art, overnumbered and special-alt hide', () => {
    expect(hasNonFoilVersion(print('UNL-T01', 'base'), DOC)).toBe(true);
    expect(hasNonFoilVersion(print('OGN-012', 'base'), null)).toBe(true);
    for (const kind of ['alt-art', 'overnumbered', 'special-alt']) expect(hasNonFoilVersion(print('X-1', kind), null)).toBe(false);
    // AC 96, the documented limit: a base print that is Foil only in the document shows the control with the switch off.
    expect(hasNonFoilVersion(print('OGN-012a', 'base'), null)).toBe(true);
  });

  it('COLL-140 builder reading: the kinds the rule does not name (showcase, signature, ultimate, promo, unknown) hide the control; no printing hides it', () => {
    for (const kind of ['showcase', 'signature', 'ultimate', 'promo', 'unknown']) expect(hasNonFoilVersion(print('X-1', kind), null)).toBe(false);
    expect(hasNonFoilVersion(null, DOC)).toBe(false);
  });
});

describe('SPEC-007 0.47 COLL-139 (b), (c): the counts of the place in view (H-1641)', () => {
  const places = () =>
    computePlaces({
      collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: { quantity: 4, byPrinting: { 'OGN-012': 4 }, marks: { 'OGN-012': { f: 2, p: 1 } } } } },
      tags: NO_TAGS,
      folders: { ...ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }), placementMarks: { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } } },
      decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })],
      locks: NO_LOCKS,
      catalog: ION_CATALOG,
    });

  it('COLL-139 (b): the number is the foil-only copies, <m> unmarked plus foil-only (promo copies not counted), per place in view', () => {
    const p = places();
    expect(foilCopiesIn(p, { kind: 'master' }, ION, 'OGN-012')).toEqual({ count: 2, max: 3 });
    expect(foilCopiesIn(p, { kind: 'folder', folderId: MAIN_BINDER }, ION, 'OGN-012')).toEqual({ count: 1, max: 1 });
    expect(foilCopiesIn(p, { kind: 'none' }, ION, 'OGN-012')).toEqual({ count: 1, max: 1 }); // Card Inbox: 2 copies, 1 foil, 1 promo
    expect(foilCopiesIn(p, { kind: 'decks' }, ION, 'OGN-012')).toEqual({ count: 0, max: 1 });
  });

  it('COLL-139 (c), IMP-083 (m2): a deck the app can only read does not count towards <m>', () => {
    expect(foilCopiesIn(places(), { kind: 'master' }, ION, 'OGN-012', (id) => id === JINX)).toEqual({ count: 2, max: 2 });
  });
});

describe('SPEC-007 0.47 COLL-139 (d), (f): the typed number and the strings (H-1641)', () => {
  it('COLL-139 (d): digits only; empty is nothing; leading zeros dropped; above <m> becomes <m> (AC 95: 7 of 3 becomes 3)', () => {
    expect(typedFoil('', 3)).toBeNull();
    expect(typedFoil('abc', 3)).toBeNull();
    expect(typedFoil('3', 3)).toBe(3);
    expect(typedFoil('7', 3)).toBe(3);
    expect(typedFoil('002', 3)).toBe(2);
    expect(typedFoil('1e1', 30)).toBe(11);
  });

  it('COLL-139 (b), (f): "Foil copies", "of 3", the group "Foil copies of OGN-012", "Fewer foil copies", "More foil copies", "Foil copies: 2 of 3"', () => {
    expect(FOIL_TEXT.label).toBe('Foil copies');
    expect(FOIL_TEXT.of(3)).toBe('of 3');
    expect(FOIL_TEXT.group('OGN-012')).toBe('Foil copies of OGN-012');
    expect(FOIL_TEXT.fewer).toBe('Fewer foil copies');
    expect(FOIL_TEXT.more).toBe('More foil copies');
    expect(FOIL_TEXT.announce(2, 3)).toBe('Foil copies: 2 of 3');
  });
});
