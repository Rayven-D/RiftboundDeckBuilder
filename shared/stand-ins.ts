// SPEC-021 section O, Data contract (H-1763, ADR-0017): the stand-in list `prices/standins` (PRICE-141), beside the
// price document. Written whole by the daily `syncTcgPrices` function in the same atomic write (PRICE-013, PRICE-140);
// read by signed-in users only (firestore.rules, PRICE-143). Which products are listed and under which id:
// SPEC-001 CARD-081 to CARD-083, CARD-088, CARD-090 (functions/src/stand-ins.ts).

/** Firestore path of the stand-in list (PRICE-141). */
export const STAND_IN_DOC_PATH = 'prices/standins';

/** A list with another schemaVersion is left as it is by the run (PRICE-013) and is unusable in the app (CARD-092). */
export const STAND_IN_SCHEMA_VERSION = 1;

/** One stand-in. Its key in `s` is its printingId (CARD-082). */
export interface StandInEntry {
  /** Riot set code, CARD-081 (d), e.g. "SFD". */
  set: string;
  /** TCGplayer `Number`, e.g. "R01". */
  number: string;
  /** TCGplayer product name; never shown. */
  name: string;
  /** The matched Riot card (CARD-081 (f)). */
  cardKey: string;
  /** TCGplayer productId; the link is `https://www.tcgplayer.com/product/<id>` (PRICE-144). */
  id: number;
  /** Normal marketPrice in USD, rounded to cents; absent when TCGCSV has none, or when gone. */
  n?: number;
  /** Foil marketPrice, as `n`. */
  f?: number;
  /** CARD-090: no product yields this card at this code any more. Absent otherwise. */
  gone?: true;
}

export interface StandInDoc {
  schemaVersion: 1;
  /** PRICE-142 off switch; set by hand, kept as stored by every run (true when the field does not exist yet). */
  enabled: boolean;
  source: 'tcgcsv';
  categoryId: 89;
  /** The same build as the price document written with it, ISO string in UTC. */
  buildAt: string;
  /** When the function wrote this document, ISO string in UTC. */
  syncedAt: string;
  /** Key = CARD-082 printingId, e.g. "SFD-R01" or "OGN-276a/298". Entries are never removed (CARD-090). */
  s: Record<string, StandInEntry>;
  /** CARD-088: old id to current id (always a key of `s`), TCGplayer renumbering only. */
  was: Record<string, string>;
  /** PRICE-146: Riot printing ids that have a promo version, sorted, each once. Rebuilt whole by every run. */
  promo: string[];
}
