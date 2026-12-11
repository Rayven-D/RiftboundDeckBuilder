import { computeDeckStats, deckDomainsLine } from './deck-stats';
import { STATS_FIXTURE_CARDS, statsFixtureCatalog, statsFixtureDeck } from './deck-stats-fixtures';
import type { CollectionCatalogView } from './types';

/** The AC 54 fixture with the stored lower-case slugs real card data has (CARD-025). */
function lowerCaseCatalog(): CollectionCatalogView {
  const cat = statsFixtureCatalog();
  const cards: CollectionCatalogView['cards'] = {};
  for (const c of STATS_FIXTURE_CARDS) cards[c.cardKey] = { ...c, domains: c.domains?.map((d) => d.toLowerCase()) ?? null };
  return { ...cat, cards };
}

describe('CARD-058 (a) deck stats show capitalised domain names (H-980)', () => {
  it('CARD-058 (a): lower-case slugs give the same segment labels as the AC 54 fixture (Fury, Calm, "Fury + Calm", Chaos)', () => {
    const upper = computeDeckStats(statsFixtureDeck(), statsFixtureCatalog().cards);
    const lower = computeDeckStats(statsFixtureDeck(), lowerCaseCatalog().cards);
    expect(lower.distribution.map((d) => d.label)).toEqual(upper.distribution.map((d) => d.label));
    expect(lower.distribution.map((d) => d.label)).toEqual(['Fury', 'Calm', 'Fury + Calm', 'No domain', 'Chaos']);
    // The stored values are unchanged (colours and matching read them).
    expect(lower.distribution[0].domains).toEqual(['fury']);
  });

  it('CARD-058 (a): "Deck domains: Fury and Calm" from the slugs', () => {
    expect(deckDomainsLine(['fury', 'calm'])).toBe('Deck domains: Fury and Calm');
    expect(deckDomainsLine(['chaos', 'order', 'mind'])).toBe('Deck domains: Chaos, Order and Mind');
  });
});
