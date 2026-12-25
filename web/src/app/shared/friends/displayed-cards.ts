/** SPEC-018 FRND-079 to FRND-083 (H-1892): the rules of the Your Displayed Cards picker. Pure: no Angular, no storage. */
import { buildFriendView, type FriendView } from '@shared/friend-view';
import type { StoredCollection, StoredFolders, StoredSharing, UserDeck } from '../storage/records';
import { PROFILE_CARDS_MAX, type ProfileCard } from './profile-cards';

export const DISPLAYED_CARDS_TEXT = {
  moreActions: 'More actions',
  title: 'Your Displayed Cards',
  noneDecks: 'No cards picked: friends see your decks.',
  noneInitial: 'No cards picked: friends see your initial.',
  full: 'Remove one to add another.',
  hidden: 'Hidden from friends',
  notOwned: 'Not in your collection',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  remove: 'Remove',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  saving: 'Saving…',
  saved: 'Cards saved.',
  saveFailed: "Couldn't save. Try again.",
  loadFailed: "Couldn't load your cards.",
  tryAgain: 'Try again',
  emptyCollection: 'Your collection is empty',
  /** The spec has no words for cards that all have no printing recorded. */
  noPrintings: 'No cards with a printing',
  unreadable: "Your collection couldn't be read. Nothing was changed.",
  noCardData: 'Card data not loaded. Check your connection and reload the page.',
  place: (n: number, name: string, printing: string, reason: string | null) =>
    `Card ${n} of ${PROFILE_CARDS_MAX}, ${name} (${printing})${reason ? `, ${reason}` : ''}`,
  added: (name: string) => `Added ${name}.`,
  removed: (name: string) => `Removed ${name}.`,
  moved: (name: string, n: number) => `${name} is now card ${n}.`,
} as const;

// ---------------------------------------------------------------- the three places (FRND-080)

/** Three places in order; null = empty. They don't close up before Save. */
export type Places = readonly (ProfileCard | null)[];

export const toPlaces = (cards: readonly ProfileCard[]): Places => Array.from({ length: PROFILE_CARDS_MAX }, (_, i) => cards[i] ?? null);

/** What Save writes: in order, without gaps. */
export const pickedCards = (places: Places): ProfileCard[] => places.filter((c): c is ProfileCard => c !== null);

const sameCard = (a: ProfileCard, b: ProfileCard): boolean => a.cardKey === b.cardKey && a.printingId === b.printingId;

export const sameCards = (a: readonly ProfileCard[], b: readonly ProfileCard[]): boolean =>
  a.length === b.length && a.every((c, i) => sameCard(c, b[i]));

/** The card's place, or -1. */
export const placeOf = (places: Places, card: ProfileCard): number => places.findIndex((c) => c !== null && sameCard(c, card));

/** FRND-080 (c), (d): into the first empty place; null when all three are taken. */
export function addToPlaces(places: Places, card: ProfileCard): Places | null {
  const at = places.indexOf(null);
  return at < 0 ? null : places.map((c, i) => (i === at ? card : c));
}

export const clearPlace = (places: Places, at: number): Places => places.map((c, i) => (i === at ? null : c));

/** FRND-080 (e): swaps with the neighboring place. */
export const movePlace = (places: Places, from: number, to: number): Places =>
  places.map((c, i) => (i === from ? places[to] : i === to ? places[from] : c));

// ---------------------------------------------------------------- what friends see (FRND-079 (d), FRND-080 (f))

export interface OwnRecords {
  readonly collection: StoredCollection | null;
  readonly folders: StoredFolders | null;
  readonly decks: UserDeck[];
  readonly sharing: StoredSharing | null;
}

/** The user's own records through the server's rules (`buildFriendView`), so both always agree. */
export function friendsSee(own: OwnRecords): FriendView {
  return buildFriendView(
    {
      uid: '',
      username: '',
      collection: { cards: own.collection?.cards ?? {} },
      folders: { folders: own.folders?.folders ?? [], placements: own.folders?.placements ?? {} },
      decks: own.decks,
      locks: { locks: [] },
      wishlist: { entries: [] },
      sharing: own.sharing,
    },
    '',
  );
}

const copies = (byCard: Readonly<Record<string, Readonly<Record<string, number>>>>, card: ProfileCard): number =>
  Object.hasOwn(byCard, card.cardKey) && Object.hasOwn(byCard[card.cardKey], card.printingId) ? byCard[card.cardKey][card.printingId] : 0;

export const friendsSeeCard = (view: FriendView, card: ProfileCard): boolean => copies(view.collection, card) > 0;

/** Why friends don't see a picked card now, or null when they do. */
export function hiddenReason(view: FriendView, collection: StoredCollection | null, card: ProfileCard): string | null {
  if (friendsSeeCard(view, card)) return null;
  const cards = collection?.cards ?? {};
  const owned = Object.hasOwn(cards, card.cardKey) && copies({ [card.cardKey]: cards[card.cardKey].byPrinting }, card) > 0;
  return owned ? DISPLAYED_CARDS_TEXT.hidden : DISPLAYED_CARDS_TEXT.notOwned;
}
