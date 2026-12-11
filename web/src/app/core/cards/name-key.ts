/**
 * CARD-030 `nameKey` (same steps as `services/src/domain/name-key.ts`; `web/` can't import from
 * `services/`). Used for lookups only; display always uses the canonical name (CARD-031).
 */
export function nameKey(name: string): string {
  return name
    .normalize('NFKC')
    .replace(/[’‘ʼ´`]/gu, "'")
    .replace(/[“”]/gu, '"')
    .replace(/[‐‑–—]/gu, '-')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** `nameKey` output with one leading `a ` / `the ` token removed; unchanged if nothing would remain (CARD-034). */
function dropArticle(key: string): string {
  const m = /^(?:a|the) (.+)$/u.exec(key);
  return m ? m[1] : key;
}

/**
 * CARD-034 `looseKey`: `nameKey(s)` with one leading article token (`a ` or `the `) removed; if nothing would remain
 * (`The`, `a`), it is `nameKey(s)`. Lookups only, never a `cardKey`.
 */
export function looseKey(name: string): string {
  return dropArticle(nameKey(name));
}

/** The card fields CARD-039 reads (a subset of `PlayableCard`). */
export interface LegendAliasCard {
  readonly cardKey: string;
  readonly name: string;
  readonly riotName?: string;
  readonly category: string;
  readonly isChampionUnit: boolean | null;
  readonly championTag: string | null;
}

/**
 * SPEC-001 CARD-039: `"<champion name>, <Legend name>"` for each Legend with a `championTag`, where the champion name is
 * the Riot name shared by every champion unit with that tag (no alias when they don't share one). Riot data only; it
 * never changes a `cardKey` or the shown name. Pass the result to `nameLookup`.
 */
export function legendAliases(cards: Iterable<LegendAliasCard>): { alias: string; cardKey: string }[] {
  const list = [...cards];
  const unitNames = new Map<string, Set<string>>();
  for (const c of list) {
    if (c.isChampionUnit !== true || c.championTag === null) continue;
    const names = unitNames.get(c.championTag) ?? new Set<string>();
    names.add(c.riotName ?? c.name);
    unitNames.set(c.championTag, names);
  }
  const out: { alias: string; cardKey: string }[] = [];
  for (const c of list) {
    if (c.category !== 'legend' || c.championTag === null) continue;
    const names = unitNames.get(c.championTag);
    if (names?.size !== 1) continue;
    out.push({ alias: `${[...names][0]}, ${c.riotName ?? c.name}`, cardKey: c.cardKey });
  }
  return out;
}

export type NameLookupResult =
  | { readonly status: 'found'; readonly cardKey: string; readonly method: 'exact' | 'article' | 'legend' }
  | { readonly status: 'ambiguous'; readonly cardKeys: readonly string[] }
  | { readonly status: 'not-found' };

/**
 * CARD-033 / CARD-034 / CARD-039 name lookup over a catalog's `cardKey`s, the one lookup both imports use (IMP-025,
 * DECK-040): (1) `nameKey(input)` is a `cardKey` → `found` (`exact`), step 2 never runs; (2) otherwise `looseKey(input)`
 * against `looseKey(cardKey)` of every card, both ways: one → `found` (`article`), several → `ambiguous` (their
 * `cardKey`s, sorted); (3) none → a Legend alias from `legendAliases` (exact key, then loose): one → `found` (`legend`),
 * several → `ambiguous`; else `not-found`. Build it once per catalog; the returned function does no catalog scan.
 */
export function nameLookup(
  cardKeys: Iterable<string>,
  aliases: Iterable<{ alias: string; cardKey: string }> = [],
): (name: string) => NameLookupResult {
  const exact = new Set<string>();
  const byLoose = new Map<string, string[]>();
  for (const key of cardKeys) {
    exact.add(key);
    const loose = dropArticle(key);
    const list = byLoose.get(loose);
    if (list) list.push(key);
    else byLoose.set(loose, [key]);
  }
  for (const list of byLoose.values()) list.sort();
  const legendByKey = new Map<string, Set<string>>();
  const legendByLoose = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, cardKey: string): void => {
    const set = map.get(key) ?? new Set<string>();
    set.add(cardKey);
    map.set(key, set);
  };
  for (const { alias, cardKey } of aliases) {
    add(legendByKey, nameKey(alias), cardKey);
    add(legendByLoose, looseKey(alias), cardKey);
  }
  return (name) => {
    const key = nameKey(name);
    if (!key) return { status: 'not-found' };
    if (exact.has(key)) return { status: 'found', cardKey: key, method: 'exact' };
    const matches = byLoose.get(dropArticle(key)) ?? [];
    if (matches.length === 1) return { status: 'found', cardKey: matches[0], method: 'article' };
    if (matches.length > 1) return { status: 'ambiguous', cardKeys: matches };
    const legends = legendByKey.get(key) ?? legendByLoose.get(dropArticle(key));
    if (legends?.size === 1) return { status: 'found', cardKey: [...legends][0], method: 'legend' };
    if (legends && legends.size > 1) return { status: 'ambiguous', cardKeys: [...legends].sort() };
    return { status: 'not-found' };
  };
}
