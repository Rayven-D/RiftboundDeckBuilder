import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import {
  CommitMode,
  CommitOutcome,
  CommitHooks,
  ImportCommitter,
  PreparedImport,
  UNDO_TEXT,
  addToCollection,
  changedSinceCommit,
  commitNotice,
  nextUpdatedAt,
  replaceChanges,
  replaceCollection,
  replaceConfirmText,
  resolveCollectionImport,
  snapshotIsOurs,
} from '../../shared/import/collection-commit';
import { confirmImport } from '../../shared/import/import-confirm-dialog';
import type { ParseResult } from '../../shared/import/parse-card-list';
import { EMPTY_SNAPSHOT_AT, StoredCollection } from '../../shared/storage/records';
import type { PreparedOk } from '../../shared/import/collection-commit';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { NOTICE_POSITION, noticeOptions } from '../../shared/sync/notice';
import { refocusAfterDialog } from '../sync/sync.service';
import { CardData } from '../cards/card-data';
import type { CollectionCatalogView } from '../decks';
import { StorageFullError } from '../storage/kv-backend';
import { AppStores } from '../storage/app-stores';
import type { BrowserStores } from '../storage/browser-stores';
import { removeTestDecks } from '../test-data/test-data-ops';
import { isTestDeck, withoutTestFolders } from '../../shared/collection/test-data';
import { Copies } from '../copies/copies.service';
import { planRemoval, reverseMoves } from '../copies';
import type { CopyMove, PlacesInput, RemovalChoice } from '../copies';
import { CommitPlaces, REMOVAL_TEXT, placesKey, removalStep, removalWrite } from '../../shared/import/removal-step';
import { ImportWishlistChange, Wishlist } from '../wishlist/wishlist.service';
import { wishlistLeftSentence } from '../wishlist/wishlist';

/** IMP-074 (RJ confirmed 2026-11-25): the commit notice and its Undo stay 10 s. */
export const COMMIT_NOTICE_MS = 10_000;

export const COMMIT_TEXT = {
  catalogError: "Card data couldn't load, so the cards can't be matched yet. Try again in a moment.",
  storageFull: "Couldn't save: this device's storage is full. Your collection wasn't changed.",
  failed: "Couldn't save your collection. It wasn't changed. Try again.",
  replaceTitle: 'Replace your collection?',
  replaceConfirm: 'Replace',
} as const;

/** The commit whose notice can still be undone (IMP-052, IMP-075). */
interface LastCommit {
  message: string;
  /** `updatedAt` of the record the commit wrote (COLL-058 check). */
  commitAt: string;
  /** `updatedAt` of the snapshot it kept (IMP-075 d: still ours?). */
  snapshotAt: string;
  /** H-681: the stores instance and mode the commit was written in; its Undo writes there only. */
  pin: ReturnType<AppStores['pin']>;
  /** SPEC-015 COPY-064: the places the commit changed, restored by its Undo while nothing moved since; null = unknown. */
  places: CommitPlaces | null;
  /** SPEC-016 WISH-076: the wishlist entries the commit counted down or removed (IMP-052 v0.19.1); null = none. */
  wishlist: ImportWishlistChange | null;
}

/**
 * SPEC-003 Owned Cards Import commit and its Undo (IMP-049…052, IMP-072…075; SPEC-007 COLL-058, COLL-091; SPEC-015
 * COPY-060…064). App-level (root), so the commit notice and its Undo outlive the Collection page (IMP-074). Writes go
 * through the tracked stores only (SPEC-010 SYNC-031). Deck Import (SPEC-006, H-253) has its own save and never comes
 * here.
 */
@Injectable({ providedIn: 'root' })
export class CollectionImport implements ImportCommitter {
  private readonly stores = inject(AppStores).stores;
  private readonly cardData = inject(CardData);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly app = inject(AppStores);
  private readonly copies = inject(Copies);
  private readonly wishlist = inject(Wishlist);

  /** Emits after every commit or Undo this app wrote, so an open Collection refreshes in place (COLL-091, COLL-073). */
  readonly written = new Subject<void>();

  private last: LastCommit | null = null;

