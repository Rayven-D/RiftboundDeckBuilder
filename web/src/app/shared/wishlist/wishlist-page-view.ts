/**
 * SPEC-016 Wishlist page (H-728): the pure helpers of the page, the tile and the card details. No Angular, no storage,
 * no clock. The engine (entries, Add missing, arrivals, merge) is `core/wishlist`; this file only turns its
 * `WishlistView` into what the screen shows (Brief H-708 §3, §4, §7).
 */
import { catalogId, printingOf } from '../../core/decks/printing-of';
import type { CollectionCatalogView, Printing } from '../../core/decks/types';
import type { CardPlaces, PlaceRef } from '../../core/copies/types';
import { standInNameSuffix } from '../cards/stand-in-text';
import { variantChipKey } from '../deck/variant-chip';
import type { WishlistEntryView } from '../../core/wishlist/types';
import type { Folder, UserDeck } from '../storage/records';
import { makePrintingComparator } from '../collection/printing-sort';
import { CARD_INBOX } from '../collection/places-view';
import type { SearchItem } from '../search/card-search';
import type { SearchSort } from '../search/card-search-bar';

const n = (v: number) => v.toLocaleString('en-US');
const plural = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;

/** Every page string not owned by the engine (`WISH_TEXT`). Spec strings quoted from WISH-xxx; Brief H-708 §7. */
export const WISH_PAGE_TEXT = {
  title: 'Wishlist',
  addCards: 'Add cards',
  emptyHeading: 'Your wishlist is empty',
  // W1, W3 (H-1423, RJ 2026-12-13 "all copy as proposed"). W2 / W4 removed the sidebar hint and the Any printing hint.
  emptyMessage: "Add cards or a deck's missing cards.",
  noMatch: 'No matches.',
  clearSearch: 'Clear search',
  skip: 'Skip to card details',
  ownNone: "You don't own any yet",
  remove: 'Remove from wishlist',
  gone: 'Card no longer in the card data',
} as const;

/** WISH-081 (b): the text-only no-match line. W3 (H-1423): "No matches." (Clear search says the rest). */
export function wishNoMatchText(): string {
  return WISH_PAGE_TEXT.noMatch;
}

// ---------------------------------------------------------------- count line (WISH-004 (b))

/** WISH-004 (b) v0.2.15 (H-1212): "23 cards" with the chip "41 copies wanted", over the entries shown (c = distinct
 *  cards, n = Σ want). */
export function wishCountLine(views: readonly WishlistEntryView[]): { text: string; chip: string } {
  const cards = new Set(views.map((v) => v.entry.cardKey)).size;
  const copies = views.reduce((s, v) => s + v.entry.want, 0);
  return { text: plural(cards, 'card', 'cards'), chip: `${plural(copies, 'copy', 'copies')} wanted` };
}

// ---------------------------------------------------------------- tile (WISH-005)

/**
 * WISH-005 (v0.2.5, H-1400): the tile's printing text is the printing label without the variant word when the variant is
 * alt-art or overnumbered (the ribbon, COLL-135, shows "AA" / "ON" instead): "OGN-010 Alt art" becomes "OGN-010".
 * Every other kind keeps its label.
 */
export function tilePrintingText(v: WishlistEntryView): string {
  return variantChipKey(v.variantRecordTypes, v.variantKind) ? v.printingLabel.split(' ')[0] : v.printingLabel;
}

/** WISH-005 v0.2.15 (H-1212, B5): "Want 2", and for a specific entry the printing "OGN-012a Showcase" on a muted
 *  second line (`printing`, null for any printing). */
export function wantLine(v: WishlistEntryView): { want: string; printing: string | null } {
  return { want: `Want ${n(v.entry.want)}`, printing: v.entry.anyPrinting ? null : tilePrintingText(v) };
}

/** The shown name: the card name, or the WISH-082 (b) placeholder. */
export const entryName = (v: WishlistEntryView): string => v.cardName ?? WISH_PAGE_TEXT.gone;

/**
 * WISH-005: "<card name>, <printing label> or 'any printing', want <n>" (WISH-086: ", stand-in picture" after the label) + ", needed for <deck>" / ", needed for <m>
 * decks" + ", banned" (Standard `banned` only; ban data unknown adds nothing, WISH-084).
 */
