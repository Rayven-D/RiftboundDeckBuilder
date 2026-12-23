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
 * moved in, " <n> moved in." and, when copies were released, " <r> back to Card Inbox." (H-1421, Copy Review S23:
 * the places are no longer named; the place arguments are kept for callers.)
 */
export function autoFillNotice(
  first: string,
  result: Pick<AutoFillResult, 'moves' | 'taken' | 'released'>,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _placeName?: (p: PlaceRef) => string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _folderOrder?: readonly string[],
  /** H-1462 (FRND-C6): "42 copies moved in." (a friend deck's Add to my decks) instead of "42 moved in.". */
  withCopiesWord = false,
): string {
  let text = first;
  if (result.taken > 0) text += ` ${withCopiesWord ? copiesWord(result.taken) : result.taken} moved in.`;
  if (result.released > 0) text += ` ${result.released} back to Card Inbox.`;
  return text;
}
