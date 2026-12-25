// SPEC-021 section C and D (H-1512): link our printings to TCGplayer products and keep only productId and the
// Normal / Foil market prices (PRICE-002, PRICE-020 to PRICE-025, PRICE-030 data side). Pure: no Firebase, no I/O.
import type { TcgPrice, TcgPriceStats } from '../../shared/tcg-prices';

/** What linking needs of a printing (from the card snapshot, ADR-0013). */
export interface PrintingRef {
  printingId: string;
  /** The card it counts as; linking ignores it, stand-ins need it (SPEC-001 CARD-081, H-1763). */
  cardKey: string;
  setCode: string;
  /** CARD-010: the part of the id after `SET-`, e.g. `027a/298`. */
  collectorNumber: string;
  /** The card's `name`, `friendlyName` and `riotName` that are set (CARD-019). */
  names: string[];
}

/** A Riot set and its size (SPEC-001 `CardSet`); only stand-ins use it (CARD-081 (d)). */
export interface SetSize {
  code: string;
  size: number | null;
}

/** What the build extracts from the snapshot for the daily run (tools/price-printings.ts). */
export interface SnapshotRefs {
  sets: SetSize[];
  printings: PrintingRef[];
}

/** The TCGCSV shapes we read (TCGplayer JSON as-is; only these fields are used). */
export interface TcgGroup {
  groupId: number;
  abbreviation: string;
}
export interface TcgProduct {
  productId: number;
  name: string;
  extendedData?: { name: string; value: string }[];
}
export interface TcgPriceRow {
  productId: number;
  marketPrice: number | null;
  subTypeName: string;
}
export interface GroupData {
  group: TcgGroup;
  products: TcgProduct[];
  prices: TcgPriceRow[];
}

export interface LinkResult {
  p: Record<string, TcgPrice>;
  stats: Omit<TcgPriceStats, 'requests'>;
  /** Run-log counts (PRICE-014). */
  productsRead: number;
  singlesRead: number;
  /** PRICE-025: printings that would have shared one product (both left unlinked). */
  sharedProduct: string[];
}

/** Snapshot file shape, only the fields `printingRefs` and `setSizes` read. */
export interface CardSnapshotLike {
  sets: { code: string; size: number | null }[];
  cards: { cardKey: string; name: string; friendlyName?: string | null; riotName?: string | null }[];
  printings: { printingId: string; cardKey: string; setCode: string; collectorNumber: string }[];
}

/** The printings and their card names from a SPEC-001 snapshot (`data/cards.json`). */
export function printingRefs(snap: CardSnapshotLike): PrintingRef[] {
  const cards = new Map(snap.cards.map((c) => [c.cardKey, c]));
  return snap.printings.map((pr) => {
    const c = cards.get(pr.cardKey);
    const names = c ? [c.name, c.friendlyName, c.riotName].filter((n): n is string => typeof n === 'string' && n !== '') : [];
    return { printingId: pr.printingId, cardKey: pr.cardKey, setCode: pr.setCode, collectorNumber: pr.collectorNumber, names };
  });
}

/** The sets and their sizes from the snapshot; never a hand-written table (SPEC-001 CARD-081 (d)). */
export function setSizes(snap: CardSnapshotLike): SetSize[] {
  return snap.sets.map((x) => ({ code: x.code, size: x.size }));
}

