/**
 * SPEC-017 Home example data (HOME-020 to HOME-023, HOME-026, HOME-027, HOME-040, HOME-042; Brief H-2000 §1): what each
 * panel feeds to the real shared components. The cards, the deck and its numbers are in `home-cards.ts`, checked by its
 * unit test; the friends are made up. Nothing here is read from or written to a store, the cache or Firestore.
 *
 * A picture is given as its address; the page hands it on only once it is loaded (`HomePictures`).
 */
import type { WishlistEntryView } from '../../core/wishlist/types';
import type { CollectionTile } from '../../shared/collection/collection-view';
import type { RailRow } from '../../shared/collection/places-view';
import { CARD_INBOX, FOLDER_ICONS, IN_DECKS, MASTER, MASTER_NAME } from '../../shared/collection/places-view';
import type { GuideCardView } from '../../shared/deck-editor/guide-card';
import type { GuideChainStep } from '../../shared/deck-editor/guide-chain';
import { changeLines } from '../../shared/deck-history/deck-history';
import type { FriendTilePicture } from '../../shared/friends/friend-tile-face';
import type { ScanStripPrinting } from '../../shared/scan/scan-strip-card';
import { EXAMPLE_COUNTS, FALLING_STAR, HEXTECH_RAY, KAISA, KENNEN, RIVEN, WATCHER, type HomeCard } from './home-cards';

/** The example deck's name (HOME-023). */
export const EXAMPLE_DECK = "Kai'Sa Spells";

// ---------------------------------------------------------------- band 3: the New deck guide (HOME-020)

/** Main Deck is open and complete; Review is next. */
export const EXAMPLE_STEPS: readonly GuideChainStep[] = ['Legend', 'Champion', 'Main Deck', 'Battlefields', 'Sideboard', 'Review'].map((name, i) => ({
  id: name,
  number: i + 1,
  name,
  done: name !== 'Review',
  off: false,
  current: name === 'Main Deck',
  look: name === 'Main Deck' ? 'current' : name === 'Review' ? 'next' : 'done',
  label: `Step ${i + 1}, ${name}`,
}));

/** 3 copies in the deck, `owned` of them in the collection: the facts as the guide words them, missing copies first. */
const guideCard = (card: HomeCard, owned: number): GuideCardView => {
  const missing = 3 - owned;
  const ownership = owned > 0 ? `Own ${owned}` : 'Not owned';
  return {
    cardKey: card.cardKey,
    name: card.name,
    imageUrl: card.imageUrl,
    wide: false,
    mode: 'count',
    on: false,
    count: 3,
    block: { word: 'Max', text: '3 copies is the limit.' },
    banSoon: false,
    label: `Add one ${card.name}`,
    cornerLabel: `${card.name}, 3 in Main Deck`,
    facts: [...(missing > 0 ? [{ text: `${missing} missing`, kind: 'missing' as const }] : []), { text: ownership, kind: 'owned' }],
    ownership,
  };
};

export const EXAMPLE_GUIDE_CARDS: readonly GuideCardView[] = [
  guideCard(HEXTECH_RAY, EXAMPLE_COUNTS.fan.hextechRay.owned),
  guideCard(FALLING_STAR, EXAMPLE_COUNTS.fan.fallingStar.owned),
  guideCard(WATCHER, EXAMPLE_COUNTS.fan.watcher.owned),
];

// ---------------------------------------------------------------- band 4: one card of the scan strip (HOME-026)

export const EXAMPLE_SCAN: ScanStripPrinting = {
  printingId: HEXTECH_RAY.printingId,
  name: HEXTECH_RAY.name,
  code: HEXTECH_RAY.printingId,
  variantLabel: null,
  imageUrl: HEXTECH_RAY.imageUrl,
  landscape: false,
  variant: 'base',
  recordTypes: null,
};

export const EXAMPLE_SCAN_COUNT = 2;

// ---------------------------------------------------------------- band 5: places rail and two card tiles (HOME-021)

const row = (sel: RailRow['sel'], icon: RailRow['icon'], name: string, count: number, folder: boolean): RailRow => ({
  sel,
  icon,
  name,
  count,
  notForDecks: false,
  folder,
  label: `${name}, ${count} copies`,
});

const { master, inbox, decks, binder, showcase } = EXAMPLE_COUNTS.places;

