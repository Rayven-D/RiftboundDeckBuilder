// SPEC-001 CARD-081 to CARD-083, CARD-088, CARD-090 and SPEC-021 PRICE-140, PRICE-141, PRICE-144, PRICE-146 (H-1763, ADR-0017),
// with the special sets, corrections and promo flag of CARD-084, CARD-093 and CARD-094 (H-1769): the next stand-in list
// from the fetched TCGplayer products, the card snapshot and the stored list. Pure: no Firebase, no I/O. Riot adding a printing never changes an entry here; the app works that out (CARD-087).
import { STAND_IN_SCHEMA_VERSION, type StandInDoc, type StandInEntry } from '../../shared/stand-ins';
import {
  marketPrices,
  normName,
  productNumber,
  stripTrailingParens,
  type GroupData,
  type PrintingRef,
  type SetSize,
} from './price-link';

/** PRICE-146: the TCGplayer promo groups, by abbreviation. A new promo group must be added here by hand. */
export const PROMO_GROUPS: readonly string[] = ['OPP', 'PR', 'JDG'];

/** CARD-084: promo products outside those groups, by productId: the four Worlds Bundle 2025 cards (group `RFTB`). */
const PROMO_PRODUCTS: ReadonlySet<number> = new Set([670598, 672073, 672083, 672088]);

/** CARD-093: the special sets known by productId, because their totals (`/003`, `/005`) name no set. */
const SPECIAL_SET_PRODUCTS: ReadonlyMap<number, string> = new Map([
  [710873, 'SGN'],
  [710874, 'SGN'],
  [710875, 'SGN'],
  [732651, 'KDA'],
  [732652, 'KDA'],
  [732653, 'KDA'],
  [732654, 'KDA'],
  [732655, 'KDA'],
]);
/** CARD-093: the special sets that start the `Number`, e.g. `T1S 001/005`. */
const SPECIAL_SET_PREFIXES: readonly string[] = ['T1A', 'T1S'];

/**
 * CARD-094 (a): numbers TCGplayer lists wrongly, by productId, each confirmed on a picture. Only the wrong number is
 * replaced, so a later change by TCGplayer counts. Price linking doesn't use this.
 */
const NUMBER_CORRECTIONS: ReadonlyMap<number, { listed: string; printed: string }> = new Map([
  [732655, { listed: '005*/005', printed: '005/005' }],
  [678052, { listed: '202/298', printed: '202b/298' }],
  [724641, { listed: '179*/167', printed: '176*/167' }], // Jarvan IV, Exemplar of Demacia, signed (H-1900)
]);

/** What a run carries over from the stored list. */
export type StandInList = Pick<StandInDoc, 's' | 'was'>;

/** PRICE-014: the stand-in counts of the run log. */
export interface StandInStats {
  /** Entries in `s`, the gone ones included. */
  listed: number;
  /** Distinct codes (set, collector key, suffix) of those entries. */
  codes: number;
  /** Ids marked gone, sorted. */
  gone: string[];
  /** Old ids that this run added to `was`, sorted. */
  wasAdded: string[];
  /** Products with a `Number` that are left out by CARD-081 (b), (c) or (d), (f) and (g). Products on a Riot code are not counted. */
  leftOut: { pair: number; noSet: number; name: number; serial: number };
  /** Riot printings in `promo`. */
  promo: number;
}

export interface CollectorCode {
  key: string;
  suffix: string | null;
  /** The number after the slash of form b (`n/TOTAL`), else null. */
  total: number | null;
}

