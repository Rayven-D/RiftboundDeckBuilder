/**
 * Fixture values for the deck stats (SPEC-005 OWN-139: built and tested on fixture values until H-020).
 * `statsFixtureDeck()` is SPEC-005 AC 54's deck; `Gust` is SPEC-006 AC 60's added card. Used by the unit tests and
 * by the styleguide preview (no real card data carries energy, might or domains yet).
 */
import type { CollectionCatalogView, PlayableCard, UserDeck } from './types';

interface StatsCardSpec {
  key: string;
  name: string;
  category?: PlayableCard['category'];
  energy?: number | null;
  might?: number | null;
  domains?: string[] | null;
}

export function statsCard(s: StatsCardSpec): PlayableCard {
  const pid = `${s.key}-p1`;
  return {
    cardKey: s.key,
    name: s.name,
    type: s.category === 'legend' ? 'Legend' : 'Unit',
    category: s.category ?? 'unit',
    domains: s.domains === undefined ? [] : s.domains,
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    stats: { energy: s.energy ?? null, might: s.might ?? null, cost: null, power: null },
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    printingIds: [pid],
    defaultPrintingId: pid,
  };
}

/** AC 54: Legend [Fury, Calm]; A…H as listed; X is a Sideboard card; R a rune, BF a battlefield. */
export const STATS_FIXTURE_CARDS: PlayableCard[] = [
  statsCard({ key: 'st-legend', name: 'Fixture Legend', category: 'legend', domains: ['Fury', 'Calm'] }),
  statsCard({ key: 'st-a', name: 'Fixture A', energy: 1, domains: ['Fury'], might: 2 }),
  statsCard({ key: 'st-b', name: 'Fixture B', energy: 2, domains: ['Calm'], might: 3 }),
  statsCard({ key: 'st-c', name: 'Fixture C', energy: 2, domains: ['Fury', 'Calm'], might: 4 }),
  statsCard({ key: 'st-d', name: 'Fixture D', energy: 2, domains: ['Fury'], might: null }),
  statsCard({ key: 'st-e', name: 'Fixture E', energy: 3, domains: [], might: null }),
  statsCard({ key: 'st-f', name: 'Fixture F', energy: 9, domains: ['Chaos'], might: 7 }),
  statsCard({ key: 'st-g', name: 'Fixture G', energy: 0, domains: ['Calm'], might: null }),
  statsCard({ key: 'st-h', name: 'Fixture H', category: 'champion', energy: 4, domains: ['Fury'], might: 5 }),
  statsCard({ key: 'st-x', name: 'Fixture X', energy: 1, domains: ['Fury'], might: 9 }),
  statsCard({ key: 'st-rune', name: 'Fixture Rune', category: 'rune', energy: 0, domains: ['Fury'] }),
  statsCard({ key: 'st-bf', name: 'Fixture Battlefield', category: 'battlefield', energy: 0, domains: [] }),
  statsCard({ key: 'st-gust', name: 'Gust', energy: 1, domains: ['Fury'], might: null }),
];

export function statsFixtureCatalog(extra: PlayableCard[] = []): CollectionCatalogView {
  const cards: CollectionCatalogView['cards'] = {};
  const printings: CollectionCatalogView['printings'] = {};
  [...STATS_FIXTURE_CARDS, ...extra].forEach((c, i) => {
    cards[c.cardKey] = c;
    printings[c.defaultPrintingId] = {
      printingId: c.defaultPrintingId,
      cardKey: c.cardKey,
      setCode: 'OGN',
      collectorNumber: String(i + 1).padStart(3, '0'),
      publicCode: null,
      rarity: null,
      variant: { kind: 'base', label: null, evidence: null },
      art: { thumbnailUrl: null, fullUrl: null, artist: null },
    };
  });
  return { catalogVersion: '0.3+stats-fixture', sets: [], cards, printings };
}

const entry = (key: string, qty: number) => ({ cardKey: key, name: STATS_FIXTURE_CARDS.find((c) => c.cardKey === key)?.name ?? key, qty });

/** SPEC-005 AC 54's deck (13 counted copies). */
export function statsFixtureDeck(): UserDeck {
  return {
    schemaVersion: 1,
    id: 'deck-stats-fixture',
    name: 'Stats fixture',
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'plain-text',
    notes: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    catalogVersion: '0.3+stats-fixture',
    legend: entry('st-legend', 1),
    champion: entry('st-h', 1),
    main: [entry('st-a', 3), entry('st-b', 2), entry('st-c', 1), entry('st-d', 1), entry('st-e', 2), entry('st-f', 1), entry('st-g', 2)],
    sideboard: [entry('st-x', 3)],
    runes: [entry('st-rune', 12)],
    battlefields: [entry('st-bf', 3)],
  };
}
