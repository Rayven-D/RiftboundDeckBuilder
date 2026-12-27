/**
 * SPEC-007 0.48 COLL-141, COLL-142 and SPEC-021 0.2.9 PRICE-130 (H-1733): the Collection price sorts and price range
 * filter as pure functions. No Angular, no storage, no clock. Amounts are whole cents; a tile with no price is `null`,
 * never 0 (PRICE-130). The filter is the Collection's own, not a SPEC-014 group.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { type CopyPrice, copyPrice, formatUsd } from '../prices/prices';
import type { CollectionTile } from './collection-view';

/** COLL-142 (a): the fixed stops in cents. The first is "no lower limit", the last "no upper limit" ($1,000+). */
export const PRICE_STOPS: readonly number[] = [
  0, 10, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000,
];
export const LAST_STOP = PRICE_STOPS.length - 1;

/** `min` / `max` in cents, each a stop; null = no limit. `noPrice` is the toggle (COLL-142 (b)). */
export interface PriceRange {
  readonly min: number | null;
  readonly max: number | null;
  readonly noPrice: boolean;
}

export const NO_PRICE_RANGE: PriceRange = { min: null, max: null, noPrice: false };

export const samePrice = (a: PriceRange, b: PriceRange): boolean =>
  a.min === b.min && a.max === b.max && a.noPrice === b.noPrice;

/** Whether a range is set: the toggle alone filters nothing. */
export const priceActive = (r: PriceRange): boolean => r.min !== null || r.max !== null;

/** PRICE-130: one copy of the tile: its printing (copies with no printing: the default one) and its mark kind. */
export function tilePrice(
  doc: TcgPriceDoc | null,
  tile: Pick<CollectionTile, 'kind' | 'printingId' | 'mark'>,
  defaultPrintingId: string | null | undefined,
): CopyPrice {
  const printingId = tile.kind === 'unassigned' ? defaultPrintingId : tile.printingId;
  return copyPrice(doc, printingId, tile.mark ?? null);
}

/** COLL-142 (a), (b), (d): both ends included; with a range set, a tile with no price shows only with the toggle. */
export function priceMatches(cents: number | null, r: PriceRange): boolean {
  if (!priceActive(r)) return true;
  if (cents === null) return r.noPrice;
  return (r.min === null || cents >= r.min) && (r.max === null || cents <= r.max);
}

// ---------------------------------------------------------------- the slider's stop indexes

export const lowIndex = (r: PriceRange): number =>
  r.min === null ? 0 : Math.max(0, PRICE_STOPS.indexOf(r.min));
export const highIndex = (r: PriceRange): number => {
  const i = r.max === null ? LAST_STOP : PRICE_STOPS.indexOf(r.max);
  return i < 0 ? LAST_STOP : i;
};

/**
 * One handle moved to stop `index`, kept at least one stop from the other (the handles never cross); the first stop is
 * no lower limit and the last no upper limit.
 */
export function moveHandle(r: PriceRange, handle: 'low' | 'high', index: number): PriceRange {
  const i = Math.round(index);
  if (handle === 'low') {
    const lo = Math.max(0, Math.min(i, highIndex(r) - 1));
    return { ...r, min: lo === 0 ? null : PRICE_STOPS[lo] };
  }
  const hi = Math.min(LAST_STOP, Math.max(i, lowIndex(r) + 1));
  return { ...r, max: hi === LAST_STOP ? null : PRICE_STOPS[hi] };
}

/** COLL-142 (a): a tap on the bare track moves the nearest handle (at equal distance, the one on the tap's side). */
export function nearestHandle(r: PriceRange, index: number): 'low' | 'high' {
  const lo = Math.abs(index - lowIndex(r));
  const hi = Math.abs(index - highIndex(r));
  if (lo !== hi) return lo < hi ? 'low' : 'high';
  return index < lowIndex(r) ? 'low' : 'high';
}

// ---------------------------------------------------------------- texts (COLL-142 (a), (c), (f))

/** "Any price", "$1.00 to $5.00", "Up to $5.00", "$1.00 or more". */
export function rangeText(r: PriceRange): string {
  if (r.min !== null && r.max !== null) return `${formatUsd(r.min)} to ${formatUsd(r.max)}`;
  if (r.max !== null) return `Up to ${formatUsd(r.max)}`;
  if (r.min !== null) return `${formatUsd(r.min)} or more`;
  return 'Any price';
}

/** "Price: $1.00 to $5.00", "Price: up to $5.00", "Price: $1.00 or more", + " or no price info" with the toggle. */
export function priceChipText(r: PriceRange): string {
  const range = rangeText(r).replace(/^Up to/, 'up to');
  return `Price: ${range}${r.noPrice ? ' or no price info' : ''}`;
}

/** The handle's spoken value: "$1.00", "No lower limit" or "No upper limit". */
export function handleText(r: PriceRange, handle: 'low' | 'high'): string {
  if (handle === 'low') return r.min === null ? 'No lower limit' : formatUsd(r.min);
  return r.max === null ? 'No upper limit' : formatUsd(r.max);
}

// ---------------------------------------------------------------- URL and memory (COLL-142 (e))

export const PRICE_PARAM_KEYS = ['priceMin', 'priceMax', 'noPrice'] as const;

/** Dollars that are a stop, as cents; null = not one. */
function stopCents(v: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return null;
  const cents = Math.round(Number(v) * 100);
  return PRICE_STOPS.includes(cents) ? cents : null;
}

/**
 * Reads `priceMin`, `priceMax` (dollars that are stops) and `noPrice=1`. `priceMin=0` and `priceMax=1000` are no
 * limit. A wrong value is dropped and counted; a `priceMin` not below `priceMax` drops both (counted once). `noPrice`
 * with no range is ignored without a notice.
 */
export function parsePriceParams(get: (key: string) => string | null): {
  range: PriceRange;
  ignored: number;
} {
  let ignored = 0;
  const end = (key: 'priceMin' | 'priceMax', noLimit: number): number | null => {
    const raw = get(key);
    if (raw === null) return null;
    const cents = stopCents(raw);
    if (cents === null) ignored++;
    return cents === null || cents === noLimit ? null : cents;
  };
  let min = end('priceMin', 0);
  let max = end('priceMax', PRICE_STOPS[LAST_STOP]);
  const lo = min === null ? 0 : PRICE_STOPS.indexOf(min);
  const hi = max === null ? LAST_STOP : PRICE_STOPS.indexOf(max);
  if (lo >= hi) {
    min = null;
    max = null;
    ignored++;
  }
  if (min === null && max === null) return { range: NO_PRICE_RANGE, ignored };
  const noPrice = get('noPrice');
  if (noPrice !== null && noPrice !== '1') ignored++;
  return { range: { min, max, noPrice: noPrice === '1' }, ignored };
}

/** The keys of the address and of the remembered view; nothing with no range set. */
export function priceParams(r: PriceRange): [string, string][] {
  if (!priceActive(r)) return [];
  const out: [string, string][] = [];
  if (r.min !== null) out.push(['priceMin', String(r.min / 100)]);
  if (r.max !== null) out.push(['priceMax', String(r.max / 100)]);
  if (r.noPrice) out.push(['noPrice', '1']);
  return out;
}
