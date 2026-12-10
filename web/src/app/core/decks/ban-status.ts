import { nameKey } from '../cards/name-key';
import type { BanEntry, BanList, BanListFile, BanStatus, BanWave, CardKey, FormatId, IsoDate, RegionId } from './types';

/**
 * SPEC-002 LEGAL-B10 `banStatus(cardKey, format, region, asOf)`, the minimal pure piece Decks needs.
 * List lookup per LEGAL-B03 ((format, region), else (format, 'global')). Banned set as of D per
 * LEGAL-B02: waves with `effective <= D` (inclusive) in ascending effective order, ties in file
 * order; `add` inserts, `remove` deletes; ban-list names match by `nameKey` (CARD-030). `banned`
 * names the wave that last added the card. `upcoming` (LEGAL-B08): not banned as of D and a wave
 * with `announced <= D < effective` adds it. Dates are zone-less calendar dates compared as
 * `YYYY-MM-DD` strings, with no time or zone conversion (LEGAL-B12).
 * `keyOf` (default `nameKey`) keys the ban entries; pass the catalog's full SPEC-001 lookup (`resolverFor(catalog)` with a
 * `?? nameKey` fallback, as `evaluateLegality` does, LEGAL-016 / LEGAL-019a) so `Master Yi, Wuju Bladesman` is the Legend
 * `wuju bladesman` (H-1119); without it entries match by `nameKey` only.
 * SPEC-002 v0.8 LEGAL-F05: `unknown` when the list does not cover D (`asOf < coveredFrom`); a name added by a wave
 * with `datesArePlaceholder` is `banned` with `waveName: null` and `bannedSince: null` (its dates are never shown).
 */
export function banStatus(
  data: BanListFile,
  cardKey: CardKey,
  format: FormatId,
  region: RegionId,
  asOf: IsoDate,
  keyOf: (name: string) => CardKey = nameKey,
): BanStatus {
  if (!listCovers(banListFor(data, format, region), asOf)) return { status: 'unknown' };
  const hit = banLookup(data, format, region, asOf, keyOf).get(cardKey);
  return hit ? { ...hit } : { status: 'not-banned' };
}

/** SPEC-002 v0.8 LEGAL-F05: does the list cover D? No list (no bans for the format) and no `coveredFrom` cover every date. */
export function listCovers(list: BanList | null, asOf: IsoDate): boolean {
  return !list?.coveredFrom || asOf >= list.coveredFrom;
}

/** LEGAL-B03: the list for (format, region), else (format, 'global'); null when the format has none. */
export function banListFor(data: BanListFile, format: string, region: RegionId): BanList | null {
  return (
    data.lists.find((l) => l.format === format && l.region === region) ??
    data.lists.find((l) => l.format === format && l.region === 'global') ??
    null
  );
}

/** LEGAL-B02: a list's waves in ascending effective-date order, ties in file order. */
export function orderedWaves(list: BanList): BanWave[] {
  return list.waves
    .map((w, i) => ({ w, i }))
    .sort((a, b) => (a.w.effective < b.w.effective ? -1 : a.w.effective > b.w.effective ? 1 : a.i - b.i))
    .map((x) => x.w);
}

/** One name in the banned set as of D: the entry and the wave that (last) added it. */
export interface BannedName {
  readonly entry: BanEntry;
  readonly wave: BanWave;
}

/**
 * LEGAL-B02 banned set as of D, keyed by `keyOf(entry.name)` (default `nameKey`; the legality evaluator passes the
 * full SPEC-001 lookup, LEGAL-019a): start empty; replay every wave with `effective <= D` (inclusive, zone-less dates,
 * LEGAL-B12) in order; inside one wave every `remove` runs before every `add`. A format without a list has an empty set.
 */
export function bannedSet(
  data: BanListFile,
  format: string,
  region: RegionId,
  asOf: IsoDate,
  keyOf: (name: string) => CardKey = nameKey,
): Map<CardKey, BannedName> {
  const out = new Map<CardKey, BannedName>();
  const list = banListFor(data, format, region);
  if (!list) return out;
  for (const wave of orderedWaves(list)) {
    if (wave.effective > asOf) continue;
    for (const e of wave.remove) out.delete(keyOf(e.name));
    for (const entry of wave.add) out.set(keyOf(entry.name), { entry, wave });
  }
  return out;
}

/**
 * OWN-080: the banned / upcoming statuses of every listed cardKey for one (format, region, asOf),
 * built once per `BanListFile` object (WeakMap; ban data is an immutable snapshot) instead of
 * re-sorting waves and re-keying names on every `banStatus` call. Cards not in the map are
 * not banned.
 */
const lookups = new WeakMap<BanListFile, WeakMap<(name: string) => CardKey, Map<string, Map<CardKey, BanStatus>>>>();

function banLookup(
  data: BanListFile,
  format: FormatId,
  region: RegionId,
  asOf: IsoDate,
  keyOf: (name: string) => CardKey,
): Map<CardKey, BanStatus> {
  let byFn = lookups.get(data);
  if (!byFn) {
    byFn = new WeakMap();
    lookups.set(data, byFn);
  }
  let byKey = byFn.get(keyOf);
  if (!byKey) {
    byKey = new Map();
    byFn.set(keyOf, byKey);
  }
  const key = `${format}|${region}|${asOf}`;
  let lookup = byKey.get(key);
  if (!lookup) {
    lookup = buildLookup(data, format, region, asOf, keyOf);
    byKey.set(key, lookup);
  }
  return lookup;
}

function buildLookup(
  data: BanListFile,
  format: FormatId,
  region: RegionId,
  asOf: IsoDate,
  keyOf: (name: string) => CardKey,
): Map<CardKey, BanStatus> {
  const out = new Map<CardKey, BanStatus>();
  const list = banListFor(data, format, region);
  if (!list) return out;
  for (const [k, { wave: w }] of bannedSet(data, format, region, asOf, keyOf)) {
    // LEGAL-F05 (b): a placeholder-dated wave names no wave and no date.
    out.set(k, w.datesArePlaceholder
      ? { status: 'banned', waveId: w.id, waveName: null, bannedSince: null }
      : { status: 'banned', waveId: w.id, waveName: w.name, bannedSince: w.effective });
  }
  // LEGAL-B08: not banned as of D, and the first (in wave order) announced-not-effective wave adds it.
  for (const w of orderedWaves(list)) {
    if (w.datesArePlaceholder || !(w.announced <= asOf && asOf < w.effective)) continue;
    for (const e of w.add) {
      const k = keyOf(e.name);
      if (out.has(k)) continue;
      out.set(k, {
        status: 'upcoming',
        waveId: w.id,
        waveName: w.name,
        announced: w.announced,
        effective: w.effective,
      });
    }
  }
  return out;
}
