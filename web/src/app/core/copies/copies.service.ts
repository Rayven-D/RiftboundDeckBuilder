import { Injectable, inject } from '@angular/core';
import { Subject, debounceTime } from 'rxjs';
import { type MarkCounts, addMarks, takeMarks } from '@shared/marks';
import type { CardKey, CopyKey, DeckLock, Folder, FolderIcon, StoredCollection, StoredDeckLocks, StoredFolders, UserDeck } from '../../shared/storage/records';
import type { BrowserStores } from '../storage/browser-stores';
import { cryptoRandomInt } from '../../shared/storage/tag-id';
import { injectNotices, openAfterCommitNotice } from '../../shared/notice/notice-snack-bar';
import { noticeOptions } from '../../shared/sync/notice';
import { CardData } from '../cards/card-data';
import { AppStores } from '../storage/app-stores';
import { NONE, applyMoves, autoFill, deckPlace, excludingTags, folderOrder, folderPlace, lockedDecks, planUndo, pushMove, samePlace, takeOrder } from './copies';
import { autoFillNotice, copiesWord, fillSources } from './notices';
import { deckNeeds } from '../decks/shared-pool';
import { migrateToCopies } from './migrate';
import { repairStored } from './removal';
import type { AutoFillResult, CopyMove, PlaceRef, PlacesInput } from './types';
import type { RepairInput, RepairOutput } from '../../shared/sync/sync-engine';

/** COPY-094 (*Direction* §8 wording, proposal). */
export const MIGRATION_NOTICE = 'Decks now hold their own copies.';
export const migrationUnlockedLine = (deckName: string): string =>
  `'${deckName}' is no longer locked: it didn't have all its copies.`;
/** COPY-065 (RJ approved, H-725). */
export const REPAIR_NOTICE = 'Some copies were gone and were removed.';
export const repairUnlockedLine = (deckName: string): string => `'${deckName}' is no longer locked.`;
/** COPY-023 / COPY-035 (e). */
export const PARTIAL_UNDO_NOTICE = 'Partly undone.';
/** COPY-026 (RJ approved, H-725): moves and auto-fill while the data can't be read. */
export const COPIES_UNREADABLE = 'Your folders couldn’t be read, so copies can’t be moved right now.';
/** COPY-080 notice (v0.8, C21): "Moved 1 copy into Kennen Tempo." The places are no longer named. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const fillMovedNotice = (n: number, deckName: string, _places?: string): string =>
  `Moved ${copiesWord(n)} into ${deckName}.`;
/** The system folder's name in every notice (COPY-009, RJ H-725). */
export const CARD_INBOX = 'Card Inbox';

/**
 * COPY-065 after a pull (SYNC-019 / SYNC-035, the sync engine's `repairAfterPull` hook): the load repair on the merged
 * records. Pure (it runs inside the stores' queue); the engine saves, stamps and pushes what it returns.
 */
