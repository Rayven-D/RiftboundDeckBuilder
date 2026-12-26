import { Injectable, inject } from '@angular/core';
import { Subject, debounceTime } from 'rxjs';
import { MARK_KINDS, PLACE_MARK_ORDER, type CopyMarks, type MarkCounts, type PlaceMark, addMarks, clampMarks, cleanMarks, copyPlaceMarks, markedCount, takeMarks } from '@shared/marks';
import type { CardKey, CopyKey, DeckLock, Folder, FolderIcon, StoredCollection, StoredDeckLocks, StoredFolders, UserDeck } from '../../shared/storage/records';
import type { BrowserStores } from '../storage/browser-stores';
import { cryptoRandomInt } from '../../shared/storage/tag-id';
import { injectNotices, openAfterCommitNotice } from '../../shared/notice/notice-snack-bar';
import { noticeOptions } from '../../shared/sync/notice';
import { CardData, type CatalogResult } from '../cards/card-data';
import { AppStores } from '../storage/app-stores';
import { CopiesLedger, NONE, applyMoves, autoFill, deckPlace, excludingTags, folderOrder, folderPlace, lockedDecks, planUndo, pushMove, samePlace, takeOrder } from './copies';
import { placeMarksStored } from './place-marks';
import { type MarkCount, type MarkName, type MarkScope, markCount, planSetMark } from './set-mark';
import { autoFillNotice, copiesWord, fillSources } from './notices';
import { deckNeeds } from '../decks/shared-pool';
import { migrateToCopies } from './migrate';
import { repairStored } from './removal';
import type { AutoFillResult, CopyMove, PlaceRef, PlacesInput } from './types';
import type { RepairInput, RepairOutput } from '../../shared/sync/sync-engine';
import { cleanCollection, cleanDeck, cleanFolders } from '../../shared/sync/relabel';
import { ChangedMeanwhileError, type SerialQueue } from '../../shared/sync/tracked-stores';
import { isTestDeck } from '../../shared/collection/test-data';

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
  // SPEC-015 COPY-109 (b) (H-1521, H-1559): after a pull and after COPY-065, the places' marks are brought in line; silent,
  // and apart from the repair's own changes, because a relabel is not a user change (SYNC-189).
  const relabels = settleMarks(input.collection, r?.folders ?? input.folders, mergeDecks(input.decks, r?.decks ?? []));
  if (!r && !relabels) return null;
  const names = new Map(input.decks.map((d) => [d.id, d.name] as const));
  return {
    ...(r?.folders ? { folders: r.folders } : {}),
    ...(r?.decks.length ? { decks: r.decks } : {}),
    ...(relabels ? { relabels } : {}),
    ...(r?.locks ? { locks: r.locks } : {}),
    ...(r ? { notice: [REPAIR_NOTICE, ...r.unlockedDeckIds.map((id) => repairUnlockedLine(names.get(id) ?? ''))].join(' ') } : {}),
  };
}

/** `base` with every deck of `changed` put in its place (by id); decks only in `changed` are added. */
function mergeDecks(base: readonly UserDeck[], changed: readonly UserDeck[]): UserDeck[] {
  const byId = new Map(changed.map((d) => [d.id, d] as const));
  const out = base.map((d) => byId.get(d.id) ?? d);
  for (const d of changed) if (!base.some((x) => x.id === d.id)) out.push(d);
  return out;
}

/** COPY-109 on stored records: the folders record and the decks whose marks it relabels, or null when none. */
function settleMarks(collection: StoredCollection | null, folders: StoredFolders | null, decks: readonly UserDeck[]) {
  const r = placeMarksStored({ collection, folders, decks });
  return r && (r.folders || r.decks.length) ? r : null;
}

/** Copies of one kind, per mark kind (`n` = unmarked): what a delete or a trade takes from one place (COPY-108 (e)). */
export type KindCounts = Partial<Record<PlaceMark, number>>;