  /**
   * Resolves the parsed list against the catalog (IMP-025, IMP-067…069); saves nothing (IMP-002). Always the real
   * card snapshot catalog (ADR-0013), never the generated test catalog, so a Replace over test data writes the real `catalogVersion`
   * (SPEC-013 TEST-033, AC 12).
   */
  async prepare(result: ParseResult): Promise<PreparedImport> {
    const c = await this.cardData.loadSnapshotCatalog();
    if (c.status === 'error') {
      void this.cardData.reload(); // the next Continue tries again
      return { status: 'error', message: COMMIT_TEXT.catalogError };
    }
    return { status: 'ok', resolved: resolveCollectionImport(result, c.catalog), catalog: c.catalog };
  }

  /**
   * IMP-049…052 / IMP-072: Add at once (its new copies land in Card Inbox and no deck takes them, COPY-060); Replace
   * after its IMP-050 confirmation and, when Card Inbox can't cover what it removes, the step "Where should the rest
   * come from?" (IMP-050a, IMP-050b; SPEC-015 COPY-061…063). The collection, the placements and any unlocks are
   * written as one change (COPY-105). On a written commit the notice with Undo shows (IMP-073) and an immediate sync
   * starts (SYNC-126 (a) 2); a failed write returns the error and shows nothing.
   */
  async commit(prepared: PreparedOk, mode: CommitMode, hooks?: CommitHooks): Promise<CommitOutcome> {
    // H-679: imports stay sign-in only; guest test data never takes an import (the pages offer none).
    if (this.app.guest()) return { status: 'error', message: COMMIT_TEXT.failed };
    const pin = this.app.pin(); // H-681: the Undo belongs to this mode
    let before: StoredCollection | null;
    try {
      before = await this.stores.collection.load();
    } catch {
      return { status: 'error', message: COMMIT_TEXT.failed };
    }
    const at = nextUpdatedAt(Date.now(), before?.updatedAt);
    const after =
      mode === 'add' ? addToCollection(before, prepared.resolved, at) : replaceCollection(prepared.resolved, at);

    // TEST-033: the test decks and test folders go in this commit, so they hold nothing to ask about (their copies
    // count as Card Inbox). The folders record that is written (and put back when a write fails) stays whole:
    // `removeTestDecks` takes the test folders out after the collection write.
    const input = await this.placesInput(pin.stores, prepared.catalog, { withoutTestDecks: mode === 'replace' });
    const planInput = input && mode === 'replace' ? { ...input, folders: foldersWithoutTest(input.folders) } : input;
    const plan = planInput ? planRemoval(planInput, after) : null;
    let choice: RemovalChoice | null = null;
    if (mode === 'replace') {
      const nameOf = (k: string) => prepared.catalog.cards[k]?.name ?? k;
      const answer = await confirmImport(this.dialog, {
        title: COMMIT_TEXT.replaceTitle,
        text: replaceConfirmText(replaceChanges(before, after, nameOf)),
        confirm: COMMIT_TEXT.replaceConfirm,
        removal: planInput && plan ? removalStep(planInput, plan, REMOVAL_TEXT.replaceContinue) : null,
      });
      if (!answer) return { status: 'cancelled' };
      choice = answer.choice;
      hooks?.confirmed?.(); // H-764: the dialog shows "Saving…" from here
    }

    if (!pin.valid()) return { status: 'error', message: COMMIT_TEXT.failed }; // H-681: signed out meanwhile
    const write = planInput && plan ? removalWrite(planInput, plan, choice) : { moves: [], unlockedDeckIds: [] };
    let wish = null as ImportWishlistChange | null;
    const saveCollection = async () => {
      await pin.stores.collection.save(after, { snapshotPrevious: true, replace: mode === 'replace' });
      // SPEC-016 WISH-070: the automatic update, in the same local save as the collection change, before the notice.
      wish = await this.wishlistArrivals(pin.stores, before, after, prepared.catalog);
      if (mode !== 'replace') return;
      // SPEC-013 TEST-033 / TEST-034 (H-233): the new collection's real `catalogVersion` ends the test state (and the
      // banner, with Remove), so the same commit removes the three test decks and their locks (a no-op when there
      // are none). After the collection write, so a failed write leaves everything as it was, and inside the same
      // held change, so the repair never sees test decks holding copies the collection no longer owns. If this part
      // fails the import still stands; a stray test deck is removed by the next Replace or Remove (TEST-034).
      try {
        await removeTestDecks(this.stores, () => Date.now());
      } catch {
        // see above
      }
    };
    try {
      if (input) {
        await this.copies.writeWithCollection(
          pin.stores,
          input,
          { moves: write.moves, unlock: write.unlockedDeckIds },
          saveCollection,
        );
      } else {
        await saveCollection(); // COPY-026: places unreadable; the load repair (COPY-065) settles them later
      }
    } catch (err) {
      return { status: 'error', message: writeError(err) };
    }
    this.last = {
      pin,
      message: commitNotice(mode, prepared.resolved, after) + wishlistLeftSentence(wish?.removedCount ?? 0),
      commitAt: after.updatedAt,
      snapshotAt: before?.updatedAt ?? EMPTY_SNAPSHOT_AT,
      places: input ? await this.commitPlaces(pin.stores, input, write.moves, write.unlockedDeckIds) : null,
      wishlist: wish,
    };
    this.written.next();
    this.showCommitNotice();
    this.app.majorAction(); // SYNC-126 (a) 2: Add or Replace
    return { status: 'written' };
  }

