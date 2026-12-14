/**
 * SPEC-001 CARD-058 (0.6.2, H-979, RJ 2026-12-09): the one mapping for how a domain / rune name and a card's type are
 * shown. Stored values stay the lower-case slugs of CARD-025 (`chaos`, `body`, ...); only the display changes. Every
 * place that shows a domain or rune name uses `domainDisplayName`. Pure, no Angular.
 */
import type { CardCategory, PlayableCard } from '../decks/types';

/**
 * CARD-058 (d1, 0.6.3, H-996): every slug-valued label. Split at spaces and hyphens, upper-case the first letter of each
 * word (the rest unchanged), join with one space: `epic` -> `Epic`, `alt-art` -> `Alt Art`, `masteryi` -> `Masteryi`.
 */
export function slugDisplayName(slug: string): string {
  return slug
    .split(/[\s-]+/)
    .filter((w) => w.length > 0)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** CARD-058 (a): `chaos` -> `Chaos`; the same function as `slugDisplayName` (d1). */
export const domainDisplayName = slugDisplayName;

/** CARD-058 (d4): slug-valued values (domains, rarity, type, variant, tags) compare case-insensitively in filters and URLs. */
export function sameSlug(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** CARD-058 (a): domains compare case-insensitively; the same function as `sameSlug` (d4). */
export const sameDomain = sameSlug;

/** The fields `displayName` reads. */
export type NamedCard = Pick<PlayableCard, 'name' | 'friendlyName'>;

/**
 * H-1412 (RJ 2026-12-14): the one name a screen, message or export shows for a card: a Legend's `friendlyName`
 * (`Evelynn, Agony's Embrace`) when set, else its `name`. `name` and `cardKey` never change; lookups and search
 * accept either form.
 */
export function displayName(card: NamedCard): string {
  return card.friendlyName || card.name;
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