/** The marked part of kind counts, as the collection's `MarkCounts`. */
const markedOf = (k: KindCounts): MarkCounts => {
  const out: MarkCounts = {};
  for (const x of MARK_KINDS) if ((k[x] ?? 0) > 0) out[x] = k[x];
  return out;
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
  /** COPY-108 (e) (H-1521): the marked copies the change takes (from the place it acts on); absent = unmarked first. */
  takenMarks?: MarkCounts,
): { collection: StoredCollection; taken: MarkCounts } {
  const cur = c.cards[cardKey];
  if (!cur) return { collection: c, taken: {} };
  const byPrinting = { ...cur.byPrinting };
  const assigned = Object.values(cur.byPrinting).reduce((s, x) => s + x, 0);
  const owned = ck === 'u' ? cur.quantity - assigned : (cur.byPrinting[ck] ?? 0);
  const { marks, taken } = takenMarks ? lowerMarks(cur.marks, ck, owned, n, takenMarks) : takeMarks(cur.marks, ck, owned, n);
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

/** The collection's marks of copy key ck lowered by exactly `taken` (each kind floored at 0); a key left with no copy goes. */
function lowerMarks(marks: CopyMarks | undefined, ck: CopyKey, owned: number, n: number, taken: MarkCounts): { marks: CopyMarks | undefined; taken: MarkCounts } {
  const cur: MarkCounts = { ...(marks?.[ck] ?? {}) };
  const out: MarkCounts = {};
  for (const x of MARK_KINDS) {
    const t = Math.min(taken[x] ?? 0, cur[x] ?? 0);
    if (t < 1) continue;
    cur[x] = (cur[x] ?? 0) - t;
    out[x] = t;
  }
  const next: CopyMarks = { ...(marks ?? {}), [ck]: cur };
  if (owned - n <= 0) delete next[ck];
  // IMP-083 (b): the marks stay within the copies left (data a migration hasn't placed yet may hold more).
  const left = clampMarks(next, new Map([[ck, Math.max(0, owned - n)]]));
  const rest = cleanMarks(Object.fromEntries(Object.entries(next).filter(([k]) => k !== ck)));
  return { marks: cleanMarks({ ...(rest ?? {}), ...(left ?? {}) }), taken: out };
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
  /** COPY-108 (c) (H-1521): the folder's marked copies; its Undo puts back the same kinds. */
  marks?: Record<CardKey, CopyMarks>;
}

const EMPTY_TAGS = { schemaVersion: 3 as const, updatedAt: '', tags: [], assignments: {} };

/** An auto-fill that was written: its result (for the COPY-035 notice) and the moves its Undo reverses. */
export interface FillOutcome {
  result: AutoFillResult;
  moves: CopyMove[];
  /** COPY-035 notice text: `first` ("Deck saved.", "Restored version 3.") followed by the copy sentences. */
  text(first: string, withCopiesWord?: boolean): string;
  /** The source places of the copies taken, in take order (COPY-035 `<places>`): "Card Inbox and Main binder". */
  places(): string;
}

/** What the places are read from: the stores, or the raw ones inside a job of their queue. */
type PlacesStores = { [K in 'collection' | 'tags' | 'folders' | 'locks']: Pick<BrowserStores[K], 'load'> } & { decks: Pick<BrowserStores['decks'], 'list'> };

/**
 * The stored records of `i` as one text, marks that can't be true left out (the raw stores still have them); the test
 * decks don't count (a Replace import leaves them out of its input).
 */
function storedKey(i: Omit<PlacesInput, 'catalog'>): string {
  const decks = i.decks.filter((d) => !isTestDeck(d)).map(cleanDeck).sort((a, b) => (a.id < b.id ? -1 : 1));
  return JSON.stringify([cleanCollection(i.collection), i.tags, cleanFolders(i.folders), i.locks, decks]);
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
    text: (first, withCopiesWord) => autoFillNotice(first, result, withCopiesWord),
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
    try {
      // The card data first: it can take a while, and what is read here is saved again.
      const result = await this.cardData.loadCatalog().catch(() => null);
      return { ...(await this.stored(stores)), catalog: result?.status === 'ok' ? result.catalog : null };
    } catch {
      return null;
    }
  }

  /** The records of `input` as stored now, without waiting for the card data. Throws when one can't be read. */
  async stored(s: PlacesStores): Promise<Omit<PlacesInput, 'catalog'>> {
    const [collection, tags, decks, folders, locks] = await Promise.all([
      s.collection.load(),
      s.tags.load(),
      s.decks.list(),
      s.folders.load(),
      s.locks.load(),
    ]);
    return {
      collection: collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards: {} },
      tags: tags ?? EMPTY_TAGS,
      folders: folders ?? { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null },
      decks: [...decks, ...[...this.deletedHolds.values()].filter((h) => !decks.some((d) => d.id === h.id))],
      locks: locks ?? { schemaVersion: 3, updatedAt: '', locks: [] },
      readOnlyDeckIds: this.deletedHolds.size ? new Set(this.deletedHolds.keys()) : undefined,
    };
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
    const excluded = (ck: string) => excludingTags(input, cardKey, ck).length > 0;
    const held = Object.entries(deck.copies?.[cardKey] ?? {}).reduce((t, [ck, n]) => t + (excluded(ck) ? 0 : n), 0);
    let missing = (deckNeeds(deck).get(cardKey) ?? 0) - held;
    const counts = this.countsAt(input, cardKey, from);
    const L = new CopiesLedger(input.collection, input.folders, input.decks);
    const moves: CopyMove[] = [];
    let taken = 0;
    for (const ck of takeOrder(input.catalog, cardKey, Object.keys(counts))) {
      if (excluded(ck)) continue;
      // COPY-108 (d): unmarked copies first, then f, p, fp.
      for (const x of PLACE_MARK_ORDER) {
        if (missing <= 0) break;
        const n = Math.min(missing, L.kindAt(from, cardKey, ck, x));
        if (n < 1) continue;
        for (const mv of L.move({ cardKey, copyKey: ck, mark: x, count: n, from, to: deckPlace(deckId) })) pushMove(moves, mv);
        missing -= n;
        taken += n;
      }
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
    const excluded = (ck: string) => excludingTags(input, k, ck).length > 0;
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
    const L = new CopiesLedger(input.collection, input.folders, input.decks);
    const room = new Map<string, number>();
    const moves: CopyMove[] = [];
    for (const m of requested) {
      if (m.count < 1 || samePlace(m.from, m.to)) continue;
      if ((m.from.kind === 'deck' && blocked(m.from.deckId)) || (m.to.kind === 'deck' && blocked(m.to.deckId))) continue;
      if ((m.from.kind === 'folder' && !folderIds.has(m.from.folderId)) || (m.to.kind === 'folder' && !folderIds.has(m.to.folderId))) continue;
      if (m.to.kind === 'deck' && excludingTags(input, m.cardKey, m.copyKey).length > 0) continue;
      // COPY-108 (c): a move of one mark kind is capped at that kind's copies in From.
      let n = Math.min(m.count, m.mark ? L.kindAt(m.from, m.cardKey, m.copyKey, m.mark) : L.placed(m.from, m.cardKey, m.copyKey));
      if (m.to.kind === 'deck') {
        const rk = `${m.to.deckId}\u0000${m.cardKey}`;
        if (!room.has(rk)) room.set(rk, this.missingIn(input, deckOf(m.to.deckId)!, m.cardKey));
        n = Math.min(n, room.get(rk)!);
        if (n > 0) room.set(rk, room.get(rk)! - n);
      }
      if (n < 1) continue;
      for (const r of L.move({ ...m, count: n })) pushMove(moves, r);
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

  /**
   * SPEC-003 0.40 IMP-083 (m) (H-1641, H-1765): sets how many copies of (card, copy key) in `scope` carry `mark` to `n`
   * by relabelling copies (`planSetMark`; `match` = those with the other mark on change first), one write set (COPY-105)
   * through the stores' own saves: a **user change**, so the changed collection, folders record and decks get new change
   * times (IMP-083 (m3), unlike COPY-109's silent repair). No notice (m4). `'unavailable'` when the data can't be read
   * (COPY-026); `'refused'` outside 0…maximum. A write that fails puts back what it had written and rethrows.
   */
  async setMark(cardKey: CardKey, ck: CopyKey, scope: MarkScope, mark: MarkName, n: number, match: boolean): Promise<MarkCount | 'unavailable' | 'refused'> {
    let written = false as boolean;
    // Read inside: `whileHeld` can wait for a migration or repair, which writes the same records.
    const count = await this.whileHeld<MarkCount | 'unavailable' | 'refused'>(async () => {
      const input = await this.input();
      if (!input) return 'unavailable';
      const plan = planSetMark(input, cardKey, ck, scope, mark, n, match, this.now());
      if (plan === 'refused') return plan;
      if (!plan) return markCount(input, cardKey, ck, scope, mark);
      const s = this.app.stores;
      const before = new Map(input.decks.map((d) => [d.id, d] as const));
      const done: UserDeck[] = [];
      let foldersSaved = false;
      try {
        for (const d of plan.decks) {
          if ((await s.decks.update(d, d.updatedAt)) === 'conflict') throw new Error('conflict');
          done.push(d);
        }
        if (plan.folders) {
          await s.folders.save(plan.folders);
          foldersSaved = true;
        }
        await s.collection.save(plan.collection);
      } catch (e) {
        for (const d of done) await s.decks.update(before.get(d.id)!, d.updatedAt).catch(() => undefined);
        if (foldersSaved) await s.folders.save(input.folders).catch(() => undefined);
        throw e;
      }
      written = true;
      return { count: plan.after, max: plan.max };
    });
    if (written) this.changed.next();
    return count;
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
    const marks = copyPlaceMarks(rec.placementMarks?.[id]);
    const rest = { ...rec.placements };
    delete rest[id];
    // COPY-108 (c): the folder's copies go to Card Inbox with their kinds (its marks leave the record with it).
    const { placementMarks: pm, ...base } = rec;
    const restMarks = { ...(pm ?? {}) };
    delete restMarks[id];
    await this.app.stores.folders.save({
      ...base,
      updatedAt: this.now(),
      folders: rec.folders.filter((f) => f.id !== id),
      placements: rest,
      ...(Object.keys(restMarks).length ? { placementMarks: restMarks } : {}),
    });
    this.changed.next();
    return { folder, placements, ...(marks ? { marks } : {}) };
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
    // COPY-015 / COPY-108 (c): each kind comes back as far as Card Inbox still holds copies of that kind.
    const L = new CopiesLedger(input.collection, input.folders, input.decks);
    const restored = { ...input.folders, folders: [...input.folders.folders, snap.folder] };
    const moves: CopyMove[] = [];
    let partial = false;
    for (const [k, byKey] of Object.entries(snap.placements)) {
      for (const [ck, n] of Object.entries(byKey)) {
        const marked = snap.marks?.[k]?.[ck] ?? {};
        const want: KindCounts = { n: Math.max(0, n - markedCount(marked)), ...marked };
        for (const x of PLACE_MARK_ORDER) {
          const w = want[x] ?? 0;
          if (w < 1) continue;
          const m = Math.min(w, L.kindAt(NONE, k, ck, x));
          if (m < w) partial = true;
          if (m > 0) pushMove(moves, { cardKey: k, copyKey: ck, mark: x, count: m, from: NONE, to: folderPlace(snap.folder.id) });
        }
      }
    }
    const applied = applyMoves({ folders: restored, decks: [], collection: input.collection }, moves, now);
    await this.app.stores.folders.save(applied.folders ?? { ...restored, updatedAt: now });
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
    /** IMP-083 (g2) / COPY-108 (e) (H-1521): started on a mark tile, only copies of that kind; absent = unmarked first. */
    mark?: PlaceMark,
  ): Promise<{ count: number; marks: MarkCounts } | 'unavailable'> {
    const r = await this.deleteManyFromCollection([{ cardKey, ck, n, mark }], from);
    return r === 'unavailable' ? r : { count: r.count, marks: r.removed[0]?.marks ?? {} };
  }

  /**
   * COPY-073 for one printing, and COPY-024 (b) / COLL-118 (i) (H-833) for many: every listed (card, copy key) loses up
   * to `n` copies in `from` (Card Inbox or a folder, never a deck: COPY-066). All of it is **one write set** (COPY-105):
   * the folder first, then the collection; a failed collection write puts the folder back, so nothing changed.
   */
  async deleteManyFromCollection(
    items: readonly { cardKey: CardKey; ck: CopyKey; n: number; mark?: PlaceMark }[],
    from: PlaceRef,
  ): Promise<{ count: number; removed: { cardKey: CardKey; ck: CopyKey; count: number; marks: MarkCounts }[] } | 'unavailable'> {
    if (from.kind === 'deck') return { count: 0, removed: [] };
    const input = await this.input();
    if (!input) return 'unavailable';
    const now = this.now();
    let collection = input.collection;
    const removed: { cardKey: CardKey; ck: CopyKey; count: number; marks: MarkCounts }[] = [];
    const moves: CopyMove[] = [];
    const L = new CopiesLedger(input.collection, input.folders, input.decks);
    for (const it of items) {
      // COPY-108 (e): from the place it acts on, of the tile's kind, or unmarked first, then f, p, fp, within that place.
      const have = it.mark ? L.kindAt(from, it.cardKey, it.ck, it.mark) : L.placed(from, it.cardKey, it.ck);
      const count = Math.min(it.n, have);
      if (count < 1) continue;
      const taken = L.move({ cardKey: it.cardKey, copyKey: it.ck, mark: it.mark, count, from, to: NONE });
      const kinds: KindCounts = {};
      for (const t of taken) kinds[t.mark!] = (kinds[t.mark!] ?? 0) + t.count;
      const r = removeCopiesWithMarks(collection, it.cardKey, it.ck, count, now, markedOf(kinds));
      collection = r.collection;
      for (const t of taken) pushMove(moves, t);
      removed.push({ cardKey: it.cardKey, ck: it.ck, count, marks: r.taken });
    }
    const total = removed.reduce((t, r) => t + r.count, 0);
    if (total < 1) return { count: 0, removed: [] };
    const s = this.app.stores;
    if (from.kind === 'folder') {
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
    const L = new CopiesLedger(input.collection, input.folders, input.decks);
    const now = this.now();
    let collection = input.collection;
    const moves: CopyMove[] = [];
    const removed: { cardKey: CardKey; ck: CopyKey; count: number }[] = [];
    for (const m of requested) {
      if (m.count < 1 || !usable(m.from)) continue;
      // COPY-024 (b) / COPY-108 (e): from that place, of the tile's kind when the move names one, else unmarked first.
      const have = m.mark ? L.kindAt(m.from, m.cardKey, m.copyKey, m.mark) : L.placed(m.from, m.cardKey, m.copyKey);
      const n = Math.min(m.count, have);
      if (n < 1) continue;
      const taken = L.move({ cardKey: m.cardKey, copyKey: m.copyKey, mark: m.mark, count: n, from: m.from, to: NONE });
      const kinds: KindCounts = {};
      for (const t of taken) kinds[t.mark!] = (kinds[t.mark!] ?? 0) + t.count;
      collection = removeCopiesWithMarks(collection, m.cardKey, m.copyKey, n, now, markedOf(kinds)).collection;
      if (m.from.kind !== 'none') for (const t of taken) pushMove(moves, t);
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
      // COPY-108 (e): the copies go back to the same place with the same kinds.
      const kinds: KindCounts = { n: Math.max(0, count - markedCount(marks)), ...marks };
      const back = PLACE_MARK_ORDER.filter((x) => (kinds[x] ?? 0) > 0).map((x) => ({ cardKey, copyKey: ck, mark: x, count: kinds[x]!, from: NONE, to: folderPlace(from.folderId) }));
      const applied = applyMoves({ folders: input.folders, decks: [] }, back, now);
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
  /** The deleted decks whose Undo window is open (for counts that must agree with `setMark`, which skips them). */
  heldDecks(): readonly UserDeck[] {
    return [...this.deletedHolds.values()];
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
   * the placements and any lock changes as **one change**, in one job of the stores' queue, so a sync comes before or
   * after all of it: the decks, the folders record and the locks first, then `saveCollection` (on the queue it is given);
   * when any write fails (full storage), what was already written is put back and the error is rethrown. The migration
   * and the repair (COPY-065) are held back meanwhile and until `afterwards` ran, so they never see it half written.
   * `unlock`: decks that lose their lock (COPY-056); `relock`: locks an Undo puts back (COPY-064).
   * When what is stored is no longer `input` as the job starts, it throws `ChangedMeanwhileError` with nothing written.
   */
  async writeWithCollection(
    stores: BrowserStores,
    input: PlacesInput,
    change: { moves: readonly CopyMove[]; unlock?: readonly string[]; relock?: readonly DeckLock[] },
    saveCollection: (queue: SerialQueue) => Promise<void>,
    afterwards: () => Promise<void> = async () => undefined,
  ): Promise<void> {
    const job = async (queue: SerialQueue) => {
      if (storedKey(await this.stored(stores.raw)) !== storedKey(input)) throw new ChangedMeanwhileError();
      const now = this.now();
      const applied = applyMoves({ folders: input.folders, decks: input.decks, collection: input.collection }, change.moves, now);
      const before = new Map(input.decks.map((d) => [d.id, d] as const));
      const done: UserDeck[] = [];
      let foldersSaved = false;
      let locksSaved = false;
      const locks = nextLocks(input, change.unlock ?? [], change.relock ?? [], now);
      try {
        for (const d of applied.decks) {
          if ((await stores.decks.update(d, d.updatedAt, queue)) === 'conflict') throw new Error('conflict');
          done.push(d);
        }
        if (applied.folders) {
          await stores.folders.save(applied.folders, queue);
          foldersSaved = true;
        }
        if (locks) {
          await stores.locks.save(locks, queue);
          locksSaved = true;
        }
        await saveCollection(queue);
      } catch (e) {
        for (const d of done) await stores.decks.update(before.get(d.id)!, d.updatedAt, queue).catch(() => undefined);
        if (foldersSaved) await stores.folders.save(input.folders, queue).catch(() => undefined);
        if (locksSaved && input.locks) await stores.locks.save(input.locks, queue).catch(() => undefined);
        throw e;
      }
    };
    await this.whileHeld(async () => {
      await stores.queue.together(job);
      await afterwards();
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
    const applied = applyMoves({ folders: input.folders, decks: input.decks, collection: input.collection }, moves, this.now());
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
    // COPY-095: unreadable or newer data stops the migration and the repair (null); nothing is written.
    const read = () =>
      Promise.all([
        s.collection.load(),
        s.tags.load(),
        s.decks.list(),
        s.folders.load(),
        s.locks.load(),
        s.raw.locks.loadRaw(),
      ]).catch(() => null);
    let stored = await read();
    if (!stored) return;
    let catalog: CatalogResult | null = null;
    if (!stored[3]?.copiesMigratedAt) {
      if (!stored[0] && stored[2].length === 0) return; // nothing to migrate yet
      // A signed-in device migrates only after it has pulled once, so a migration another device already wrote
      // (`copiesMigratedAt` in the cloud) is seen first (COPY-090).
      const log = await s.log.load().catch(() => null);
      if (log?.uid && log.lastSyncAt === null) return;
      catalog = await this.cardData.loadCatalog().catch(() => null);
      stored = await read(); // the card data can take a while, and what is read here is saved again
      if (!stored) return;
    }
    const [collection, tags, decks, folders, locks, rawLocks] = stored;
    if (!folders?.copiesMigratedAt) {
      if (!collection && decks.length === 0) return;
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
    const now = this.now();
    const r = repairStored({ collection, folders, decks, locks, now });
    if (r) {
      for (const d of r.decks) await s.decks.update(d, d.updatedAt);
      if (r.folders) await s.folders.save(r.folders);
      if (r.locks) await s.locks.save(r.locks);
    }
    // SPEC-015 COPY-109 (H-1521, H-1559): the migration (first load of this build) and the repair (every later load, after a
    // pull, after COPY-065 and after a Replace or its Undo): the places' marks brought in line, no notice. Never through
    // the stores' own `save`: a relabel is not a user change (SYNC-189).
    const relabelled = await s.relabel.run((x) => settleMarks(x.collection, x.folders, x.decks));
    if (!r && !relabelled) return;
    if (r) {
      const names = new Map(decks.map((d) => [d.id, d.name] as const));
      this.notify([REPAIR_NOTICE, ...r.unlockedDeckIds.map((id) => repairUnlockedLine(names.get(id) ?? ''))]);
    }
    this.changed.next();
  }

  private notify(lines: string[]): void {
    // COPY-094: after the notice with Undo of the add that triggered it, not in its place.
    openAfterCommitNotice(this.notices, () => this.notices.open(lines.join(' '), undefined, noticeOptions('info')));
  }
}
