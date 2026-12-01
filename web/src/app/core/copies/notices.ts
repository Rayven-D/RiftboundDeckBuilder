import type { AutoFillResult, CopyMove, PlaceRef } from './types';

/** "1 copy" / "2 copies". */
export const copiesWord = (n: number): string => `${n} ${n === 1 ? 'copy' : 'copies'}`;

/** COPY-035 `<places>`: "A", "A and B", or "A and <m> other places" (names already in take order). */
export function placesPhrase(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]} and ${names.length - 1} other places`;
}

/** COPY-035 `<places>` of an auto-fill: the places copies were taken from, in take order (Card Inbox first). */
export function fillSources(moves: readonly CopyMove[], placeName: (p: PlaceRef) => string, folderOrder: readonly string[]): string {
  const rank = (p: PlaceRef) => (p.kind === 'none' ? -1 : p.kind === 'folder' ? folderOrder.indexOf(p.folderId) : 1e9);
  const seen = new Map<string, PlaceRef>();
  for (const m of moves) {
    if (m.to.kind !== 'deck') continue;
    const key = m.from.kind === 'folder' ? `f:${m.from.folderId}` : m.from.kind === 'deck' ? `d:${m.from.deckId}` : m.from.kind;
    if (!seen.has(key)) seen.set(key, m.from);
  }
  return placesPhrase([...seen.values()].sort((a, b) => rank(a) - rank(b)).map(placeName));
}

/**
 * COPY-035 auto-fill notice text: `<first sentence>` (e.g. "Deck saved.", "Restored version 3.") then, when copies
 * moved in, " <n> cop(y/ies) moved in from <places>." and, when copies were released, " <r> cop(y/ies) went back to
 * Card Inbox." `placeName` names a source place (Card Inbox, a folder's name); `folderOrder` is the folder ids in
 * folder order, so the places read in take order (Card Inbox first, COPY-033 (a)).
 */
export function autoFillNotice(
  first: string,
  result: Pick<AutoFillResult, 'moves' | 'taken' | 'released'>,
  placeName: (p: PlaceRef) => string,
  folderOrder: readonly string[],
): string {
  let text = first;
  if (result.taken > 0) text += ` ${copiesWord(result.taken)} moved in from ${fillSources(result.moves, placeName, folderOrder)}.`;
  if (result.released > 0) text += ` ${copiesWord(result.released)} went back to Card Inbox.`;
  return text;
}
