/**
 * SPEC-021 TCGplayer Prices (H-1513): the browser's pure price rules. Which price a copy gets (PRICE-030 to PRICE-042),
 * the chip texts and accessible names (PRICE-051, PRICE-053, PRICE-062, PRICE-071) and every total (PRICE-063 to
 * PRICE-066, PRICE-070) in whole cents. No Angular, no storage. The document shape is the repo-root `shared/tcg-prices.ts`.
 */
import type { CardPlaceRow, PlacesView } from '../../core/copies/types';
import { type MarkCounts, type PlaceMark, PLACE_MARK_ORDER, kindCount } from '@shared/marks';
import type { TcgPriceDoc } from '@shared/tcg-prices';

export { TCGPLAYER_NOTICE, docAllowsPrices, readPriceDoc } from './price-doc';

// ---------------------------------------------------------------- one copy (PRICE-030 to PRICE-042)

/** A copy's price: `cents` null = no price (PRICE-040, PRICE-041); `productId` null = no link (PRICE-040, PRICE-042). */
export interface CopyPrice {
  readonly cents: number | null;
  readonly productId: number | null;
}

const NO_PRICE: CopyPrice = { cents: null, productId: null };

/** PRICE-051: a stored price in whole cents (rounded once). */
export const toCents = (usd: number): number => Math.round(usd * 100);

/**
 * PRICE-030: the Normal market price, else the Foil one. PRICE-031: a foil-marked copy (`f`, `fp`) uses the Foil price,
 * else the Normal one; the promo mark changes nothing. PRICE-040 / PRICE-042: no entry = no price, no link.
 */
export function copyPrice(doc: TcgPriceDoc | null, printingId: string | null | undefined, mark: PlaceMark | null = null): CopyPrice {
  const e = printingId ? doc?.p[printingId] : undefined;
  if (!e) return NO_PRICE;
  const foil = mark === 'f' || mark === 'fp';
  const usd = foil ? (e.f ?? e.n) : (e.n ?? e.f);
  return { cents: usd === undefined ? null : toCents(usd), productId: e.id };
}

/** PRICE-032: copy key `u` (no printing) is priced at the card's default printing. */
export const pricedPrinting = (ck: string, defaultPrintingId: string | null | undefined): string | null =>
  ck === 'u' ? (defaultPrintingId ?? null) : ck;

/** PRICE-052: the product page, no affiliate code or tracking parameter. */
export const productUrl = (productId: number): string => `https://www.tcgplayer.com/product/${productId}`;

// ---------------------------------------------------------------- texts (PRICE-051, PRICE-053, PRICE-071)

export const NO_PRICE_INFO = 'No Price Info';

/** PRICE-051: "$0.08", "$1.80", "$1,234.50" from whole cents. */
export function formatUsd(cents: number): string {
  const neg = cents < 0 ? '-' : '';
  const c = Math.abs(Math.round(cents));
  const dollars = Math.floor(c / 100).toLocaleString('en-US');
  return `${neg}$${dollars}.${String(c % 100).padStart(2, '0')}`;
}

/** A single-card chip's text (PRICE-051): the amount or "No Price Info". */
export const chipText = (p: CopyPrice): string => (p.cents === null ? NO_PRICE_INFO : formatUsd(p.cents));

/**
 * PRICE-053: "<display name>, <printing label>: $2.35 on TCGplayer, opens in a new tab"; with no market price (PRICE-041)
 * "...: no price info on TCGplayer, opens in a new tab". A chip with no link (PRICE-040) has no name of its own (null).
 */
export function linkChipName(displayName: string, printingLabel: string, p: CopyPrice): string | null {
  if (p.productId === null) return null;
  const what = p.cents === null ? 'no price info' : formatUsd(p.cents);
  return `${displayName}, ${printingLabel}: ${what} on TCGplayer, opens in a new tab`;
}

/** PRICE-071: "1 copy with no price info" / "2 copies with no price info"; '' for none. */
export const noPriceText = (n: number): string => (n < 1 ? '' : `${n.toLocaleString('en-US')} ${n === 1 ? 'copy' : 'copies'} with no price info`);
/** PRICE-071: ", 2 copies with no price info" to append after an amount; '' for none. */
export const noPricePart = (n: number): string => (n < 1 ? '' : `, ${noPriceText(n)}`);

// ---------------------------------------------------------------- totals (PRICE-063 to PRICE-071)

