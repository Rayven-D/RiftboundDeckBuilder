/**
 * SPEC-007 0.49 COLL-139, COLL-140, COLL-143 (H-1641, H-1765; RJ 2026-12-23: "Only show it if that specific card print
 * has a non foil version"; the data rule, the strings and the counts are *default, proposed*, Open questions 32, 34):
 * which prints offer the foil and promo marks, and what their controls read. Pure: no Angular, no storage. Used by the
 * Collection card dialog's Foil copies and Promo copies controls and the scan screen's Foil tab (SPEC-020 SCAN-160).
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { kindCount } from '@shared/marks';
import { type MarkCount, type MarkName, kindsWith } from '../../core/copies/set-mark';
import type { CardPlaceRow, PlacesView } from '../../core/copies/types';
import type { CardKey, CopyKey, UserDeck } from '../storage/records';
import type { PlaceSel } from './places-view';

/** COLL-140 (2): the variant kinds that are foil only. */
const FOIL_ONLY_KINDS: ReadonlySet<string> = new Set(['alt-art', 'overnumbered', 'special-alt', 'signature']);

/**
 * COLL-140: whether print `p` also exists as non-foil. (1) With a usable price document (`doc`: the caller passes it only
 * while prices are shown, PRICE-081, PRICE-100, PRICE-101) whose entry for `p` has a price: true when it has a Normal
 * price, false when it has only a Foil price. (2) Otherwise (no entry, an entry with neither price, no document) by
 * `variant.kind` (never `recordTypes`, LEGAL-018): false for `alt-art`, `overnumbered`, `special-alt` and `signature`,
 * true for every other kind; false too for a special set's stand-in, one with the promo flag and one with suffix `B`
 * (`foilOnly`, v0.50). A stand-in's entry is in `doc` as any printing's (PRICE-144, `PriceData`). Never reads the
 * document itself; evaluated on every call, no stored flag.
 */
export function hasNonFoilVersion(
  p: { readonly printingId: string; readonly variant: { readonly kind: string }; readonly foilOnly?: boolean } | null | undefined,
  doc: TcgPriceDoc | null,
): boolean {
  if (!p) return false;
  const e = doc?.p[p.printingId];
  if (e?.n !== undefined) return true;
  if (e?.f !== undefined) return false;
  return !p.foilOnly && !FOIL_ONLY_KINDS.has(p.variant.kind);
}

/**
 * COLL-143 (H-1765; RJ 2026-12-24): whether a printing has a promo version: its Riot printing id is on the list `promo`
 * (`prices/standins`). False for every printing while no list is held. For the Promo copies row, and for the scan
 * screen's Promo tab when it is built.
 */
export function hasPromoVersion(printingId: string, promo: readonly string[] | null | undefined): boolean {
  return !!promo?.includes(printingId);
}

const inSel = (r: CardPlaceRow, sel: PlaceSel): boolean =>
  sel.kind === 'master' ||
  (sel.kind === 'none' && r.place.kind === 'none') ||
  (sel.kind === 'decks' && r.place.kind === 'deck') ||
  (sel.kind === 'folder' && r.place.kind === 'folder' && r.place.folderId === sel.folderId);

/**
 * COLL-139 (b), (c), COLL-143 (c): what a control reads in the place in view, from the places view (Card Inbox's marks are
 * the remainder): the copies of (card, copy key) that carry `mark` (foil `f` + `fp`, promo `p` + `fp`), and `<m>`, all
 * that place's copies. A deck the app can only read is left out, as `setMark` skips it (IMP-083 (m2)); so are the copies
 * of `held` decks (deleted, Undo still open, COPY-055), which the places view already counts as Card Inbox's.
 */
export function markCopiesIn(places: PlacesView, sel: PlaceSel, cardKey: CardKey, ck: CopyKey, mark: MarkName, readOnlyDeck: (deckId: string) => boolean = () => false, held: readonly UserDeck[] = []): MarkCount {
  let count = 0;
  let max = 0;
  for (const r of places.byCard[cardKey]?.rows ?? []) {
    if (r.copyKey !== ck || !inSel(r, sel) || (r.place.kind === 'deck' && readOnlyDeck(r.place.deckId))) continue;
    max += r.count;
    for (const x of kindsWith(mark)) count += kindCount(r.count, r.marks, x);
  }
  if (sel.kind === 'master' || sel.kind === 'none') {
    for (const d of held) {
      const n = d.copies?.[cardKey]?.[ck] ?? 0;
      max -= n;
      for (const x of kindsWith(mark)) count -= kindCount(n, d.copyMarks?.[cardKey]?.[ck], x);
    }
  }
  return { count, max };
}

/** COLL-139 (b), (f), COLL-143 (c), (e) strings (*default, proposed*; brief H-1640 §4). */
function markText(label: string) {
  const lower = label.toLowerCase();
  const num = (n: number) => n.toLocaleString('en-US');
  return {
    label,
    of: (m: number) => `of ${num(m)}`,
    group: (printingLabel: string) => `${label} of ${printingLabel}`,
    fewer: `Fewer ${lower}`,
    more: `More ${lower}`,
    announce: (n: number, m: number) => `${label}: ${num(n)} of ${num(m)}`,
  };
}
export const MARK_TEXT = { foil: markText('Foil copies'), promo: markText('Promo copies') } as const;

/** COLL-139 (d): a typed number, digits only; empty = null. Leading zeros are dropped; above `max` becomes `max`. */
export function typedCopies(text: string, max: number): number | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  return Math.min(max, Number.parseInt(digits, 10));
}