export const EXAMPLE_RAIL: readonly RailRow[] = [
  row(MASTER, 'stacks', MASTER_NAME, master, false),
  row({ kind: 'none' }, 'inbox', CARD_INBOX, inbox, false),
  row({ kind: 'decks' }, 'playing_cards', IN_DECKS, decks, false),
  row({ kind: 'folder', folderId: 'home-example-binder' }, FOLDER_ICONS.binder, 'Main binder', binder, true),
  row({ kind: 'folder', folderId: 'home-example-showcase' }, FOLDER_ICONS.topLoader, 'Showcase', showcase, true),
];

export const EXAMPLE_ACTIVE_PLACE = MASTER;

const tile = (card: HomeCard, count: number, order: number, mark?: 'f'): CollectionTile => ({
  entryId: `home-example-${card.cardKey}`,
  kind: 'printing',
  cardKey: card.cardKey,
  name: card.name,
  printingId: card.printingId,
  printingLabel: card.code,
  details: null,
  rarityLine: null,
  count,
  excluded: false,
  thumbnailUrl: card.imageUrl,
  fullUrl: null,
  standIn: false,
  mark,
  order,
});

/** The 3 foil copies of Hextech Ray, and the 1 Thousand-Tailed Watcher. */
export const EXAMPLE_TILES: readonly CollectionTile[] = [
  tile(HEXTECH_RAY, EXAMPLE_COUNTS.fan.hextechRay.owned, 0, 'f'),
  tile(WATCHER, EXAMPLE_COUNTS.fan.watcher.owned, 1),
];

// ---------------------------------------------------------------- band 6: the deck's missing cards, wished for (HOME-022)

const wish = (card: HomeCard, want: number): WishlistEntryView => ({
  entry: {
    id: `home-example-${card.cardKey}`,
    cardKey: card.cardKey,
    printingId: card.printingId,
    anyPrinting: true,
    want,
    fromDecks: {},
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-11-30T00:00:00Z',
  },
  cardName: card.name,
  printingLabel: 'Any printing',
  imageUrl: card.imageUrl,
  deckLinked: true,
  neededFor: [{ deckId: 'home-example', deckName: EXAMPLE_DECK, needs: want }],
  chipText: null,
  owned: 0,
  ownedThisPrinting: null,
  places: null,
  ban: 'unknown',
});

export const EXAMPLE_WISHLIST: readonly WishlistEntryView[] = [
  wish(FALLING_STAR, EXAMPLE_COUNTS.wishlist.fallingStar),
  wish(WATCHER, EXAMPLE_COUNTS.wishlist.watcher),
];

// ---------------------------------------------------------------- band 7: two friends (HOME-027)

export interface ExampleFriend {
  readonly name: string;
  /** The Legends of the friend's decks, so never more than the decks. */
  readonly pictures: readonly FriendTilePicture[];
  readonly counts: readonly string[];
  /** A trade from this friend waits for you. */
  readonly waiting: boolean;
}

const legend = (card: HomeCard): FriendTilePicture => ({ printingId: card.printingId, name: card.name, imageUrl: card.imageUrl, turned: false });

export const EXAMPLE_FRIENDS: readonly ExampleFriend[] = [
  { name: 'PoroPal', pictures: [legend(RIVEN), legend(KAISA)], counts: ['2 decks', '412 copies', '7 wanted'], waiting: true },
  { name: 'RuneRider', pictures: [legend(KENNEN)], counts: ['1 deck', '268 copies', '12 wanted'], waiting: false },
];

// ---------------------------------------------------------------- band 8: lock badge + two version rows (HOME-023)

export interface ExampleVersion {
  readonly n: number;
  readonly current: boolean;
  readonly when: string;
  readonly lines: readonly string[];
}

/** Change lines in Version history's own format (DECK-130 `changeLines`), with cards of the example deck. */
export const EXAMPLE_VERSIONS: readonly ExampleVersion[] = [
  {
    n: 3,
    current: true,
    when: 'Nov 30, 2026, 6:40 PM',
    lines: changeLines([
      { cardKey: 'void seeker', zone: 'main', oldQty: 0, newQty: 3, name: 'Void Seeker' },
      { cardKey: FALLING_STAR.cardKey, zone: 'main', oldQty: 2, newQty: 3, name: FALLING_STAR.name },
    ]),
  },
  {
    n: 2,
    current: false,
    when: 'Nov 28, 2026, 8:15 PM',
    lines: changeLines([{ cardKey: HEXTECH_RAY.cardKey, zone: 'main', oldQty: 1, newQty: 3, name: HEXTECH_RAY.name }]),
  },
];
