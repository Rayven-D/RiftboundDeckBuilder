import { cardFacts } from './card-facts';
import { BODY_SPELL, KAISA, factsCard } from './card-facts-fixtures';

describe('SPEC-005 OWN-014a Card facts (H-980)', () => {
  it('OWN-014a / AC 90: a Body spell reads "Card Type: Spell", "Domain: Body", "Energy: 1 | Power: 2 Body", no Might line, then the rules text', () => {
    const f = cardFacts(BODY_SPELL);
    expect(f.lines).toEqual(['Card Type: Spell', 'Domain: Body', 'Energy: 1 | Power: 2 Body']);
    expect(f.text).toBe('Deal 2 to a unit.');
    const all = [...f.lines, f.text].join('\n');
    expect(all).not.toContain('·');
    expect(all).not.toContain('Cost');
    expect(all).not.toContain('Spell · Spell');
    expect(f.lines.join('\n')).not.toContain('body');
  });

  it("OWN-014a / AC 90: Kai'Sa, Survivor reads Champion Unit, Fury, Energy 4 | Power 1 Fury, Might 4; plain Unit without isChampionUnit", () => {
    expect(cardFacts(KAISA).lines).toEqual(['Card Type: Champion Unit', 'Domain: Fury', 'Energy: 4 | Power: 1 Fury', 'Might: 4']);
    expect(cardFacts({ ...KAISA, isChampionUnit: false }).lines[0]).toBe('Card Type: Unit');
  });

  it('OWN-014a / AC 90: a dual-domain card lists both domains, and its Power names both runes joined by " / "', () => {
    const f = cardFacts(factsCard({ domains: ['chaos', 'order'], stats: { energy: 3, power: 2 } }));
    expect(f.lines).toEqual(['Card Type: Spell', 'Domain: Chaos, Order', 'Energy: 3 | Power: 2 Chaos / Order']);
  });

  it('OWN-014a / AC 90: a missing value drops only its part (no Power, no Energy, neither)', () => {
    expect(cardFacts(factsCard({ stats: { energy: 2, power: 0 } })).lines[2]).toBe('Energy: 2');
    expect(cardFacts(factsCard({ stats: { energy: 2, power: null } })).lines[2]).toBe('Energy: 2');
    expect(cardFacts(factsCard({ domains: ['calm'], stats: { energy: null, power: 2 } })).lines[2]).toBe('Power: 2 Calm');
    expect(cardFacts(factsCard({ stats: { energy: null, power: null } })).lines).toEqual(['Card Type: Spell', 'Domain: Body']);
  });

  it('OWN-014a / AC 90: domains [] read "Domain: None" and the Power has no rune', () => {
    expect(cardFacts(factsCard({ domains: [], stats: { power: 2 } })).lines).toEqual(['Card Type: Spell', 'Domain: None', 'Power: 2']);
  });

  it('OWN-014a / AC 90: a Legend reads "Card Type: Legend"', () => {
    expect(cardFacts(factsCard({ category: 'legend' })).lines[0]).toBe('Card Type: Legend');
  });

  it('OWN-060 / AC 10: domains null and category unknown read "Card Type: Unknown", "Domain: Unknown" and no Might line', () => {
    const f = cardFacts(factsCard({ category: 'unknown', domains: null, stats: { might: null } }));
    expect(f.lines).toEqual(['Card Type: Unknown', 'Domain: Unknown']);
  });

  it('OWN-014a: Might 0 is shown (only null is omitted)', () => {
    expect(cardFacts(factsCard({ stats: { might: 0 } })).lines).toContain('Might: 0');
  });
});
