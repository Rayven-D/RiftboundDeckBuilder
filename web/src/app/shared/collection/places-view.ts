/**
 * H-723: the Collection page's places (SPEC-007 COLL-112…119, SPEC-015 COPY-009, 010…026, 041, 070…076; Brief H-707).
 * Pure view-model functions over the SPEC-015 `PlacesView` (the UI never computes free or held itself, brief Builder
 * notes): which place is shown, its tiles and counts, the location rail, the card dialog's "Where your copies are" and
 * "Decks that need this card", the Move dialog's destinations, and the folder-name checks. No Angular, no storage.
 */
import type { CardPlaceRow, PlaceRef, PlacesView } from '../../core/copies/types';
import { deckListOrder, folderOrder } from '../../core/copies/copies';
import type { CardKey, CopyKey, Folder, FolderIcon, StoredTags, UserDeck } from '../storage/records';
import type { IconName } from '../icon';
import { type CollectionTile, type CollectionView, copiesText, countLine } from './collection-view';

// ---------------------------------------------------------------- places and the URL (COPY-075, COLL-112)

/** The place the Collection page shows. Master is every copy, not a place (COPY-001). */
export type PlaceSel =
  | { readonly kind: 'master' }
  | { readonly kind: 'none' }
  | { readonly kind: 'decks' }
  | { readonly kind: 'folder'; readonly folderId: string };

export const MASTER: PlaceSel = { kind: 'master' };

/** The system folder's name on every screen (COPY-009, RJ H-725). */
export const CARD_INBOX = 'Card Inbox';
export const MASTER_NAME = 'Master collection';
export const IN_DECKS = 'In decks';
/** COPY-016. */
export const MAX_FOLDERS = 100;
/** COPY-010. */
export const FOLDER_NAME_MAX = 40;

/** Brief H-707 §1 glyphs (*default, proposed*). */
export const FOLDER_ICONS: Record<FolderIcon, IconName> = {
  binder: 'menu_book',
  box: 'inventory_2',
  topLoader: 'crop_portrait',
};
export const FOLDER_ICON_LABELS: Record<FolderIcon, string> = { binder: 'Binder', box: 'Box', topLoader: 'Top loader' };
export const FOLDER_ICON_ORDER: readonly FolderIcon[] = ['binder', 'box', 'topLoader'];

/**
 * `in` → place (COPY-075): `none`, `decks`, a folder id; no value = Master. An id that names no folder falls back to
 * Master and counts as one ignored value (the COLL-062 notice). While the folders can't be read only Master exists
 * (COLL-119), so any `in` is then ignored.
 */
export function parsePlace(raw: string | null, folders: readonly Folder[] | null): { place: PlaceSel; ignored: number } {
  if (raw === null || raw === '') return { place: MASTER, ignored: 0 };
  if (folders === null) return { place: MASTER, ignored: 1 };
  if (raw === 'none') return { place: { kind: 'none' }, ignored: 0 };
  if (raw === 'decks') return { place: { kind: 'decks' }, ignored: 0 };
  if (folders.some((f) => f.id === raw)) return { place: { kind: 'folder', folderId: raw }, ignored: 0 };
  return { place: MASTER, ignored: 1 };
}

/** The `in` value of a place; null for Master (no `in` in the URL). */
export function placeParam(p: PlaceSel): string | null {
  return p.kind === 'master' ? null : p.kind === 'folder' ? p.folderId : p.kind;
}

export const samePlaceSel = (a: PlaceSel, b: PlaceSel): boolean => placeParam(a) === placeParam(b);

/** A Collection place as an engine place (`none`, a folder); Master and In decks are not places. */
export function placeRefOf(p: PlaceSel): PlaceRef | null {
  return p.kind === 'none' ? { kind: 'none' } : p.kind === 'folder' ? { kind: 'folder', folderId: p.folderId } : null;
}

// ---------------------------------------------------------------- tiles per place (COPY-076, COLL-115)

/** SPEC-007 entry id → SPEC-015 copy key: `p:<printingId>` → the printing id, `u:<cardKey>` → `u`. */
export const copyKeyOf = (entryId: string): CopyKey => (entryId.startsWith('p:') ? entryId.slice(2) : 'u');
/** The SPEC-007 entry id of a copy key of a card. */
export const entryIdOf = (cardKey: CardKey, ck: CopyKey): string => (ck === 'u' ? `u:${cardKey}` : `p:${ck}`);

