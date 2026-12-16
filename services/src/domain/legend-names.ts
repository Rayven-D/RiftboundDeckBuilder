// H-1412 / SPEC-001 CARD-039: the champion name N of a Legend, one function for ingestion (friendlyName) and the name lookup.
import type { PlayableCard } from './types.ts';

/** The card fields this reads (a subset of `PlayableCard`). */
export type LegendNameCard = Pick<PlayableCard, 'cardKey' | 'riotName' | 'category' | 'isChampionUnit' | 'championTag'>;

/**
 * CARD-039's *N* for every Legend that has one, by the Legend's `cardKey`: the `riotName` shared by every champion unit
 * whose `championTag` equals the Legend's. A Legend with no `championTag`, no such units, or units with two different
 * `riotName`s has no entry. Riot data only. Ingestion stores `"<N>, <name>"` as the Legend's `friendlyName`; CARD-039's
 * lookup accepts the same long form.
 */
export function legendChampionNames(cards: Iterable<LegendNameCard>): Map<string, string> {
  const list = [...cards];
  const unitNames = new Map<string, Set<string>>();
  for (const c of list) {
    if (c.isChampionUnit !== true || c.championTag === null) continue;
    const names = unitNames.get(c.championTag) ?? new Set<string>();
    names.add(c.riotName);
    unitNames.set(c.championTag, names);
  }
  const out = new Map<string, string>();
  for (const c of list) {
    if (c.category !== 'legend' || c.championTag === null) continue;
    const names = unitNames.get(c.championTag);
    if (names?.size === 1) out.set(c.cardKey, [...names][0] as string);
  }
  return out;
}

/** A Legend's long form `"<N>, <title>"` (`Evelynn, Agony's Embrace`): its `friendlyName` and its CARD-039 alias. */
export function legendLongName(champion: string, title: string): string {
  return `${champion}, ${title}`;
}

/** The name the app shows for a card: `friendlyName` when set, else `name` (H-1412). */
export function displayName(card: Pick<PlayableCard, 'name' | 'friendlyName'>): string {
  return card.friendlyName || card.name;
}
