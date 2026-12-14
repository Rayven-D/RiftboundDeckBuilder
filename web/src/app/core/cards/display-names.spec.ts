import type { PlayableCard } from '../decks/types';
import committedSnapshot from '../../../../../data/cards.json';
import { cardTypeLabel, displayName, domainDisplayName, sameDomain, sameSlug, slugDisplayName } from './display-names';
import { legendAliases, nameLookup } from './name-key';

const t = (category: PlayableCard['category'], isChampionUnit: boolean | null = null) => cardTypeLabel({ category, isChampionUnit });

describe('SPEC-001 CARD-058 display names (H-980)', () => {
  it('CARD-058 (a) / AC 19: the six slugs display capitalised; the stored value is unchanged', () => {
    const slugs = ['chaos', 'body', 'calm', 'fury', 'mind', 'order'];
    expect(slugs.map(domainDisplayName)).toEqual(['Chaos', 'Body', 'Calm', 'Fury', 'Mind', 'Order']);
    const domains = ['calm']; // OGN-042/298 Calm Rune
    expect(domainDisplayName(domains[0])).toBe('Calm');
    expect(domains).toEqual(['calm']);
  });

  it('CARD-058 (a): a slug of several words is capitalised word by word; an already capitalised name stays', () => {
    expect(domainDisplayName('deep sea')).toBe('Deep Sea');
    expect(domainDisplayName('Fury')).toBe('Fury');
  });

  it('CARD-058 (a): domains compare case-insensitively', () => {
    expect(sameDomain('fury', 'Fury')).toBe(true);
    expect(sameDomain('fury', 'FURY')).toBe(true);
    expect(sameDomain('fury', 'calm')).toBe(false);
  });

  it('CARD-058 (b) / AC 19: Card Type is the category with a capital; Champion Unit only for a unit with isChampionUnit true', () => {
    expect(t('unit', true)).toBe('Champion Unit'); // Kai'Sa, Survivor
    expect(t('unit', false)).toBe('Unit');
    expect(t('unit', null)).toBe('Unit');
    expect(t('spell')).toBe('Spell');
    expect(t('spell')).not.toContain('·');
    expect(t('unknown')).toBe('Unknown');
    expect(['legend', 'gear', 'rune', 'battlefield', 'token'].map((c) => t(c as PlayableCard['category']))).toEqual([
      'Legend',
      'Gear',
      'Rune',
      'Battlefield',
      'Token',
    ]);
  });
});

describe('SPEC-001 CARD-058 (d) slug display names (H-999)', () => {
  it('CARD-058 (d1) / AC 20: rarities common, uncommon, rare, epic, showcase read Common, Uncommon, Rare, Epic, Showcase', () => {
    expect(['common', 'uncommon', 'rare', 'epic', 'showcase'].map(slugDisplayName)).toEqual([
      'Common',
      'Uncommon',
      'Rare',
      'Epic',
      'Showcase',
    ]);
  });

  it('CARD-058 (d1) / AC 20: hyphens and spaces split words: alt-art -> Alt Art, special-alt -> Special Alt, base -> Base', () => {
    expect(slugDisplayName('alt-art')).toBe('Alt Art');
    expect(slugDisplayName('special-alt')).toBe('Special Alt');
    expect(slugDisplayName('base')).toBe('Base');
    expect(slugDisplayName('deep sea')).toBe('Deep Sea');
  });

  it('CARD-058 (d2) / AC 20: Riot tags get the first letter only (masteryi -> Masteryi, thevoid -> Thevoid)', () => {
    expect(slugDisplayName('masteryi')).toBe('Masteryi');
    expect(slugDisplayName('thevoid')).toBe('Thevoid');
  });

  it('CARD-058 (d1) / AC 20: domainDisplayName is the same function (fury -> Fury, unchanged)', () => {
    expect(domainDisplayName).toBe(slugDisplayName);
    expect(domainDisplayName('fury')).toBe('Fury');
  });

  it('CARD-058 (d4) / AC 20: sameSlug compares case-insensitively; sameDomain is the same function', () => {
    expect(sameSlug('epic', 'Epic')).toBe(true);
    expect(sameSlug('alt-art', 'ALT-ART')).toBe(true);
    expect(sameSlug('epic', 'rare')).toBe(false);
    expect(sameDomain).toBe(sameSlug);
  });
});

describe('H-1412 AC11: Legend friendlyName and displayName', () => {
  const cards = (committedSnapshot as unknown as { cards: PlayableCard[] }).cards;
  const byKey = new Map(cards.map((c) => [c.cardKey, c]));

  it('H-1412: displayName is friendlyName when set, else name', () => {
    expect(displayName({ name: "Agony's Embrace", friendlyName: "Evelynn, Agony's Embrace" })).toBe("Evelynn, Agony's Embrace");
    expect(displayName({ name: 'Gust', friendlyName: null })).toBe('Gust');
    expect(displayName({ name: 'Gust' })).toBe('Gust');
    expect(displayName({ name: 'Gust', friendlyName: '' })).toBe('Gust');
  });

  it("AC11 H-1412: the committed snapshot shows OGN-299/298 as Kai'Sa, Daughter of the Void with cardKey daughter of the void", () => {
    const card = byKey.get('daughter of the void')!;
    expect(card.printingIds).toContain('OGN-299/298');
    expect(card.name).toBe('Daughter of the Void');
    expect(displayName(card)).toBe("Kai'Sa, Daughter of the Void");
    expect(displayName(byKey.get('agonys embrace')!)).toBe("Evelynn, Agony's Embrace");
    expect(displayName(byKey.get('wuju bladesman')!)).toBe('Master Yi, Wuju Bladesman');
    expect(displayName(byKey.get('wuju master')!)).toBe('Master Yi, Wuju Master');
  });

  it('AC11 H-1412: exactly the 58 Legends have a friendlyName, and it is the CARD-039 alias', () => {
    const friendly = cards.filter((c) => c.friendlyName);
    expect(friendly).toHaveLength(58);
    expect(friendly.every((c) => c.category === 'legend')).toBe(true);
    const aliases = new Map(legendAliases(cards).map((a) => [a.cardKey, a.alias]));
    expect(friendly.filter((c) => aliases.get(c.cardKey) !== c.friendlyName).map((c) => c.cardKey)).toEqual([]);
  });

  it("AC11 CARD-039 H-1412: Evelynn, Agony's Embrace, Agony's Embrace and agonys embrace find the same card; Master Yi, Wuju Bladesman only the first", () => {
    const find = nameLookup(byKey.keys(), legendAliases(cards));
    for (const q of ["Evelynn, Agony's Embrace", "Agony's Embrace", 'agonys embrace']) {
      expect(find(q), q).toMatchObject({ status: 'found', cardKey: 'agonys embrace' });
    }
    expect(find('Master Yi, Wuju Bladesman')).toMatchObject({ status: 'found', cardKey: 'wuju bladesman' });
  });
});