const rowIn = (r: CardPlaceRow, sel: PlaceSel): boolean =>
  sel.kind === 'none'
    ? r.place.kind === 'none'
    : sel.kind === 'decks'
      ? r.place.kind === 'deck'
      : sel.kind === 'folder' && r.place.kind === 'folder' && r.place.folderId === sel.folderId;

/** Copies of (card, copy key) in a place (Card Inbox, a folder, all decks); Master = owned. */
export function countIn(places: PlacesView, sel: PlaceSel, cardKey: CardKey, ck: CopyKey): number {
  const rows = places.byCard[cardKey]?.rows ?? [];
  return rows.filter((r) => r.copyKey === ck && rowIn(r, sel)).reduce((s, r) => s + r.count, 0);
}

/** COPY-076 deck band: the decks holding this printing, Decks list order (the rows already are). */
export interface DeckBand {
  readonly copies: number;
  readonly decks: readonly string[];
}

export function deckBandOf(places: PlacesView, deckNames: ReadonlyMap<string, string>, cardKey: CardKey, ck: CopyKey): DeckBand {
  let copies = 0;
  const decks: string[] = [];
  for (const r of places.byCard[cardKey]?.rows ?? []) {
    if (r.place.kind !== 'deck' || r.copyKey !== ck) continue;
    copies += r.count;
    const name = deckNames.get(r.place.deckId) ?? '';
    if (!decks.includes(name)) decks.push(name);
  }
  return { copies, decks };
}

/** "2 in Jinx Aggro" / "3 in 2 decks" (COPY-076). */
export function deckBandText(band: DeckBand): string {
  const where = band.decks.length === 1 ? band.decks[0] : `${band.decks.length} decks`;
  return `${band.copies.toLocaleString('en-US')} in ${where}`;
}

/**
 * The tiles of a place: Master = every tile as built; a folder, Card Inbox or In decks = the tiles with copies there,
 * each badge counting the copies **there** (a printing with none there has no tile). Default order is kept.
 */
export function placeTiles(view: CollectionView, places: PlacesView | null, sel: PlaceSel): CollectionTile[] {
  if (sel.kind === 'master' || !places) return view.tiles;
  const out: CollectionTile[] = [];
  for (const t of view.tiles) {
    const n = countIn(places, sel, t.cardKey, copyKeyOf(t.entryId));
    if (n > 0) out.push(n === t.count ? t : { ...t, count: n });
  }
  return out;
}

/** COLL-010 count line of the tiles shown: "84 copies of 61 cards". */
export function placeCountLine(tiles: readonly CollectionTile[]): string {
  const cards = new Set(tiles.map((t) => t.cardKey)).size;
  return countLine(
    tiles.reduce((s, t) => s + t.count, 0),
    cards,
  );
}

// ---------------------------------------------------------------- rail (COPY-075, Brief H-707 §2)

export interface RailRow {
  readonly sel: PlaceSel;
  readonly icon: IconName;
  readonly name: string;
  readonly count: number;
  /** A folder not used for decks shows the `block` glyph (COPY-075). */
  readonly notForDecks: boolean;
  readonly folder: boolean;
  /** H-833 SPEC-018 FRND-042: a folder hidden from friends shows the `visibility_off` glyph. Optional (absent = no). */
  readonly hidden?: boolean;
  /** Accessible name: "Main binder, 612 copies" (+ ", not used for decks") (+ ", hidden from friends", H-833). */
  readonly label: string;
}

const railLabel = (name: string, count: number, notForDecks: boolean, hidden = false): string =>
  `${name}, ${copiesText(count)}${notForDecks ? ', not used for decks' : ''}${hidden ? ', hidden from friends' : ''}`;

/**
 * Master collection · Card Inbox · In decks · each folder in folder order (COPY-009 (c), COPY-014). While the folders
 * can't be read (`places` null), only Master (COLL-119).
 */
