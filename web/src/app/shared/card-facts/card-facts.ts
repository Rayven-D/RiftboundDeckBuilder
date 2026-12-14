/**
 * SPEC-005 OWN-014a (v0.36, H-979, RJ 2026-12-09): the Card facts lines every card dialog shows (Deck detail card
 * dialog and panel, the deck editor card sheet DECK-149, the Wishlist details WISH-033 (g) and the Collection dialog
 * COLL-103 (i)). One function, one component (`card-facts-section.ts`), so all dialogs read the same. Pure.
 */
import { cardTypeLabel, domainDisplayName } from '../../core/cards/display-names';
import type { PlayableCard } from '../../core/decks/types';

export type CardFactsInput = Pick<PlayableCard, 'category' | 'isChampionUnit' | 'domains' | 'stats' | 'text'>;

export interface CardFacts {
  /** One line, "Unit · Fury · 6 energy · 6 might" (v0.42, H-1421, K2); empty when nothing is known (OWN-014a). */
  lines: string[];
  /** The rules text, verbatim (OWN-014). */
  text: string;
}

/** The OWN-014a line of one catalog card: no labels; an unknown type, null or empty domains and any missing value are left out. */
export function cardFacts(c: CardFactsInput): CardFacts {
  const parts: string[] = [];
  const type = cardTypeLabel(c);
  if (type !== 'Unknown') parts.push(type);
  if (c.domains?.length) parts.push(c.domains.map(domainDisplayName).join(', '));
  if (c.stats.energy !== null) parts.push(`${c.stats.energy} energy`);
  if (c.stats.power !== null && c.stats.power !== 0) parts.push(`${c.stats.power} power`);
  if (c.stats.might !== null) parts.push(`${c.stats.might} might`);
  return { lines: parts.length ? [parts.join(' · ')] : [], text: c.text };
}