export function repairAfterPull(input: RepairInput, now: string = new Date().toISOString()): RepairOutput | null {
  const r = repairStored({ ...input, now });
  if (!r) return null;
  const names = new Map(input.decks.map((d) => [d.id, d.name] as const));
  return {
    ...(r.folders ? { folders: r.folders } : {}),
    decks: r.decks,
    ...(r.locks ? { locks: r.locks } : {}),
    notice: [REPAIR_NOTICE, ...r.unlockedDeckIds.map((id) => repairUnlockedLine(names.get(id) ?? ''))].join(' '),
  };
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/**
 * COPY-073: the collection with n copies of (card, copy key) removed; a card at 0 is removed. SPEC-003 IMP-083 (g),
 * SPEC-015 COPY-108 (c): unmarked copies leave first, then foil only, promo only, foil and promo.
 */
export function removeCopies(c: StoredCollection, cardKey: CardKey, ck: CopyKey, n: number, now: string): StoredCollection {
  return removeCopiesWithMarks(c, cardKey, ck, n, now).collection;
}

/** `removeCopies`, also returning the marked copies that left (for the delete's Undo). */
export function removeCopiesWithMarks(
  c: StoredCollection,
  cardKey: CardKey,
  ck: CopyKey,
  n: number,
  now: string,
): { collection: StoredCollection; taken: MarkCounts } {
  const cur = c.cards[cardKey];
  if (!cur) return { collection: c, taken: {} };
  const byPrinting = { ...cur.byPrinting };
  const assigned = Object.values(cur.byPrinting).reduce((s, x) => s + x, 0);
  const owned = ck === 'u' ? cur.quantity - assigned : (cur.byPrinting[ck] ?? 0);
  const { marks, taken } = takeMarks(cur.marks, ck, owned, n);
  if (ck !== 'u') {
    const left = (byPrinting[ck] ?? 0) - n;
    if (left > 0) byPrinting[ck] = left;
    else delete byPrinting[ck];
  }
  const quantity = Math.max(0, cur.quantity - n);
  const cards = { ...c.cards };
  if (quantity < 1) delete cards[cardKey];
  else cards[cardKey] = { quantity, byPrinting, ...(marks ? { marks } : {}) };
  return { collection: { ...c, updatedAt: now, cards }, taken };
}

/**
 * COPY-073 Undo: n copies of (card, copy key) added back. `marks` = the marked copies the delete took (IMP-083: the Undo
 * puts them back as they were); without it the copies come back unmarked.
 */
export function addCopies(c: StoredCollection, cardKey: CardKey, ck: CopyKey, n: number, now: string, marks: MarkCounts = {}): StoredCollection {
  const cur = c.cards[cardKey] ?? { quantity: 0, byPrinting: {} };
  const byPrinting = { ...cur.byPrinting };
  if (ck !== 'u') byPrinting[ck] = (byPrinting[ck] ?? 0) + n;
  const next = addMarks(cur.marks, { [ck]: marks });
  const card = { quantity: cur.quantity + n, byPrinting, ...(next ? { marks: next } : {}) };
  return { ...c, updatedAt: now, cards: { ...c.cards, [cardKey]: card } };
}

/** A folder's placements, as `deleteFolder` hands them to its Undo. */
export interface DeletedFolder {
  folder: Folder;
  placements: Record<CardKey, Record<CopyKey, number>>;
}

const EMPTY_TAGS = { schemaVersion: 3 as const, updatedAt: '', tags: [], assignments: {} };

/** An auto-fill that was written: its result (for the COPY-035 notice) and the moves its Undo reverses. */
export interface FillOutcome {
  result: AutoFillResult;
  moves: CopyMove[];
  /** COPY-035 notice text: `first` ("Deck saved.", "Restored version 3.") followed by the copy sentences. */
  text(first: string): string;
  /** The source places of the copies taken, in take order (COPY-035 `<places>`): "Card Inbox and Main binder". */
  places(): string;
}

/** Names places for notices: Card Inbox, a folder's name, a deck's name (COPY-023). */
function placeNamer(input: PlacesInput): (p: PlaceRef) => string {
  const folders = new Map(input.folders.folders.map((f) => [f.id, f.name] as const));
  const decks = new Map(input.decks.map((d) => [d.id, d.name] as const));
  return (p) => (p.kind === 'none' ? CARD_INBOX : p.kind === 'folder' ? (folders.get(p.folderId) ?? CARD_INBOX) : (decks.get(p.deckId) ?? ''));
}

/** The lock store after an import change: `unlock` dropped, `relock` put back (decks that still exist); null = unchanged. */
function nextLocks(input: PlacesInput, unlock: readonly string[], relock: readonly DeckLock[], now: string): StoredDeckLocks | null {
  if (!unlock.length && !relock.length) return null;
  const base = input.locks ?? { schemaVersion: 3 as const, updatedAt: '', locks: [] };
  const gone = new Set(unlock);
  const locks = base.locks.filter((l) => !gone.has(l.deckId));
  for (const l of relock) if (input.decks.some((d) => d.id === l.deckId) && !locks.some((x) => x.deckId === l.deckId)) locks.push(l);
  if (locks.length === base.locks.length && locks.every((l, i) => l === base.locks[i])) return null;
  return { ...base, updatedAt: now, locks };
}

function outcome(input: PlacesInput, result: AutoFillResult): FillOutcome {
  const name = placeNamer(input);
  const order = folderOrder(input.folders.folders).map((f) => f.id);
  return {
    result,
    moves: result.moves,
    text: (first) => autoFillNotice(first, result, name, order),
    places: () => fillSources(result.moves, name, order),
  };
}

/**
 * SPEC-015 in the browser (H-721): the stores side of physical copies. Reads the stores into a `PlacesInput`, runs the
 * one-time migration (COPY-090…095) and the load repair (COPY-065) whenever the stored data changes, and writes
 * auto-fill (COPY-030…036) and its Undo (COPY-035) as one user action each (COPY-034, COPY-105). Every write goes
 * through the tracked stores, so it is stamped for sync (SYNC-031). The screens that call `fill` / `undo` and show the
 * notices are H-722 / H-723.
 */
@Injectable({ providedIn: 'root' })
export class Copies {
  private readonly app = inject(AppStores);
  private readonly cardData = inject(CardData);
  private readonly notices = injectNotices();
  /** Clock seam for tests. */
  now: () => string = () => new Date().toISOString();
  /** Emits after this service changed places (a migration, a repair, a fill, an Undo). */
  readonly changed = new Subject<void>();

  private running: Promise<void> | null = null;
  private held = 0;
  private again = false;
  private watching = false;

  /** Starts settling (migration, repair) now and after every store write; called once by the app shell. */
  watch(): void {
    if (this.watching) return;
    this.watching = true;
    this.app.written.pipe(debounceTime(100)).subscribe(() => void this.settle());
    void this.settle();
  }

  /** Runs the migration or the repair once; concurrent calls coalesce into one more run. */
  settle(): Promise<void> {
    if (this.held > 0) {
      this.again = true; // runs when the held change is written (`whileHeld`)
      return this.running ?? Promise.resolve();
    }
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.settleOnce().catch(() => undefined);
      } while (this.again);
    })().finally(() => (this.running = null));
    return this.running;
  }

  /**
   * The current places input, or null when anything it needs can't be read (COPY-026: moves and auto-fill are then
   * unavailable). A missing record is an empty one.
   */
  async input(stores: BrowserStores = this.app.stores): Promise<PlacesInput | null> {
    const s = stores;
    try {
      const [collection, tags, decks, folders, locks] = await Promise.all([
        s.collection.load(),
        s.tags.load(),
        s.decks.list(),
        s.folders.load(),
        s.locks.load(),
      ]);
      const result = await this.cardData.loadCatalog().catch(() => null);
      return {
        collection: collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} },
        tags: tags ?? EMPTY_TAGS,
        folders: folders ?? { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null },
        decks: [...decks, ...[...this.deletedHolds.values()].filter((h) => !decks.some((d) => d.id === h.id))],
        locks: locks ?? { schemaVersion: 3, updatedAt: '', locks: [] },
        catalog: result?.status === 'ok' ? result.catalog : null,
        readOnlyDeckIds: this.deletedHolds.size ? new Set(this.deletedHolds.keys()) : undefined,
      };
    } catch {
      return null;
    }
  }

  /**
   * COPY-030 (e) and every Save / Restore / Fork / new deck (a)–(d): runs auto-fill for one deck (all cards, or `only`
   * one, COPY-080) and writes it as one action (COPY-034). `'unavailable'` when the data can't be read (COPY-026).
   * A locked or read-only deck gets an empty result and nothing is written (COPY-030). `major` (Save, Restore, Fork,
   * new decks, COPY-105) starts the SYNC-126 sync; Fill with free copies passes it too (*default, proposed*).
   */
  async fill(deckId: string, opts: { only?: CardKey; major?: boolean } = {}): Promise<FillOutcome | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    const result = autoFill(input, deckId, opts.only);
    if (result.moves.length) {
      await this.write(input, result.moves);
      if (opts.major) this.app.majorAction();
    }
    return outcome(input, result);
  }

  /**
   * SPEC-005 OWN-142 / SPEC-015 COPY-079 **Move here** (builder reading, *default, proposed*): moves up to the deck's
   * missing count of card `cardKey` from one place into `deckId`, copy keys in take order (COPY-033 (b)), never an
   * excluded copy (COPY-042), never out of a locked or read-only deck (COPY-022) and never into one (COPY-051). A
   * copies-only change with the normal debounce (COPY-035 (f) reading). `taken` = 0 when nothing could move.
   */
  async moveHere(deckId: string, cardKey: CardKey, from: PlaceRef): Promise<{ taken: number; moves: CopyMove[] } | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    const deck = input.decks.find((d) => d.id === deckId);
    const locked = lockedDecks(input.locks, input.decks);
    const blocked = (id: string) => locked.has(id) || !!input.readOnlyDeckIds?.has(id) || !input.decks.some((d) => d.id === id);
    if (!deck || blocked(deckId) || (from.kind === 'deck' && (from.deckId === deckId || blocked(from.deckId)))) return { taken: 0, moves: [] };
    const excluded = (ck: string) => excludingTags(input.tags, cardKey, ck).length > 0;
    const held = Object.entries(deck.copies?.[cardKey] ?? {}).reduce((t, [ck, n]) => t + (excluded(ck) ? 0 : n), 0);
    let missing = (deckNeeds(deck).get(cardKey) ?? 0) - held;
    const counts = this.countsAt(input, cardKey, from);
    const moves: CopyMove[] = [];
    let taken = 0;
    for (const ck of takeOrder(input.catalog, cardKey, Object.keys(counts))) {
      if (missing <= 0) break;
      if (excluded(ck)) continue;
      const n = Math.min(missing, counts[ck] ?? 0);
      if (n < 1) continue;
      pushMove(moves, { cardKey, copyKey: ck, count: n, from, to: deckPlace(deckId) });
      missing -= n;
      taken += n;
    }
    if (moves.length) await this.write(input, moves);
    return { taken, moves };
  }

  /** Copies of one card in one place, per copy key (Card Inbox is the remainder, COPY-003). */
  private countsAt(input: PlacesInput, cardKey: CardKey, at: PlaceRef): Record<string, number> {
    if (at.kind === 'folder') return { ...(input.folders.placements[at.folderId]?.[cardKey] ?? {}) };
    if (at.kind === 'deck') return { ...(input.decks.find((d) => d.id === at.deckId)?.copies?.[cardKey] ?? {}) };
    const owned = input.collection.cards[cardKey];
    const out: Record<string, number> = {};
    if (!owned) return out;
    const by = owned.byPrinting ?? {};
    let assigned = 0;
    for (const [ck, n] of Object.entries(by)) {
      out[ck] = n;
      assigned += n;
    }
    if (owned.quantity > assigned) out['u'] = owned.quantity - assigned;
    const minus = (rec: Record<string, number> | undefined) => {
      for (const [ck, n] of Object.entries(rec ?? {})) out[ck] = (out[ck] ?? 0) - n;
    };
    for (const p of Object.values(input.folders.placements)) minus(p[cardKey]);
    for (const d of input.decks) minus(d.copies?.[cardKey]);
    for (const ck of Object.keys(out)) if (out[ck] < 1) delete out[ck];
    return out;
  }

  // ---- H-723: the Collection page's actions (SPEC-015 COPY-010…026, 072, 073).

  /** missing(D, k) of a deck as stored (excluded copies don't count, COPY-040). */
  private missingIn(input: PlacesInput, deck: UserDeck, k: CardKey): number {
    const excluded = (ck: string) => excludingTags(input.tags, k, ck).length > 0;
    const held = Object.entries(deck.copies?.[k] ?? {}).reduce((t, [ck, n]) => t + (excluded(ck) ? 0 : n), 0);
    return Math.max(0, (deckNeeds(deck).get(k) ?? 0) - held);
  }

  /**
   * COPY-020…025 Move (card dialog, "Where your copies are", Select): each move is capped at the copies of (card, copy
   * key) in its From place (COPY-020) and, into a deck, at that deck's missing count (COPY-021, COPY-007); nothing
   * moves out of or into a locked or read-only deck (COPY-022, COPY-051) and no excluded copy goes into a deck
   * (COPY-042). Returns the moves written (their Undo is `undo`) and the decks a move left short with their missing
   * count (COPY-023 "… is now n copies short."). A copies-only change (normal debounce).
   */
  async move(
    requested: readonly CopyMove[],
  ): Promise<{ moves: CopyMove[]; short: { deckId: string; deckName: string; missing: number }[] } | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    const locked = lockedDecks(input.locks, input.decks);
    const deckOf = (id: string) => input.decks.find((d) => d.id === id);
    const blocked = (id: string) => {
      const d = deckOf(id);
      return !d || locked.has(id) || !!input.readOnlyDeckIds?.has(id) || (d.schemaVersion as number) > 1;
    };
    const folderIds = new Set(input.folders.folders.map((f) => f.id));
    const placeKey = (p: PlaceRef) => (p.kind === 'folder' ? `f:${p.folderId}` : p.kind === 'deck' ? `d:${p.deckId}` : 'none');
    const left = new Map<string, number>();
    const room = new Map<string, number>();
    const moves: CopyMove[] = [];
    for (const m of requested) {
      if (m.count < 1 || samePlace(m.from, m.to)) continue;
      if ((m.from.kind === 'deck' && blocked(m.from.deckId)) || (m.to.kind === 'deck' && blocked(m.to.deckId))) continue;
      if ((m.from.kind === 'folder' && !folderIds.has(m.from.folderId)) || (m.to.kind === 'folder' && !folderIds.has(m.to.folderId))) continue;
      if (m.to.kind === 'deck' && excludingTags(input.tags, m.cardKey, m.copyKey).length > 0) continue;
      const src = `${placeKey(m.from)}\u0000${m.cardKey}\u0000${m.copyKey}`;
      if (!left.has(src)) left.set(src, this.countsAt(input, m.cardKey, m.from)[m.copyKey] ?? 0);
      let n = Math.min(m.count, left.get(src)!);
      if (m.to.kind === 'deck') {
        const rk = `${m.to.deckId}\u0000${m.cardKey}`;
        if (!room.has(rk)) room.set(rk, this.missingIn(input, deckOf(m.to.deckId)!, m.cardKey));
        n = Math.min(n, room.get(rk)!);
        if (n > 0) room.set(rk, room.get(rk)! - n);
      }
      if (n < 1) continue;
      left.set(src, left.get(src)! - n);
      pushMove(moves, { ...m, count: n });
    }
    if (!moves.length) return { moves, short: [] };
    await this.write(input, moves);
    const after = await this.input();
    const short: { deckId: string; deckName: string; missing: number }[] = [];
    for (const m of moves) {
      if (m.from.kind !== 'deck' || !after) continue;
      const id = m.from.deckId;
      const deck = after.decks.find((d) => d.id === id);
      if (!deck || short.some((s) => s.deckId === id)) continue;
      const miss = this.missingIn(after, deck, m.cardKey);
      if (miss > 0) short.push({ deckId: id, deckName: deck.name, missing: miss });
    }
    return { moves, short };
  }

  /** The folders record to change (an empty one before the first folder, COPY-100). Throws when unreadable (COPY-026). */
  private async foldersRecord(): Promise<StoredFolders> {
    const f = await this.app.stores.folders.load();
    return f ?? { schemaVersion: 1, updatedAt: this.now(), folders: [], placements: {}, copiesMigratedAt: null };
  }

  /** COPY-010, COPY-016: a new, empty folder at the end of folder order; null at the 100-folder limit. */
  async createFolder(name: string, icon: FolderIcon, useForDecks: boolean): Promise<Folder | null> {
    const rec = await this.foldersRecord();
    if (rec.folders.length >= 100) return null;
    const now = this.now();
    const taken = new Set(rec.folders.map((f) => f.id));
    let id: string;
    do id = 'f_' + Array.from({ length: 6 }, () => BASE62[cryptoRandomInt(62)]).join('');
    while (taken.has(id));
    const folder: Folder = { id, name: name.trim(), icon, useForDecks, createdAt: now, updatedAt: now };
    await this.app.stores.folders.save({ ...rec, updatedAt: now, folders: [...rec.folders, folder] });
    this.changed.next();
    return folder;
  }

  /** COPY-013: rename, change icon, Use for decks. Moves nothing. */
  async updateFolder(id: string, patch: Partial<Pick<Folder, 'name' | 'icon' | 'useForDecks'>>): Promise<Folder | null> {
    const rec = await this.foldersRecord();
    const cur = rec.folders.find((f) => f.id === id);
    if (!cur) return null;
    const now = this.now();
    const next: Folder = { ...cur, ...patch, name: (patch.name ?? cur.name).trim(), updatedAt: now };
    await this.app.stores.folders.save({ ...rec, updatedAt: now, folders: rec.folders.map((f) => (f.id === id ? next : f)) });
    this.changed.next();
    return next;
  }

  /** COPY-015: removes the folder; its copies go to Card Inbox (the remainder). Returns what Undo needs. */
  async deleteFolder(id: string): Promise<DeletedFolder | null> {
    const rec = await this.foldersRecord();
    const folder = rec.folders.find((f) => f.id === id);
    if (!folder) return null;
    const placements = rec.placements[id] ?? {};
    const rest = { ...rec.placements };
    delete rest[id];
    await this.app.stores.folders.save({ ...rec, updatedAt: this.now(), folders: rec.folders.filter((f) => f.id !== id), placements: rest });
    this.changed.next();
    return { folder, placements };
  }

  /**
   * COPY-015 Undo: the folder comes back (same id, name, icon, switch, `createdAt`) with the copies that are **still in
   * Card Inbox**, per copy key, up to what it held. `partial` when some had moved elsewhere meanwhile.
   */
  async restoreFolder(snap: DeletedFolder): Promise<{ partial: boolean } | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    if (input.folders.folders.some((f) => f.id === snap.folder.id)) return { partial: false };
    const now = this.now();
    const back: Record<CardKey, Record<CopyKey, number>> = {};
    let partial = false;
    for (const [k, byKey] of Object.entries(snap.placements)) {
      const inbox = this.countsAt(input, k, NONE);
      for (const [ck, n] of Object.entries(byKey)) {
        const m = Math.min(n, inbox[ck] ?? 0);
        if (m < n) partial = true;
        if (m > 0) (back[k] ??= {})[ck] = m;
      }
    }
    const placements = { ...input.folders.placements };
    if (Object.keys(back).length) placements[snap.folder.id] = back;
    await this.app.stores.folders.save({ ...input.folders, updatedAt: now, folders: [...input.folders.folders, snap.folder], placements });
    this.changed.next();
    return { partial };
  }

  /**
   * COPY-073 Delete from collection: n copies of (card, copy key) leave the collection (`byPrinting[ck]` and `quantity`,
   * or `quantity` for `u`; a card at 0 is removed) and leave `from` (Card Inbox or a folder, never a deck: COPY-066).
   * One action: the folder first, then the collection; a failed collection write puts the folder back.
   */
  async deleteFromCollection(
    cardKey: CardKey,
    ck: CopyKey,
    n: number,
    from: PlaceRef,
  ): Promise<{ count: number; marks: MarkCounts } | 'unavailable'> {
    const r = await this.deleteManyFromCollection([{ cardKey, ck, n }], from);
    return r === 'unavailable' ? r : { count: r.count, marks: r.removed[0]?.marks ?? {} };
  }

  /**
   * COPY-073 for one printing, and COPY-024 (b) / COLL-118 (i) (H-833) for many: every listed (card, copy key) loses up
   * to `n` copies in `from` (Card Inbox or a folder, never a deck: COPY-066). All of it is **one write set** (COPY-105):
   * the folder first, then the collection; a failed collection write puts the folder back, so nothing changed.
   */
  async deleteManyFromCollection(
    items: readonly { cardKey: CardKey; ck: CopyKey; n: number }[],
    from: PlaceRef,
  ): Promise<{ count: number; removed: { cardKey: CardKey; ck: CopyKey; count: number; marks: MarkCounts }[] } | 'unavailable'> {
    if (from.kind === 'deck') return { count: 0, removed: [] };
    const input = await this.input();
    if (!input) return 'unavailable';
    const now = this.now();
    let collection = input.collection;
    const removed: { cardKey: CardKey; ck: CopyKey; count: number; marks: MarkCounts }[] = [];
    for (const it of items) {
      const count = Math.min(it.n, this.countsAt(input, it.cardKey, from)[it.ck] ?? 0);
      if (count < 1) continue;
      const r = removeCopiesWithMarks(collection, it.cardKey, it.ck, count, now);
      collection = r.collection;
      removed.push({ cardKey: it.cardKey, ck: it.ck, count, marks: r.taken });
    }
    const total = removed.reduce((t, r) => t + r.count, 0);
    if (total < 1) return { count: 0, removed: [] };
    const s = this.app.stores;
    if (from.kind === 'folder') {
      const moves = removed.map((r) => ({ cardKey: r.cardKey, copyKey: r.ck, count: r.count, from, to: NONE }));
      const applied = applyMoves({ folders: input.folders, decks: [] }, moves, now);
      if (applied.folders) await s.folders.save(applied.folders);
      try {
        await s.collection.save(collection);
      } catch (e) {
        await s.folders.save(input.folders).catch(() => undefined);
        throw e;
      }
    } else {
      await s.collection.save(collection);
    }
    this.changed.next();
    return { count: total, removed };
  }

  /**
   * RJ 2026-12-10 (Select mode's Remove from collection in every place): each listed (card, copy key, place) loses up to
   * `count` copies, which leave the collection too. Unlike COPY-066 a deck may be a source; a locked or read-only deck
   * keeps its copies (COPY-022, COPY-051). One write set: the decks and folders first, then the collection; a failed
   * collection write puts the places back.
   */
  async deleteAcross(
    requested: readonly CopyMove[],
  ): Promise<{ count: number; removed: { cardKey: CardKey; ck: CopyKey; count: number }[] } | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    const locked = lockedDecks(input.locks, input.decks);
    const folderIds = new Set(input.folders.folders.map((f) => f.id));
    const usable = (p: PlaceRef) => {
      if (p.kind === 'folder') return folderIds.has(p.folderId);
      if (p.kind !== 'deck') return true;
      const d = input.decks.find((x) => x.id === p.deckId);
      return !!d && !locked.has(d.id) && !input.readOnlyDeckIds?.has(d.id) && (d.schemaVersion as number) <= 1;
    };
    const placeKey = (p: PlaceRef) => (p.kind === 'folder' ? `f:${p.folderId}` : p.kind === 'deck' ? `d:${p.deckId}` : 'none');
    const left = new Map<string, number>();
    const now = this.now();
    let collection = input.collection;
    const moves: CopyMove[] = [];
    const removed: { cardKey: CardKey; ck: CopyKey; count: number }[] = [];
    for (const m of requested) {
      if (m.count < 1 || !usable(m.from)) continue;
      const src = `${placeKey(m.from)}\u0000${m.cardKey}\u0000${m.copyKey}`;
      if (!left.has(src)) left.set(src, this.countsAt(input, m.cardKey, m.from)[m.copyKey] ?? 0);
      const n = Math.min(m.count, left.get(src)!);
      if (n < 1) continue;
      left.set(src, left.get(src)! - n);
      collection = removeCopies(collection, m.cardKey, m.copyKey, n, now);
      if (m.from.kind !== 'none') pushMove(moves, { cardKey: m.cardKey, copyKey: m.copyKey, count: n, from: m.from, to: NONE });
      const r = removed.find((x) => x.cardKey === m.cardKey && x.ck === m.copyKey);
      if (r) r.count += n;
      else removed.push({ cardKey: m.cardKey, ck: m.copyKey, count: n });
    }
    const total = removed.reduce((t, r) => t + r.count, 0);
    if (total < 1) return { count: 0, removed: [] };
    const s = this.app.stores;
    if (moves.length) {
      const applied = applyMoves({ folders: input.folders, decks: input.decks }, moves, now);
      const before = new Map(input.decks.map((d) => [d.id, d] as const));
      const done: UserDeck[] = [];
      const putBack = async () => {
        for (const d of done) await s.decks.update(before.get(d.id)!, d.updatedAt).catch(() => undefined);
        if (applied.folders) await s.folders.save(input.folders).catch(() => undefined);
      };
      try {
        for (const d of applied.decks) {
          if ((await s.decks.update(d, d.updatedAt)) === 'conflict') throw new Error('conflict');
          done.push(d);
        }
        if (applied.folders) await s.folders.save(applied.folders);
        await s.collection.save(collection);
      } catch (e) {
        await putBack();
        throw e;
      }
    } else {
      await s.collection.save(collection);
    }
    this.changed.next();
    return { count: total, removed };
  }

  /**
   * COPY-073 Undo: the copies come back to the collection and to the folder they left (when it still exists), with the
   * foil and promo marks the delete took (`marks`, IMP-083).
   */
  async undoDelete(cardKey: CardKey, ck: CopyKey, count: number, from: PlaceRef, marks: MarkCounts = {}): Promise<void> {
    const input = await this.input();
    if (!input) throw new Error('unavailable');
    const now = this.now();
    const s = this.app.stores;
    await s.collection.save(addCopies(input.collection, cardKey, ck, count, now, marks));
    if (from.kind === 'folder' && input.folders.folders.some((f) => f.id === from.folderId)) {
      const applied = applyMoves({ folders: input.folders, decks: [] }, [{ cardKey, copyKey: ck, count, from: NONE, to: folderPlace(from.folderId) }], now);
      if (applied.folders) await s.folders.save(applied.folders);
    }
    this.changed.next();
  }

  // ---- COPY-055: a deleted deck keeps its copies until its 10 s Undo window ends.
  private readonly deletedHolds = new Map<string, UserDeck>();
  /** While a deleted deck's Undo window is open its copies are not free (auto-fill and Move here never take them). */
  holdDeleted(deck: UserDeck): void {
    this.deletedHolds.set(deck.id, deck);
  }
  /** The window ended (or Undo restored the deck): its copies are Card Inbox's (or the restored deck's) again. */
  releaseDeleted(deckId: string): void {
    if (this.deletedHolds.delete(deckId)) this.changed.next();
  }

  /**
   * COPY-035 Undo (and COPY-023): puts the copies back where they came from, as far as they still can be; never runs
   * auto-fill. A copies-only change with the normal debounce, not a major action (COPY-035 (f)).
   */
  async undo(moves: readonly CopyMove[]): Promise<{ partial: boolean } | 'unavailable'> {
    const input = await this.input();
    if (!input) return 'unavailable';
    const plan = planUndo(input, moves);
    if (plan.moves.length) await this.write(input, plan.moves);
    return { partial: plan.partial };
  }

  /**
   * SPEC-003 IMP-050a / IMP-050b, SPEC-015 COPY-061…064, COPY-105: an import commit or its Undo writes the collection,
   * the placements and any lock changes as **one change**: the decks, the folders record and the locks first, then
   * `saveCollection`; when any write fails, what was already written is put back and the error is rethrown. The
   * migration and the repair (COPY-065) are held back meanwhile, so they never see the change half written.
   * `unlock`: decks that lose their lock (COPY-056); `relock`: locks an Undo puts back (COPY-064).
   */
  async writeWithCollection(
    stores: BrowserStores,
    input: PlacesInput,
    change: { moves: readonly CopyMove[]; unlock?: readonly string[]; relock?: readonly DeckLock[] },
    saveCollection: () => Promise<void>,
  ): Promise<void> {
    await this.whileHeld(async () => {
      const now = this.now();
      const applied = applyMoves({ folders: input.folders, decks: input.decks }, change.moves, now);
      const before = new Map(input.decks.map((d) => [d.id, d] as const));
      const done: UserDeck[] = [];
      let foldersSaved = false;
      let locksSaved = false;
      const locks = nextLocks(input, change.unlock ?? [], change.relock ?? [], now);
      try {
        for (const d of applied.decks) {
          if ((await stores.decks.update(d, d.updatedAt)) === 'conflict') throw new Error('conflict');
          done.push(d);
        }
        if (applied.folders) {
          await stores.folders.save(applied.folders);
          foldersSaved = true;
        }
        if (locks) {
          await stores.locks.save(locks);
          locksSaved = true;
        }
        await saveCollection();
      } catch (e) {
        for (const d of done) await stores.decks.update(before.get(d.id)!, d.updatedAt).catch(() => undefined);
        if (foldersSaved) await stores.folders.save(input.folders).catch(() => undefined);
        if (locksSaved && input.locks) await stores.locks.save(input.locks).catch(() => undefined);
        throw e;
      }
    });
    this.changed.next();
  }

  /** Runs `fn` with the migration and the repair held back; they run once after it if a write asked for them. */
  async whileHeld<T>(fn: () => Promise<T>): Promise<T> {
    if (this.running) await this.running;
    this.held++;
    try {
      return await fn();
    } finally {
      this.held--;
      if (this.held === 0 && this.again) {
        this.again = false;
        void this.settle();
      }
    }
  }

  /**
   * Writes moves as one user action (COPY-034, COPY-105): the decks, then the folders record; when a later write
   * fails, the decks already written are put back and the error is rethrown (nothing changed).
   */
  private async write(input: PlacesInput, moves: readonly CopyMove[]): Promise<void> {
    const s = this.app.stores;
    const applied = applyMoves({ folders: input.folders, decks: input.decks }, moves, this.now());
    const before = new Map(input.decks.map((d) => [d.id, d] as const));
    const done: UserDeck[] = [];
    try {
      for (const d of applied.decks) {
        if ((await s.decks.update(d, d.updatedAt)) === 'conflict') throw new Error('conflict');
        done.push(d);
      }
      if (applied.folders) await s.folders.save(applied.folders);
    } catch (e) {
      for (const d of done) await s.decks.update(before.get(d.id)!, d.updatedAt).catch(() => undefined);
      throw e;
    }
    this.changed.next();
  }

  private async settleOnce(): Promise<void> {
    const s = this.app.stores;
    let folders: StoredFolders | null;
    let decks: UserDeck[];
    let locks: StoredDeckLocks | null;
    let rawLocks: unknown;
    let collection;
    let tags;
    try {
      // COPY-095: unreadable or newer data stops the migration and the repair; nothing is written.
      [collection, tags, decks, folders, locks, rawLocks] = await Promise.all([
        s.collection.load(),
        s.tags.load(),
        s.decks.list(),
        s.folders.load(),
        s.locks.load(),
        s.raw.locks.loadRaw(),
      ]);
    } catch {
      return;
    }
    if (!folders?.copiesMigratedAt) {
      if (!collection && decks.length === 0) return; // nothing to migrate yet
      // A signed-in device migrates only after it has pulled once, so a migration another device already wrote
      // (`copiesMigratedAt` in the cloud) is seen first (COPY-090).
      const log = await s.log.load().catch(() => null);
      if (log?.uid && log.lastSyncAt === null) return;
      const catalog = await this.cardData.loadCatalog().catch(() => null);
      const now = this.now();
      const m = migrateToCopies({
        collection: collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} },
        tags: tags ?? EMPTY_TAGS,
        decks,
        catalog: catalog?.status === 'ok' ? catalog.catalog : null,
        locksV2: rawLocks,
        now,
      });
      for (const d of m.decks) await s.decks.update(d, d.updatedAt);
      await s.locks.save(m.locks);
      await s.folders.save(folders ? { ...folders, updatedAt: now, copiesMigratedAt: now } : m.folders);
      this.app.majorAction(); // SYNC-126 (a) 10
      const names = new Map(decks.map((d) => [d.id, d.name] as const));
      // COPY-094 (v0.8): no notice at all when the account has no decks.
      if (decks.length > 0)
        this.notify([MIGRATION_NOTICE, ...m.unlockedDeckIds.map((id) => migrationUnlockedLine(names.get(id) ?? ''))]);
      this.changed.next();
      return;
    }
    const r = repairStored({ collection, folders, decks, locks, now: this.now() });
    if (!r) return;
    for (const d of r.decks) await s.decks.update(d, d.updatedAt);
    if (r.folders) await s.folders.save(r.folders);
    if (r.locks) await s.locks.save(r.locks);
    const names = new Map(decks.map((d) => [d.id, d.name] as const));
    this.notify([REPAIR_NOTICE, ...r.unlockedDeckIds.map((id) => repairUnlockedLine(names.get(id) ?? ''))]);
    this.changed.next();
  }

  private notify(lines: string[]): void {
    // COPY-094: after the notice with Undo of the add that triggered it, not in its place.
    openAfterCommitNotice(this.notices, () => this.notices.open(lines.join(' '), undefined, noticeOptions('info')));
  }
}
