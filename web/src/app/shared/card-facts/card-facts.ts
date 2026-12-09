/**
 * SPEC-005 OWN-014a (v0.36, H-979, RJ 2026-12-09): the Card facts lines every card dialog shows (Deck detail card
 * dialog and panel, the deck editor card sheet DECK-149, the Wishlist details WISH-033 (g) and the Collection dialog
 * COLL-103 (i)). One function, one component (`card-facts-section.ts`), so all dialogs read the same. Pure.
 */
import { cardTypeLabel, domainDisplayName } from '../../core/cards/display-names';
import type { PlayableCard } from '../../core/decks/types';

export type CardFactsInput = Pick<PlayableCard, 'category' | 'isChampionUnit' | 'domains' | 'stats' | 'text'>;

export interface CardFacts {
  /** `Card Type: Spell`, `Domain: Body`, `Energy: 1 | Power: 2 Body`, `Might: 3`, in that order (OWN-014a). */
  lines: string[];
  /** The rules text, verbatim (OWN-014). */
  text: string;
}

/** OWN-014a (2): `Domain: Fury, Calm`; null domains -> `Unknown`, `[]` -> `None` (OWN-060). */
function domainLine(domains: readonly string[] | null): string {
  if (domains === null) return 'Domain: Unknown';
  if (domains.length === 0) return 'Domain: None';
  return `Domain: ${domains.map(domainDisplayName).join(', ')}`;
}

/** OWN-014a (3): `Energy: X | Power: Y <Rune>`; a missing value drops only its part; null when both are absent. */
function energyPowerLine(c: CardFactsInput): string | null {
  const parts: string[] = [];
  if (c.stats.energy !== null) parts.push(`Energy: ${c.stats.energy}`);
  const power = c.stats.power;
  if (power !== null && power !== 0) {
    const runes = (c.domains ?? []).map(domainDisplayName).join(' / ');
    parts.push(runes ? `Power: ${power} ${runes}` : `Power: ${power}`);
  }
  return parts.length ? parts.join(' | ') : null;
}

/** The OWN-014a lines of one catalog card. */
export function cardFacts(c: CardFactsInput): CardFacts {
  const lines = [`Card Type: ${cardTypeLabel(c)}`, domainLine(c.domains)];
  const ep = energyPowerLine(c);
  if (ep) lines.push(ep);
  if (c.stats.might !== null) lines.push(`Might: ${c.stats.might}`);
  return { lines, text: c.text };
}
