/**
 * SPEC-005 OWN-174 to OWN-176 "I own this deck" (H-1104), the pure part of the button and the review: when it is offered,
 * what each tile says, and the strings. The amounts are SPEC-003 IMP-085's (`shared/import/own-deck.ts`).
 */
import type { PlacesInput, PlacesView } from '../../core/copies/types';
import type { DeckOwnershipView } from '../../core/decks';
import { ADD_LIST_TEXT } from '../import/add-list';
import { FILL_TEXT } from '../import/fill-step';
import { type OwnDeckLeftOut, type OwnDeckLeftOutReason, type OwnDeckList, ownDeckList, ownDeckRefusal } from '../import/own-deck';
import type { CardKey } from '../storage/records';
import { fillableCopies } from './copies-view';
import { OWN_DECK_TITLE } from './own-deck-title';

const n = (v: number) => v.toLocaleString('en-US');

export const OWN_DECK_TEXT = {
  title: OWN_DECK_TITLE,
  /** OWN-175 (b). */
  lede: (free: number) =>
    `These go into your collection and this deck.${free > 0 ? ` ${n(free)} free ${free === 1 ? 'copy goes' : 'copies go'} in too.` : ''}`,
  /** OWN-175 (f). */
  leftOut: {
    'not-in-card-data': 'Not in the card data, so not added: ',
    'excluded-by-tag': 'Excluded from decks, so not added: ',
  } satisfies Record<OwnDeckLeftOutReason, string>,
  /** OWN-175 (e). */
  otherDecks: (copies: number) => `${n(copies)} in other decks`,
  excluded: (copies: number) => `${n(copies)} excluded from decks`,
  cancel: 'Cancel',
  add: ADD_LIST_TEXT.add,
  saving: ADD_LIST_TEXT.saving,
  /** OWN-176 (d). */
  changed: FILL_TEXT.changed,
  /** OWN-177 (d). */
  status: (name: string, count: number) => `${name}: ${n(count)}.`,
  /** The Collection page's own message when Remove test data fails (TEST-050). */
  removeFailed: "Couldn't remove test data. Reload the page and try again.",
} as const;

/** The action on this deck: its list, and whether test data must be removed first (IMP-085 (i)). */
export interface OwnDeckOffer {
  readonly list: OwnDeckList;
  readonly testData: boolean;
}

/**
 * OWN-174 (c) / IMP-085 (h): the action, or null when it isn't offered. Over test data the card data is invented, so the
 * user's own cards aren't in it: such a missing card is enough to offer it, and the list is computed after the removal.
 */
export function ownDeckOffer(input: PlacesInput, places: PlacesView, deckId: string): OwnDeckOffer | null {
  const refusal = ownDeckRefusal(input, deckId);
  if (refusal && refusal !== 'test-data') return null;
  const testData = refusal === 'test-data';
  const list = ownDeckList(input, places, deckId);
  const offered = list.cards.length > 0 || (testData && list.leftOut.some((c) => c.reason === 'not-in-card-data'));
  return offered ? { list, testData } : null;
}

/** What a tile shows besides its name and number (OWN-175 (c), (e)). */
export interface OwnDeckCardInfo {
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  readonly note: string | null;
}

export interface OwnDeckAbout {
  /** OWN-175 (b): f, the free copies that go in too. */
  readonly free: number;
  readonly cards: ReadonlyMap<CardKey, OwnDeckCardInfo>;
}

export const NOTHING_ABOUT: OwnDeckAbout = { free: 0, cards: new Map() };

export function ownDeckAbout(view: DeckOwnershipView, places: PlacesView): OwnDeckAbout {
  const cards = new Map<CardKey, OwnDeckCardInfo>();
  for (const c of view.sections.flatMap((s) => s.cards)) {
    if (cards.has(c.cardKey)) continue;
    // Copies other decks hold, without the excluded ones.
    const others = (places.byCard[c.cardKey]?.rows ?? [])
      .filter((r) => r.place.kind === 'deck' && r.place.deckId !== view.deckId && !r.excluded)
      .reduce((s, r) => s + r.count, 0);
    const note = others > 0 ? OWN_DECK_TEXT.otherDecks(others) : c.ownedExcluded > 0 ? OWN_DECK_TEXT.excluded(c.ownedExcluded) : null;
    cards.set(c.cardKey, { imageUrl: c.imageUrl, landscape: c.card?.category === 'battlefield', note });
  }
  return { free: fillableCopies(places, view.deckId), cards };
}

/** OWN-175 (f): one line per reason that applies. Card names can hold a comma, so they are separated by a semicolon. */
export function leftOutLines(leftOut: readonly OwnDeckLeftOut[]): string[] {
  return (['not-in-card-data', 'excluded-by-tag'] as const).flatMap((reason) => {
    const names = leftOut.filter((c) => c.reason === reason).map((c) => c.name);
    return names.length ? [`${OWN_DECK_TEXT.leftOut[reason]}${names.join('; ')}.`] : [];
  });
}
