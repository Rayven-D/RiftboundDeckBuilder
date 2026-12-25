/**
 * SPEC-018 Friends and Visibility 0.2, section E (H-860), browser side, pure: no Angular, no storage, no Firebase.
 * The friend view itself comes from `getFriendView` (repo-root `shared/friend-view.ts`, run on the server). This file
 * turns it into the owner-shaped records the existing engines read (so the friend's pages reuse Collection, Decks and
 * Wishlist logic and show the friend's own completion from held copies, FRND-052), and holds the viewer-side rules:
 * "N Owned by you" (FRND-056), the trade links (SPEC-019 entry points, brief §7.8), Copy deck list (FRND-059) and
 * Add to my decks (FRND-070, DECK-148).
 */
import { displayName } from '../../core/cards/display-names';
import type { FriendDeckView, FriendView, FriendWishlistEntry } from '@shared/friend-view';
import { copiesOfPrinting, sameAsId } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks/types';
import type { PlacesView } from '../../core/copies/types';
import { initialHistory } from '../deck-history/history-shape';
import { exportDeckText } from '../deck-detail/detail-view';
import {
  LIMITS,
  type CardKey,
  type CopyKey,
  type StoredCollection,
  type StoredDeckLocks,
  type StoredFolders,
  type StoredWishlist,
  type UserDeck,
} from '../storage/records';

export type { FriendDeckView, FriendView, FriendWishlistEntry } from '@shared/friend-view';

/** FRND-068: a cached view older than this is fetched again when a friend page opens. */
export const FRIEND_VIEW_MAX_AGE_MS = 10 * 60 * 1000;

/** FRND-001: the friend pages under `/friends/:uid/…` (`deck` = `/friends/:uid/decks/:deckId`). */
export type FriendSection = 'collection' | 'decks' | 'deck' | 'wishlist';

/** Why a friend view couldn't be shown (FRND-067). */
export type FriendViewFailure = 'not-friends' | 'no-username' | 'sharing-unreadable' | 'offline' | 'failed';

/** SPEC-018 strings for the friend pages (FRND-025, 053, 056, 059, 064, 067, 069, 070; brief §5 where the spec is silent). */
export const FRIEND_TEXT = {
  /** FRND-025 v0.2.6 (H-1212): "Friend" with the chip "Read-only". */
  readOnly: 'Friend',
  readOnlyChip: 'Read-only',
  collection: 'Collection',
  decks: 'Decks',
  wishlist: 'Wishlist',
  sections: 'Friend sections',
  refresh: 'Refresh',
  refreshName: (name: string) => `Refresh ${name}'s cards`,
  removeFriend: 'Remove friend',
  more: (name: string) => `More for ${name}`,
  trade: 'Trade',
  tradeWith: (name: string) => `Trade with ${name}`,
  asOf: (time: string) => `As of ${time}`,
  /** H-1212 (idea B): a chip after "As of …". */
  offlineChip: "You're offline",
  partial: (name: string) => `Some of ${name}'s data couldn't be shown.`,
  /**
   * F8 / Friends finding 5 (H-1423): a stranger or a removed friend gets the heading only, "You're not friends with
   * {name}." (never "no longer" to someone who never was), or "You're not friends." when no name is known.
   */
  notFriendsHeading: (name: string | null) => (name ? `You're not friends with ${name}.` : "You're not friends."),
  /** F8: the breadcrumb (document title) of that state. */
  notAFriend: 'Not a friend',
  backToFriends: 'Back to Friends',
  // F8b (H-1423)
  loadFailed: (name: string | null) => (name ? `Couldn't load ${name}.` : "Couldn't load."),
  tryAgain: 'Try again',
  sharingUnreadable: (name: string | null) => (name ? `${name}'s collection can't be shown right now.` : "This collection can't be shown right now."),
  offline: "You're offline.",
  offlineNothing: 'Offline.',
  unknownName: 'this player',
  // Collection (brief §5.2). F9 (H-1423): the name is in the title, so the count line is just the numbers.
  countLine: (copies: number, cards: number) =>
    `${copies.toLocaleString('en-US')} ${copies === 1 ? 'copy' : 'copies'} of ${cards.toLocaleString('en-US')} ${cards === 1 ? 'card' : 'cards'}`,
  emptyCollection: 'Nothing shared yet.', // F8b
  search: 'Search',
  noMatch: 'No cards match your search.',
  // F10 (H-1423): the friend's name once per dialog (its title), not three times.
  whereHeading: 'Where they are',
  ownsAll: (n: number) => `${n} across all printings`,
  youOwn: (n: number) => `You own ${n} of this card`,
  youDontOwn: "You don't own this card",
  ask: 'Ask for this card',
  /** The Ask button's accessible name starts with its visible label (WCAG 2.5.3). */
  askName: (card: string, printing: string) => `Ask for this card, ${card} (${printing})`,
  allLocked: 'All in locked decks.',
  // Decks (brief §5.3, §5.4)
  noDecks: (name: string) => `${name} hasn't shared any decks yet.`,
  decksBack: (name: string) => `${name}'s decks`,
  deckGone: 'No longer shared.', // F8b (H-1423): the heading alone
  copyDeckList: 'Copy deck list',
  addToMyDecks: 'Add to my decks',
  moreActions: 'More actions',
  // Wishlist (brief §5.5)
  // F12 (H-1423). The Trade link's name keeps its visible word "Trade" first (WCAG 2.5.3 label in name).
  emptyWishlist: 'Empty.',
  wants: (n: number) => `Wants ${n}`,
  offer: (card: string) => `Trade: offer ${card}`,
  allInLockedDecks: 'All in locked decks',
} as const;

