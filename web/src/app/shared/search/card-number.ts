/**
 * SPEC-014 SEARCH-015 card-number search: a query such as `RAD-090`, `rad 090a` or `SFD-T01` also matches printings by
 * set and collector number. Pure: no Angular, no storage. Reads the printing's `setCode` and `collectorNumber`
 * (CARD-037 `collectorKey`), never the id string.
 */
import type { Printing } from '../../core/decks/types';
import { collectorKey } from '../collection/printing-sort';
import { TaggedCard, tagMatcher } from './card-tag';

/** A parsed number query: the set, the CARD-037 key and block/number, and the typed suffix (null = any variant). */
export interface CardNumberQuery {
  readonly setCode: string;
  readonly key: string;
  readonly block: string | null;
  readonly number: number;
  readonly suffix: string | null;
  readonly form: 'block' | 'fraction' | 'plain' | 'prefixed';
}

/**
 * SEARCH-015 (b): NFKC, trim, upper-case, delete every space and hyphen; a number query when the result starts with a
 * catalog set code (longest first) and the rest is a CARD-037 form a, b, c or e with a number. Else null (name search only).
 */
export function parseCardNumber(query: string, setCodes: readonly string[]): CardNumberQuery | null {
  const s = query.normalize('NFKC').trim().toUpperCase().replace(/[\s-]+/gu, '');
  if (!s) return null;
  const codes = [...new Set(setCodes.map((c) => c.toUpperCase()).filter(Boolean))].sort((a, b) => b.length - a.length);
  for (const code of codes) {
    if (!s.startsWith(code)) continue;
    const rest = s.slice(code.length);
    if (!rest || rest.startsWith('#')) continue;
    const c = collectorKey(rest);
    if (c.form === 'code' || c.number === null) continue;
    return { setCode: code, key: c.key, block: c.block, number: c.number, suffix: c.suffix, form: c.form };
  }
  return null;
}

/** SEARCH-015 (c), (d): does one printing match a parsed number query? */
export function printingMatchesNumber(p: Printing, q: CardNumberQuery): boolean {
  if (p.setCode.toUpperCase() !== q.setCode) return false;
  const c = collectorKey(p.collectorNumber);
  if (c.form === 'code' || c.number === null) return false;
  const sameNumber =
    c.key === q.key ||
    // `RAD-SP2` (input letters + digits) equals the block `SP2` of `RAD-SP2/005`
    (c.form === 'block' && q.form === 'prefixed' && c.block === `${q.block}${q.number}`);
  if (!sameNumber) return false;
  return q.suffix === null || c.suffix === q.suffix;
}

/**
 * SEARCH-015 and SEARCH-016 for a host with its own name filter (friend collection): keeps the items whose folded name
 * contains the folded query, or whose printing matches the query as a card number, or whose card (`cardOf`) carries
 * the query as a whole Riot tag. An empty query keeps everything.
 */
export function filterByNameOrNumber<T>(
  items: readonly T[],
  query: string,
  setCodes: readonly string[],
  nameOf: (item: T) => string,
  printingOf: (item: T) => Printing | undefined,
  fold: (s: string) => string,
  cardOf: (item: T) => TaggedCard | undefined = () => undefined,
): T[] {
  const q = fold(query.trim());
  if (!q) return [...items];
  const num = parseCardNumber(query, setCodes);
  const tag = tagMatcher(query);
  return items.filter((t) => {
    if (fold(nameOf(t)).includes(q)) return true;
    const p = num ? printingOf(t) : undefined;
    if (num && p && printingMatchesNumber(p, num)) return true;
    return !!tag && tag(cardOf(t));
  });
}