  /** IMP-073 / IMP-074: the notice with Undo, 10 s, polite; any later notice replaces it (one snack bar at a time). */
  private showCommitNotice(): void {
    const last = this.last;
    if (!last) return;
    const ref = this.snackBar.open(last.message, UNDO_TEXT.action, {
      duration: COMMIT_NOTICE_MS,
      politeness: 'polite',
      ...NOTICE_POSITION,
    });
    // H-681: a sign-in, sign-out or guest switch ends the Undo: the notice closes and the commit is no longer undoable.
    const ended = last.pin.ended.subscribe(() => {
      if (this.last === last) this.last = null;
      ref.dismiss();
    });
    ref.afterDismissed().subscribe(() => ended.unsubscribe());
    ref.onAction().subscribe(() => void this.undoCommit(last));
  }

  /** IMP-075: Undo of the last commit (what the notice's action runs). */
  undo(): Promise<void> {
    return this.undoCommit(this.last);
  }

  /** `commit` is the commit the tapped notice belongs to; a newer commit makes it stale (IMP-075 d). */
  private async undoCommit(commit: LastCommit | null): Promise<void> {
    const notice = (text: string, kind: 'success' | 'error' = 'success') =>
      this.snackBar.open(text, kind === 'error' ? 'OK' : undefined, noticeOptions(kind));
    const stores = commit?.pin.stores ?? this.stores;
    let snapshot: StoredCollection | null;
    let current: StoredCollection | null;
    try {
      [snapshot, current] = await Promise.all([stores.collection.loadPrevious(), stores.collection.load()]);
    } catch {
      notice(UNDO_TEXT.failed, 'error');
      return;
    }
    // (d) cleared by a sign-out / first sign-in, spent, or replaced by a later commit (this tab or another).
    if (!commit || commit !== this.last || !commit.pin.valid() || !snapshotIsOurs(snapshot, commit.snapshotAt)) {
      notice(UNDO_TEXT.nothing);
      return;
    }
    const restore = snapshot!;
    const changed = changedSinceCommit(current, commit.commitAt);
    const catalog = await this.cardData.loadCatalog().catch(() => null);
    const input = await this.placesInput(stores, catalog?.status === 'ok' ? catalog.catalog : null);
    // COPY-064: while nothing moved since the commit, Undo puts the places back as they were. Otherwise its removals
    // take Card Inbox first and ask for the rest (COPY-061, COPY-062); copies it adds land in Card Inbox (COPY-060).
    const samePlaces = !!input && !!commit.places && placesKey(input) === commit.places.key;
    const plan = input && !samePlaces ? planRemoval(input, restore) : null;
    const step = input && plan ? removalStep(input, plan, REMOVAL_TEXT.undoContinue) : null;
    let choice: RemovalChoice | null = null;
    // IMP-075 (a): the COLL-058 confirmation when the collection changed since the commit; then the removal step
    // (IMP-050b, in its own dialog when there is no confirmation); with neither, Undo runs at once.
    if (changed || step) {
      const answer = await confirmImport(this.dialog, {
        title: UNDO_TEXT.confirmTitle,
        text: changed ? UNDO_TEXT.changedSince : '',
        confirm: UNDO_TEXT.confirm,
        confirmStep: changed,
        removal: step,
      });
      refocusAfterDialog(undefined);
      if (!answer) {
        // (c) Cancel: nothing written, the commit notice again with a fresh 10 s.
        if (this.last === commit) this.showCommitNotice();
        return;
      }
      choice = answer.choice;
    }
    if (!commit.pin.valid()) {
      notice(UNDO_TEXT.nothing); // H-681: the mode changed while the confirmation was open
      return;
    }
    let placesChange: { moves: readonly CopyMove[]; unlock?: readonly string[]; relock?: CommitPlaces['unlocked'] } = {
      moves: [],
    };
    if (samePlaces && commit.places) {
      placesChange = { moves: reverseMoves(commit.places.moves), relock: commit.places.unlocked };
    } else if (input && plan) {
      const w = removalWrite(input, plan, choice);
      placesChange = { moves: w.moves, unlock: w.unlockedDeckIds };
    }
    const saveCollection = async () => {
      const latest = await stores.collection.load();
      await stores.collection.save(
        { ...restore, updatedAt: nextUpdatedAt(Date.now(), latest?.updatedAt) },
        { replace: true },
      );
      // WISH-076: the entries the commit counted down or removed come back, each when unchanged since.
      if (commit.wishlist) await this.wishlist.undoImport(stores, commit.wishlist).catch(() => undefined);
    };
    try {
      if (input) await this.copies.writeWithCollection(stores, input, placesChange, saveCollection);
      else await saveCollection();
    } catch (err) {
      notice(err instanceof ReadOnlyAreaError ? err.message : UNDO_TEXT.failed, 'error');
      return;
    }
    this.last = null; // (b) spent: Undo works once
    try {
      await stores.collection.clearPrevious();
    } catch {
      // The restore is written; a snapshot left behind is never offered again (`last` is spent, IMP-074).
    }
    this.written.next();
    // IMP-075 (b) v0.16: just "Import undone." (no per-deck notice after it any more).
    notice(UNDO_TEXT.undone);
    this.app.majorAction(); // SYNC-126 (a) 3
  }