/** FRND-053: "1 card hidden" / "{X} cards hidden"; null when X = 0. */
export function hiddenCardsText(x: number): string | null {
  if (x <= 0) return null;
  return x === 1 ? '1 card hidden' : `${x} cards hidden`;
}

/** FRND-053 (b) (H-931): the legality line of a friend's deck that lists hidden cards; null when X = 0 (the normal line stays). */
export function legalityNotShownText(x: number): string | null {
  if (x <= 0) return null;
  return x === 1 ? 'Legality not shown: 1 card hidden' : `Legality not shown: ${x} cards hidden`;
}

/** FRND-059 (d): the Copy deck list notice. */
export function deckListCopiedText(x: number): string {
  if (x <= 0) return 'Deck list copied.';
  return x === 1 ? 'Deck list copied. 1 hidden card isn\'t in it.' : `Deck list copied. ${x} hidden cards aren't in it.`;
}

/** FRND-070 (e): the Add to my decks notice. */
export function addedToMyDecksText(x: number): string {
  if (x <= 0) return 'Added to your decks.';
  return x === 1 ? "Added to your decks. 1 hidden card wasn't copied." : `Added to your decks. ${x} hidden cards weren't copied.`;
}

/** FRND-056: "{X} Owned by you" (capital O, RJ), or null at 0. */
export const ownedByYouText = (x: number): string | null => (x >= 1 ? `${x} Owned by you` : null);

