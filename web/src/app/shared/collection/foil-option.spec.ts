/**
 * SPEC-007 0.47 COLL-139 (b), (c), (d), (f), COLL-140, AC 96 (H-1641; RJ 2026-12-23: "Only show it if that specific card
 * print has a non foil version"; the data rule and the strings are *default, proposed*, Open question 32). The document
 * entries are the AC's examples: OGN-012 Normal and Foil, OGN-012a Foil only, UNL-T01 no entry.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { computePlaces } from '../../core/copies/copies';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../deck-detail/copies-fixtures';
import { MARK_TEXT, hasNonFoilVersion, hasPromoVersion, markCopiesIn, typedCopies } from './foil-option';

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

  it('COLL-140 (2) (0.49) / AC 96: signature hides the control; every other kind (showcase, ultimate, promo, unknown, one added later) shows it; no printing hides it', () => {
    expect(hasNonFoilVersion(print('X-1', 'signature'), null)).toBe(false);
    for (const kind of ['showcase', 'ultimate', 'promo', 'unknown', 'some-new-kind']) expect(hasNonFoilVersion(print('X-1', kind), null)).toBe(true);
    expect(hasNonFoilVersion(null, DOC)).toBe(false);
  });

  it('COLL-140 (1), (2) (0.49): an entry with neither price decides nothing: by variant kind', () => {
    const doc: TcgPriceDoc = { ...DOC, p: { 'X-1': { id: 9 } } };
    expect(hasNonFoilVersion(print('X-1', 'base'), doc)).toBe(true);
    expect(hasNonFoilVersion(print('X-1', 'alt-art'), doc)).toBe(false);
  });
});

describe('SPEC-007 COLL-143: when a printing has a promo version (H-1765)', () => {
  it('COLL-143: only a printing id on the list; false for every printing while there is no list', () => {
    expect(hasPromoVersion('OGN-012', ['OGN-012', 'OGN-030'])).toBe(true);
    expect(hasPromoVersion('OGN-012a', ['OGN-012'])).toBe(false);
    for (const none of [null, undefined, []]) expect(hasPromoVersion('OGN-012', none)).toBe(false);
  });
});

describe('SPEC-007 0.47 COLL-139 (b), (c): the counts of the place in view (H-1641)', () => {
  const places = () =>
    computePlaces({
      collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: { quantity: 5, byPrinting: { 'OGN-012': 5 }, marks: { 'OGN-012': { f: 2, p: 1, fp: 1 } } } } },
      tags: NO_TAGS,
      folders: { ...ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }), placementMarks: { [MAIN_BINDER]: { [ION]: { 'OGN-012': { f: 1 } } } } },
      decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })],
      locks: NO_LOCKS,
      catalog: ION_CATALOG,
    });

  it('COLL-139 (b) (0.49), COLL-143 (c): foil = f + fp, promo = p + fp, <m> = all copies whatever their marks, per place in view', () => {
    const p = places();
    const read = (sel: Parameters<typeof markCopiesIn>[1]) => [markCopiesIn(p, sel, ION, 'OGN-012', 'foil'), markCopiesIn(p, sel, ION, 'OGN-012', 'promo')];
    // 5 copies, f 2, p 1, fp 1: Main binder 1 foil; the deck 1 unmarked; Card Inbox 1 foil, 1 promo, 1 both.
    expect(read({ kind: 'master' })).toEqual([{ count: 3, max: 5 }, { count: 2, max: 5 }]);
    expect(read({ kind: 'folder', folderId: MAIN_BINDER })).toEqual([{ count: 1, max: 1 }, { count: 0, max: 1 }]);
    expect(read({ kind: 'none' })).toEqual([{ count: 2, max: 3 }, { count: 2, max: 3 }]);
    expect(read({ kind: 'decks' })).toEqual([{ count: 0, max: 1 }, { count: 0, max: 1 }]);
  });

  it('COLL-139 (c), IMP-083 (m2): a deck the app can only read does not count towards <m>', () => {
    expect(markCopiesIn(places(), { kind: 'master' }, ION, 'OGN-012', 'foil', (id) => id === JINX)).toEqual({ count: 3, max: 4 });
  });
});

describe('SPEC-007 0.47 COLL-139 (d), (f): the typed number and the strings (H-1641)', () => {
  it('COLL-139 (d): digits only; empty is nothing; leading zeros dropped; above <m> becomes <m> (AC 95: 7 of 3 becomes 3)', () => {
    expect(typedCopies('', 3)).toBeNull();
    expect(typedCopies('abc', 3)).toBeNull();
    expect(typedCopies('3', 3)).toBe(3);
    expect(typedCopies('7', 3)).toBe(3);
    expect(typedCopies('002', 3)).toBe(2);
    expect(typedCopies('1e1', 30)).toBe(11);
  });

  it('COLL-139 (b), (f): "Foil copies", "of 3", the group "Foil copies of OGN-012", "Fewer foil copies", "More foil copies", "Foil copies: 2 of 3"', () => {
    expect(MARK_TEXT.foil.label).toBe('Foil copies');
    expect(MARK_TEXT.foil.of(3)).toBe('of 3');
    expect(MARK_TEXT.foil.group('OGN-012')).toBe('Foil copies of OGN-012');
    expect(MARK_TEXT.foil.fewer).toBe('Fewer foil copies');
    expect(MARK_TEXT.foil.more).toBe('More foil copies');
    expect(MARK_TEXT.foil.announce(2, 3)).toBe('Foil copies: 2 of 3');
  });
});
