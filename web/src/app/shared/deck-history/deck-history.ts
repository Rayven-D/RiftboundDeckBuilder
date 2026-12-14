/**
 * SPEC-006 section Q (DECK-130…144) and SPEC-005 OWN-127 / OWN-128: deck version history and "New deck from this
 * version" as pure functions. No Angular, no storage, no clock (the caller passes `now`). Nothing here changes its input.
 *
 * Shape (DECK-137 (b)): the deck's own zones are the current version, stored in full; each older kept version is a
 * **reverse delta** to the version after it (`older[i].toNext`, newest first, at most 14). See
 * brain/05-Services/API Contracts.md "Deck version history".
 */
import { ZONE_ORDER } from '../../core/decks';
import type { DeckCard, DeckZone, UserDeck } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { LIMITS } from '../storage/records';
import type { DeckDeltaEntry, DeckHistory, DeckVersionKind, DeckVersionMeta } from '../storage/records';
import { HISTORY_WINDOW, initialHistory } from './history-shape';

export { HISTORY_WINDOW, initialHistory } from './history-shape';

export type HistoryZones = Pick<UserDeck, 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields'>;

/**
 * Strings of DECK-131…135, DECK-137, DECK-144 and OWN-127 / OWN-128. H-1422 (RJ 2026-12-13, Copy Review E19, E19b, E20,
 * Decks finding 7): short actions and notices; the restore confirmation has no body.
 */
export const HISTORY_TEXT = {
  title: 'Version history',
  current: 'Current',
  oldestKept: 'Oldest',
  restore: 'Restore',
  fork: 'New deck from this',
  forkLabel: (n: number) => `New deck from version ${n}`,
  view: 'View',
  /** Finding 7: the View button's name, "View version 3" (as "New deck from version 3"). */
  viewLabel: (n: number) => `View version ${n}`,
  restoreTitle: (n: number) => `Restore version ${n}?`,
  /** E20: the notice after a restore (the version number is in the list right above). */
  restored: 'Restored.',
  lockedRestore: "Can't restore. This deck is locked.",
  forked: 'Deck created.',
  forkFailed: "Can't create a deck from this version.",
  restoreFailed: "Can't restore this version.",
  changedElsewhere: 'This deck changed in another tab. Try again.',
  more: (n: number) => `and ${n} more`,
  version: (n: number) => `Version ${n}`,
} as const;

// ---------------------------------------------------------------- zones

export function zonesOf(d: HistoryZones): HistoryZones {
  return {
    legend: d.legend ? { ...d.legend } : null,
    champion: d.champion ? { ...d.champion } : null,
    main: d.main.map((e) => ({ ...e })),
    sideboard: d.sideboard.map((e) => ({ ...e })),
    runes: d.runes.map((e) => ({ ...e })),
    battlefields: d.battlefields.map((e) => ({ ...e })),
  };
}

function entries(d: HistoryZones, zone: DeckZone): readonly DeckCard[] {
  if (zone === 'legend') return d.legend ? [d.legend] : [];
  if (zone === 'champion') return d.champion ? [d.champion] : [];
  return d[zone];
}

/** (zone, cardKey) → { qty, name }, zone order then stored order. */
function qtyMap(d: HistoryZones): Map<string, { zone: DeckZone; cardKey: string; name: string; qty: number }> {
  const m = new Map<string, { zone: DeckZone; cardKey: string; name: string; qty: number }>();
  for (const zone of ZONE_ORDER) {
    for (const e of entries(d, zone)) {
      const k = `${zone}\u0000${e.cardKey}`;
      const prev = m.get(k);
      if (prev) prev.qty += e.qty;
      else m.set(k, { zone, cardKey: e.cardKey, name: e.name, qty: e.qty });
    }
  }
  return m;
}

/**
 * DECK-137 (b): the (zone, cardKey) entries whose quantity differs between `older` and `newer` (0 = absent). Order:
 * zones in Riot order (OWN-011); within a zone the newer deck's entries in stored order, then those only the older had.
 */
export function deltaBetween(older: HistoryZones, newer: HistoryZones): DeckDeltaEntry[] {
  const a = qtyMap(older);
  const b = qtyMap(newer);
  const out: DeckDeltaEntry[] = [];
  for (const zone of ZONE_ORDER) {
    for (const [k, e] of b) {
      if (e.zone !== zone) continue;
      const oldQty = a.get(k)?.qty ?? 0;
      if (oldQty !== e.qty) out.push({ cardKey: e.cardKey, zone, oldQty, newQty: e.qty, name: e.name });
    }
    for (const [k, e] of a) {
      if (e.zone !== zone || b.has(k)) continue;
      out.push({ cardKey: e.cardKey, zone, oldQty: e.qty, newQty: 0, name: e.name });
    }
  }
  return out;
}

