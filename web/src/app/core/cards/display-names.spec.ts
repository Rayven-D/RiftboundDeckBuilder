import type { PlayableCard } from '../decks/types';
import { cardTypeLabel, domainDisplayName, sameDomain } from './display-names';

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
