/**
 * SPEC-003 fixture F1 (v0.5; live ids since v0.20.1, H-944), for the *.spec.ts files only: real printings cut from the
 * committed live snapshot `data/cards.json` (SPEC-001 0.5, `printingId` = Riot `id`), so ids, collector numbers,
 * variant kinds and Legend tags are Riot's, not invented. Each card keeps only its F1 printings. The one invented card
 * is `Ion Arc 2` (no printing; AC 29's exact-name guard only, not Riot data).
 *
 * `F1_EXTRA` adds printings outside F1 for single ACs: `VEN-SP1/006` (AC 48), `RAD-R02a` and `SFD-T01` (AC 64).
 */
import committedSnapshot from '../../../../../../data/cards.json';
import type { CollectionCatalogView, PlayableCard, Printing } from '../../../core/decks/types';

const LIVE = committedSnapshot as unknown as {
  catalogVersion: string;
  sets: CollectionCatalogView['sets'];
  cards: PlayableCard[];
  printings: Printing[];
};

/** F1 as SPEC-003 lists it: card → its F1 printings, the default (CARD-016) first. */
export const F1_PRINTINGS: Readonly<Record<string, readonly string[]>> = {
  'fury rune': ['OGN-007/298', 'OGN-007a/298'],
  'heart of the tempest': ['VEN-155/166', 'VEN-197/166', 'VEN-197*/166'],
  'kennen storm of shuriken': ['VEN-113/166', 'VEN-113a/166'],
  'kennen keeper of balance': ['VEN-135/166', 'VEN-135a/166'],
  'hextech ray': ['OGN-009/298'],
  gust: ['OGN-169/298'],
  'lightning rush': ['VEN-156/166'],
  'chaos rune': ['OGN-166/298', 'OGN-166a/298'],
  'order rune': ['OGN-214/298', 'OGN-214a/298'],
};

/** Printings outside F1 that single ACs add (AC 48: `Kai'Sa, Survivor`; AC 64: `Calm Rune`, `Mech`). */
export const F1_EXTRA: Readonly<Record<string, readonly string[]>> = {
  'kaisa survivor': ['VEN-SP1/006'],
  'calm rune': ['RAD-R02a'],
  mech: ['SFD-T01'],
};

/** Fixture F1 (plus `extra` cards) as a browser catalog view, from the live snapshot. A fresh object per call. */
export function fixtureF1(extra: Readonly<Record<string, readonly string[]>> = {}): CollectionCatalogView {
  const wanted: Record<string, readonly string[]> = { ...F1_PRINTINGS, ...extra };
  const byId = new Map(LIVE.printings.map((p) => [p.printingId, p]));
  const out: CollectionCatalogView = {
    catalogVersion: LIVE.catalogVersion,
    sets: LIVE.sets.map((s) => ({ ...s })).sort((a, b) => a.setOrder - b.setOrder),
    cards: {},
    printings: {},
  };
  for (const [cardKey, ids] of Object.entries(wanted)) {
    const card = LIVE.cards.find((c) => c.cardKey === cardKey);
    if (!card) throw new Error(`F1: no card ${cardKey} in data/cards.json`);
    for (const id of ids) {
      const p = byId.get(id);
      if (!p || p.cardKey !== cardKey) throw new Error(`F1: no printing ${id} of ${cardKey} in data/cards.json`);
      out.printings[id] = structuredClone(p);
    }
    const printingIds = card.printingIds.filter((id) => ids.includes(id));
    out.cards[cardKey] = { ...structuredClone(card), printingIds, defaultPrintingId: ids[0] };
  }
  // AC 29: the one invented card, no printing.
  out.cards['ion arc 2'] = {
    ...structuredClone(out.cards['gust']),
    cardKey: 'ion arc 2',
    name: 'Ion Arc 2',
    riotName: 'Ion Arc 2',
    printingIds: [],
    defaultPrintingId: '',
  };
  return out;
}
