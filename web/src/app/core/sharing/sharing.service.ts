import { Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';
import {
  HiddenEntry,
  SHARING_CAPS,
  SHARING_MAP,
  SharingMapName,
  SharingMaps,
  bulkHideAction,
  bulkHideNotice,
  setHidden,
} from '@shared/sharing';
import type { StoredSharing } from '../../shared/storage/records';
import { TOMBSTONE_TTL_MS, parseSharingLogKey } from '../../shared/sync/sync-log';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { AppStores } from '../storage/app-stores';
import type { BrowserStores } from '../storage/browser-stores';

export type SharingKind = 'deck' | 'folder' | 'card';

/** SPEC-018 strings (FRND-041…047; *default, proposed* in the spec). */
export const SHARING_TEXT = {
  hideAction: 'Hide from friends',
  showAction: 'Show to friends',
  hiddenTag: 'Hidden from friends',
  hidden: 'Hidden from friends.',
  shown: 'Shown to friends.',
  undo: 'Undo',
  /** FRND-047 (e). */
  tooMany: "Couldn't hide these cards: too many hidden cards.",
  unavailable: "Couldn't change who can see this. Reload the page and try again.",
  /** FRND-043: the line shown with the card dialog's Hide control. */
  cardLine: (name: string) => `Hides every printing of ${name} from friends.`,
  /** Brief H-830 §6.2 (menu item tooltip and the notice's meaning). */
  deckHelp: "Friends won't see this deck or the cards in it.",
  folderHelp: "Friends won't see this folder or the cards in it.",
} as const;

/** FRND-046: a hide or show notice stays 6 s with Undo. */
export const SHARING_UNDO_MS = 6000;

/** What Undo needs: the entries of the changed keys as they were before (undefined = visible). */
export interface SharingUndo {
  map: SharingMapName;
  before: Record<string, HiddenEntry | undefined>;
}

export type SharingResult =
  | { status: 'done'; changed: string[]; action: 'hide' | 'show'; undo: SharingUndo }
  | { status: 'too-many' }
  | { status: 'unavailable'; reason: string };

/** Only hidden entries are kept locally (FRND-040): "shown again" is a tombstone in the sync log. */
function liveOnly(maps: SharingMaps): Pick<StoredSharing, 'hiddenDecks' | 'hiddenFolders' | 'hiddenCards'> {
  const keep = (m: Record<string, HiddenEntry>) => Object.fromEntries(Object.entries(m).filter(([, e]) => e.h === true));
  return { hiddenDecks: keep(maps.hiddenDecks), hiddenFolders: keep(maps.hiddenFolders), hiddenCards: keep(maps.hiddenCards) };
}

export const emptySharing = (now: string): StoredSharing => ({
  schemaVersion: 1,
  updatedAt: now,
  hiddenDecks: {},
  hiddenFolders: {},
  hiddenCards: {},
});

/**
 * SPEC-018 FRND-040…047 in the browser (H-833): the owner's hide settings (`state/sharing`, SYNC-172). Every change is
 * one save of the record through the tracked store, so one debounced `update()` with one FieldPath per changed entry
 * (FRND-047 (d), SYNC-121); never a SYNC-126 major action (FRND-044). Hiding never touches a copy, a lock or a deck
 * (FRND-044). It works with no username and no friends (brief §6.1).
 */
@Injectable({ providedIn: 'root' })
export class Sharing {
  private readonly app = inject(AppStores);
  /** Clock seam for tests. */
  now: () => number = () => Date.now();
  /** Emits after this service wrote the hide settings. */
  readonly changed = new Subject<void>();

  /** The record (an empty one when there is none yet: nothing hidden, FRND-041), or 'unreadable'. */
  async load(stores: BrowserStores = this.app.stores): Promise<StoredSharing | 'unreadable'> {
    try {
      return (await stores.sharing.load()) ?? emptySharing(new Date(this.now()).toISOString());
    } catch {
      return 'unreadable';
    }
  }

  /** FRND-047 (b): the bulk label for a selection's distinct cardKeys. */
  bulkAction(s: SharingMaps | null, cardKeys: Iterable<string>): 'hide' | 'show' {
    return bulkHideAction(s, cardKeys);
  }

  /**
   * FRND-041 / FRND-042 / FRND-043 / FRND-047 (c): hides or shows `keys` of one kind. A hide skips what is already
   * hidden; a show writes the tombstone for what is hidden. Nothing changed = no write.
   */
  async set(kind: SharingKind, keys: Iterable<string>, hide: boolean, stores: BrowserStores = this.app.stores): Promise<SharingResult> {
    const rec = await this.load(stores);
    if (rec === 'unreadable') return { status: 'unavailable', reason: SHARING_TEXT.unavailable };
    const map = SHARING_MAP[kind];
    const now = this.now();
    const { maps, changed } = setHidden(rec, map, keys, hide, now);
    const before: Record<string, HiddenEntry | undefined> = {};
    for (const k of changed) before[k] = rec[map][k];
    const undo: SharingUndo = { map, before };
    const action = hide ? 'hide' : 'show';
    if (!changed.length) return { status: 'done', changed, action, undo };
    if (hide && (await this.overCap(stores, map, maps))) return { status: 'too-many' };
    const err = await this.save(stores, rec, maps);
    if (err) return { status: 'unavailable', reason: err };
    return { status: 'done', changed, action, undo };
  }

  /** FRND-046 / FRND-047 (f): Undo puts every changed key back to the state it had before. */
  async undo(u: SharingUndo, stores: BrowserStores = this.app.stores): Promise<boolean> {
    const rec = await this.load(stores);
    if (rec === 'unreadable') return false;
    const now = this.now();
    const next: SharingMaps = {
      hiddenDecks: { ...rec.hiddenDecks },
      hiddenFolders: { ...rec.hiddenFolders },
      hiddenCards: { ...rec.hiddenCards },
    };
    for (const [k, e] of Object.entries(u.before)) {
      if (e?.h) next[u.map][k] = { h: true, t: now };
      else delete next[u.map][k];
    }
    return (await this.save(stores, rec, next)) === null;
  }

  /**
   * FRND-045 (a), (b): a deck whose delete became final, or a deleted folder, no longer needs its entry: it becomes a
   * tombstone. Silent (no notice). Returns whether it was hidden (so a folder's Undo can hide it again).
   */
  async forget(kind: 'deck' | 'folder', id: string, stores: BrowserStores = this.app.stores): Promise<boolean> {
    const rec = await this.load(stores);
    if (rec === 'unreadable' || rec[SHARING_MAP[kind]][id]?.h !== true) return false;
    await this.set(kind, [id], false, stores);
    return true;
  }

  /** The notice text of a single hide / show (FRND-046) or of a bulk card action (FRND-047 (f)). */
  notice(r: Extract<SharingResult, { status: 'done' }>, bulk: boolean, n = r.changed.length): string {
    if (bulk) return bulkHideNotice(r.action, n);
    return r.action === 'hide' ? SHARING_TEXT.hidden : SHARING_TEXT.shown;
  }

  /**
   * FRND-047 (e) / SYNC-119: would the map pass its cap? Live entries plus the tombstones the log still keeps (expired
   * ones are dropped by the next write, so they don't count).
   */
  private async overCap(stores: BrowserStores, map: SharingMapName, maps: SharingMaps): Promise<boolean> {
    const live = Object.values(maps[map]).filter((e) => e.h).length;
    let tombs = 0;
    try {
      const log = await stores.log.load();
      const kind = map === 'hiddenDecks' ? 'd' : map === 'hiddenFolders' ? 'f' : 'c';
      const cutoff = this.now() - TOMBSTONE_TTL_MS;
      for (const [k, e] of Object.entries(log?.sharing ?? {})) {
        const p = parseSharingLogKey(k);
        if (p?.kind === kind && e.deleted && e.t >= cutoff && !(maps[map][p.key]?.h === true)) tombs++;
      }
    } catch {
      // no log: only the live entries count
    }
    return live + tombs > SHARING_CAPS[map];
  }

  private async save(stores: BrowserStores, rec: StoredSharing, maps: SharingMaps): Promise<string | null> {
    try {
      await stores.sharing.save({ ...rec, updatedAt: new Date(this.now()).toISOString(), ...liveOnly(maps) });
    } catch (e) {
      return e instanceof ReadOnlyAreaError ? e.message : SHARING_TEXT.unavailable;
    }
    this.changed.next();
    return null;
  }
}
