/**
 * SPEC-005 OWN-014a (v0.36, H-979, RJ 2026-12-09): the Card facts lines every card dialog shows (Deck detail card
 * dialog and panel, the deck editor card sheet DECK-149, the Wishlist details WISH-033 (g) and the Collection dialog
 * COLL-103 (i)). One function, one component (`card-facts-section.ts`), so all dialogs read the same. Pure.
 */
import { cardTypeLabel, domainDisplayName } from '../../core/cards/display-names';
import type { PlayableCard } from '../../core/decks/types';
import type { SymbolName } from '../card-text/symbol-art.types';
import { runeSymbol, typeSymbol } from '../card-text/symbol-names';

export type CardFactsInput = Pick<PlayableCard, 'category' | 'type' | 'isChampionUnit' | 'domains' | 'stats' | 'text' | 'effect'>;

/** A piece of a line: plain text, or a value with its symbol (SPEC-022 SYM-021, SYM-022). */
export interface FactPart {
  text: string;
  /** Drawn before the text; a number is the energy circle, drawn in place of the text. */
  symbol?: SymbolName | number | null;
}

export interface CardFacts {
  /** `Card Type: Spell`, `Domain: Body`, `Energy: 1 | Power: 2 Body`, `Might: 3` (a gear: `Might: +3`), in that order (OWN-014a, OWN-014b). */
  lines: string[];
  /** The same lines in pieces: the texts of a line's parts join to that line. */
  parts: FactPart[][];
  /** The rules text, verbatim (OWN-014), without blank lines at its end (Hand Hammer has two). */
  text: string;
  /** A gear's second text, verbatim (OWN-014b); '' when it has none. */
  effect: string;
}

/** OWN-014a (2): `Domain: Fury, Calm`; null domains -> `Unknown`, `[]` -> `None` (OWN-060). */
function domainLine(domains: readonly string[] | null): FactPart[] {
  if (domains === null) return [{ text: 'Domain: Unknown' }];
  if (domains.length === 0) return [{ text: 'Domain: None' }];
  return [{ text: 'Domain: ' }, ...runes(domains, ', ')];
}

/** The domains by name, each with its rune. */
function runes(domains: readonly string[], separator: string): FactPart[] {
  return domains.flatMap((d, i) => [...(i > 0 ? [{ text: separator }] : []), { text: domainDisplayName(d), symbol: runeSymbol(d) }]);
}

/** OWN-014a (3): `Energy: X | Power: Y <Rune>`; a missing value drops only its part; empty when both are absent. */
function energyPowerLine(c: CardFactsInput): FactPart[] {
  const { energy } = c.stats;
  const parts: FactPart[] = energy === null ? [] : [{ text: 'Energy: ' }, { text: String(energy), symbol: energy }];
  const power = c.stats.power;
  if (power !== null && power !== 0) {
    if (parts.length) parts.push({ text: ' | ' });
    parts.push({ text: `Power: ${power}` });
    if (c.domains?.length) parts.push({ text: ' ' }, ...runes(c.domains, ' / '));
  }
  return parts;
}

/** SYM-021: the type line's symbol. SYM-022: a token has its stored type's (Bird: unit); Buff has no type and none. */
function cardTypeSymbol(c: CardFactsInput): SymbolName | null {
  if (c.category === 'token') return typeSymbol(c.type);
  return c.category === 'unit' && c.isChampionUnit === true ? 'champion' : typeSymbol(c.category);
}

/** The OWN-014a lines of one catalog card. */
export function cardFacts(c: CardFactsInput): CardFacts {
  const parts: FactPart[][] = [[{ text: 'Card Type: ' }, { text: cardTypeLabel(c), symbol: cardTypeSymbol(c) }], domainLine(c.domains)];
  const ep = energyPowerLine(c);
  if (ep.length) parts.push(ep);
  // OWN-014b: what a gear adds to its unit. Riot sends the same number in both fields.
  const bonus = c.stats.mightBonus ?? null;
  if (bonus !== null) parts.push([{ text: 'Might: ' }, { text: `+${bonus}`, symbol: 'might' }]);
  else if (c.stats.might !== null) parts.push([{ text: 'Might: ' }, { text: String(c.stats.might), symbol: 'might' }]);
  return { lines: parts.map((line) => line.map((p) => p.text).join('')), parts, text: (c.text ?? '').trimEnd(), effect: c.effect ?? '' };
}