/** FRND-069: "As of 14:32" (local time). */
export function asOfTime(iso: string, locale?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

// ---------------------------------------------------------------- the view as owner-shaped records

/** The friend's records as the engines read them (`buildDeckList`, `buildCollectionView`, `computePlaces`, …). */
export interface FriendStores {
  collection: StoredCollection;
  folders: StoredFolders;
  /** In the view's Decks-list order (OWN-005): synthetic `updatedAt` keeps it. */
  decks: UserDeck[];
  locks: StoredDeckLocks;
  wishlist: StoredWishlist;
}

/** A synthetic ISO time `i` seconds after (or before) a fixed base: the view sends no times (FRND-057), only order. */
const tick = (i: number): string => new Date(Date.UTC(2000, 0, 1) + i * 1000).toISOString();

/**
 * The friend view as stored records. Times are synthetic and only keep the view's order (folders ascending, decks and
 * wishlist newest first). `copiesMigratedAt` is set so "available" is what each deck holds (SPEC-005 OWN-140): the
 * friend's own completion (FRND-052, RJ-approved §11.6), never the viewer's collection. Folders count for decks (the
 * flag isn't sent, FRND-051) and decks carry no source or notes (FRND-057).
 */
export function friendViewToStores(view: FriendView): FriendStores {
  const cards: StoredCollection['cards'] = {};
  for (const [k, byKey] of Object.entries(view.collection)) {
    let quantity = 0;
    const byPrinting: Record<string, number> = {};
    for (const [c, n] of Object.entries(byKey)) {
      quantity += n;
      if (c !== 'u') byPrinting[c] = n;
    }
    cards[k] = { quantity, byPrinting };
  }
  const n = view.decks.length;
  const decks: UserDeck[] = view.decks.map((d, i) => ({
    schemaVersion: 1,
    id: d.id,
    name: d.name,
    format: d.format,
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: tick(n - i),
    updatedAt: tick(n - i),
    catalogVersion: '',
    copies: d.copies,
    legend: d.legend,
    champion: d.champion,
    main: d.main,
    sideboard: d.sideboard,
    runes: d.runes,
    battlefields: d.battlefields,
  }));
  const m = view.wishlist.length;
  return {
    collection: { schemaVersion: 1, updatedAt: view.asOf, catalogVersion: '', cards },
    folders: {
      schemaVersion: 1,
      updatedAt: view.asOf,
      folders: view.folders.map((f, i) => ({ id: f.id, name: f.name, icon: f.icon, useForDecks: true, createdAt: tick(i), updatedAt: tick(i) })),
      placements: Object.fromEntries(view.folders.map((f) => [f.id, f.placements])),
      copiesMigratedAt: view.asOf,
    },
    decks,
    locks: {
      schemaVersion: 3,
      updatedAt: view.asOf,
      locks: view.decks.filter((d) => d.locked).map((d, i) => ({ deckId: d.id, lockedAt: tick(i) })),
    },
    wishlist: {
      schemaVersion: 1,
      updatedAt: view.asOf,
      entries: view.wishlist.map((e, i) => ({ ...e, fromDecks: {}, createdAt: tick(m - i), updatedAt: tick(m - i) })),
    },
  };
}

// ---------------------------------------------------------------- the viewer's side (FRND-056, SPEC-019 links)

/**
 * FRND-056: X for one entry of a friend's wishlist, from the viewer's own collection: every copy of the card for an
 * Any printing entry, that printing's copies for a specific one (locked decks included). With `catalog`, copies under an
 * old and a new id of the printing add up (CARD-088).
 */
export function ownedByYou(
  entry: Pick<FriendWishlistEntry, 'cardKey' | 'printingId' | 'anyPrinting'>,
  mine: StoredCollection | null,
  catalog: CollectionCatalogView | null = null,
): number {
  const c = mine?.cards[entry.cardKey];
  if (!c) return 0;
  return entry.anyPrinting ? c.quantity : copiesOfPrinting(catalog, entry.cardKey, c.byPrinting, entry.printingId);
}

/**
 * Copies of a card the owner of `places` could send (brief §5.2, §5.5; SPEC-019's send rule: not in a locked deck),
 * in the take order (Card Inbox, folders, unlocked decks: the engine's row order). `copyKey` limits it to one printing;
 * with `catalog`, copies under another id of that printing count too (SPEC-001 CARD-088, H-1811), else that id only.
 * `first` is the copy key of the first sendable row (the Trade pre-fill's printing for an Any entry, brief §5.5).
 */
export function sendable(
  places: PlacesView | null,
  cardKey: CardKey,
  copyKey: CopyKey | null = null,
  catalog: CollectionCatalogView | null = null,
): { count: number; first: CopyKey | null; owned: number } {
  const cp = places?.byCard[cardKey];
  if (!cp) return { count: 0, first: null, owned: 0 };
  const want = copyKey === null ? null : sameAsId(catalog, cardKey, copyKey);
  let count = 0;
  let owned = 0;
  let first: CopyKey | null = null;
  for (const r of cp.rows) {
    if (want !== null && sameAsId(catalog, cardKey, r.copyKey) !== want) continue;
    owned += r.count;
    const locked = r.place.kind === 'deck' && !!places!.byDeck[r.place.deckId]?.locked;
    if (locked) continue;
    count += r.count;
    first ??= r.copyKey;
  }
  return { count, first, owned };
}

/** The trade screen's address (SPEC-019, H-834; brief §3 and §7.8). */
export const TRADE_NEW_PATH = ['/friends', 'trades', 'new'] as const;

/** Brief §7.8 (1), (3): an empty new trade with the friend. */
export const tradeQuery = (uid: string): Record<string, string> => ({ with: uid });

/** Brief §5.2 / §7.8 (4) "Ask for this card": that printing (copy key) ×1 in Receiving. */
export const askQuery = (uid: string, cardKey: CardKey, copyKey: CopyKey): Record<string, string> => ({
  with: uid,
  card: cardKey,
  ask: copyKey,
});

/** Brief §5.5 / §7.8 (2): a friend's wishlist card you own, in Sending, count = min(want, your sendable copies). */
export const offerQuery = (uid: string, cardKey: CardKey, copyKey: CopyKey, count: number): Record<string, string> => ({
  with: uid,
  card: cardKey,
  printing: copyKey,
  count: String(count),
});

// ---------------------------------------------------------------- a friend's deck (FRND-059, FRND-070, DECK-148)

/** The view's deck as a `UserDeck` shape for the shared text and ownership code (zones only matter). */
function zonesOf(d: FriendDeckView): Pick<UserDeck, 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields'> {
  const c = (x: { cardKey: string; name: string; qty: number }) => ({ cardKey: x.cardKey, name: x.name, qty: x.qty });
  return {
    legend: d.legend ? c(d.legend) : null,
    champion: d.champion ? c(d.champion) : null,
    main: d.main.map(c),
    sideboard: d.sideboard.map(c),
    runes: d.runes.map(c),
    battlefields: d.battlefields.map(c),
  };
}

