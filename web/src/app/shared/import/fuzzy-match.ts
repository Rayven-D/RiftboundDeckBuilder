/**
 * SPEC-003 near-miss names (H-272): the fuzzy suggestions of IMP-026 / IMP-028 and the shared-prefix check of
 * IMP-029. Pure: no Angular, no storage. The caller (`collection-commit.ts`) runs these only after the exact and the
 * optional-article lookups (IMP-025, CARD-034) found nothing, and never applies a suggestion itself (IMP-027).
 */
import { nameKey } from '../../core/cards/name-key';
import type { CardKey, PrintingId } from '../storage/records';

/** IMP-026 thresholds. */
export const HIGH_SIMILARITY = 0.85;
export const MIN_SIMILARITY = 0.6;
/** IMP-026: at most this many suggestions (also IMP-029's "up to 3, then +N more"). */
export const MAX_SUGGESTIONS = 3;
/** IMP-028: the top suggestion must lead the next candidate by at least this much to be pre-selected. */
export const PRESELECT_LEAD = 0.05;
const EPSILON = 1e-9;

/** SPEC-003 `Suggestion`, plus the printing a pick counts toward (IMP-068 (b), IMP-067 `ambiguous`). */
export interface Suggestion {
  readonly cardKey: CardKey;
  /** Canonical catalog name (CARD-031). */
  readonly displayName: string;
  readonly similarity: number;
  readonly confidence: 'high' | 'low';
  readonly preselected: boolean;
  /** The printing the copies count toward when this one is picked; null for a plain name (IMP-048). */
  readonly printingId: PrintingId | null;
}

export interface CatalogName {
  readonly cardKey: CardKey;
  readonly name: string;
}

/**
 * Damerau–Levenshtein distance (optimal string alignment: insert, delete, substitute, swap two neighbours), over
 * code points.
 */
export function editDistance(a: string, b: string): number {
  const s = Array.from(a);
  const t = Array.from(b);
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev2: number[] = new Array<number>(n + 1).fill(0);
  let prev: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur: number[] = new Array<number>(n + 1);
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[n];
}

/** SPEC-003 Definitions "Similarity": `1 − d / max(len(a), len(b))` over the two names' `nameKey`s. */
export function similarity(a: string, b: string): number {
  return keySimilarity(nameKey(a), nameKey(b));
}

function keySimilarity(ka: string, kb: string): number {
  const longest = Math.max(Array.from(ka).length, Array.from(kb).length);
  return longest === 0 ? 1 : 1 - editDistance(ka, kb) / longest;
}

const byNameThenKey = (a: CatalogName, b: CatalogName) =>
  a.name.localeCompare(b.name) || (a.cardKey < b.cardKey ? -1 : a.cardKey > b.cardKey ? 1 : 0);

/**
 * IMP-026 / IMP-028: the cards whose name key scores at least 0.60 against the input, best first (similarity desc,
 * then name asc), at most 3. `high` from 0.85. Only the top one may be pre-selected: when it is high and leads the
 * next candidate (≥ 0.60, counted before the cap) by at least 0.05. Empty → the caller's `UNKNOWN_CARD` (IMP-030).
 */
export function fuzzySuggestions(input: string, cards: readonly CatalogName[]): Suggestion[] {
  const key = nameKey(input);
  if (!key) return [];
  const len = Array.from(key).length;
  const scored: { card: CatalogName; sim: number }[] = [];
  for (const card of cards) {
    const other = card.cardKey;
    const otherLen = Array.from(other).length;
    // d ≥ |len − otherLen|, so the score can't reach 0.60 when the lengths are too far apart.
    if (Math.min(len, otherLen) / Math.max(len, otherLen) < MIN_SIMILARITY - EPSILON) continue;
    const sim = keySimilarity(key, other);
    if (sim >= MIN_SIMILARITY - EPSILON) scored.push({ card, sim });
  }
  scored.sort((x, y) => y.sim - x.sim || byNameThenKey(x.card, y.card));
  return scored.slice(0, MAX_SUGGESTIONS).map(({ card, sim }, i) => {
    const high = sim >= HIGH_SIMILARITY - EPSILON;
    const next = scored[i + 1];
    return {
      cardKey: card.cardKey,
      displayName: card.name,
      similarity: sim,
      confidence: high ? 'high' : 'low',
      preselected: i === 0 && high && (!next || sim - next.sim >= PRESELECT_LEAD - EPSILON),
      printingId: null,
    };
  });
}

/**
 * IMP-029: the cards whose canonical name, cut at its first `,`, has the input's `nameKey` (`Kennen` →
 * `Kennen, Heart of the Tempest`, `Kennen, Storm of Shuriken`), sorted by name. The caller treats two or more as
 * `AMBIGUOUS_NAME`.
 */
export function sharedPrefixCards(input: string, cards: readonly CatalogName[]): CatalogName[] {
  const key = nameKey(input);
  if (!key) return [];
  return cards
    .filter((c) => {
      const comma = c.name.indexOf(',');
      return comma > 0 && nameKey(c.name.slice(0, comma)) === key;
    })
    .sort(byNameThenKey);
}