  /**
   * WISH-070…073: the wishlist's automatic update for this commit (skipped while the wishlist can't be read, WISH-083).
   * A failure never fails the import: the collection is already written.
   */
  private async wishlistArrivals(
    stores: BrowserStores,
    before: StoredCollection | null,
    after: StoredCollection,
    catalog: CollectionCatalogView,
  ): Promise<ImportWishlistChange | null> {
    try {
      const [tags, decks] = await Promise.all([stores.tags.load().catch(() => null), stores.decks.list()]);
      return await this.wishlist.applyImport(stores, before, after, tags, decks, catalog);
    } catch {
      return null;
    }
  }

  /** COPY-064: what the commit changed in places, and the places as it left them (null when they can't be read). */
  private async commitPlaces(
    stores: BrowserStores,
    input: PlacesInput,
    moves: readonly CopyMove[],
    unlockedDeckIds: readonly string[],
  ): Promise<CommitPlaces | null> {
    const now = await this.copies.input(stores);
    if (!now) return null;
    const gone = new Set(unlockedDeckIds);
    return { moves, unlocked: (input.locks?.locks ?? []).filter((l) => gone.has(l.deckId)), key: placesKey(now) };
  }

  /** The places input on `stores` (SPEC-015); null when anything it needs can't be read (COPY-026). */
  private async placesInput(
    stores: BrowserStores,
    catalog: CollectionCatalogView | null,
    opts: { withoutTestDecks?: boolean } = {},
  ): Promise<PlacesInput | null> {
    const input = await this.copies.input(stores);
    if (!input) return null;
    return {
      ...input,
      catalog: catalog ?? input.catalog,
      decks: opts.withoutTestDecks ? input.decks.filter((d) => !isTestDeck(d)) : input.decks,
    };
  }
}

/** The folders as a Replace import plans over them: without the two test folders (SPEC-013 TEST-033). */
function foldersWithoutTest(folders: PlacesInput['folders']): PlacesInput['folders'] {
  return withoutTestFolders(folders, folders.updatedAt) ?? folders;
}

function writeError(err: unknown): string {
  if (err instanceof StorageFullError) return COMMIT_TEXT.storageFull;
  if (err instanceof ReadOnlyAreaError) return err.message;
  return COMMIT_TEXT.failed;
}
