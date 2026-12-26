/**
 * Test data for the deck formats (H-720; used by *.spec.ts only). A catalog with complete (invented) card attributes
 * built from the SPEC-002 engine fixtures, and `FORMAT_DECK`: KENNEN_1 without its Radiance-banned cards plus 3
 * `Fight or Flight` (banned in Standard since Mar 31, 2026; in 2v2 legal as of 2026-11-28 and banned as of 2026-12-26,
 * SPEC-002 LEGAL-F04, SPEC-005 AC 65), so the deck is otherwise legal in both formats as of 2026-11-28.
 */
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { nameKey } from '../../core/cards/name-key';
import type { CollectionCatalogView, DeckCard, PlayableCard, Printing, UserDeck } from '../../core/decks';
import { KENNEN_1, card, fixtureCards } from '../../core/legality/legality-fixtures';
import type { BanListFile, DeckInput, FormatsFile, LegalityCardView, LegalityData } from '../../core/legality/types';

export const FORMAT_DATA: LegalityData = { bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile };
/** Fight or Flight is still legal in 2v2 on this day. */
export const FORMAT_TODAY = '2026-11-28';
/** The first day Fight or Flight was read on the Rules Hub's 2v2 list (`2v2-seen-2026-12-26`). */
export const FORMAT_FOF_2V2_BANNED = '2026-12-26';
export const FORMAT_DECK_ID = '0b7c0000-0000-4000-8000-0000000000f1';
export const YI = 'Master Yi, Wuju Bladesman';

/** A SPEC-002 card view as the browser catalog's `PlayableCard` + one OGN printing each. */
export function catalogView(cards: readonly LegalityCardView[]): CollectionCatalogView {
  const out: CollectionCatalogView = {
    catalogVersion: '0.4+formats',
    sets: [{ code: 'OGN', name: 'Origins', setOrder: 1, releaseStatus: 'released', printingCount: cards.length }],
    cards: {},
    printings: {},
  };
  for (const c of cards) {
    const printingId = `p-${c.cardKey.replace(/ /g, '-')}`;
    const p: Printing = {
      printingId,
      cardKey: c.cardKey,
      setCode: 'OGN',
      collectorNumber: '001',
      publicCode: 'OGN-001',
      rarity: null,
      variant: { kind: 'base', label: null, evidence: null },
      art: { thumbnailUrl: null, fullUrl: null, artist: null },
    };
    const pc: PlayableCard = {
      cardKey: c.cardKey,
      name: c.name,
      type: c.type,
      category: c.category,
      domains: c.domains,
      isChampionUnit: c.isChampionUnit,
      championTag: c.championTag,
      isSignature: c.isSignature,
      isPreview: false,
      stats: { energy: null, might: null, cost: null, power: null },
      keywords: [],
      tags: [],
      text: '',
      flavorText: null,
      printingIds: [printingId],
      defaultPrintingId: printingId,
    };
    out.cards[c.cardKey] = pc;
    out.printings[printingId] = p;
  }
  return out;
}

const base = new Map(fixtureCards().map((c) => [c.cardKey, c]));
for (const c of [
  card(YI, { category: 'legend', domains: ['Chaos', 'Order'], championTag: 'Kennen' }),
  card('Fight or Flight'),
  card('Spare Spell'),
  card('Plain Spell'),
  card('Stealthy Pursuer'),
])
  base.set(c.cardKey, c);
export const FORMAT_CATALOG = catalogView([...base.values()]);

const toCard = (e: { name: string; qty: number }): DeckCard => ({ cardKey: nameKey(e.name), name: e.name, qty: e.qty });

/** A stored deck from a SPEC-002 `DeckInput`. */
export function deckOf(input: DeckInput, over: Partial<UserDeck> = {}): UserDeck {
  return {
    schemaVersion: 1,
    id: FORMAT_DECK_ID,
    name: 'Kennen Formats',
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'riot-text',
    notes: '',
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-11-22T10:00:00Z',
    catalogVersion: FORMAT_CATALOG.catalogVersion,
    legend: input.legend ? toCard({ name: input.legend, qty: 1 }) : null,
    champion: input.chosenChampion ? toCard({ name: input.chosenChampion, qty: 1 }) : null,
    main: input.main.map(toCard),
    sideboard: input.sideboard.map(toCard),
    runes: input.runes.map(toCard),
    battlefields: input.battlefields.map(toCard),
    ...over,
  };
}

/** KENNEN_1 without Nocturne and Rhasa (banned in both formats since Nov 23, 2026) and with `extra` in the main deck. */
export function formatInput(extra: { name: string; qty: number }[] = [{ name: 'Fight or Flight', qty: 3 }]): DeckInput {
  return {
    ...KENNEN_1,
    main: [...KENNEN_1.main.filter((x) => x.name !== 'Nocturne, Horrifying' && x.name !== 'Rhasa the Sunderer'), { name: 'Spare Spell', qty: 3 }, ...extra],
  };
}

/** SPEC-005 AC 65: a Standard deck with 3 Fight or Flight, otherwise legal in both formats (as of `FORMAT_TODAY`). */
export const FORMAT_DECK: UserDeck = deckOf(formatInput());
