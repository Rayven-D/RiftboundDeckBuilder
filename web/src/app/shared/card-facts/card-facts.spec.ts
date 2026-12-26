import snapshot from '../../../../../data/cards.json';
import type { PlayableCard } from '../../core/decks/types';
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

  it('OWN-014b / AC 90a (H-1799): a gear\'s second text is kept apart from its rules text, whose blank lines at the end are dropped', () => {
    const hammer = (snapshot.cards as unknown as PlayableCard[]).find((c) => c.name === 'Hand Hammer')!;
    expect(hammer.text).toMatch(/\n\n$/);
    const f = cardFacts(hammer);
    expect(f.text).toBe('[Equip] [C] ([C]: Attach this to a unit you control.)');
    expect(f.effect).toBe("I have +2 [S] while I'm at a battlefield with exactly one other unit you control.");
    expect(cardFacts(BODY_SPELL).effect).toBe('');
    expect(cardFacts({ ...BODY_SPELL, text: null as unknown as string }).text).toBe(''); // KW-053: null text still opens
  });

  it('OWN-014a / AC 90: a Legend reads "Card Type: Legend"', () => {
    expect(cardFacts(factsCard({ category: 'legend' })).lines[0]).toBe('Card Type: Legend');
  });

  it('OWN-014b / AC 90b (H-1799): the Might a gear gives reads "Might: +3", once; a unit keeps "Might: 3"', () => {
    const cards = snapshot.cards as unknown as PlayableCard[];
    const might = (name: string) => cardFacts(cards.find((c) => c.name === name)!).lines.filter((l) => l.startsWith('Might'));
    expect(might('B.F. Sword')).toEqual(['Might: +3']);
    expect(might('Cloth Armor')).toEqual(['Might: +0']);
    expect(might('Baccai Sandspinner')[0]).toMatch(/^Might: \d+$/);
    // Riot sends a gear's bonus in both fields: if they ever differ, one of them is not shown.
    expect(cards.filter((c) => c.stats.mightBonus != null && c.stats.mightBonus !== c.stats.might).map((c) => c.name)).toEqual([]);
  });

  it('OWN-060 / AC 10: domains null and category unknown read "Card Type: Unknown", "Domain: Unknown" and no Might line', () => {
    const f = cardFacts(factsCard({ category: 'unknown', domains: null, stats: { might: null } }));
    expect(f.lines).toEqual(['Card Type: Unknown', 'Domain: Unknown']);
  });

  it('SPEC-022 SYM-021: the parts of every line join to that line, each value with its symbol', () => {
    const f = cardFacts(factsCard({ category: 'unit', isChampionUnit: true, domains: ['fury', 'calm'], stats: { energy: 0, power: 1, might: 5 } }));
    expect(f.parts.map((line) => line.map((p) => p.text).join(''))).toEqual(f.lines);
    expect(f.lines[2]).toBe('Energy: 0 | Power: 1 Fury / Calm');
    expect(f.parts.map((line) => line.map((p) => p.symbol).filter((s) => s !== undefined))).toEqual([['champion'], ['fury', 'calm'], [0, 'fury', 'calm'], ['might']]);
  });

  it('SPEC-022 A11 / SYM-022: a token has the symbol of its stored type (Bird, Gold), Buff, Empowered and XP Tracker none', () => {
    const typePart = (name: string) => cardFacts((snapshot.cards as unknown as PlayableCard[]).find((c) => c.name === name)!).parts[0][1];
    expect(typePart('Bird')).toEqual({ text: 'Token', symbol: 'unit' });
    expect(typePart('Mech')).toEqual({ text: 'Token', symbol: 'unit' });
    expect(typePart('Gold')).toEqual({ text: 'Token', symbol: 'gear' });
    for (const name of ['Buff', 'Empowered', 'XP Tracker']) expect(typePart(name), name).toEqual({ text: 'Token', symbol: null });
  });

  it('SPEC-022 SYM-021: an unknown type and an unknown domain have no symbol', () => {
    const f = cardFacts(factsCard({ category: 'unknown', domains: ['made up'] }));
    expect(f.parts.flat().map((p) => p.symbol ?? null)).toEqual([null, null, null, null]);
  });

  it('OWN-014a: Might 0 is shown (only null is omitted)', () => {
    expect(cardFacts(factsCard({ stats: { might: 0 } })).lines).toContain('Might: 0');
  });
});