/** DECK-121: a card change = the zones differ as sets of (zone, cardKey, qty). */
export const sameCards = (a: HistoryZones, b: HistoryZones): boolean => deltaBetween(a, b).length === 0;

function qtyAt(d: HistoryZones, zone: DeckZone, cardKey: string): number {
  return entries(d, zone)
    .filter((e) => e.cardKey === cardKey)
    .reduce((s, e) => s + e.qty, 0);
}

/** Sets (zone, cardKey) to `qty` in place: 0 removes it; a re-added entry goes to the end of its zone (DECK-137 (b)). */
function setAt(d: HistoryZones, zone: DeckZone, cardKey: string, name: string, qty: number): void {
  if (zone === 'legend' || zone === 'champion') {
    if (qty === 0) {
      if (d[zone]?.cardKey === cardKey) d[zone] = null;
    } else d[zone] = { cardKey, name, qty };
    return;
  }
  const list = d[zone];
  const i = list.findIndex((e) => e.cardKey === cardKey);
  if (qty === 0) d[zone] = list.filter((e) => e.cardKey !== cardKey);
  else if (i >= 0) list[i] = { ...list[i], qty };
  else list.push({ cardKey, name, qty });
}

/**
 * Applies a delta backwards (each (zone, cardKey) back to `oldQty`). Null = the delta doesn't fit the cards it is
 * applied to (a damaged history, DECK-144). Removals go first so a single slot that changed card never clashes.
 */
function applyBackwards(d: HistoryZones, delta: readonly DeckDeltaEntry[]): HistoryZones | null {
  if (delta.some((e) => qtyAt(d, e.zone, e.cardKey) !== e.newQty)) return null;
  const out = zonesOf(d);
  for (const e of delta) if (e.oldQty === 0) setAt(out, e.zone, e.cardKey, e.name, 0);
  for (const e of delta) if (e.oldQty !== 0) setAt(out, e.zone, e.cardKey, e.name, e.oldQty);
  return out;
}

// ---------------------------------------------------------------- recording versions (DECK-130, DECK-133, DECK-136)

/**
 * The deck's history, or for a deck saved before this feature its implied version 1 "Before version history"
 * (DECK-136; `savedAt` = the deck's `updatedAt`, *builder's choice*). Never stored by itself.
 */
export function effectiveHistory(deck: UserDeck): DeckHistory {
  return deck.history ?? initialHistory('baseline', deck.updatedAt);
}

/**
 * DECK-130 / DECK-133 / DECK-137: the history after `stored` moves to `next` cards. The stored zones become a reverse
 * delta under the old current meta; past 15 versions the oldest delta is dropped (DECK-137 (a)). A deck with no
 * history first gets its baseline version 1, so this Save is version 2 (DECK-136).
 */
export function withNewVersion(
  stored: UserDeck,
  next: HistoryZones,
  v: { readonly savedAt: string; readonly kind: 'edit' | 'restore'; readonly restoredFrom?: number },
): DeckHistory {
  const h = effectiveHistory(stored);
  const current: DeckVersionMeta = { n: h.current.n + 1, savedAt: v.savedAt, kind: v.kind };
  if (v.kind === 'restore' && v.restoredFrom !== undefined) current.restoredFrom = v.restoredFrom;
  const older = [{ meta: { ...h.current }, toNext: deltaBetween(stored, next) }, ...structuredClone(h.older)];
  return { current, older: older.slice(0, HISTORY_WINDOW - 1) };
}

// ---------------------------------------------------------------- reading versions (DECK-131, DECK-137)

/** The kept version numbers, newest first. */
export function keptVersions(deck: UserDeck): number[] {
  const h = effectiveHistory(deck);
  return [h.current.n, ...h.older.map((o) => o.meta.n)];
}

export function versionMeta(deck: UserDeck, n: number): DeckVersionMeta | null {
  const h = effectiveHistory(deck);
  if (h.current.n === n) return h.current;
  return h.older.find((o) => o.meta.n === n)?.meta ?? null;
}

/**
 * DECK-137 (b): version `n`'s cards, rebuilt from the current zones by applying every newer delta backwards. Null =
 * not kept, or the history doesn't fit the cards (damaged).
 */