export function railRows(
  masterCopies: number,
  places: PlacesView | null,
  folders: readonly Folder[] | null,
  hiddenFolders: ReadonlySet<string> = new Set(),
): RailRow[] {
  const rows: RailRow[] = [
    { sel: MASTER, icon: 'stacks', name: MASTER_NAME, count: masterCopies, notForDecks: false, folder: false, label: railLabel(MASTER_NAME, masterCopies, false) },
  ];
  if (!places || !folders) return rows;
  const inbox = places.noneCounts.copies;
  const decks = places.inDecksCounts.copies;
  rows.push(
    { sel: { kind: 'none' }, icon: 'inbox', name: CARD_INBOX, count: inbox, notForDecks: false, folder: false, label: railLabel(CARD_INBOX, inbox, false) },
    { sel: { kind: 'decks' }, icon: 'playing_cards', name: IN_DECKS, count: decks, notForDecks: false, folder: false, label: railLabel(IN_DECKS, decks, false) },
  );
  for (const f of folderOrder(folders)) {
    const n = places.folderCounts[f.id]?.copies ?? 0;
    rows.push({
      sel: { kind: 'folder', folderId: f.id },
      icon: FOLDER_ICONS[f.icon],
      name: f.name,
      count: n,
      notForDecks: !f.useForDecks,
      folder: true,
      hidden: hiddenFolders.has(f.id),
      label: railLabel(f.name, n, !f.useForDecks, hiddenFolders.has(f.id)),
    });
  }
  return rows;
}

/** The name of a place as the header, the location button and the document title show it. */
export function placeName(sel: PlaceSel, folders: readonly Folder[] | null): string {
  if (sel.kind === 'master') return MASTER_NAME;
  if (sel.kind === 'none') return CARD_INBOX;
  if (sel.kind === 'decks') return IN_DECKS;
  return folders?.find((f) => f.id === sel.folderId)?.name ?? MASTER_NAME;
}

export function placeIcon(sel: PlaceSel, folders: readonly Folder[] | null): IconName {
  if (sel.kind === 'master') return 'stacks';
  if (sel.kind === 'none') return 'inbox';
  if (sel.kind === 'decks') return 'playing_cards';
  const f = folders?.find((x) => x.id === sel.folderId);
  return f ? FOLDER_ICONS[f.icon] : 'stacks';
}

/** COPY-041 (b): "3 copies here aren't used for decks because of a tag." (a deck-allowed folder with excluded copies). */
export function folderTagLine(places: PlacesView, folder: Folder): string | null {
  const n = places.folderCounts[folder.id]?.excludedCopies ?? 0;
  if (!folder.useForDecks || n < 1) return null;
  return `${copiesText(n)} here ${n === 1 ? "isn't" : "aren't"} used for decks because of a tag.`;
}

// ---------------------------------------------------------------- card dialog (COPY-070…074, COLL-116, COLL-117)

export interface PlaceNames {
  readonly folders: readonly Folder[];
  readonly decks: readonly UserDeck[];
  /** Locked deck ids (COPY-050). */
  readonly locked: ReadonlySet<string>;
  readonly tags: StoredTags;
  /** The printing label of a copy key of a card ("OGN-012a Showcase"). */
  printingLabel(cardKey: CardKey, ck: CopyKey): string;
}

export interface WhereRow {
  readonly key: string;
  readonly place: PlaceRef;
  readonly copyKey: CopyKey;
  readonly icon: IconName;
  readonly name: string;
  /** The printing label when the card has more than one copy key in this place (COPY-070). */
  readonly printing: string | null;
  readonly count: number;
  /** `/decks/:id` for a deck row. */
  readonly deckId: string | null;
  readonly locked: boolean;
  readonly readOnly: boolean;
  /** Move is offered: not out of a locked or read-only deck (COPY-022, COPY-008). */
  readonly canMove: boolean;
  /** COPY-041 (a): "Not used for decks: tagged Collector". */
  readonly excludedLine: string | null;
}

const isReadOnly = (d: UserDeck | undefined): boolean => !!d && (d.schemaVersion as number) > 1;

/** The label of the first tag that excludes a copy key from decks (COPY-041 (a)). */
export function excludingTagLabel(tags: StoredTags, ids: readonly string[]): string {
  const t = tags.tags.find((x) => x.id === ids[0]);
  return t?.label ?? 'Exclude from decks';
}

/**
 * COPY-070 "Where your copies are": one row per (place, copy key) holding copies of this card, Card Inbox first,
 * folders in folder order, decks in Decks list order (the engine's row order). The printing label shows when the card
 * has more than one copy key in that place.
 */