export function tileAccessibleName(v: WishlistEntryView): string {
  const parts = [entryName(v), v.entry.anyPrinting ? 'any printing' : v.printingLabel + standInNameSuffix(v.standInPicture), `want ${n(v.entry.want)}`];
  if (v.neededFor.length === 1) parts.push(`needed for ${v.neededFor[0].deckName}`);
  else if (v.neededFor.length > 1) parts.push(`needed for ${v.neededFor.length} decks`);
  if (v.ban !== 'unknown' && v.ban.status === 'banned') parts.push('banned');
  return parts.join(', ');
}

// ---------------------------------------------------------------- sort (WISH-006)

export type WishlistSort = 'recent' | 'name' | 'set' | 'deck';

export const WISHLIST_SORTS: readonly SearchSort[] = [
  { value: 'recent', label: 'Recently added' },
  { value: 'name', label: 'Name' },
  { value: 'set', label: 'Set & number' },
  { value: 'deck', label: 'Deck' },
];

/** `?sort=`: an unknown or missing value falls back to Recently added. */
export function parseWishSort(v: string | null | undefined): WishlistSort {
  return v === 'name' || v === 'set' || v === 'deck' ? v : 'recent';
}

/** COLL-034 name comparison: locale `en`, base sensitivity, numeric segments. */
const nameCollator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const byName = (a: WishlistEntryView, b: WishlistEntryView) => nameCollator.compare(entryName(a), entryName(b));

/** WISH-006: the four orders; every one ends on the entry id, so the order is total. */
export function sortWishlist(
  views: readonly WishlistEntryView[],
  sort: WishlistSort,
  catalog: CollectionCatalogView,
): WishlistEntryView[] {
  const cmpPrinting = makePrintingComparator(catalog.sets);
  const printing = (v: WishlistEntryView): Printing | undefined => printingOf(catalog, v.entry.cardKey, v.entry.printingId);
  const byPrinting = (a: WishlistEntryView, b: WishlistEntryView) => {
    const pa = printing(a);
    const pb = printing(b);
    if (pa && pb) return cmpPrinting(pa, pb);
    if (pa || pb) return pa ? -1 : 1;
    return a.entry.printingId < b.entry.printingId ? -1 : a.entry.printingId > b.entry.printingId ? 1 : 0;
  };
  const byId = (a: WishlistEntryView, b: WishlistEntryView) => (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0);
  const cmp: (a: WishlistEntryView, b: WishlistEntryView) => number = {
    recent: (a: WishlistEntryView, b: WishlistEntryView) =>
      a.entry.createdAt === b.entry.createdAt ? byId(a, b) : a.entry.createdAt > b.entry.createdAt ? -1 : 1,
    name: (a: WishlistEntryView, b: WishlistEntryView) => byName(a, b) || byPrinting(a, b) || byId(a, b),
    set: (a: WishlistEntryView, b: WishlistEntryView) =>
      byPrinting(a, b) || Number(b.entry.anyPrinting) - Number(a.entry.anyPrinting) || byId(a, b),
    deck: (a: WishlistEntryView, b: WishlistEntryView) => {
      const da = a.neededFor[0]?.deckName ?? null;
      const db = b.neededFor[0]?.deckName ?? null;
      if (da !== null && db === null) return -1;
      if (da === null && db !== null) return 1;
      return (da !== null && db !== null ? nameCollator.compare(da, db) : 0) || byName(a, b) || byId(a, b);
    },
  }[sort];
  return [...views].sort(cmp);
}

// ---------------------------------------------------------------- search (WISH-020)

/**
 * SEARCH-062 Wishlist host: one item per entry, with the entry's printing (an Any entry matches on its default
 * printing). Entries whose card is no longer in the card data are not searchable (they show only with no query).
 */
export function wishlistSearchItems(views: readonly WishlistEntryView[], catalog: CollectionCatalogView): SearchItem[] {
  const out: SearchItem[] = [];
  for (const v of views) {
    const card = catalog.cards[v.entry.cardKey];
    if (!card) continue;
    const p = printingOf(catalog, card.cardKey, v.entry.anyPrinting ? card.defaultPrintingId : v.entry.printingId);
    // SEARCH-015 (f): an Any entry is the card, so a number query checks every printing of it.
    const all = v.entry.anyPrinting ? card.printingIds.map((id) => catalog.printings[id]).filter((x): x is Printing => !!x) : undefined;
    out.push({ id: v.entry.id, card, printings: p ? [p] : [], ...(all && { numberPrintings: all }) });
  }
  return out;
}

/** Previous / next entry in the shown order (WISH-032 (e), WISH-034), or null at the ends. */
export function neighbourEntry(order: readonly string[], id: string, step: -1 | 1): string | null {
  const i = order.indexOf(id);
  if (i < 0) return null;
  return order[i + step] ?? null;
}

