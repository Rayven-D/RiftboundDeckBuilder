/**
 * SPEC-014 SEARCH-016 card-tag search: a query such as `ahri`, `K'Sante` or `Dr. Mundo` also matches the cards that
 * carry that Riot tag (`tags` or `championTag`, SPEC-001 CARD-027). Whole tag only, never a prefix. Pure: no Angular,
 * no storage. The user's own printing tags (SEARCH-036) are never read here.
 */
/** SEARCH-016 (c): NFKC, lower-case, then every character that is not a letter or a digit deleted. */
export function tagKey(text: string): string {
  return text.normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, '');
}

/** The card fields SEARCH-016 (b) reads; either may be null or missing (no tag match, no error). */
export interface TaggedCard {
  readonly tags?: readonly string[] | null;
  readonly championTag?: string | null;
}

const cardTagKeys = new WeakMap<object, ReadonlySet<string>>();

/** The tag keys of a card's Riot `tags` and `championTag` (cached per card object). */
function tagKeysOf(card: TaggedCard): ReadonlySet<string> {
  let keys = cardTagKeys.get(card);
  if (keys === undefined) {
    const raw: unknown[] = [...(Array.isArray(card.tags) ? card.tags : []), card.championTag];
    keys = new Set(raw.filter((t): t is string => typeof t === 'string').map(tagKey).filter(Boolean));
    cardTagKeys.set(card, keys);
  }
  return keys;
}

/**
 * SEARCH-016 (c), (d): a test that holds when the whole query's tag key equals the tag key of one of the card's tags.
 * Null when the query's tag key is empty (it matches no tag).
 */
export function tagMatcher(query: string): ((card: TaggedCard | null | undefined) => boolean) | null {
  const q = tagKey(query);
  if (!q) return null;
  return (card) => !!card && tagKeysOf(card).has(q);
}