/** A total in whole cents, and how many of its copies had no price (they add 0.00, PRICE-040). */
export interface Total {
  readonly cents: number;
  readonly noPrice: number;
}

export const ZERO: Total = { cents: 0, noPrice: 0 };

/** PRICE-070: n copies at one copy price. */
export function times(p: CopyPrice, n: number): Total {
  if (n < 1) return ZERO;
  return p.cents === null ? { cents: 0, noPrice: n } : { cents: p.cents * n, noPrice: 0 };
}

export const plus = (a: Total, b: Total): Total => ({ cents: a.cents + b.cents, noPrice: a.noPrice + b.noPrice });

/** A row's copies of each kind, priced with PRICE-031 (`marks` = the place's recorded marks, COPY-108). */
function rowTotal(doc: TcgPriceDoc | null, row: { copyKey: string; count: number; marks?: MarkCounts }, defaultPrintingId: string | null | undefined): Total {
  const pid = pricedPrinting(row.copyKey, defaultPrintingId);
  let t = ZERO;
  for (const mark of PLACE_MARK_ORDER) t = plus(t, times(copyPrice(doc, pid, mark), kindCount(row.count, row.marks, mark)));
  return t;
}

/**
 * SPEC-001 CARD-087 (d): the id a card's copy key is priced at (`catalogId`): Riot may have given a stand-in's id to
 * another card, whose price is not this copy's. Default: the copy key itself.
 */
export type PricedIdOf = (cardKey: string, copyKey: string) => string;
const ownId: PricedIdOf = (_, copyKey) => copyKey;

/** PRICE-071: whether the catalog has the card. A place's count leaves out the copies of one it lacks, so its no-price part does too. */
export type KnownCard = (cardKey: string) => boolean;
const allKnown: KnownCard = () => true;
const counted = (t: Total, known: boolean): Total => (known ? t : { ...t, noPrice: 0 });

/** The places of PRICE-064: Master collection, Card Inbox, In decks, a folder. */
export type PriceablePlace = { kind: 'master' } | { kind: 'none' } | { kind: 'decks' } | { kind: 'folder'; folderId: string };

const rowIn = (r: CardPlaceRow, place: PriceablePlace): boolean =>
  place.kind === 'master' ||
  (place.kind === 'none' && r.place.kind === 'none') ||
  (place.kind === 'decks' && r.place.kind === 'deck') ||
  (place.kind === 'folder' && r.place.kind === 'folder' && r.place.folderId === place.folderId);

/**
 * PRICE-065: a place's total = every copy in it at its copy price, with the marks that place records (COPY-108). Master
 * = every place, so Card Inbox + folders + In decks = Master to the cent. Search and filters play no part (PRICE-064 (c)).
 */
export function placeTotal(
  doc: TcgPriceDoc | null,
  places: PlacesView,
  place: PriceablePlace,
  defaultPrinting: (cardKey: string) => string | null | undefined,
  idOf: PricedIdOf = ownId,
  known: KnownCard = allKnown,
): Total {
  let t = ZERO;
  for (const [cardKey, cp] of Object.entries(places.byCard)) {
    for (const r of cp.rows)
      if (rowIn(r, place)) t = plus(t, counted(rowTotal(doc, { ...r, copyKey: idOf(cardKey, r.copyKey) }, defaultPrinting(cardKey)), known(cardKey)));
  }
  return t;
}

/**
 * Master collection's total from the collection record alone (COLL-119: the folders can't be read, so there are no
 * places): every copy key with its marks (IMP-083 `marks`; `u` at the default printing, PRICE-032).
 */
export function collectionTotal(
  doc: TcgPriceDoc | null,
  cards: Readonly<Record<string, { quantity: number; byPrinting: Readonly<Record<string, number>>; marks?: Readonly<Record<string, MarkCounts>> }>>,
  defaultPrinting: (cardKey: string) => string | null | undefined,
  idOf: PricedIdOf = ownId,
  known: KnownCard = allKnown,
): Total {
  let t = ZERO;
  for (const [cardKey, c] of Object.entries(cards)) {
    const has = known(cardKey);
    let assigned = 0;
    for (const [ck, n] of Object.entries(c.byPrinting)) {
      const count = Math.max(0, Math.trunc(n));
      assigned += count;
      t = plus(t, counted(rowTotal(doc, { copyKey: idOf(cardKey, ck), count, marks: c.marks?.[ck] }, defaultPrinting(cardKey)), has));
    }
    const u = Math.max(0, Math.trunc(c.quantity) - assigned);
    t = plus(t, counted(rowTotal(doc, { copyKey: 'u', count: u, marks: c.marks?.['u'] }, defaultPrinting(cardKey)), has));
  }
  return t;
}

