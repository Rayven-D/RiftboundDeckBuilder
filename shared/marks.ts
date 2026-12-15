// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-003 Collection Import 0.28.1 IMP-083 (H-1168; RJ 2026-12-10: "Track at least foil per printing and per card.
// Same card/prtinign can ben foiled or not. Not display for it yet", "Track if a card is promo"; how, *default,
// proposed*): every owned copy carries a foil mark and a promo mark. A card's `marks` count them per copy key
// (`printingId`, or `u` for the unassigned copies): `f` foil only, `p` promo only, `fp` foil and promo. Counts are
// integers ≥ 1 (a 0 is left out), an empty entry is left out, and an empty map is absent. Per copy key c,
// `f + p + fp ≤ owned(k, c)`, and a printing key is also a `byPrinting` key. Nothing here is ever displayed.

/** One copy's marks: foil only, promo only, or both (an unmarked copy has none). */
export type MarkKind = 'f' | 'p' | 'fp';
/** IMP-083 (b): the marked copies of one copy key. */
export interface MarkCounts {
  f?: number;
  p?: number;
  fp?: number;
}
/** IMP-083 (b): copy key (`printingId` or `u`) → its mark counts. */
export type CopyMarks = Record<string, MarkCounts>;

/** IMP-083 (g): the marked kinds in the order they leave after the unmarked copies. */
export const MARK_KINDS: readonly MarkKind[] = ['f', 'p', 'fp'];

/** IMP-083 (d): the mark a line's copies get from its printing hint (`foil` / a promo word), or null for none. */
export function markOf(foil: boolean, promo: boolean): MarkKind | null {
  return foil && promo ? 'fp' : foil ? 'f' : promo ? 'p' : null;
}

/** f + p + fp of one copy key. */
export function markedCount(m: MarkCounts | undefined): number {
  return (m?.f ?? 0) + (m?.p ?? 0) + (m?.fp ?? 0);
}

/** The same marks with every count ≤ 0 (or not an integer) and every empty entry left out; undefined when none is left. */
export function cleanMarks(marks: CopyMarks | undefined | null): CopyMarks | undefined {
  if (!marks) return undefined;
  const out: CopyMarks = {};
  for (const [ck, m] of Object.entries(marks)) {
    const e: MarkCounts = {};
    for (const kind of MARK_KINDS) {
      const n = m?.[kind];
      if (typeof n === 'number' && Number.isInteger(n) && n > 0) e[kind] = n;
    }
    if (Object.keys(e).length) out[ck] = e;
  }
  return Object.keys(out).length ? out : undefined;
}

/** IMP-083 (e), (f): two mark maps added per copy key and per kind. */
export function addMarks(a: CopyMarks | undefined, b: CopyMarks | undefined): CopyMarks | undefined {
  const out: CopyMarks = {};
  for (const src of [a, b]) {
    for (const [ck, m] of Object.entries(src ?? {})) {
      const e = (out[ck] ??= {});
      for (const kind of MARK_KINDS) if (m[kind]) e[kind] = (e[kind] ?? 0) + (m[kind] ?? 0);
    }
  }
  return cleanMarks(out);
}

/** Adds n copies of one kind on one copy key (a new map; the input is not changed). */
export function addMark(marks: CopyMarks | undefined, ck: string, kind: MarkKind | null, n: number): CopyMarks | undefined {
  if (!kind || n < 1) return cleanMarks(marks);
  return addMarks(marks, { [ck]: { [kind]: n } });
}

/**
 * IMP-083 (g): n copies of copy key `ck` leave, `owned` of them owned before: unmarked copies first, then foil only,
 * promo only, foil and promo. Returns the marks left and the marked copies that left (`taken`, for a trade's receiver,
 * TRADE-091 / TRADE-092). A copy key that is left with no copy loses its whole entry.
 */
export function takeMarks(
  marks: CopyMarks | undefined,
  ck: string,
  owned: number,
  n: number,
): { marks: CopyMarks | undefined; taken: MarkCounts } {
  const cur = marks?.[ck];
  const taken: MarkCounts = {};
  if (!cur || n < 1) return { marks: cleanMarks(marks), taken };
  const unmarked = Math.max(0, owned - markedCount(cur));
  let left = Math.max(0, n - unmarked);
  const next: MarkCounts = { ...cur };
  for (const kind of MARK_KINDS) {
    if (left < 1) break;
    const t = Math.min(left, next[kind] ?? 0);
    if (t < 1) continue;
    next[kind] = (next[kind] ?? 0) - t;
    taken[kind] = t;
    left -= t;
  }
  const out: CopyMarks = { ...(marks ?? {}), [ck]: next };
  if (owned - n <= 0) delete out[ck];
  return { marks: cleanMarks(out), taken };
}