export function whereRows(places: PlacesView, cardKey: CardKey, names: PlaceNames): WhereRow[] {
  const cp = places.byCard[cardKey];
  if (!cp) return [];
  const folders = new Map(names.folders.map((f) => [f.id, f] as const));
  const decks = new Map(names.decks.map((d) => [d.id, d] as const));
  const keyOf = (p: PlaceRef) => (p.kind === 'none' ? 'none' : p.kind === 'folder' ? `f:${p.folderId}` : `d:${p.deckId}`);
  const perPlace = new Map<string, number>();
  for (const r of cp.rows) perPlace.set(keyOf(r.place), (perPlace.get(keyOf(r.place)) ?? 0) + 1);
  return cp.rows.map((r): WhereRow => {
    const k = keyOf(r.place);
    const deck = r.place.kind === 'deck' ? decks.get(r.place.deckId) : undefined;
    const folder = r.place.kind === 'folder' ? folders.get(r.place.folderId) : undefined;
    const locked = r.place.kind === 'deck' && names.locked.has(r.place.deckId);
    const readOnly = isReadOnly(deck);
    return {
      key: `${k}:${r.copyKey}`,
      place: r.place,
      copyKey: r.copyKey,
      icon: r.place.kind === 'none' ? 'inbox' : folder ? FOLDER_ICONS[folder.icon] : 'playing_cards',
      name: r.place.kind === 'none' ? CARD_INBOX : (folder?.name ?? deck?.name ?? ''),
      printing: (perPlace.get(k) ?? 0) > 1 ? names.printingLabel(cardKey, r.copyKey) : null,
      count: r.count,
      deckId: r.place.kind === 'deck' ? r.place.deckId : null,
      locked,
      readOnly,
      canMove: !locked && !readOnly,
      excludedLine: r.excluded ? `Not used for decks: tagged ${excludingTagLabel(names.tags, r.excludedByTagIds)}` : null,
    };
  });
}

export interface NeedRow {
  readonly deckId: string;
  readonly deckName: string;
  readonly missing: number;
  /** Plain text (B6): "Kennen Tempo, needs 2 more". */
  readonly text: string;
}

/** COPY-074: every deck still missing the card, Decks list order (a locked deck is complete, so never listed). */
export function decksNeeding(places: PlacesView, cardKey: CardKey, decks: readonly UserDeck[]): NeedRow[] {
  const out: NeedRow[] = [];
  for (const d of deckListOrder(decks)) {
    const h = places.byDeck[d.id];
    const m = h?.cards[cardKey]?.missing ?? 0;
    if (!h || h.locked || m < 1) continue;
    out.push({ deckId: d.id, deckName: d.name, missing: m, text: `${d.name}, needs ${m} more` });
  }
  return out;
}
export const NO_DECKS_NEED = 'None of your decks need more of this card.';

/** The card dialog's place block and sections (COPY-070…074, COLL-116, COLL-117; Brief H-707 §7). */
export interface CardPlaceDetail {
  /** "In this folder: 2 copies" / "Card Inbox: 2 copies"; null in Master and In decks. */
  readonly lead: string | null;
  readonly canMove: boolean;
  /** Remove from folder (folders only) and its maximum (copies of the opened printing here). */
  readonly remove: number | null;
  /** Delete from collection: "Delete from collection" in a place, "Delete from collection…" in Master; null = not offered. */
  readonly deleteLabel: string | null;
  readonly where: WhereRow[];
  readonly needs: NeedRow[];
  /** COPY-026: the reason moves are unavailable (folders unreadable), or null. */
  readonly unavailable: string | null;
}

export const COPIES_UNREADABLE_TEXT = 'Your folders couldn’t be read, so copies can’t be moved right now.';

export function cardPlaceDetail(
  places: PlacesView,
  names: PlaceNames,
  sel: PlaceSel,
  cardKey: CardKey,
  ck: CopyKey,
): CardPlaceDetail {
  const here = sel.kind === 'none' || sel.kind === 'folder' ? countIn(places, sel, cardKey, ck) : 0;
  const lead =
    sel.kind === 'folder' ? `In this folder: ${copiesText(here)}` : sel.kind === 'none' ? `${CARD_INBOX}: ${copiesText(here)}` : null;
  const where = whereRows(places, cardKey, names);
  const sources = moveSources(places, cardKey, names);
  const deletable = where.some((r) => r.place.kind !== 'deck' && r.copyKey === ck);
  return {
    lead,
    canMove: sources.length > 0,
    remove: sel.kind === 'folder' && here > 0 ? here : null,
    deleteLabel:
      sel.kind === 'decks'
        ? null
        : sel.kind === 'master'
          ? deletable
            ? 'Delete from collection…'
            : null
          : here > 0
            ? 'Delete from collection'
            : null,
    where,
    needs: decksNeeding(places, cardKey, names.decks),
    unavailable: null,
  };
}