/** PRICE-062 / PRICE-063: the deck chip's three totals. */
export interface DeckTotals {
  readonly deck: Total;
  readonly collected: Total;
  readonly missing: Total;
}

/**
 * PRICE-063, print specific. For each counted card: Collected = the copies the deck holds and counts (`held`, at most
 * `need`), each at its own copy key's `price(p)` (no marks, PRICE-033; copy keys in the deck's stored order); Missing =
 * `missing` copies at the card's default printing; an unknown card (no default printing) is missing at 0.00.
 * Deck total = Collected + Missing.
 */
export function deckTotals(
  doc: TcgPriceDoc | null,
  holdings: Readonly<Record<string, { need: number; held: number; missing: number; heldByCopyKey: Readonly<Record<string, number>> }>>,
  defaultPrinting: (cardKey: string) => string | null | undefined,
  idOf: PricedIdOf = ownId,
): DeckTotals {
  let collected = ZERO;
  let missing = ZERO;
  for (const [cardKey, h] of Object.entries(holdings)) {
    let left = Math.min(h.held, h.need);
    for (const [ck, n] of Object.entries(h.heldByCopyKey)) {
      if (left < 1) break;
      const take = Math.min(left, n);
      left -= take;
      collected = plus(collected, times(copyPrice(doc, pricedPrinting(idOf(cardKey, ck), defaultPrinting(cardKey))), take));
    }
    missing = plus(missing, times(copyPrice(doc, defaultPrinting(cardKey) ?? null), h.missing));
  }
  return { deck: plus(collected, missing), collected, missing };
}

/**
 * PRICE-063, ownership not computable (OWN-062): the deck total only, every copy of the counted zones at the card's
 * default printing.
 */
export function deckTotalOnly(
  doc: TcgPriceDoc | null,
  need: Readonly<Record<string, number>>,
  defaultPrinting: (cardKey: string) => string | null | undefined,
): Total {
  let t = ZERO;
  for (const [cardKey, n] of Object.entries(need)) t = plus(t, times(copyPrice(doc, defaultPrinting(cardKey) ?? null), n));
  return t;
}

/** PRICE-066: every entry, `want` × `price(printingId)`, whatever the search and filters. */
export function wishlistTotal(doc: TcgPriceDoc | null, entries: readonly { printingId: string | null; want: number }[]): Total {
  let t = ZERO;
  for (const e of entries) t = plus(t, times(copyPrice(doc, e.printingId), e.want));
  return t;
}

// ---------------------------------------------------------------- the deck chip (PRICE-062)

export type DeckStep = 'deck' | 'collected' | 'missing';
export const DECK_STEPS: readonly DeckStep[] = ['deck', 'collected', 'missing'];
const STEP_LABEL: Record<DeckStep, string> = { deck: 'Deck total', collected: 'Collected total', missing: 'Missing total' };
const NEXT_ACTION: Record<DeckStep, string> = { deck: 'Show collected total', collected: 'Show missing total', missing: 'Show deck total' };

export const nextStep = (s: DeckStep): DeckStep => DECK_STEPS[(DECK_STEPS.indexOf(s) + 1) % DECK_STEPS.length];

/** PRICE-062 (a), (b): "Deck total: $12.34" / "Collected total: $1.20" / "Missing total: $11.14". */
export const deckChipText = (step: DeckStep, t: Total): string => `${STEP_LABEL[step]}: ${formatUsd(t.cents)}`;

/**
 * PRICE-062 (d) / PRICE-071: "Deck total: $12.34. Show collected total", with the no-price part between the amount and
 * the action sentence ("Deck total: $12.34, 1 copy with no price info. Show collected total"). `cycles` false (OWN-062):
 * no action sentence.
 */
export const deckChipName = (step: DeckStep, t: Total, cycles = true): string =>
  `${deckChipText(step, t)}${noPricePart(t.noPrice)}${cycles ? `. ${NEXT_ACTION[step]}` : ''}`;

// ---------------------------------------------------------------- attribution (PRICE-090)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** PRICE-090: "Prices from TCGplayer, updated Dec 14, 2026" (the document's `buildAt`, UTC date, long form). */
export function attributionLine(buildAt: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(buildAt);
  const date = m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : buildAt;
  return `Prices from TCGplayer, updated ${date}`;
}
