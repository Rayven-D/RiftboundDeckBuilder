import type { CardFactsInput } from './card-facts';

/** A card with only the fields the facts read. */
export function factsCard(over: Partial<Omit<CardFactsInput, 'stats'>> & { stats?: Partial<CardFactsInput['stats']> } = {}): CardFactsInput {
  return {
    category: over.category ?? 'spell',
    type: over.type ?? '',
    isChampionUnit: over.isChampionUnit ?? null,
    domains: over.domains === undefined ? ['body'] : over.domains,
    stats: { energy: null, might: null, cost: null, power: null, ...over.stats },
    text: over.text ?? '',
    effect: over.effect ?? null,
  };
}

/** SPEC-005 AC 90's Body spell (RJ's screenshot card). */
export const BODY_SPELL = factsCard({ stats: { energy: 1, power: 2, cost: '1CC', might: null }, text: 'Deal 2 to a unit.' });
/** AC 90's `Kai'Sa, Survivor`. */
export const KAISA = factsCard({ category: 'unit', isChampionUnit: true, domains: ['fury'], stats: { energy: 4, power: 1, might: 4 } });
