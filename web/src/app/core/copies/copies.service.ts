import { Injectable, inject } from '@angular/core';
import { Subject, debounceTime } from 'rxjs';
import type { CardKey, StoredDeckLocks, StoredFolders, UserDeck } from '../../shared/storage/records';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { noticeOptions } from '../../shared/sync/notice';
import { CardData } from '../cards/card-data';
import { AppStores } from '../storage/app-stores';
import { applyMoves, autoFill, planUndo } from './copies';
import { migrateToCopies } from './migrate';
import { repairStored } from './removal';
import type { AutoFillResult, CopyMove, PlacesInput } from './types';
import type { RepairInput, RepairOutput } from '../../shared/sync/sync-engine';

/** COPY-094 (*Direction* §8 wording, proposal). */
export const MIGRATION_NOTICE = 'Your decks now hold their own copies. Cards that didn’t fit stay missing.';
export const migrationUnlockedLine = (deckName: string): string =>
  `'${deckName}' is no longer locked: it didn't have all its copies.`;
/** COPY-065 (RJ approved, H-725). */
export const REPAIR_NOTICE = 'Some copies were no longer in your collection, so they were taken out of folders and decks.';
export const repairUnlockedLine = (deckName: string): string => `'${deckName}' is no longer locked.`;
/** COPY-023 / COPY-035 (e). */
export const PARTIAL_UNDO_NOTICE = 'Undid part of the move: some copies had moved again.';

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

const EMPTY_TAGS = { schemaVersion: 3 as const, updatedAt: '', tags: [], assignments: {} };

/** An auto-fill that was written: its result (for the COPY-035 notice) and the moves its Undo reverses. */
export interface FillOutcome {
  result: AutoFillResult;
  moves: CopyMove[];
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
  async input(): Promise<PlacesInput | null> {
    const s = this.app.stores;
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
        decks,
        locks: locks ?? { schemaVersion: 3, updatedAt: '', locks: [] },
        catalog: result?.status === 'ok' ? result.catalog : null,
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
    return { result, moves: result.moves };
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
    this.notices.open(lines.join(' '), undefined, noticeOptions('info'));
  }
}
