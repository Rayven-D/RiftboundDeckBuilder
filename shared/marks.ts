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

/**
 * SYNC-013 / SYNC-047: `m` of a stored card is valid: a map of copy keys to maps with only `f`, `p`, `fp`, each an
 * integer 1…`max`; per copy key f + p + fp ≤ its count (`p[c]`, or q − Σ p for `u`); a printing key is a key of `p`;
 * an empty `m`, an empty entry, or any `m` on a tombstone (q 0) is invalid. `undefined` (no `m`) is valid.
 */
export function validMarks(m: unknown, q: number, p: Record<string, number>, max = 9999): boolean {
  if (m === undefined) return true;
  if (typeof m !== 'object' || m === null || Array.isArray(m)) return false;
  const entries = Object.entries(m as Record<string, unknown>);
  if (!entries.length || q <= 0) return false;
  const assigned = Object.values(p).reduce((s, n) => s + n, 0);
  for (const [ck, raw] of entries) {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
    const e = raw as Record<string, unknown>;
    const keys = Object.keys(e);
    if (!keys.length || keys.some((k) => !(MARK_KINDS as readonly string[]).includes(k))) return false;
    if (!keys.every((k) => typeof e[k] === 'number' && Number.isInteger(e[k]) && (e[k] as number) >= 1 && (e[k] as number) <= max)) return false;
    const have = ck === 'u' ? q - assigned : p[ck];
    if (ck !== 'u' && !Object.prototype.hasOwnProperty.call(p, ck)) return false;
    if (markedCount(e as MarkCounts) > (have ?? 0)) return false;
  }
  return true;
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

/**
 * SYNC-020 v0.40 / SYNC-047: a placement's `m` is valid for its counts `c`: undefined, or a non-empty map whose every key
 * is a key of `c`, each entry non-empty with only `f`, `p`, `fp` of integers 1…`max`, and f + p + fp ≤ `c[key]`.
 */
export function validCountMarks(m: unknown, c: Readonly<Record<string, number>>, max = 9999): boolean {
  if (m === undefined) return true;
  if (typeof m !== 'object' || m === null || Array.isArray(m)) return false;
  const entries = Object.entries(m as Record<string, unknown>);
  if (!entries.length) return false;
  for (const [ck, raw] of entries) {
    if (!Object.prototype.hasOwnProperty.call(c, ck)) return false;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
    const e = raw as Record<string, unknown>;
    const keys = Object.keys(e);
    if (!keys.length || keys.some((k) => !(MARK_KINDS as readonly string[]).includes(k))) return false;
    if (!keys.every((k) => typeof e[k] === 'number' && Number.isInteger(e[k]) && (e[k] as number) >= 1 && (e[k] as number) <= max)) return false;
    if (markedCount(e as MarkCounts) > (c[ck] ?? 0)) return false;
  }
  return true;
}

/** SYNC-018 (h): a deck's `copyMarks` is valid for its `copies`: undefined, or a non-empty map of valid per-card marks. */
export function validPlaceMarks(m: unknown, copies: Readonly<Record<string, Readonly<Record<string, number>>>> | undefined, max = 9999): boolean {
  if (m === undefined) return true;
  if (typeof m !== 'object' || m === null || Array.isArray(m)) return false;
  const entries = Object.entries(m as Record<string, unknown>);
  if (!entries.length) return false;
  return entries.every(([k, v]) => !!copies && Object.prototype.hasOwnProperty.call(copies, k) && validCountMarks(v, copies[k], max));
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