export function versionZones(deck: UserDeck, n: number): HistoryZones | null {
  const h = effectiveHistory(deck);
  if (h.current.n === n) return zonesOf(deck);
  const idx = h.older.findIndex((o) => o.meta.n === n);
  if (idx < 0) return null;
  let z: HistoryZones | null = zonesOf(deck);
  for (let i = 0; i <= idx && z; i++) z = applyBackwards(z, h.older[i].toNext);
  return z;
}

/**
 * DECK-130: the change lines of one forwards delta. A card that goes down in one zone and up by the same amount in
 * another reads as one "Moved" line, placed where its first part was.
 */
export function changeLines(delta: readonly DeckDeltaEntry[]): string[] {
  // pairs: first index of the pair → the (decrease, increase) entries; the second index is skipped.
  const pairs = new Map<number, { from: DeckDeltaEntry; to: DeckDeltaEntry } | null>();
  delta.forEach((d, i) => {
    if (pairs.has(i) || d.newQty >= d.oldQty) return;
    const amount = d.oldQty - d.newQty;
    const j = delta.findIndex(
      (u, k) => !pairs.has(k) && u.cardKey === d.cardKey && u.zone !== d.zone && u.newQty - u.oldQty === amount,
    );
    if (j < 0) return;
    pairs.set(Math.min(i, j), { from: d, to: delta[j] });
    pairs.set(Math.max(i, j), null);
  });
  const out: string[] = [];
  delta.forEach((d, i) => {
    const pair = pairs.get(i);
    if (pair === null) return;
    if (pair) {
      out.push(`Moved ${pair.from.oldQty - pair.from.newQty} ${pair.from.name} from ${ZONE_LABEL[pair.from.zone]} to ${ZONE_LABEL[pair.to.zone]}`);
    } else if (d.oldQty === 0) out.push(`Added ${d.newQty} ${d.name} to ${ZONE_LABEL[d.zone]}`);
    else if (d.newQty === 0) out.push(`Removed ${d.name} from ${ZONE_LABEL[d.zone]}`);
    else out.push(`${d.name}: ${d.oldQty} → ${d.newQty} in ${ZONE_LABEL[d.zone]}`);
  });
  return out;
}

/** DECK-136 / DECK-133 / DECK-143: the version's label ("Imported", "Restored version 3", …); null for a plain edit. */
export function versionLabel(meta: DeckVersionMeta, deck: Pick<UserDeck, 'source' | 'forkedFrom'>): string | null {
  switch (meta.kind) {
    case 'imported':
      return 'Imported';
    case 'added':
      return deck.source.kind === 'tournament' ? `Added from ${deck.source.eventName}` : 'Added from Tournaments';
    case 'created':
      return 'Created';
    case 'duplicated':
      return meta.fromName ? `Duplicated from ${meta.fromName}` : 'Duplicated';
    case 'forked':
      return meta.fromName && deck.forkedFrom
        ? `Forked from ${meta.fromName}, version ${deck.forkedFrom.version}`
        : meta.fromName
          ? `Forked from ${meta.fromName}`
          : 'Forked';
    case 'baseline':
      return null; // H-1422 (Copy Review DECK-C16): version 1 of a deck saved before history has no label
    case 'restore':
      return meta.restoredFrom !== undefined ? `Restored version ${meta.restoredFrom}` : 'Restored';
    default:
      return null;
  }
}

export interface VersionRow {
  readonly n: number;
  readonly savedAt: string;
  readonly kind: DeckVersionKind;
  readonly label: string | null;
  /** DECK-130 change lines; empty for version 1 and the oldest kept version. */
  readonly lines: readonly string[];
  readonly current: boolean;
  /** DECK-137 (a): the oldest kept version after older ones were dropped (its own changes are no longer known). */
  readonly oldestKept: boolean;
}

/** DECK-131: the kept versions, newest first, each with its label and change lines. */
export function listVersions(deck: UserDeck): VersionRow[] {
  const h = effectiveHistory(deck);
  const metas = [h.current, ...h.older.map((o) => o.meta)];
  return metas.map((meta, i) => {
    // The changes of version metas[i] are the delta stored under the version before it (metas[i + 1]), forwards.
    const before = h.older[i];
    const known = before !== undefined && before.meta.n === meta.n - 1;
    const last = i === metas.length - 1;
    return {
      n: meta.n,
      savedAt: meta.savedAt,
      kind: meta.kind,
      label: versionLabel(meta, deck),
      lines: known ? changeLines(before.toNext) : [],
      current: i === 0,
      oldestKept: last && meta.n > 1,
    };
  });
}

