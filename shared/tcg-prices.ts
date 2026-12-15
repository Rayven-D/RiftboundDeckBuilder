// SPEC-021 TCGplayer Prices, Data contract (H-1512): the one price document `prices/tcgplayer` (PRICE-110).
// Written whole by the weekly `syncTcgPrices` function (functions/src/price-sync.ts, Admin SDK, set()); read by anyone
// (firestore.rules, PRICE-111). Shared so the browser (H-1513) reads the same shape the function writes.

/** Firestore path of the price document (PRICE-110). */
export const TCG_PRICE_DOC_PATH = 'prices/tcgplayer';

/** PRICE-101: a document with another schemaVersion is treated as missing by the app. */
export const TCG_PRICE_SCHEMA_VERSION = 1;

/** TCGplayer category of Riftbound on TCGCSV (PRICE-001, research 3.1). */
export const TCG_CATEGORY_ID = 89;

/** One linked printing (PRICE-110). Prices in USD rounded to cents once (PRICE-051); absent when TCGCSV has none. */
export interface TcgPrice {
  /** TCGplayer productId; the link is `https://www.tcgplayer.com/product/<id>` (PRICE-052). */
  id: number;
  /** Normal marketPrice. */
  n?: number;
  /** Foil marketPrice. */
  f?: number;
}

export interface TcgPriceStats {
  /** Printings linked by set + number with a matching name (PRICE-020, PRICE-021). */
  linked: number;
  /** Linked by number, name check failed; kept and priced (PRICE-022). Sorted printing ids. */
  nameMismatch: string[];
  /** Printings with no product (PRICE-023, PRICE-025). Sorted printing ids. */
  noMatch: string[];
  /** TCGplayer products with a `Number` that no printing links to, pair products included (PRICE-024). */
  unlinkedProducts: number;
  /** HTTP requests the run made, `last-updated.txt` included (PRICE-014). */
  requests: number;
}

export interface TcgPriceDoc {
  schemaVersion: 1;
  /** PRICE-100 site-wide switch; set by hand, kept as stored by every run (true on the first write). */
  enabled: boolean;
  source: 'tcgcsv';
  categoryId: 89;
  currency: 'USD';
  /** TCGCSV build time read from last-updated.txt, as an ISO string in UTC (PRICE-011, PRICE-090). */
  buildAt: string;
  /** When the function wrote this document, ISO string in UTC. */
  syncedAt: string;
  /** Linked printings only; key = SPEC-001 printingId, e.g. "OGN-027a/298". */
  p: Record<string, TcgPrice>;
  stats: TcgPriceStats;
}