// ---------------------------------------------------------------- Move dialog (COPY-021, COPY-024, COPY-042)

export interface MoveSource {
  readonly place: PlaceRef;
  readonly name: string;
  /** Copies of this card there, per copy key (only keys with ≥ 1). */
  readonly byKey: ReadonlyMap<CopyKey, number>;
}

/** Places holding copies of the card that a move can leave (never a locked or read-only deck, COPY-022). */
export function moveSources(places: PlacesView, cardKey: CardKey, names: PlaceNames): MoveSource[] {
  const out = new Map<string, { place: PlaceRef; name: string; byKey: Map<CopyKey, number> }>();
  for (const r of whereRows(places, cardKey, names)) {
    if (!r.canMove) continue;
    const k = r.key.slice(0, r.key.lastIndexOf(':'));
    let s = out.get(k);
    if (!s) out.set(k, (s = { place: r.place, name: r.name, byKey: new Map() }));
    s.byKey.set(r.copyKey, (s.byKey.get(r.copyKey) ?? 0) + r.count);
  }
  return [...out.values()];
}

export interface MoveDestination {
  readonly key: string;
  readonly place: PlaceRef;
  readonly icon: IconName;
  readonly name: string;
  /** "needs 1 more" for a deck; "not used for decks" for such a folder (information only). */
  readonly note: string | null;
  /** Disabled reason, as visible text ("Here now", "Locked, complete", "Read-only", "Tagged Collector"); null = enabled. */
  readonly disabled: string | null;
  /** A deck destination's missing count (the stepper cap, COPY-021); null for Card Inbox and folders. */
  readonly cap: number | null;
}

const refKey = (p: PlaceRef) => (p.kind === 'none' ? 'none' : p.kind === 'folder' ? `f:${p.folderId}` : `d:${p.deckId}`);

/**
 * COPY-021 To list for moving copies of `cardKeys` (one card from a card dialog, several in Select mode, COPY-024):
 * Card Inbox, every folder in folder order, then the decks that need **every** card (missing ≥ 1), Decks list order,
 * "needs m more" (one card); locked decks that hold the card are listed disabled "Locked, complete" (H-742); read-only
 * decks that need it "Read-only"; when any chosen copy key is excluded, every deck "Tagged <label>" (COPY-042). The
 * From place itself is listed disabled "Here now". Decks that don't need the cards aren't listed.
 */
export function moveDestinations(
  places: PlacesView,
  names: PlaceNames,
  from: PlaceRef | null,
  picks: readonly { cardKey: CardKey; copyKey: CopyKey }[],
): MoveDestination[] {
  const here = from ? refKey(from) : null;
  const out: MoveDestination[] = [];
  const base = (place: PlaceRef, icon: IconName, name: string, note: string | null): MoveDestination => ({
    key: refKey(place),
    place,
    icon,
    name,
    note,
    disabled: refKey(place) === here ? 'Here now' : null,
    cap: null,
  });
  out.push(base({ kind: 'none' }, 'inbox', CARD_INBOX, null));
  for (const f of folderOrder(names.folders))
    out.push(base({ kind: 'folder', folderId: f.id }, FOLDER_ICONS[f.icon], f.name, f.useForDecks ? null : 'not used for decks'));
  const excluded = picks
    .map((p) => places.byCard[p.cardKey]?.rows.find((r) => r.copyKey === p.copyKey && r.excluded))
    .find((r) => !!r);
  const tagged = excluded ? `Tagged ${excludingTagLabel(names.tags, excluded.excludedByTagIds)}` : null;
  const single = picks.length === 1 || new Set(picks.map((p) => p.cardKey)).size === 1;
  for (const d of deckListOrder(names.decks)) {
    const h = places.byDeck[d.id];
    if (!h) continue;
    const missing = picks.map((p) => h.cards[p.cardKey]?.missing ?? 0);
    const holds = picks.some((p) => (h.cards[p.cardKey]?.held ?? 0) + (h.cards[p.cardKey]?.heldExcluded ?? 0) > 0);
    const needsAll = missing.every((m) => m >= 1);
    const place: PlaceRef = { kind: 'deck', deckId: d.id };
    if (names.locked.has(d.id)) {
      if (holds && single) out.push({ ...base(place, 'playing_cards', d.name, null), disabled: refKey(place) === here ? 'Here now' : 'Locked, complete' });
      continue;
    }
    if (!needsAll) continue;
    const m = Math.min(...missing);
    const note = single ? `needs ${m} more` : null;
    const row = base(place, 'playing_cards', d.name, note);
    out.push({
      ...row,
      cap: m,
      disabled: row.disabled ?? (isReadOnly(d) ? 'Read-only' : tagged),
    });
  }
  return out;
}