/** DECK-131: the first 3 change lines and how many more ("and n more"). */
export function shownLines(lines: readonly string[], expanded: boolean): { lines: readonly string[]; more: number } {
  if (expanded || lines.length <= 3) return { lines, more: 0 };
  return { lines: lines.slice(0, 3), more: lines.length - 3 };
}

// ---------------------------------------------------------------- Restore (DECK-132, DECK-133)

/**
 * DECK-132 / DECK-133: the record a Restore of version `n` writes: the version's cards, a new top version "Restored
 * version n", `updatedAt` and `cardsEditedAt` = now, the current `catalogVersion` (as a Save, DECK-119). Name, notes,
 * source and format are kept (DECK-134). `'same'` = the version's cards equal the current ones (nothing to write,
 * *builder's choice*); null = the version can't be rebuilt (damaged or not kept).
 */
export function restoredRecord(
  stored: UserDeck,
  n: number,
  o: { readonly now: string; readonly catalogVersion?: string },
): UserDeck | 'same' | null {
  const zones = versionZones(stored, n);
  if (!zones) return null;
  if (sameCards(stored, zones)) return 'same';
  const out: UserDeck = { ...structuredClone(stored), ...zones, updatedAt: o.now, cardsEditedAt: o.now };
  if (o.catalogVersion) out.catalogVersion = o.catalogVersion;
  out.history = withNewVersion(stored, zones, { savedAt: o.now, kind: 'restore', restoredFrom: n });
  return out;
}

// ---------------------------------------------------------------- Fork (DECK-140…144)

/**
 * DECK-142 (a): `<name> (from version N)` within 80 characters; when too long the **name part** is shortened with an
 * ellipsis so the suffix stays whole.
 */
export function forkName(name: string, n: number): string {
  const suffix = ` (from version ${n})`;
  const full = `${name}${suffix}`;
  if (full.length <= LIMITS.maxDeckName) return full;
  const room = LIMITS.maxDeckName - suffix.length - 1;
  return `${name.slice(0, Math.max(0, room)).trimEnd()}…${suffix}`;
}

/**
 * DECK-140…143: the new deck made from version `n` of `original`. Its cards are the version's; `format`, `notes`,
 * `source`, `sourceFormat` and `catalogVersion` come from the original as it is now; `importRemovedLines`,
 * `duplicatedFrom`, copies and locks are not copied. A fresh history (version 1 "Forked from <name>, version N") and
 * `forkedFrom = { deckId, version }`. A tournament copy forked from a version other than the added list (kind `added`
 * or `baseline`) gets `cardsEditedAt` = now (DECK-142 (d)). Null = the version can't be rebuilt (DECK-144).
 * The original is never changed (DECK-141).
 */
export function forkedDeck(original: UserDeck, n: number, o: { readonly id: string; readonly now: string }): UserDeck | null {
  const zones = versionZones(original, n);
  const meta = versionMeta(original, n);
  if (!zones || !meta) return null;
  const deck: UserDeck = {
    schemaVersion: 1,
    id: o.id,
    name: forkName(original.name, n),
    format: original.format,
    source: structuredClone(original.source),
    sourceFormat: original.sourceFormat,
    notes: original.notes,
    createdAt: o.now,
    updatedAt: o.now,
    catalogVersion: original.catalogVersion,
    forkedFrom: { deckId: original.id, version: n },
    history: initialHistory('forked', o.now, original.name),
    ...zones,
  };
  if (original.source.kind === 'tournament' && meta.kind !== 'added' && meta.kind !== 'baseline') deck.cardsEditedAt = o.now;
  return deck;
}

// ---------------------------------------------------------------- DECK-064 lookup (Tournaments)

/**
 * DECK-064 / DECK-142 (d): the decks that count as added copies of a tournament `decklistId` ("In your decks", the
 * "Add another copy" numbering). A fork (`forkedFrom` set) is the user's variant and is never counted; a Duplicate is
 * (RJ, H-717 "Keep counting dupes"). For the Tournaments build; Tournaments has no Add to your decks yet.
 */
export function addedCopiesOf(decks: readonly UserDeck[], decklistId: string): UserDeck[] {
  return decks.filter((d) => d.source.kind === 'tournament' && d.source.decklistId === decklistId && d.forkedFrom === undefined);
}
