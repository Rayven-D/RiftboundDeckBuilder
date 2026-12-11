import type { CopyMove, PlaceRef } from '../../core/copies/types';

/**
 * SPEC-007 COLL-118 (v0.24, H-833): the Select mode strings. Pure, so the wording is tested on its own.
 */
export const COLLECTION_SELECT_TEXT = {
  select: 'Select',
  done: 'Done',
  cancel: 'Cancel',
  moveTo: 'Move to…',
  remove: 'Remove from collection',
  /** COLL-118 (e): n = 0 (*default, proposed*). */
  none: 'Select at least one card.',
  /** Every selected copy is in a locked deck, which keeps its copies (COPY-022) (*default, proposed*, 2026-12-10). */
  allLocked: 'These cards are in locked decks. Unlock a deck to move or remove its cards.',
  /** RJ 2026-12-10: moving copies out of a deck asks first (RJ's words). */
  moveFromDecks: 'Some decks contain these cards you are about to move. Proceed?',
  moveFromDecksConfirm: 'Move',
  /** RJ 2026-12-10: some selected copies are in locked decks, which keep them (RJ's words). */
  lockedIgnored: 'Some cards are in locked decks and will be ignored.',
} as const;

const copies = (n: number) => (n === 1 ? '1 copy' : `${n} copies`);

/**
 * RJ 2026-12-10: the Remove confirmation, always asked, in every place. The question is RJ's; when some of the copies
 * are in decks his second sentence follows, and when some are in locked decks (which keep them) his locked sentence.
 * `c` = the copies that will leave the collection.
 */
export function removeManyText(c: number, inDecks: boolean, locked = false) {
  return {
    title: 'Are you sure you want to delete these cards?',
    body: `${copies(c)} will be deleted from your collection. This can't be undone.`,
    note:
      [inDecks ? 'Some decks contain some cards you are about to delete.' : '', locked ? COLLECTION_SELECT_TEXT.lockedIgnored : '']
        .filter(Boolean)
        .join(' ') || undefined,
    confirm: `Delete ${copies(c)}`,
    done: (removed: number) => `${copies(removed)} removed.`,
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
      if (s.cardKey !== p.cardKey || s.copyKey !== p.copyKey || placeKey(s.from) === placeKey(p.to)) continue;
      const n = Math.min(want, s.count);
      out.push({ cardKey: p.cardKey, copyKey: p.copyKey, count: n, from: s.from, to: p.to });
      want -= n;
    }
  }
  return out;
}