/** COLL-120 (h), IMP-083 (g): every copy of a copy key leaves, so its whole `marks` entry goes, whatever its marks. */
export function dropMarksOf(marks: CopyMarks | undefined, ck: string): CopyMarks | undefined {
  if (!marks?.[ck]) return cleanMarks(marks);
  const out = { ...marks };
  delete out[ck];
  return cleanMarks(out);
}

/**
 * TRADE-106 / IMP-083 (b): keeps the marks within the copies a card owns: a key with no copy (or a printing key no
 * longer in `p`) is removed, and where f + p + fp is above the count, `f`, then `p`, then `fp` are lowered until it fits.
 * `owned` maps each copy key to its count (COPY-002: `p[c]`, and `u` = q − Σ p).
 */
export function clampMarks(marks: CopyMarks | undefined, owned: ReadonlyMap<string, number>): CopyMarks | undefined {
  const out: CopyMarks = {};
  for (const [ck, m] of Object.entries(cleanMarks(marks) ?? {})) {
    const have = owned.get(ck) ?? 0;
    if (have < 1) continue;
    const e: MarkCounts = { ...m };
    let over = markedCount(e) - have;
    for (const kind of MARK_KINDS) {
      if (over <= 0) break;
      const t = Math.min(over, e[kind] ?? 0);
      e[kind] = (e[kind] ?? 0) - t;
      over -= t;
    }
    out[ck] = e;
  }
  return cleanMarks(out);
}

