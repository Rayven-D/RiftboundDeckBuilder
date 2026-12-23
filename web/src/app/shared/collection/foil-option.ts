/**
 * SPEC-007 0.47 COLL-139, COLL-140 (H-1641; RJ 2026-12-23: "Only show it if that specific card print has a non foil
 * version"; the data rule, the strings and the counts are *default, proposed*, Open question 32). Pure: no Angular, no
 * storage. Used by the Collection card dialog's Foil copies control and the scan screen's Foil tab (SPEC-020 SCAN-160).
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { kindCount } from '@shared/marks';
import type { CardPlaceRow, PlacesView } from '../../core/copies/types';
import type { CardKey, CopyKey } from '../storage/records';
import type { PlaceSel } from './places-view';

/** COLL-140 (2): the variant kinds that are foil only (research 7.7: alt-art 126, overnumbered 154, special-alt 11). */
const FOIL_ONLY_KINDS: ReadonlySet<string> = new Set(['alt-art', 'overnumbered', 'special-alt']);

/**
 * COLL-140: whether print `p` also exists as non-foil. (1) With a usable price document (`doc`: the caller passes it only
 * while prices are shown, PRICE-081, PRICE-100, PRICE-101) that has an entry for `p`: true when the entry has a Normal
 * price, false when it has only a Foil price. (2) Otherwise by `variant.kind` (never `recordTypes`, LEGAL-018): `base`
 * is true, `alt-art`, `overnumbered` and `special-alt` are false. Builder reading (*default, proposed*, not in the spec):
 * every other kind (ultimate, showcase, signature, promo, unknown) is false, since only `base` is named true. Never reads
 * the document itself; evaluated on every call, no stored flag.
 */
export function hasNonFoilVersion(p: { readonly printingId: string; readonly variant: { readonly kind: string } } | null | undefined, doc: TcgPriceDoc | null): boolean {
  if (!p) return false;
  const e = doc?.p[p.printingId];
  if (e) return e.n !== undefined;
  if (FOIL_ONLY_KINDS.has(p.variant.kind)) return false;
  return p.variant.kind === 'base';
}

/** COLL-139 (b): the foil-only copies of (card, copy key) in the place in view, and `<m>` = its unmarked plus foil-only. */
export interface FoilCopies {
  readonly count: number;
  readonly max: number;
}

const inSel = (r: CardPlaceRow, sel: PlaceSel): boolean =>
  sel.kind === 'master' ||
  (sel.kind === 'none' && r.place.kind === 'none') ||
  (sel.kind === 'decks' && r.place.kind === 'deck') ||
  (sel.kind === 'folder' && r.place.kind === 'folder' && r.place.folderId === sel.folderId);

/**
 * COLL-139 (b), (c): the counts the control shows, from the places view (Card Inbox's marks are the remainder). A deck the
 * app can only read is left out, as `setFoil` skips it (IMP-083 (m2)); promo copies are never counted.
 */
export function foilCopiesIn(places: PlacesView, sel: PlaceSel, cardKey: CardKey, ck: CopyKey, readOnlyDeck: (deckId: string) => boolean = () => false): FoilCopies {
  let count = 0;
  let unmarked = 0;
  for (const r of places.byCard[cardKey]?.rows ?? []) {
    if (r.copyKey !== ck || !inSel(r, sel) || (r.place.kind === 'deck' && readOnlyDeck(r.place.deckId))) continue;
    count += kindCount(r.count, r.marks, 'f');
    unmarked += kindCount(r.count, r.marks, 'n');
  }
  return { count, max: count + unmarked };
}

/** COLL-139 (b), (f) strings (*default, proposed*; brief H-1640 §4). */
export const FOIL_TEXT = {
  label: 'Foil copies',
  of: (m: number) => `of ${m.toLocaleString('en-US')}`,
  group: (printingLabel: string) => `Foil copies of ${printingLabel}`,
  fewer: 'Fewer foil copies',
  more: 'More foil copies',
  announce: (n: number, m: number) => `Foil copies: ${n.toLocaleString('en-US')} of ${m.toLocaleString('en-US')}`,
} as const;

/** COLL-139 (d): a typed number, digits only; empty = null. Leading zeros are dropped; above `max` becomes `max`. */
export function typedFoil(text: string, max: number): number | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  return Math.min(max, Number.parseInt(digits, 10));
}
