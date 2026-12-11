// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-018 FRND-040…047 (H-833): the hide settings of `users/{uid}/state/sharing` and the questions every reader asks
// of them ("is this deck / folder / card hidden?"). The friend view (H-860, `buildFriendView()`) reads them through
// `hiddenSets()`.

/** FRND-040: one hide setting. `h: false` is "shown again", a tombstone kept 30 days (SYNC-034); `t` = change time (ms). */
export interface HiddenEntry {
  h: boolean;
  t: number;
}

/** The three maps of the sharing document, keyed by deck id, folder id and cardKey (card-level, FRND-043). */
export interface SharingMaps {
  hiddenDecks: Record<string, HiddenEntry>;
  hiddenFolders: Record<string, HiddenEntry>;
  hiddenCards: Record<string, HiddenEntry>;
}

/** FRND-040 / SYNC-171 (d): the map caps (tombstones included). */
export const SHARING_CAPS = { hiddenDecks: 400, hiddenFolders: 200, hiddenCards: 6000 } as const;

export type SharingMapName = keyof SharingMaps;

/** The map a kind of item lives in. */
export const SHARING_MAP: Record<'deck' | 'folder' | 'card', SharingMapName> = {
  deck: 'hiddenDecks',
  folder: 'hiddenFolders',
  card: 'hiddenCards',
};

const hidden = (map: Record<string, HiddenEntry> | undefined, key: string): boolean =>
  !!map && Object.prototype.hasOwnProperty.call(map, key) && map[key]?.h === true;

/** FRND-041: everything is visible by default; a missing document (null) hides nothing. */
export const isDeckHidden = (s: SharingMaps | null | undefined, deckId: string): boolean => hidden(s?.hiddenDecks, deckId);
/** FRND-042 */
export const isFolderHidden = (s: SharingMaps | null | undefined, folderId: string): boolean =>
  hidden(s?.hiddenFolders, folderId);
/** FRND-043: card-level, by cardKey: every printing and every copy of the card name. */
export const isCardHidden = (s: SharingMaps | null | undefined, cardKey: string): boolean => hidden(s?.hiddenCards, cardKey);

/** The sets H_D, H_F, H_C of SPEC-018 (only entries with `h: true`). */
export interface HiddenSets {
  decks: ReadonlySet<string>;
  folders: ReadonlySet<string>;
  cards: ReadonlySet<string>;
}

const liveKeys = (map: Record<string, HiddenEntry> | undefined): Set<string> =>
  new Set(Object.entries(map ?? {}).filter(([, e]) => e?.h === true).map(([k]) => k));

export function hiddenSets(s: SharingMaps | null | undefined): HiddenSets {
  return { decks: liveKeys(s?.hiddenDecks), folders: liveKeys(s?.hiddenFolders), cards: liveKeys(s?.hiddenCards) };
}

/** An empty set of maps (no document yet). */
export const emptySharingMaps = (): SharingMaps => ({ hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} });

/**
 * FRND-047 (b): the bulk action for the distinct cardKeys K of a selection: **show** when every key is hidden,
 * otherwise **hide** (a mix gets hidden). An empty K is a hide (the bar's actions are disabled then anyway).
 */
export function bulkHideAction(s: SharingMaps | null | undefined, keys: Iterable<string>): 'hide' | 'show' {
  let any = false;
  for (const k of keys) {
    any = true;
    if (!isCardHidden(s, k)) return 'hide';
  }
  return any ? 'show' : 'hide';
}

/**
 * FRND-041…043, FRND-047 (c): sets the hide state of `keys` in one map. Hide writes `{ h: true, t }` for every key
 * not already hidden; show writes the tombstone `{ h: false, t }` for every key that is hidden. Returns the new maps
 * and the keys that changed (one `FieldPath` each, FRND-047 (d)); the input is not changed.
 */
export function setHidden(
  s: SharingMaps | null | undefined,
  map: SharingMapName,
  keys: Iterable<string>,
  hide: boolean,
  now: number,
): { maps: SharingMaps; changed: string[] } {
  const base = s ?? emptySharingMaps();
  const next: SharingMaps = {
    hiddenDecks: { ...base.hiddenDecks },
    hiddenFolders: { ...base.hiddenFolders },
    hiddenCards: { ...base.hiddenCards },
  };
  const changed: string[] = [];
  for (const k of new Set(keys)) {
    const was = hidden(next[map], k);
    if (was === hide) continue;
    next[map][k] = { h: hide, t: now };
    changed.push(k);
  }
  return { maps: next, changed };
}

/** The distinct cardKeys of a selection of printings (FRND-047 (a)): two printings of one card are one key. */
export const distinctCardKeys = (selection: Iterable<{ cardKey: string }>): string[] => [
  ...new Set([...selection].map((x) => x.cardKey)),
];

/** FRND-047 (f): "{n} cards hidden from friends." / "1 card hidden from friends." (and the shown wording). */
export function bulkHideNotice(action: 'hide' | 'show', n: number): string {
  const what = n === 1 ? '1 card' : `${n} cards`;
  return action === 'hide' ? `${what} hidden from friends.` : `${what} shown to friends.`;
}
