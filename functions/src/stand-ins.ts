// SPEC-001 CARD-081 to CARD-083, CARD-088, CARD-090 and SPEC-021 PRICE-140, PRICE-141, PRICE-144, PRICE-146 (H-1763, ADR-0017):
// the next stand-in list from the fetched TCGplayer products, the card snapshot and the stored list. Pure: no Firebase,
// no I/O. Riot adding a printing never changes an entry here; the app works that out (CARD-087).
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
  /** Products with a `Number` that are left out by CARD-081 (b), (c) or (d), and (f). Products on a Riot code are not counted. */
  leftOut: { pair: number; noSet: number; name: number };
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
    const ok = isMap(e) && ['set', 'number', 'name', 'cardKey'].every((k) => typeof e[k] === 'string') && typeof e['id'] === 'number';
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

  // ---- CARD-081 (a) to (d) and (f): what each product yields; (e) is judged below, for new entries only ----
  const leftOut = { pair: 0, noSet: 0, name: 0 };
  const byProduct = new Map<number, Yield>();
  const byCard = new Map<string, Yield>(); // the one product per card and code (CARD-083)
  const prices = new Map<number, { n?: number; f?: number }>();
  const promo = new Set<string>();
  for (const g of groups) {
    for (const [id, m] of marketPrices(g.prices)) prices.set(id, m);
    for (const p of g.products) {
      const raw = productNumber(p);
      if (raw === null) continue; // (a)
      if (raw.includes(' // ')) {
        leftOut.pair++; // (b)
        continue;
      }
      const c = parseCollector(raw); // (c)
      let set: string | null = null; // (d)
      if (c && c.total !== null) {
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
      const y: Yield = { set, number, cardKey: cards[0], code, productId: p.productId, name: p.name };
      byProduct.set(y.productId, y);
      const key = cardAtCode(y.cardKey, code);
      const held = byCard.get(key);
      if (!held || linksBefore(y, held)) byCard.set(key, y);
      // PRICE-146: a promo product under a Riot printing's own code and card.
      if (PROMO_GROUPS.includes(g.group.abbreviation)) {
        for (const pr of riotAt.get(code) ?? []) if (pr.cardKey === y.cardKey) promo.add(pr.printingId);
      }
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

  // ---- The entries that have a product, with its prices (PRICE-141, PRICE-144) ----
  const s = new Map<string, StandInEntry>();
  for (const [key, y] of byCard) {
    s.set(idOf.get(key)!, { set: y.set, number: y.number, name: y.name, cardKey: y.cardKey, id: y.productId, ...prices.get(y.productId) });
  }

  // ---- The stored entries that have none: moved (CARD-088) or gone, without prices (CARD-090); never removed ----
  const moved = new Map<string, string>();
  for (const [id, e] of before) {
    if (s.has(id)) continue;
    const y = byProduct.get(e.id);
    const target = y && y.cardKey === e.cardKey ? cardAtCode(y.cardKey, y.code) : null;
    if (target !== null && byCard.has(target)) {
      moved.set(id, idOf.get(target)!);
    } else {
      s.set(id, { set: e.set, number: e.number, name: e.name, cardKey: e.cardKey, id: e.id, gone: true });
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
