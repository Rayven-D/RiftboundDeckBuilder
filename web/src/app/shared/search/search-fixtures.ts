/**
 * Test builders for SPEC-014 (spec files only). Card names are fixture or research names; every attribute value is an
 * invented test value (SEARCH-007), since the live data leaves most of them Unknown until H-020.
 */
import { nameKey } from '../../core/cards/name-key';
import type {
  CardSet,
  CollectionCatalogView,
  PlayableCard,
  Printing,
  StoredCollection,
  VariantKind,
} from '../../core/decks';

export interface PrintingSpec {
  set: string;
  number: string;
  rarity?: string | null;
  variant?: VariantKind;
  artist?: string | null;
}

export interface FixtureCard {
  card: PlayableCard;
  printings: Printing[];
}

export const SETS: CardSet[] = [
  { code: 'OGN', name: 'Origins', setOrder: 1, releaseStatus: 'released', printingCount: 300 },
  { code: 'SFD', name: 'Spiritforged', setOrder: 2, releaseStatus: 'released', printingCount: 200 },
];

/** A card with invented attribute values; `printings` default to one OGN printing. */
export function fixtureCard(
  name: string,
  attrs: Partial<Omit<PlayableCard, 'cardKey' | 'name' | 'stats'>> & { stats?: Partial<PlayableCard['stats']> } = {},
  printings: PrintingSpec[] = [{ set: 'OGN', number: '001' }],
): FixtureCard {
  const cardKey = nameKey(name);
  const ps = printings.map(
    (p): Printing => ({
      printingId: `p:${cardKey}:${p.set}-${p.number}`,
      cardKey,
      setCode: p.set,
      collectorNumber: p.number,
      publicCode: `${p.set}-${p.number}`,
      rarity: p.rarity ?? null,
      variant: { kind: p.variant ?? 'unknown', label: null, evidence: null },
      art: { thumbnailUrl: `https://example.test/${cardKey}-${p.number}.png`, fullUrl: null, artist: p.artist ?? null },
    }),
  );
  const { stats, ...rest } = attrs;
  const card: PlayableCard = {
    cardKey,
    name,
    type: 'Unit',
    category: 'unit',
    domains: null,
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    ...rest,
    stats: { energy: null, might: null, cost: null, power: null, ...stats },
    printingIds: ps.map((p) => p.printingId),
    defaultPrintingId: ps[0].printingId,
  };
  return { card, printings: ps };
}

export function catalogOf(cards: readonly FixtureCard[], sets: CardSet[] = SETS): CollectionCatalogView {
  return {
    catalogVersion: 'fixture-search-1',
    sets,
    cards: Object.fromEntries(cards.map((c) => [c.card.cardKey, c.card])),
    printings: Object.fromEntries(cards.flatMap((c) => c.printings.map((p) => [p.printingId, p]))),
  };
}

/** Owns `byPrinting` copies per printing (index into the card's printings) plus `unassigned` copies. */
export function ownAll(
  owned: readonly { card: FixtureCard; copies: readonly number[]; unassigned?: number }[],
): StoredCollection {
  const cards: StoredCollection['cards'] = {};
  for (const o of owned) {
    const byPrinting: Record<string, number> = {};
    o.copies.forEach((n, i) => {
      if (n > 0) byPrinting[o.card.printings[i].printingId] = n;
    });
    const assigned = o.copies.reduce((s, n) => s + n, 0);
    cards[o.card.card.cardKey] = { quantity: assigned + (o.unassigned ?? 0), byPrinting };
  }
  return { schemaVersion: 1, updatedAt: '2026-11-29T00:00:00.000Z', catalogVersion: 'fixture-search-1', cards };
}
