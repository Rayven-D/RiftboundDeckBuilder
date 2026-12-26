/**
 * SPEC-014 SEARCH-074 to SEARCH-079 (H-1101): the pure parts of the Set checklist: which sets there are and in what
 * order, each set's printings, the No. box's reading, the texts, and the set last used on this device. No Angular.
 */
import { displayName } from '../../core/cards/display-names';
import type { CardSet, CollectionCatalogView, Printing } from '../../core/decks/types';
import { standInNameSuffix } from '../cards/stand-in-text';
import { variantLabel } from '../collection/collection-view';
import { makePrintingComparator } from '../collection/printing-sort';

/** Fields the card snapshot has on every printing (a stand-in: its picture's orientation, no date). */
interface SnapshotPrinting extends Printing {
  orientation?: string | null;
  newUntil?: string | null;
}

/** One printing as the grid shows it; every text is made once, so a press only changes a number. */
export interface ChecklistTile {
  readonly printingId: string;
  readonly cardKey: string;
  readonly name: string;
  /** SEARCH-076: the number without set code and size: "007a", "301*", "T01", "SP1". */
  readonly number: string;
  /** SEARCH-078: the list's line, "OGN 007a". */
  readonly code: string;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  readonly standIn: boolean;
  readonly variant: string;
  readonly recordTypes: readonly string[] | null;
  /** SEARCH-079: "Add 1 Ion Arc, OGN 012, alt art"; the dialog adds ", you own 3". */
  readonly addLabel: string;
  readonly removeLabel: string;
}

export interface ChecklistSet {
  readonly code: string;
  readonly name: string;
  readonly tiles: readonly ChecklistTile[];
}

export interface Checklist {
  /** SEARCH-075: the menu, newest set first. */
  readonly sets: readonly ChecklistSet[];
  /** Every tile's place in `printingSortKey` order over all sets (SEARCH-078's list order). */
  readonly rank: ReadonlyMap<string, number>;
  readonly tiles: ReadonlyMap<string, ChecklistTile>;
}

export const CHECKLIST_TEXT = {
  title: 'Set checklist',
  set: 'Set',
  numberPlaceholder: 'No.',
  numberName: 'Card number. Enter adds 1.',
  hint: 'Tap a card to add it.',
  yourList: 'Your list',
  noCard: (typed: string) => `No card ${typed} in this set.`,
  found: (t: ChecklistTile) => `${t.name}, ${t.code}.`,
  onList: (count: number) => `${count.toLocaleString('en-US')} on your list`,
} as const;

/** SEARCH-076: `collectorNumber` before its size: "007a/298" is "007a", "SP1/006" is "SP1". */
export function tileNumber(collectorNumber: string): string {
  return collectorNumber.split('/')[0].trim();
}

function tileOf(name: string, p: SnapshotPrinting): ChecklistTile {
  const number = tileNumber(p.collectorNumber);
  const code = `${p.setCode} ${number}`;
  const variant = variantLabel(p);
  return {
    printingId: p.printingId,
    cardKey: p.cardKey,
    name,
    number,
    code,
    imageUrl: p.art.fullUrl ?? p.art.thumbnailUrl,
    landscape: p.orientation === 'landscape',
    standIn: !!p.standIn,
    variant: p.variant.kind,
    recordTypes: p.recordTypes ?? null,
    addLabel: `Add 1 ${name}, ${code}${variant ? `, ${variant.toLowerCase()}` : ''}${standInNameSuffix(p.standIn)}`,
    removeLabel: `Remove 1 ${name}, ${code}`,
  };
}

/**
 * SEARCH-075: Riot's sets (`catalog.sets`; the special sets are not in it) that have printings, newest first by the
 * latest `newUntil` of their printings (a tie: `setOrder`), each with every printing once in `printingSortKey` order.
 * A gone stand-in and an id kept only for stored copies are never offered.
 */
export function buildChecklist(catalog: CollectionCatalogView): Checklist {
  const names = new Map<string, string>();
  const all: SnapshotPrinting[] = [];
  for (const card of Object.values(catalog.cards)) {
    names.set(card.cardKey, displayName(card));
    for (const id of card.printingIds) {
      const p: SnapshotPrinting | undefined = catalog.printings[id];
      if (p && !p.gone && !p.aliasOf) all.push(p);
    }
  }
  all.sort(makePrintingComparator(catalog.sets));

  const bySet = new Map<string, { info: CardSet; newest: string; tiles: ChecklistTile[] }>();
  for (const info of catalog.sets) bySet.set(info.code, { info, newest: '', tiles: [] });
  const tiles = new Map<string, ChecklistTile>();
  const rank = new Map<string, number>();
  for (const p of all) {
    const set = bySet.get(p.setCode);
    if (!set || tiles.has(p.printingId)) continue;
    const t = tileOf(names.get(p.cardKey) ?? p.cardKey, p);
    rank.set(p.printingId, rank.size);
    tiles.set(p.printingId, t);
    set.tiles.push(t);
    if (p.newUntil && p.newUntil > set.newest) set.newest = p.newUntil;
  }
  const sets = [...bySet.values()]
    .filter((s) => s.tiles.length > 0)
    .sort((a, b) => (a.newest === b.newest ? a.info.setOrder - b.info.setOrder : a.newest < b.newest ? 1 : -1))
    .map((s) => ({ code: s.info.code, name: s.info.name, tiles: s.tiles }));
  return { sets, rank, tiles };
}

/**
 * SEARCH-077: the first card, in grid order, that the No. box's text names. Case, spaces, hyphens and "/" with what
 * follows are ignored; then letters, digits, and one letter or "*" ("7a", "7b", "301*"). The letters must be the same ("1" is never T01), the digits
 * are compared as a number, and the suffix only when it was typed. Any other text names no card.
 */
export function findNumber(tiles: readonly ChecklistTile[], typed: string): ChecklistTile | null {
  const want = /^([A-Z]*)(\d+)([A-Z*]?)$/.exec(typed.toUpperCase().replace(/[\s-]/g, '').split('/')[0]);
  if (!want) return null;
  const digits = Number(want[2]);
  return (
    tiles.find((t) => {
      const has = /^([A-Z]*)(\d+)(.*)$/.exec(t.number.toUpperCase());
      return !!has && has[1] === want[1] && Number(has[2]) === digits && (!want[3] || has[3] === want[3]);
    }) ?? null
  );
}

/**
 * SEARCH-075: the set last picked on this device. A device setting like the theme and the scan chime: outside the
 * `rift.` keys, so it is never synced and stays after signing out.
 */
export const CHECKLIST_SET_KEY = 'device-checklist-set';

export function readChecklistSet(): string | null {
  try {
    return globalThis.localStorage.getItem(CHECKLIST_SET_KEY);
  } catch {
    return null;
  }
}

export function writeChecklistSet(code: string): void {
  try {
    globalThis.localStorage.setItem(CHECKLIST_SET_KEY, code);
  } catch {
    // Blocked storage: the choice holds while the checklist is open.
  }
}
