/**
 * SPEC-001 CARD-085, AC 25, AC 33 (H-1764): stand-ins never change a legality result. Every fixture deck, in both
 * formats, on the committed card data: no list, a switched-off list and a full list give the same result.
 */
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { withStandIns } from '../../shared/cards/stand-ins';
import { R01, FURY, REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import { FORMAT_DECK } from '../../shared/deck-detail/format-fixtures';
import { deckFormats } from '../../shared/deck-detail/format-legality';
import { evaluateLegality, legalityCatalog, toDeckInput } from './index';
import { KENNEN_1, RIVEN_2 } from './legality-fixtures';
import type { BanListFile, DeckInput, FormatsFile, LegalityFormatId } from './types';

const BANS = banlistJson as unknown as BanListFile;
const FORMATS = formatsJson as unknown as FormatsFile;
const TODAY = '2026-12-24';
const CATALOGS = {
  'a switched-off list': withStandIns(REAL, listDoc({ enabled: false })).view,
  'a full list': withStandIns(REAL, listDoc()).view,
};
const run = (deck: DeckInput, format: LegalityFormatId, catalog = REAL) => evaluateLegality({ deck, format, asOf: TODAY }, legalityCatalog(catalog), BANS, FORMATS);

const DECKS: Record<string, DeckInput> = {
  'Kennen (Vancouver 1st)': KENNEN_1,
  'Riven (Vancouver 2nd)': RIVEN_2,
  'Kennen without its banned cards': toDeckInput(FORMAT_DECK),
  'a deck with cards that have stand-ins': {
    ...KENNEN_1,
    main: [...KENNEN_1.main.slice(1), { name: 'Gust', qty: 3 }, { name: 'Abandon', qty: 2 }],
    runes: [{ name: 'Fury Rune', qty: 12 }],
    battlefields: [{ name: "Aspirant's Climb", qty: 1 }, { name: 'Packed Amphitheater', qty: 1 }, { name: 'Star Spring', qty: 1 }],
  },
};

describe('SPEC-001 CARD-085: legality without and with the stand-in list (H-1764)', () => {
  for (const [name, deck] of Object.entries(DECKS))
    for (const format of ['standard', '2v2'] as const)
      it(`CARD-085 / AC 25: ${name}, ${format}: no list, a switched-off list and a full list give the identical result`, () => {
        const without = run(deck, format);
        expect(without.rules.length).toBeGreaterThan(0);
        for (const [list, catalog] of Object.entries(CATALOGS)) expect(run(deck, format, catalog), list).toEqual(without);
      });

  it('CARD-085: the evaluator reads the very same card data object, so nothing of a stand-in reaches it', () => {
    for (const catalog of Object.values(CATALOGS)) expect(legalityCatalog(catalog)).toBe(legalityCatalog(REAL));
  });

  it('CARD-085: a deck holding stand-in copies has the result of the same deck holding Riot’s printing', () => {
    const deck = { ...FORMAT_DECK, runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 12 }] };
    const holds = (id: string) => ({ ...deck, copies: { [FURY]: { [id]: 3 } } });
    for (const format of ['standard', '2v2'] as const) {
      const riot = run(toDeckInput(holds('OGN-007/298')), format);
      expect(run(toDeckInput(holds(R01)), format, CATALOGS['a full list'])).toEqual(riot);
      expect(run(toDeckInput(holds(R01)), format, CATALOGS['a switched-off list'])).toEqual(riot);
    }
  });

  it('CARD-085: Deck detail’s format chips and rule check are the same with the list', () => {
    const data = { bans: BANS, formats: FORMATS };
    for (const format of ['standard', '2v2'] as const) {
      const without = deckFormats(data, REAL, FORMAT_DECK, format, TODAY);
      for (const catalog of Object.values(CATALOGS)) expect(deckFormats(data, catalog, FORMAT_DECK, format, TODAY)).toEqual(without);
    }
  });
});
