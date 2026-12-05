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
  /** COLL-118 (f): Master collection and In decks. */
  pickMove: 'Pick Card Inbox or a folder to move cards.',
  pickRemove: 'Pick Card Inbox or a folder to remove cards.',
} as const;

const cards = (n: number) => (n === 1 ? '1 card' : `${n} cards`);
const copies = (n: number) => (n === 1 ? '1 copy' : `${n} copies`);

/**
 * COLL-118 (i): the Remove confirmation and its notice. `<place>` is the folder's name or "Card Inbox".
 * "Remove 2 cards from your collection?" / "5 copies will be deleted from Main binder. This can't be undone." /
 * **Remove 5 copies** / "5 copies removed.".
 */
export function removeManyText(n: number, c: number, place: string) {
  return {
    title: `Remove ${cards(n)} from your collection?`,
    body: `${copies(c)} will be deleted from ${place}. This can't be undone.`,
    confirm: `Remove ${copies(c)}`,
    done: (removed: number) => `${copies(removed)} removed.`,
  };
}
