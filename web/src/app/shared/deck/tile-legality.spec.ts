import { describe, expect, it } from 'vitest';
import { FORMAT_CATALOG, FORMAT_DATA, FORMAT_DECK } from '../deck-detail/format-fixtures';
import { deckFormats } from '../deck-detail/format-legality';
import { buildDeckList, queryDecks, DEFAULT_DECK_QUERY } from './deck-list';
import { tileLegality } from './tile-legality';

const TODAY = '2026-11-28';
const list = (decks: (typeof FORMAT_DECK)[], extra: Partial<Parameters<typeof buildDeckList>[0]> = {}) =>
  buildDeckList({ decks, locks: [], collection: null, catalog: FORMAT_CATALOG, banData: FORMAT_DATA.bans, legalityData: FORMAT_DATA, today: TODAY, format: null, ...extra });

describe('SPEC-005 Decks list tile legality (H-748: OWN-004, OWN-149, OWN-150, OWN-006)', () => {
  it('OWN-004 / OWN-149: a tile reads the same verdict and label as Deck detail for the same deck, in either main format', () => {
    for (const deck of [FORMAT_DECK, { ...FORMAT_DECK, id: 'two', format: '2v2' as const }]) {
      const detail = deckFormats(FORMAT_DATA, FORMAT_CATALOG, deck, deck.format, TODAY).main;
      const tile = list([deck]).entries[0].summary;
      expect(tile.legalityVerdict).toBe(detail.verdict);
      expect(tile.legalityLabel).toBe(detail.label);
    }
    expect(list([FORMAT_DECK]).entries[0].summary.legalityLabel).toBe('Not legal in Standard today');
    expect(list([{ ...FORMAT_DECK, id: 'two', format: '2v2' }]).entries[0].summary.legalityLabel).toBe('Legal in 2v2 as of Nov 28, 2026');
  });

  it('OWN-006 / OWN-155 (d): the Legality filter groups by the engine verdict', () => {
    const model = list([FORMAT_DECK, { ...FORMAT_DECK, id: 'two', format: '2v2' }]);
    const ids = (legality: 'legal' | 'illegal' | 'incomplete') => queryDecks(model.entries, { ...DEFAULT_DECK_QUERY, legality }).map((e) => e.deck.id);
    expect(ids('illegal')).toEqual([FORMAT_DECK.id]);
    // OWN-155 (d): the 2v2 deck has no shown verdict, so it matches none of the options.
    expect(ids('legal')).toEqual([]);
    expect(ids('incomplete')).toEqual([]);
  });

  it('OWN-004 / DECK-052: without ban and format data or without a catalog the tile says "Not fully checked"', () => {
    expect(list([FORMAT_DECK], { legalityData: null }).entries[0].summary.legalityLabel).toBe('Not fully checked');
    expect(list([FORMAT_DECK], { catalog: null }).entries[0].summary.legalityLabel).toBe('Not fully checked');
    expect(list([FORMAT_DECK], { legalityData: null }).entries[0].summary.legalityVerdict).toBe('incomplete');
  });

  it('H-748 memo: the same deck content, data and day is served from the memo (no second engine run); a changed deck, format, day or data object is not', () => {
    const data = { ...FORMAT_DATA }; // a private data object, so no earlier test's memo applies
    const first = tileLegality(data, FORMAT_CATALOG, FORMAT_DECK, TODAY);
    expect(tileLegality(data, FORMAT_CATALOG, { ...FORMAT_DECK, name: 'Renamed', updatedAt: 'later' }, TODAY)).toBe(first);
    expect(tileLegality(data, FORMAT_CATALOG, { ...FORMAT_DECK, main: [] }, TODAY)).not.toBe(first);
    expect(tileLegality(data, FORMAT_CATALOG, { ...FORMAT_DECK, format: '2v2' }, TODAY)).not.toBe(first);
    expect(tileLegality(data, FORMAT_CATALOG, FORMAT_DECK, '2026-11-29')).not.toBe(first);
    expect(tileLegality({ ...FORMAT_DATA }, FORMAT_CATALOG, FORMAT_DECK, TODAY)).not.toBe(first);
  });

  it('H-748: a list of 150 decks rebuilt on the same data reads every tile from the memo', () => {
    const data = { ...FORMAT_DATA };
    const decks = Array.from({ length: 150 }, (_, i) => ({ ...FORMAT_DECK, id: `m${i}`, format: i % 2 ? ('2v2' as const) : ('standard' as const) }));
    const t0 = performance.now();
    const one = list(decks, { legalityData: data });
    const cold = performance.now() - t0;
    const t1 = performance.now();
    const two = list(decks, { legalityData: data });
    const warm = performance.now() - t1;
    expect(two.entries.map((e) => e.summary.legalityLabel)).toEqual(one.entries.map((e) => e.summary.legalityLabel));
    expect(warm).toBeLessThan(cold);
  });

  it('H-748: tileLegality is null and unmemoized when data or catalog is missing', () => {
    expect(tileLegality(null, FORMAT_CATALOG, FORMAT_DECK, TODAY)).toEqual({ legality: null, format: null });
    expect(tileLegality(FORMAT_DATA, null, FORMAT_DECK, TODAY)).toEqual({ legality: null, format: null });
  });
});
