/** Which symbol a stored name has (SYM-020 to SYM-022). Pure; names compare without case. */
import type { RuneName, SingleSymbolName, SymbolName } from './symbol-art.types';

const RUNES: ReadonlySet<string> = new Set<RuneName>(['fury', 'calm', 'mind', 'body', 'chaos', 'order']);
const TYPES: ReadonlySet<string> = new Set<SingleSymbolName>(['legend', 'champion', 'unit', 'spell', 'gear', 'rune', 'battlefield']);

/** A domain's rune; null for No domain, Unknown and a new domain. */
export function runeSymbol(domain: string): RuneName | null {
  const name = domain.trim().toLowerCase();
  return RUNES.has(name) ? (name as RuneName) : null;
}

/** A card type's symbol; null for Token, Unknown and a new type. */
export function typeSymbol(type: string): SingleSymbolName | null {
  const name = type.trim().toLowerCase();
  return TYPES.has(name) ? (name as SingleSymbolName) : null;
}

/** SYM-020: the symbol of a filter option: Domain and Type only. */
export function optionSymbol(group: string, value: string): SymbolName | null {
  return group === 'domain' ? runeSymbol(value) : group === 'cat' ? typeSymbol(value) : null;
}

/**
 * SYM-020: the symbols of a filter chip. `key` is its removal key (`cat=unit`, `might=2|3`); `domains` are the ones it
 * names, in order. `any` (a Power chip) is drawn in one color.
 */
export function chipSymbols(key: string, domains: readonly string[] = []): SymbolName[] {
  const [group, value] = key.split('=');
  if (group === 'might') return ['might'];
  if (group === 'power') return ['any'];
  const symbols: (SymbolName | null)[] = group === 'cat' ? [typeSymbol(value)] : domains.map(runeSymbol);
  return symbols.filter((s) => s !== null);
}