/** CARD-037 forms a, b, c and e; null for anything else (form d). Must agree with services/src/domain/collector.ts. */
export function parseCollector(raw: string): CollectorCode | null {
  const s = raw.normalize('NFKC').trim().replace(/^#/, '').toUpperCase();
  let m = /^([A-Z]+[0-9]*)\/([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${m[1]}/${Number(m[2])}`, suffix: m[3] || null, total: null };
  m = /^([0-9]+)([A-Z*]*)\/([0-9]+)$/.exec(s);
  if (m) return { key: `${Number(m[1])}`, suffix: m[2] || null, total: Number(m[3]) };
  m = /^([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${Number(m[1])}`, suffix: m[2] || null, total: null };
  m = /^([A-Z]+)([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${m[1]}${Number(m[2])}`, suffix: m[3] || null, total: null };
  return null;
}

/** CARD-082 "written as Riot writes ids": leading block letters in upper case, a suffix in lower case (`R01a`, `276a/298`). */
function riotStyle(raw: string): string {
  const s = raw.normalize('NFKC').trim().replace(/^#/, '');
  const digits = s.search(/[0-9]/);
  return s.slice(0, digits).toUpperCase() + s.slice(digits).toLowerCase();
}

/** A printing's code (SPEC-001 Definitions): set, collector key and suffix. */
function codeOf(set: string, number: string): string {
  const c = parseCollector(number);
  return c ? `${set}|${c.key}|${c.suffix ?? ''}` : `${set}|#${number}`;
}

const cardAtCode = (cardKey: string, code: string): string => `${cardKey}|${code}`;

/** What one product yields under CARD-081 without (e). */
interface Yield {
  set: string;
  number: string;
  cardKey: string;
  code: string;
  productId: number;
  name: string;
  /** CARD-084: a promo product. */
  promo: boolean;
}

/** CARD-093, CARD-094 (a): the corrected number, and the special set it names with the set's prefix cut off. */
function specialSet(productId: number, listed: string): { special: string | null; number: string } {
  const fix = NUMBER_CORRECTIONS.get(productId);
  const number = fix && listed.trim() === fix.listed ? fix.printed : listed.trim();
  const prefix = SPECIAL_SET_PREFIXES.find((code) => number.startsWith(`${code} `));
  if (prefix !== undefined) return { special: prefix, number: number.slice(prefix.length).trim() };
  return { special: SPECIAL_SET_PRODUCTS.get(productId) ?? null, number };
}

/** CARD-083: of two products of one card on one code, the one without an `(Oversized)` group, then the lowest productId. */
function linksBefore(a: Yield, b: Yield): boolean {
  const oversized = (y: Yield): boolean => /\(oversized\)/i.test(y.name);
  return oversized(a) === oversized(b) ? a.productId < b.productId : !oversized(a);
}

/**
 * The stored list, or the reason it can't be used (PRICE-013: the run then leaves the document as it is). Strict, because a run
 * rewrites the whole document: an entry this code can't read would otherwise be lost (CARD-090).
 */
export function readStandInList(raw: unknown): StandInList | { unusable: string } {
  const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isMap(raw)) return { unusable: 'not a document' };
  if (raw['schemaVersion'] !== STAND_IN_SCHEMA_VERSION) return { unusable: `schemaVersion ${String(raw['schemaVersion'])}` };
  const { s, was } = raw;
  if (!isMap(s) || !isMap(was)) return { unusable: 'no s or was map' };
  for (const [id, e] of Object.entries(s)) {
    const ok =
      isMap(e) &&
      ['set', 'number', 'name', 'cardKey'].every((k) => typeof e[k] === 'string') &&
      typeof e['id'] === 'number' &&
      ['n', 'f'].every((k) => e[k] === undefined || typeof e[k] === 'number') &&
      ['gone', 'promo'].every((k) => e[k] === undefined || e[k] === true);
    if (!ok) return { unusable: `entry ${id}` };
  }
  for (const [old, now] of Object.entries(was)) {
    if (typeof now !== 'string' || !Object.hasOwn(s, now)) return { unusable: `was ${old}` };
  }
  return { s: s as unknown as Record<string, StandInEntry>, was: was as Record<string, string> };
}

function sorted<T>(m: Map<string, T>): Record<string, T> {
  return Object.fromEntries([...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function addTo<V>(m: Map<string, Set<V>>, key: string, value: V): void {
  m.set(key, (m.get(key) ?? new Set<V>()).add(value));
}

/** PRICE-140: one run's list. `stored` is null on the first run. The input is not changed. */
export function buildStandIns(
  groups: GroupData[],
  printings: PrintingRef[],
  sets: SetSize[],
  stored: StandInList | null,
): Pick<StandInDoc, 's' | 'was' | 'promo'> & { stats: StandInStats } {
  // ---- The snapshot, indexed ----
  const setCodes = new Set(sets.map((x) => x.code));
  const setsBySize = new Map<number, string[]>();
  for (const x of sets) if (x.size !== null) setsBySize.set(x.size, [...(setsBySize.get(x.size) ?? []), x.code]);
  const cardsByName = new Map<string, Set<string>>();
  const riotAt = new Map<string, Set<PrintingRef>>(); // code -> printings
  const riotIds = new Map<string, string>(); // printingId -> card
  for (const pr of printings) {
    riotIds.set(pr.printingId, pr.cardKey);
    addTo(riotAt, codeOf(pr.setCode, pr.collectorNumber), pr);
    for (const name of pr.names) addTo(cardsByName, normName(name), pr.cardKey);
  }
  cardsByName.delete('');

  // ---- CARD-081 (a) to (d), (f) and (g): what each product yields; (e) is judged below, for new entries only ----
  const leftOut = { pair: 0, noSet: 0, name: 0, serial: 0 };
  const byProduct = new Map<number, Yield>();
  const byCard = new Map<string, Yield>(); // the one product per card and code (CARD-083)
  const prices = new Map<number, { n?: number; f?: number }>();
  const promo = new Set<string>();
  for (const g of groups) {
    for (const [id, m] of marketPrices(g.prices)) prices.set(id, m);
    for (const p of g.products) {
      const listed = productNumber(p);
      if (listed === null) continue; // (a)
      if (listed.includes(' // ')) {
        leftOut.pair++; // (b)
        continue;
      }
      const { special, number: raw } = specialSet(p.productId, listed);
      const c = parseCollector(raw); // (c)
      let set: string | null = null; // (d)
      if (c && special !== null) {
        set = special;
      } else if (c && c.total !== null) {
        const ofSize = setsBySize.get(c.total) ?? [];
        if (ofSize.length === 1) set = ofSize[0];
      } else if (c && setCodes.has(g.group.abbreviation)) {
        set = g.group.abbreviation;
      }
      if (set === null) {
        leftOut.noSet++;
        continue;
      }
      const number = riotStyle(raw);
      const code = codeOf(set, number);
      const cards = [...(cardsByName.get(normName(stripTrailingParens(p.name ?? ''))) ?? [])];
      if (cards.length !== 1) {
        if (!riotAt.has(code)) leftOut.name++; // (f)
        continue;
      }
      const inPromoGroup = PROMO_GROUPS.includes(g.group.abbreviation);
      // PRICE-146: a promo product under a Riot printing's own code and card.
      if (inPromoGroup) {
        for (const pr of riotAt.get(code) ?? []) if (pr.cardKey === cards[0]) promo.add(pr.printingId);
      }
      if (/\(serial numbered\)/i.test(p.name)) {
        if (!riotAt.has(code)) leftOut.serial++; // (g), CARD-094 (b): never the linked product
        continue;
      }
      const y: Yield = {
        set,
        number,
        cardKey: cards[0],
        code,
        productId: p.productId,
        name: p.name,
        promo: inPromoGroup || PROMO_PRODUCTS.has(p.productId),
      };
      byProduct.set(y.productId, y);
      const key = cardAtCode(y.cardKey, code);
      const held = byCard.get(key);
      if (!held || linksBefore(y, held)) byCard.set(key, y);
    }
  }

  // ---- CARD-082: ids. A card that has an entry for the code keeps its id ----
  const before = new Map(Object.entries(stored?.s ?? {}));
  const wasBefore = new Map(Object.entries(stored?.was ?? {}));
  const idOf = new Map<string, string>(); // card and code -> id
  for (const [id, e] of before) {
    const key = cardAtCode(e.cardKey, codeOf(e.set, e.number));
    if (!idOf.has(key)) idOf.set(key, id);
  }
  /** The card an id was given to, for good: a key of `s` or of `was`. */
  const givenTo = (id: string): string | undefined => (before.get(id) ?? before.get(wasBefore.get(id) ?? ''))?.cardKey;
  const isOther = (owner: string | undefined, cardKey: string): boolean => owner !== undefined && owner !== cardKey;
  const plainWanted = new Map<string, Set<Yield>>();
  for (const [key, y] of byCard) {
    if (idOf.has(key)) continue;
    if (riotAt.has(y.code)) {
      byCard.delete(key); // CARD-081 (e)
      continue;
    }
    const plain = `${y.set}-${y.number}`;
    const noSuffix = [...(riotAt.get(`${y.set}|${parseCollector(y.number)?.key}|`) ?? [])];
    if (
      isOther(givenTo(plain), y.cardKey) ||
      isOther(riotIds.get(plain), y.cardKey) ||
      noSuffix.some((pr) => pr.cardKey !== y.cardKey)
    ) {
      idOf.set(key, `${plain}!${y.cardKey}`);
    } else {
      addTo(plainWanted, plain, y);
    }
  }
  for (const [plain, ys] of plainWanted) {
    // Two new stand-ins of different cards that would still share an id both take the `!` form.
    for (const y of ys) idOf.set(cardAtCode(y.cardKey, y.code), ys.size === 1 ? plain : `${plain}!${y.cardKey}`);
  }

  // ---- The entries that have a product, with its prices (PRICE-141, PRICE-144) and promo flag (CARD-084) ----
  const s = new Map<string, StandInEntry>();
  for (const [key, y] of byCard) {
    const entry: StandInEntry = { set: y.set, number: y.number, name: y.name, cardKey: y.cardKey, id: y.productId, ...prices.get(y.productId) };
    if (y.promo) entry.promo = true;
    s.set(idOf.get(key)!, entry);
  }

  // ---- The stored entries that have none: moved (CARD-088) or gone, without prices (CARD-090); never removed ----
  // A number that a new entry in NUMBER_CORRECTIONS changes moves its entry in the same way. A gone entry keeps its promo
  // flag, because owned copies keep their label.
  const moved = new Map<string, string>();
  for (const [id, e] of before) {
    if (s.has(id)) continue;
    const y = byProduct.get(e.id);
    const target = y && y.cardKey === e.cardKey ? cardAtCode(y.cardKey, y.code) : null;
    if (target !== null && byCard.has(target)) {
      moved.set(id, idOf.get(target)!);
    } else {
      const entry: StandInEntry = { set: e.set, number: e.number, name: e.name, cardKey: e.cardKey, id: e.id, gone: true };
      if (e.promo) entry.promo = true;
      s.set(id, entry);
    }
  }

  // ---- CARD-088: every `was` value is a current entry, and no id is a key of both maps ----
  const was = new Map<string, string>();
  for (const [old, now] of [...wasBefore, ...moved]) if (!s.has(old)) was.set(old, moved.get(now) ?? now);

  const promoIds = [...promo].sort();
  return {
    s: sorted(s),
    was: sorted(was),
    promo: promoIds,
    stats: {
      listed: s.size,
      codes: new Set([...s.values()].map((e) => codeOf(e.set, e.number))).size,
      gone: [...s].filter(([, e]) => e.gone).map(([id]) => id).sort(),
      wasAdded: [...moved.keys()].sort(),
      leftOut,
      promo: promoIds.length,
    },
  };
}
