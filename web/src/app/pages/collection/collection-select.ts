import type { CopyMove, PlaceRef } from '../../core/copies/types';

/**
 * SPEC-007 COLL-118 (v0.24, H-833): the Select mode strings. Pure, so the wording is tested on its own.
 */
export const COLLECTION_SELECT_TEXT = {
  select: 'Select',
  done: 'Done',
  /** H-2182 (RJ: "select all"; the wording *default, proposed*). */
  selectAll: 'Select all',
  deselectAll: 'Deselect all',
  cancel: 'Cancel',
  moveTo: 'Move to…',
  /** UI sweep 2026-12-13 finding 12: one verb (Delete) for copies leaving the collection; "…" as it asks first. */
  remove: 'Delete from collection…',
  /** COLL-118 (e): n = 0 (*default, proposed*). */
  none: 'Select at least one card.',
  /** Every selected copy is in a locked deck, which keeps its copies (COPY-022) (*default, proposed*, 2026-12-10). */
  allLocked: 'These cards are in locked decks. Unlock a deck to move or remove its cards.',
  /** RJ 2026-12-10: moving copies out of a deck asks first (RJ's words). */
  moveFromDecks: 'Some decks contain these cards you are about to move. Proceed?',
  moveFromDecksConfirm: 'Move',
  /** H-2196: the same question when copies outside decks would move too (the wording *default, proposed*). */
  skipDecks: 'Skip cards in decks',
  moveAll: 'Move all',
  /** RJ 2026-12-10: some selected copies are in locked decks, which keep them (RJ's words). */
  lockedIgnored: 'Some cards are in locked decks and will be ignored.',
} as const;

const copies = (n: number) => (n === 1 ? '1 copy' : `${n} copies`);

/**
 * The Delete confirmation, always asked, in every place (RJ 2026-12-10). C19 (UI sweep 2026-12-13, RJ "all copy as
 * proposed"): "Delete 4 copies?" + "Can't be undone. Locked copies are skipped; some decks lose cards.", each clause
 * only when it applies (`locked`: some copies are in locked decks, which keep them; `inDecks`: some are in decks).
 * `c` = the copies that will leave the collection.
 */
export function removeManyText(c: number, inDecks: boolean, locked = false) {
  const lockedPart = locked ? 'Locked copies are skipped' : '';
  const decksPart = inDecks ? (locked ? 'some decks lose cards' : 'Some decks lose cards') : '';
  const extra = [lockedPart, decksPart].filter(Boolean).join('; ');
  return {
    title: `Delete ${copies(c)}?`,
    body: extra ? `Can't be undone. ${extra}.` : "Can't be undone.",
    note: undefined as string | undefined,
    confirm: `Delete ${copies(c)}`,
    done: (removed: number) => `Deleted ${copies(removed)}.`,
  };
}

const placeKey = (p: PlaceRef) => (p.kind === 'folder' ? `f:${p.folderId}` : p.kind === 'deck' ? `d:${p.deckId}` : 'none');

/**
 * RJ 2026-12-10: the Move dialog gives one count per printing (`picked`, its `from` unused); take it from the places
 * the copies are in (`sources`, in order: Card Inbox, folders, decks), skipping the place they're going to.
 */
export function spreadMoves(picked: readonly CopyMove[], sources: readonly CopyMove[]): CopyMove[] {
  const out: CopyMove[] = [];
  for (const p of picked) {
    let want = p.count;
    for (const s of sources) {
      if (want < 1) break;
      // COPY-108 (c) (H-1514): a tile's kind moves only copies of that kind (no kind = unmarked).
      if (s.cardKey !== p.cardKey || s.copyKey !== p.copyKey || (s.mark ?? 'n') !== (p.mark ?? 'n') || placeKey(s.from) === placeKey(p.to)) continue;
      const n = Math.min(want, s.count);
      out.push({ cardKey: p.cardKey, copyKey: p.copyKey, ...(s.mark ? { mark: s.mark } : {}), count: n, from: s.from, to: p.to });
      want -= n;
    }
  }
  return out;
}

/**
 * COLL-118 (h) (H-2196), Skip cards in decks: the same picks from Card Inbox and folders only. A line's number stays its limit, so one
 * with fewer copies outside decks moves those. Empty when nothing outside decks would move.
 */
export function spreadOutsideDecks(picked: readonly CopyMove[], sources: readonly CopyMove[]): CopyMove[] {
  const outside = sources.filter((s) => s.from.kind !== 'deck');
  return spreadMoves(picked, outside);
}