/** FRND-059 (b), (c): the DECK-085 text of the deck as the view has it (hidden cards are not in it). */
export function friendDeckListText(d: FriendDeckView, catalog: CollectionCatalogView | null): string {
  return exportDeckText({ ...zonesOf(d) } as UserDeck, catalog);
}

/**
 * DECK-148: Add to my decks. A new deck of the viewer's own: the view's zones (visible cards only, stored order kept,
 * canonical names), `<deck name> (from <username>)` cut to 80 characters (SPEC-006 AC 66), format copied, no notes,
 * source "Copied from <username>", `sourceFormat: 'manual'`, history version 1 "Created", no links to the friend's
 * deck, no copies (auto-fill takes the viewer's free copies afterwards).
 */
export function deckFromFriend(
  d: FriendDeckView,
  friendName: string,
  id: string,
  nowIso: string,
  catalog: CollectionCatalogView | null,
): UserDeck {
  const name = (k: string, stored: string) => {
    const c = catalog?.cards[k];
    return c ? displayName(c) : stored;
  };
  const z = zonesOf(d);
  const named = <T extends { cardKey: string; name: string } | null>(c: T): T => (c ? { ...c, name: name(c.cardKey, c.name) } : c);
  return {
    schemaVersion: 1,
    id,
    name: `${d.name} (from ${friendName})`.slice(0, LIMITS.maxDeckName),
    format: d.format,
    source: { kind: 'user', text: `Copied from ${friendName}`, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: nowIso,
    updatedAt: nowIso,
    catalogVersion: catalog?.catalogVersion ?? '',
    history: initialHistory('created', nowIso),
    legend: named(z.legend),
    champion: named(z.champion),
    main: z.main.map(named),
    sideboard: z.sideboard.map(named),
    runes: z.runes.map(named),
    battlefields: z.battlefields.map(named),
  };
}