/** PRICE-020: the product's extended-data `Number`, or null (sealed products have none). */
export function productNumber(p: TcgProduct): string | null {
  const v = p.extendedData?.find((e) => e.name === 'Number')?.value;
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

/** PRICE-021: the product name without all trailing parenthesised groups. */
export function stripTrailingParens(name: string): string {
  return name.replace(/(\s*\([^()]*\))+\s*$/u, '');
}

/** PRICE-021: lower-cased, accents removed, letters and digits only. */
export function normName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** PRICE-021: does the product name match one of the card's names? */
export function nameMatches(productName: string, names: string[]): boolean {
  const tcg = normName(stripTrailingParens(productName));
  return tcg !== '' && names.some((n) => normName(n) === tcg);
}

/** PRICE-051: a market price rounded to whole cents once, in dollars; undefined when absent. */
export function cents(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : undefined;
}

/** PRICE-030 data side: per product the Normal and Foil market prices (other sub-types and price kinds dropped). */
export function marketPrices(rows: TcgPriceRow[]): Map<number, { n?: number; f?: number }> {
  const out = new Map<number, { n?: number; f?: number }>();
  for (const r of rows) {
    const key = r.subTypeName === 'Normal' ? 'n' : r.subTypeName === 'Foil' ? 'f' : null;
    if (!key) continue;
    const v = cents(r.marketPrice);
    if (v === undefined) continue;
    const m = out.get(r.productId) ?? {};
    if (m[key] === undefined) m[key] = v;
    out.set(r.productId, m);
  }
  return out;
}

/**
 * PRICE-020 to PRICE-025: link every printing to at most one product.
 * - Candidates: products of the group whose abbreviation is the set code, with `Number` equal to the collector
 *   number. A two-sided pair product (`Number` with ` // `) can never equal a printing's number, so it is never one.
 * - Exactly one candidate links; zero or several is no match (PRICE-023).
 * - A failed name check keeps the link and is listed in `nameMismatch` (PRICE-022).
 * - Two printings on one product: neither links (PRICE-025).
 * - Every product with a `Number` no printing links to counts in `unlinkedProducts` (PRICE-024).
 */
export function linkPrices(printings: PrintingRef[], groups: GroupData[]): LinkResult {
  const byKey = new Map<string, TcgProduct[]>();
  const priceById = new Map<number, { n?: number; f?: number }>();
  const singles: TcgProduct[] = [];
  let productsRead = 0;
  for (const g of groups) {
    productsRead += g.products.length;
    for (const [id, m] of marketPrices(g.prices)) priceById.set(id, m);
    for (const p of g.products) {
      const num = productNumber(p);
      if (num === null) continue;
      singles.push(p);
      const key = `${g.group.abbreviation}|${num}`;
      const list = byKey.get(key);
      if (list) list.push(p);
      else byKey.set(key, [p]);
    }
  }

  // First pass: the one candidate per printing.
  const pick = new Map<string, { product: TcgProduct; nameOk: boolean }>();
  const claims = new Map<number, string[]>();
  for (const pr of printings) {
    const cands = byKey.get(`${pr.setCode}|${pr.collectorNumber}`) ?? [];
    if (cands.length !== 1) continue;
    const product = cands[0];
    pick.set(pr.printingId, { product, nameOk: nameMatches(product.name, pr.names) });
    claims.set(product.productId, [...(claims.get(product.productId) ?? []), pr.printingId]);
  }

  // PRICE-025: a product claimed twice links nobody.
  const sharedProduct: string[] = [];
  for (const ids of claims.values()) {
    if (ids.length < 2) continue;
    for (const id of ids) {
      pick.delete(id);
      sharedProduct.push(id);
    }
  }

  const p: Record<string, TcgPrice> = {};
  const nameMismatch: string[] = [];
  const noMatch: string[] = [];
  const used = new Set<number>();
  let linked = 0;
  for (const pr of printings) {
    const hit = pick.get(pr.printingId);
    if (!hit) {
      noMatch.push(pr.printingId);
      continue;
    }
    const prices = priceById.get(hit.product.productId) ?? {};
    const entry: TcgPrice = { id: hit.product.productId };
    if (prices.n !== undefined) entry.n = prices.n;
    if (prices.f !== undefined) entry.f = prices.f;
    p[pr.printingId] = entry;
    used.add(hit.product.productId);
    if (hit.nameOk) linked++;
    else nameMismatch.push(pr.printingId);
  }

  const unlinkedProducts = singles.filter((s) => !used.has(s.productId)).length;
  return {
    p,
    stats: { linked, nameMismatch: nameMismatch.sort(), noMatch: noMatch.sort(), unlinkedProducts },
    productsRead,
    singlesRead: singles.length,
    sharedProduct: sharedProduct.sort(),
  };
}
