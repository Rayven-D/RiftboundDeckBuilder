import { cardFacts } from './card-facts';
import { BODY_SPELL, KAISA, factsCard } from './card-facts-fixtures';

describe('SPEC-005 OWN-014a Card facts (H-980; one line since v0.42, H-1421, K2)', () => {
  it('OWN-014a / AC 90 / K2: a Body spell reads "Spell · Body · 1 energy · 2 power" with no Might part, then the rules text', () => {
    const f = cardFacts(BODY_SPELL);
    expect(f.lines).toEqual(['Spell · Body · 1 energy · 2 power']);
    expect(f.text).toBe('Deal 2 to a unit.');
    const all = [...f.lines, f.text].join('\n');
    expect(all).not.toContain('Card Type');
    expect(all).not.toContain('Domain');
    expect(all).not.toContain('Cost');
    expect(f.lines.join('\n')).not.toContain('body');
  });

  it("OWN-014a / AC 90 / K2: Kai'Sa, Survivor reads Champion Unit · Fury · 4 energy · 1 power · 4 might; plain Unit without isChampionUnit", () => {
    expect(cardFacts(KAISA).lines).toEqual(['Champion Unit · Fury · 4 energy · 1 power · 4 might']);
    expect(cardFacts({ ...KAISA, isChampionUnit: false }).lines[0]).toMatch(/^Unit · /);
  });

  it('K2: the spec example reads "Unit · Fury · 6 energy · 6 might"', () => {
    const f = cardFacts(factsCard({ category: 'unit', domains: ['fury'], stats: { energy: 6, power: null, might: 6 } }));
    expect(f.lines).toEqual(['Unit · Fury · 6 energy · 6 might']);
  });

  it('OWN-014a / AC 90: a dual-domain card lists both domains comma-separated', () => {
    const f = cardFacts(factsCard({ domains: ['chaos', 'order'], stats: { energy: 3, power: 2 } }));
    expect(f.lines).toEqual(['Spell · Chaos, Order · 3 energy · 2 power']);
  });

  it('OWN-014a / AC 90: a missing value drops only its part (no Power, no Energy, neither)', () => {
    expect(cardFacts(factsCard({ stats: { energy: 2, power: 0 } })).lines).toEqual(['Spell · Body · 2 energy']);
    expect(cardFacts(factsCard({ stats: { energy: 2, power: null } })).lines).toEqual(['Spell · Body · 2 energy']);
    expect(cardFacts(factsCard({ domains: ['calm'], stats: { energy: null, power: 2 } })).lines).toEqual(['Spell · Calm · 2 power']);
    expect(cardFacts(factsCard({ stats: { energy: null, power: null } })).lines).toEqual(['Spell · Body']);
  });

  it('K2: domains [] leave the domain out (no "None")', () => {
    expect(cardFacts(factsCard({ domains: [], stats: { power: 2 } })).lines).toEqual(['Spell · 2 power']);
  });

  it('OWN-014a / AC 90: a Legend reads "Legend" first', () => {
    expect(cardFacts(factsCard({ category: 'legend' })).lines[0]).toMatch(/^Legend/);
  });

  it('OWN-060 / AC 10 / K2: domains null and category unknown leave "Unknown" out, never "Domain: Unknown"', () => {
    const f = cardFacts(factsCard({ category: 'unknown', domains: null, stats: { might: null } }));
    expect(f.lines.join(' ')).not.toContain('Unknown');
    expect(f.lines.join(' ')).not.toContain('Domain');
  });

  it('OWN-014a: Might 0 is shown (only null is omitted)', () => {
    expect(cardFacts(factsCard({ stats: { might: 0 } })).lines[0]).toContain('0 might');
  });
});