/** The signed difference after − before, per copy key and kind (TRADE-104 `m` delta); undefined when nothing changed. */
export function marksDelta(before: CopyMarks | undefined, after: CopyMarks | undefined): Record<string, MarkCounts> | undefined {
  const out: Record<string, MarkCounts> = {};
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  for (const ck of keys) {
    for (const kind of MARK_KINDS) {
      const d = (after?.[ck]?.[kind] ?? 0) - (before?.[ck]?.[kind] ?? 0);
      if (d !== 0) (out[ck] ??= {})[kind] = d;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** Adds a signed delta (TRADE-106): counts add, a count ≤ 0 is removed. Clamp afterwards with `clampMarks`. */
export function applyMarksDelta(marks: CopyMarks | undefined, delta: Record<string, MarkCounts> | undefined): CopyMarks | undefined {
  if (!delta) return cleanMarks(marks);
  const out: CopyMarks = {};
  for (const [ck, m] of Object.entries(marks ?? {})) out[ck] = { ...m };
  for (const [ck, m] of Object.entries(delta)) {
    const e = (out[ck] ??= {});
    for (const kind of MARK_KINDS) if (typeof m?.[kind] === 'number') e[kind] = (e[kind] ?? 0) + (m[kind] ?? 0);
  }
  return cleanMarks(out);
}

/** SYNC-190: marks read per copy key. `ignored` = something was left out, so the stored value needs cleaning. */
export interface ReadMarks<T> {
  marks: T | undefined;
  ignored: boolean;
}

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ownCount = (counts: Readonly<Record<string, number>>, key: string): number =>
  Object.prototype.hasOwnProperty.call(counts, key) ? counts[key] : 0;

/** SYNC-190 (a): one copy key's entry over `have` copies: only `f`, `p`, `fp`, each 1…`max`, f + p + fp ≤ `have`; else null. */
function readEntry(raw: unknown, have: number, max: number): MarkCounts | null {
  if (!isMap(raw) || have < 1) return null;
  const out: MarkCounts = {};
  const entries = Object.entries(raw);
  if (!entries.length) return null;
  for (const [kind, n] of entries) {
    if (!(MARK_KINDS as readonly string[]).includes(kind)) return null;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > max) return null;
    out[kind as MarkKind] = n;
  }
  return markedCount(out) > have ? null : out;
}

/**
 * SPEC-010 SYNC-190 (H-1559; *default, proposed*): THE reader of stored foil and promo marks, for the client and the
 * functions alike. `counts` maps each copy key of the item to its count. An entry that can't be true (no copies of that
 * key, another kind than `f` / `p` / `fp`, a count that is not an integer 1…`max`, or more marks than copies) is ignored
 * whole, never lowered to fit; the other entries stay. Marks that are no map, or an empty one, are ignored entirely.
 * Marks never make an item invalid: the copies always stay. Never throws.
 */
export function readMarks(m: unknown, counts: Readonly<Record<string, number>>, max = 9999): ReadMarks<CopyMarks> {
  if (m === undefined) return { marks: undefined, ignored: false };
  if (!isMap(m)) return { marks: undefined, ignored: true };
  const out: CopyMarks = {};
  let ignored = false;
  for (const [ck, raw] of Object.entries(m)) {
    const e = readEntry(raw, ownCount(counts, ck), max);
    if (e) out[ck] = e;
    else ignored = true;
  }
  const any = Object.keys(out).length > 0;
  return { marks: any ? out : undefined, ignored: ignored || !any };
}

/** `readMarks` for a card `{ q, p }` (SYNC-013): its copy keys are the printings of `p`, and `u` = q − Σ p. */
export function readCardMarks(m: unknown, q: number, p: Readonly<Record<string, number>>, max = 9999): ReadMarks<CopyMarks> {
  const assigned = Object.values(p).reduce((s, n) => s + n, 0);
  return readMarks(m, { ...p, u: Math.max(0, q - assigned) }, max);
}

/** `readMarks` for a deck's `copyMarks` over its `copies`, or a folder's marks over its placements (card → copy key → count). */
export function readPlaceMarks(
  m: unknown,
  copies: Readonly<Record<string, Readonly<Record<string, number>>>> | undefined,
  max = 9999,
): ReadMarks<PlaceMarks> {
  if (m === undefined) return { marks: undefined, ignored: false };
  if (!isMap(m)) return { marks: undefined, ignored: true };
  const out: PlaceMarks = {};
  let ignored = false;
  for (const [k, raw] of Object.entries(m)) {
    const held = copies && Object.prototype.hasOwnProperty.call(copies, k) ? copies[k] : {};
    const r = readMarks(raw, held, max);
    if (r.marks) out[k] = r.marks;
    if (r.ignored) ignored = true;
  }
  const any = Object.keys(out).length > 0;
  return { marks: any ? out : undefined, ignored: ignored || !any };
}

/** A copy of `marks`, or undefined (for writing a card value with `m` only when it has one). */
export function copyMarks(marks: CopyMarks | undefined): CopyMarks | undefined {
  const c = cleanMarks(marks);
  if (!c) return undefined;
  const out: CopyMarks = {};
  for (const [ck, m] of Object.entries(c)) out[ck] = { ...m };
  return out;
}

// ---- SPEC-015 0.10 COPY-108 / SPEC-010 0.40 SYNC-018 (h), SYNC-020 (H-1521): marks per place. ----
// RJ 2026-12-14, chat: "B. Track where the foils are". The shapes and orders are *default, proposed* (COPY-108 (a)).
// A folder placement records `m` (copy key → MarkCounts) beside its `c`; a deck records `copyMarks` (cardKey → copy key
// → MarkCounts) beside its `copies`; Card Inbox's marks are the remainder (never stored).

/** A copy's mark kind in a place: unmarked (`n`), foil only, promo only, foil and promo (COPY-108 (a)). */
export type PlaceMark = 'n' | MarkKind;
/** COPY-108 (d): the take order within a place and copy key (unmarked first); a release goes the other way. */
export const PLACE_MARK_ORDER: readonly PlaceMark[] = ['n', 'f', 'p', 'fp'];
/** cardKey → copy key → the place's marked copies (`StoredFolders.placementMarks[folderId]`, `UserDeck.copyMarks`). */
export type PlaceMarks = Record<string, CopyMarks>;

/** The count of kind `x` among `count` copies with marks `m` (`n` = the unmarked rest, never below 0). */
export function kindCount(count: number, m: MarkCounts | undefined, x: PlaceMark): number {
  if (x === 'n') return Math.max(0, count - markedCount(m));
  return Math.max(0, m?.[x] ?? 0);
}

/**
 * Marks kept within the copies a place holds: `counts` maps copy key → count. A key with no copy loses its entry; where
 * f + p + fp is above the count, `f`, then `p`, then `fp` are lowered (as `clampMarks`).
 */
export function clampToCounts(marks: CopyMarks | undefined, counts: Readonly<Record<string, number>>): CopyMarks | undefined {
  return clampMarks(marks, new Map(Object.entries(counts)));
}

/** `clampToCounts` for every card of a place; undefined when no marked copy is left (SYNC-018 (h): never `{}`). */
export function clampPlaceMarks(
  marks: PlaceMarks | undefined,
  counts: Readonly<Record<string, Readonly<Record<string, number>>>>,
): PlaceMarks | undefined {
  const out: PlaceMarks = {};
  for (const [k, m] of Object.entries(marks ?? {})) {
    const c = clampToCounts(m, counts[k] ?? {});
    if (c) out[k] = c;
  }
  return Object.keys(out).length ? out : undefined;
}

/** A deep copy of place marks with zeros and empty entries left out; undefined when none is left. */
export function copyPlaceMarks(marks: PlaceMarks | undefined | null): PlaceMarks | undefined {
  const out: PlaceMarks = {};
  for (const [k, m] of Object.entries(marks ?? {})) {
    const c = copyMarks(m);
    if (c) out[k] = c;
  }
  return Object.keys(out).length ? out : undefined;
}
