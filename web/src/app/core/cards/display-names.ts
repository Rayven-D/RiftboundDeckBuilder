/**
 * SPEC-001 CARD-058 (0.6.2, H-979, RJ 2026-12-09): the one mapping for how a domain / rune name and a card's type are
 * shown. Stored values stay the lower-case slugs of CARD-025 (`chaos`, `body`, ...); only the display changes. Every
 * place that shows a domain or rune name uses `domainDisplayName`. Pure, no Angular.
 */
import type { CardCategory, PlayableCard } from '../decks/types';

/** CARD-058 (a): `chaos` -> `Chaos`; several words are capitalised word by word (*default, proposed*). */
export function domainDisplayName(slug: string): string {
  return slug
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** CARD-058 (a): domains compare case-insensitively (filters and URLs; *default, proposed*). */
export function sameDomain(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

const TYPE_LABEL: Readonly<Record<CardCategory, string>> = {
  legend: 'Legend',
  champion: 'Champion Unit',
  unit: 'Unit',
  spell: 'Spell',
  gear: 'Gear',
  rune: 'Rune',
  battlefield: 'Battlefield',
  token: 'Token',
  unknown: 'Unknown',
};

/**
 * CARD-058 (b): the category's name with a capital; `Champion Unit` when `category` is `unit` and `isChampionUnit`
 * is `true` (a unit with `isChampionUnit: null` is plain `Unit`, *default, proposed*). Riot's verbatim `type` is not
 * used.
 */
export function cardTypeLabel(card: Pick<PlayableCard, 'category' | 'isChampionUnit'>): string {
  if (card.category === 'unit' && card.isChampionUnit === true) return TYPE_LABEL.champion;
  return TYPE_LABEL[card.category] ?? TYPE_LABEL.unknown;
}