// ---------------------------------------------------------------- folder names (COPY-010, COPY-011, COPY-016)

export const FOLDER_TEXT = {
  newTitle: 'New folder',
  editTitle: 'Edit folder',
  create: 'Create folder',
  save: 'Save',
  switchLabel: 'Use cards in this folder for decks',
  helpOn: 'Decks can take free copies from this folder.',
  helpOff: "Decks won't use copies in this folder. Copies already in decks stay there.",
  needName: 'Give the folder a name.',
  tooLong: 'Names can be up to 40 characters.',
  limit: 'You can have up to 100 folders.',
  created: 'Folder created.',
  deleted: 'Folder deleted.',
  noFolders: 'Group your copies into binders, boxes and top loaders.',
} as const;

/** COPY-011: "You already have a folder called <name>." when the trimmed name matches another folder's, any case. */
export function duplicateWarning(name: string, folders: readonly Folder[], selfId: string | null = null): string | null {
  const n = name.trim();
  if (!n) return null;
  const lower = n.toLocaleLowerCase('en');
  // COPY-009 (e): a folder called "Card Inbox" warns too.
  const clash = lower === CARD_INBOX.toLocaleLowerCase('en') || folders.some((f) => f.id !== selfId && f.name.trim().toLocaleLowerCase('en') === lower);
  return clash ? `You already have a folder called ${n}.` : null;
}

/** COPY-010: at most 40 characters (code points); a longer paste is cut, and `cut` says so. */
export function clampFolderName(raw: string): { value: string; cut: boolean } {
  const chars = [...raw];
  return chars.length > FOLDER_NAME_MAX ? { value: chars.slice(0, FOLDER_NAME_MAX).join(''), cut: true } : { value: raw, cut: false };
}

/** COPY-015: "Delete Trade binder? Its 84 copies move to Card Inbox." / "Delete Trade binder?" when empty. */
export function deleteFolderText(name: string, copies: number): string {
  return copies > 0 ? `Delete ${name}? ${copies === 1 ? 'Its 1 copy moves' : `Its ${copies.toLocaleString('en-US')} copies move`} to Card Inbox.` : `Delete ${name}?`;
}

/** Brief H-707 §4 (default, proposed): the Use for decks switch's notice. */
export const useForDecksNotice = (name: string, on: boolean): string =>
  on ? `${name} is now used for decks.` : `${name} is no longer used for decks.`;

// ---------------------------------------------------------------- notices (COPY-023, COPY-072, COPY-073)

/** "Moved 1 copy of Ion Arc to Bulk box." */
export const movedNotice = (n: number, cardName: string, to: string): string => `Moved ${copiesText(n)} of ${cardName} to ${to}.`;
/** " Jinx Aggro is now 1 copy short." */
export const shortNotice = (deckName: string, m: number): string => ` ${deckName} is now ${copiesText(m)} short.`;
/** COPY-073 confirmation. */
export const deleteCopiesQuestion = (n: number, cardName: string): string => `Delete ${copiesText(n)} of ${cardName} from your collection?`;
export const deletedNotice = (n: number, cardName: string): string => `Deleted ${copiesText(n)} of ${cardName}.`;
/** COPY-024: the many-at-once notice. */
export const movedManyNotice = (n: number, to: string): string => `Moved ${copiesText(n)} to ${to}.`;