// ---------------------------------------------------------------- details (WISH-033)

/**
 * WISH-033 (a): the ban label, or null for not banned. C33 (H-1423): "Banned" (no date); an upcoming ban as
 * "Banned from <month day>" (`formatDate` gives the month and day only).
 */
export function wishBanLabel(v: WishlistEntryView, formatDate: (iso: string) => string): { variant: 'banned' | 'upcoming' | 'unknown'; text: string } | null {
  const b = v.ban;
  if (b === 'unknown' || b.status === 'unknown') return { variant: 'unknown', text: 'Ban status unknown' };
  if (b.status === 'banned') return { variant: 'banned', text: 'Banned' };
  if (b.status === 'upcoming') return { variant: 'upcoming', text: `Banned from ${formatDate(b.effective)}` };
  return null;
}

/** WISH-033 (f) v0.2.15 (H-1212): "You own 3", "You own 1 of this printing" with the chip "3 in all", or "You don't
 *  own any yet". */
export function ownLead(v: WishlistEntryView): { text: string; chip: string | null } {
  if (v.owned < 1) return { text: WISH_PAGE_TEXT.ownNone, chip: null };
  if (v.ownedThisPrinting !== null) return { text: `You own ${n(v.ownedThisPrinting)} of this printing`, chip: `${n(v.owned)} in all` };
  return { text: `You own ${n(v.owned)}`, chip: null };
}

export interface OwnRow {
  readonly key: string;
  readonly name: string;
  readonly count: number;
}

/** WISH-033 (f): one row per place holding copies (Card Inbox, folders, decks; COPY-070 order), counts summed per place. */
export function ownRows(places: CardPlaces | null, folders: readonly Folder[], decks: readonly UserDeck[]): OwnRow[] {
  if (!places) return [];
  const rows = new Map<string, OwnRow>();
  const keyOf = (p: PlaceRef) => (p.kind === 'none' ? 'none' : p.kind === 'folder' ? `f:${p.folderId}` : `d:${p.deckId}`);
  const nameOf = (p: PlaceRef) =>
    p.kind === 'none'
      ? CARD_INBOX
      : p.kind === 'folder'
        ? (folders.find((f) => f.id === p.folderId)?.name ?? 'Folder')
        : (decks.find((d) => d.id === p.deckId)?.name ?? 'Deck');
  for (const r of places.rows) {
    if (r.count < 1) continue;
    const key = keyOf(r.place);
    const prev = rows.get(key);
    rows.set(key, { key, name: prev?.name ?? nameOf(r.place), count: (prev?.count ?? 0) + r.count });
  }
  return [...rows.values()];
}

/**
 * WISH-012 (H-1774): the Printing select's value for this entry. A stored id Riot replaced, or a stand-in while the list
 * is off, reads as the Riot printing it shows as (CARD-088, CARD-091).
 */
export function printingChoice(v: WishlistEntryView, catalog: CollectionCatalogView): string {
  const { cardKey, printingId, anyPrinting } = v.entry;
  if (anyPrinting) return 'any';
  const offered = catalog.cards[cardKey]?.printingIds ?? [];
  const shownAs = printingOf(catalog, cardKey, printingId)?.aliasOf;
  return [shownAs, catalogId(catalog, cardKey, printingId)].find((id) => id !== undefined && offered.includes(id)) ?? printingId;
}

/**
 * WISH-012: the Printing select's options: Any printing first, then every printing in `printingSortKey` order. An entry's
 * own printing that is no longer offered (a stand-in that is gone, CARD-090) comes last, so the select never reads "Any
 * printing" for it (H-1774).
 */
export function printingOptions(
  v: WishlistEntryView,
  catalog: CollectionCatalogView,
  label: (printingId: string) => string,
): { value: string; label: string }[] {
  const card = catalog.cards[v.entry.cardKey];
  if (!card) return [];
  const options = [{ value: 'any', label: 'Any printing' }, ...card.printingIds.map((id) => ({ value: id, label: label(id) }))];
  const own = printingChoice(v, catalog);
  if (options.some((o) => o.value === own)) return options;
  const found = printingOf(catalog, v.entry.cardKey, own);
  return [...options, { value: own, label: found ? v.printingLabel : own.split('!')[0] }]; // CARD-082: never the part from "!"
}

/** WISH-061: "Jinx Aggro, needs 2" (the visible text is split in two cells; this is the row's accessible text, B6). */
export const neededRowText = (deckName: string, needs: number): string => `${deckName}, needs ${n(needs)}`;
