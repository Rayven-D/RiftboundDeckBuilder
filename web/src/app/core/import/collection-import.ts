import { displayName } from '../cards/display-names';
import { injectNotices, markCommitNotice } from '../../shared/notice/notice-snack-bar';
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
import { ChangedMeanwhileError, ReadOnlyAreaError, type SerialQueue } from '../../shared/sync/tracked-stores';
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
import { addedCardKeys, applyMoves, computePlaces, importFillMoves, planImportFill, planRemoval, planUndo, reversePlaced } from '../copies';
import type { CopyMove, ImportFillPlan, PlacesInput, RemovalChoice, RemovalPlan } from '../copies';
import {
  CommitPlaces,
  REMOVAL_TEXT,
  deckCopiesKey,
  placesKey,
  removalStep,
  removalWrite,
} from '../../shared/import/removal-step';
import { type FillAnswer, type FillNote, fillSentence, fillStep, sameFillPlan } from '../../shared/import/fill-step';
import {
  type OwnDeckList,
  type OwnDeckOutcome,
  carryOwnDeckCounts,
  ownDeckList,
  ownDeckRefusal,
  ownDeckTotals,
  planOwnDeckFill,
  preparedFromOwnDeck,
  sameOwnDeckList,
} from '../../shared/import/own-deck';
import { ImportWishlistChange, Wishlist } from '../wishlist/wishlist.service';
import { wishlistLeftSentence } from '../wishlist/wishlist';

/** IMP-074 (RJ confirmed 2026-11-25): the commit notice and its Undo stay 10 s. */
export const COMMIT_NOTICE_MS = 10_000;

/** How often a commit or its Undo is planned when the stored data keeps changing under it; then the usual error shows. */
const MAX_STAGES = 3;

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
  /** The notice's Undo has ended, whichever way; its button is gone (H-2140). */
  readonly undoEnded = new Subject<void>();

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
   * IMP-049…052 / IMP-072, IMP-081: Add, or Replace after its IMP-050 confirmation and, when Card Inbox can't cover
   * what it removes, the step "Where should the rest come from?" (IMP-050a, IMP-050b; SPEC-015 COPY-061…063). Then,
   * before anything is written, the import fill is planned on the state the commit would leave (COPY-067): when it
   * moves a copy, `hooks.askFill` shows the "Fill your decks?" step (IMP-081); with no plan the commit is written at
   * once. The collection, the placements, the fill and any unlocks are written as one change (COPY-105). On a written
   * commit the notice with Undo shows (IMP-073) and an immediate sync starts (SYNC-126 (a) 2); a failed write returns
   * the error (or, on the fill step, shows it there) and shows no notice. When the stored data changed before the
   * write, all of it is planned again on what is stored now; a Replace whose cards or removals changed asks again.
   */
  async commit(prepared: PreparedOk, mode: CommitMode, hooks?: CommitHooks): Promise<CommitOutcome> {
    // H-679: imports stay sign-in only; guest test data never takes an import (the pages offer none).
    if (this.app.guest()) return { status: 'error', message: COMMIT_TEXT.failed };
    const pin = this.app.pin(); // H-681: the Undo belongs to this mode
    let choice: RemovalChoice | null = null;
    /** What the Replace confirmation was answered for (`replaceKey`); null = to be asked. */
    let confirmed: string | null = null;
    let stages = 0;
    // H-959 §1: Back on a Replace's fill step reopens the Replace confirmation (its removal step keeps the counts).
    for (;;) {
      const staged = await this.stage(pin.stores, prepared, mode);
      if (!staged) return { status: 'error', message: COMMIT_TEXT.failed };
      if (mode === 'replace' && replaceKey(staged) !== confirmed) {
        if (confirmed !== null) choice = null; // changed since the answer: its counts may not fit any more
        const { planInput, plan, before, after } = staged;
        const nameOf = (k: string) => {
          const c = prepared.catalog.cards[k];
          return c ? displayName(c) : k;
        };
        const answer = await confirmImport(this.dialog, {
          title: COMMIT_TEXT.replaceTitle,
          text: replaceConfirmText(replaceChanges(before, after, nameOf)),
          confirm: COMMIT_TEXT.replaceConfirm,
          removal: planInput && plan ? removalStep(planInput, plan, REMOVAL_TEXT.replaceContinue) : null,
          initialChoice: choice,
        });
        if (!answer) return { status: 'cancelled' };
        choice = answer.choice;
        confirmed = replaceKey(staged);
        hooks?.confirmed?.(); // H-764: the dialog shows "Saving…" from here
      }
      const planned = planFill(staged, choice);
      let step = staged.planInput ? fillStep(staged.planInput, planned.fill, mode) : null;
      // IMP-081 (a): no copy would move, so no step; the import is written at once.
      if (!step || !hooks?.askFill) {
        const out = await this.write(pin, prepared, mode, staged, planned.write, null);
        if (out !== 'changed') return out;
        if (++stages >= MAX_STAGES) return { status: 'error', message: COMMIT_TEXT.failed };
        continue;
      }
      let note: FillNote = {};
      let again: FillAnswer | null = null;
      for (;;) {
        const answer: FillAnswer = again ?? (await hooks.askFill(step, note));
        again = null;
        if (answer === 'cancel') return { status: 'cancelled' };
        if (answer === 'back') {
          confirmed = null;
          break;
        }
        // IMP-081 (e): planned again on what is stored now; a plan that changed under the step is shown, not written.
        const fresh = await this.stage(pin.stores, prepared, mode);
        if (!fresh) {
          note = { error: COMMIT_TEXT.failed };
          continue;
        }
        if (mode === 'replace' && replaceKey(fresh) !== confirmed) break; // the confirmation again, with what is stored now
        const now = planFill(fresh, choice);
        if (answer === 'fill' && !sameFillPlan(now.fill, step.plan)) {
          const next = fresh.planInput ? fillStep(fresh.planInput, now.fill, mode) : null;
          if (next) {
            step = next;
            note = { changed: true };
            continue;
          }
          // Nothing is left to ask: the plain import is written at once.
        }
        const out = await this.write(pin, prepared, mode, fresh, now.write, answer === 'fill' && now.fill.taken > 0 ? now.fill : null);
        if (out === 'changed') {
          if (++stages < MAX_STAGES) again = answer;
          else {
            stages = 0; // the step stays open: pressing again starts over
            note = { error: COMMIT_TEXT.failed };
          }
          continue;
        }
        if (out.status !== 'error') return out;
        note = { error: out.message }; // IMP-081 (d): the dialog stays on this step with the error
      }
      if (mode === 'add') return { status: 'cancelled' }; // Back: the review step, nothing written
    }
  }

  /**
   * SPEC-003 IMP-085 (e) to (g), SPEC-015 COPY-067 (l) "I own this deck" (H-1104): adds the numbers of `shown` as one
   * import Add and fills `deckId` only, with no fill step. The list is computed again from the state this commit writes
   * over (`stage`); when it differs from `shown`, or the deck can't take copies, nothing is written. Notice, Undo,
   * wishlist and sync are the import's. As for `commit`, the caller stops a second press while this runs.
   */
  async commitOwnDeck(deckId: string, shown: OwnDeckList): Promise<OwnDeckOutcome> {
    const failed: OwnDeckOutcome = { status: 'error', message: COMMIT_TEXT.failed };
    if (this.app.guest()) return failed;
    const pin = this.app.pin();
    const c = await this.cardData.loadSnapshotCatalog();
    if (c.status === 'error') {
      void this.cardData.reload(); // as `prepare`: the next press tries again
      return { status: 'error', message: COMMIT_TEXT.catalogError };
    }
    const prepared = preparedFromOwnDeck(carryOwnDeckCounts(shown, shown), c.catalog); // no number above its amount
    for (let stages = 0; stages < MAX_STAGES; stages++) {
      const staged = await this.stage(pin.stores, prepared, 'add');
      // IMP-085 (f): places that can't be read are a failed save here (an import would save the collection alone).
      if (!staged?.input) return failed;
      const { write, left } = stateLeft(staged, null);
      if (!left) return failed;
      const now = staged.input;
      const reason = ownDeckRefusal(now, deckId);
      if (reason) return { status: 'refused', reason };
      const list = carryOwnDeckCounts(shown, ownDeckList(now, computePlaces(now), deckId));
      if (!list.cards.length) return { status: 'nothing', list };
      if (!sameOwnDeckList(shown, list)) return { status: 'changed', list };
      if (ownDeckTotals(list).copies < 1) return { status: 'nothing', list };
      const out = await this.write(pin, prepared, 'add', staged, write, planOwnDeckFill(left, deckId));
      if (out !== 'changed') return out.status === 'cancelled' ? failed : out; // `write` never cancels
    }
    return failed;
  }

  /**
   * The commit's inputs as stored now: the collection before and after, and the places it plans over. The places come
   * first: they wait for the card data, which can take long, and what is read here is saved again.
   */
  private async stage(stores: BrowserStores, prepared: PreparedOk, mode: CommitMode): Promise<Staged | null> {
    // TEST-033: the test decks and test folders go in this commit, so they hold nothing to ask about (their copies
    // count as Card Inbox). The folders record that is written (and put back when a write fails) stays whole:
    // `removeTestDecks` takes the test folders out after the collection write.
    const places = await this.placesInput(stores, prepared.catalog, { withoutTestDecks: mode === 'replace' });
    let before: StoredCollection | null;
    try {
      before = await stores.collection.load();
    } catch {
      return null;
    }
    const at = nextUpdatedAt(Date.now(), before?.updatedAt);
    const after =
      mode === 'add' ? addToCollection(before, prepared.resolved, at) : replaceCollection(prepared.resolved, at, before, prepared.catalog);
    const input = places && { ...places, collection: before ?? places.collection };
    const planInput = input && mode === 'replace' ? { ...input, folders: foldersWithoutTest(input.folders) } : input;
    const plan = planInput ? planRemoval(planInput, after) : null;
    return { before, after, input, planInput, plan };
  }

  /**
   * Writes the commit (COPY-105): the removal moves, the accepted fill's moves (`fill`, COPY-067) and the unlocks with
   * the collection, as one change; then the notice with Undo (IMP-073, with the deck sentence of IMP-081 (f)). `'changed'`
   * = the stored data isn't what `staged` was read from any more: nothing was written, stage again.
   */
  private async write(
    pin: ReturnType<AppStores['pin']>,
    prepared: PreparedOk,
    mode: CommitMode,
    staged: Staged,
    write: { moves: CopyMove[]; unlockedDeckIds: string[] },
    fill: ImportFillPlan | null,
  ): Promise<CommitOutcome | 'changed'> {
    if (!pin.valid()) return { status: 'error', message: COMMIT_TEXT.failed }; // H-681: signed out meanwhile
    const { before, after, input } = staged;
    const fillMoves = fill ? importFillMoves(fill) : [];
    const moves = [...write.moves, ...fillMoves];
    let wish = null as ImportWishlistChange | null;
    const saveCollection = (queue?: SerialQueue) =>
      pin.stores.collection.save(after, { snapshotPrevious: true, replace: mode === 'replace', expected: before, queue });
    const afterwards = async () => {
      // SPEC-016 WISH-070: the automatic update, right after the collection change, before the notice.
      // WISH-072 v0.1.16: it reads the arrived copies by quantity and tags only, so the fill changes nothing there.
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
        await this.copies.writeWithCollection(pin.stores, input, { moves, unlock: write.unlockedDeckIds }, saveCollection, afterwards);
      } else {
        await saveCollection(); // COPY-026: places unreadable; the load repair (COPY-065) settles them later
        await afterwards();
      }
    } catch (err) {
      if (err instanceof ChangedMeanwhileError) return 'changed';
      return { status: 'error', message: writeError(err) };
    }
    this.last = {
      pin,
      message:
        commitNotice(mode, prepared.resolved, after) + fillSentence(fill) + wishlistLeftSentence(wish?.removedCount ?? 0),
      commitAt: after.updatedAt,
      snapshotAt: before?.updatedAt ?? EMPTY_SNAPSHOT_AT,
      places: input ? await this.commitPlaces(pin.stores, input, moves, write.unlockedDeckIds, fillMoves) : null,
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
    markCommitNotice(ref);
    // H-681: a sign-in, sign-out or guest switch ends the Undo: the notice closes and the commit is no longer undoable.
    const ended = last.pin.ended.subscribe(() => {
      if (this.last === last) this.last = null;
      ref.dismiss();
    });
    ref.afterDismissed().subscribe(() => ended.unsubscribe());
    ref.onAction().subscribe(() => void this.undoCommit(last).then(() => this.undoEnded.next()));
  }

  /** IMP-075: Undo of the last commit (what the notice's action runs). */
  undo(): Promise<void> {
    return this.undoCommit(this.last);
  }

  /** `commit` is the commit the tapped notice belongs to; a newer commit makes it stale (IMP-075 d). */
  private async undoCommit(commit: LastCommit | null, stages = 1): Promise<void> {
    const notice = (text: string, kind: 'success' | 'error' = 'success') =>
      this.snackBar.open(text, kind === 'error' ? 'OK' : undefined, noticeOptions(kind));
    const stores = commit?.pin.stores ?? this.stores;
    const places = await this.placesInput(stores, null); // first, as in `stage`: it waits for the card data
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
    const input = places && { ...places, collection: current ?? places.collection };
    // COPY-064: while nothing moved since the commit, Undo puts the places back as they were. Otherwise its removals
    // take Card Inbox first and ask for the rest (COPY-061, COPY-062); copies it adds land in Card Inbox (COPY-060).
    const samePlaces = !!input && !!commit.places && placesKey(input) === commit.places.key;
    // COPY-064 v0.4 / IMP-075 v0.21: otherwise each deck the import fill filled whose copies haven't changed since gives
    // them back to where they came from first; a deck changed since is left as it is. The rest goes by COPY-061 / 062.
    const fillBack = input && !samePlaces && commit.places ? undoFillMoves(input, commit.places) : [];
    const undoInput = input && fillBack.length ? withMoves(input, fillBack) : input;
    const plan = undoInput && !samePlaces ? planRemoval(undoInput, restore) : null;
    const step = undoInput && plan ? removalStep(undoInput, plan, REMOVAL_TEXT.undoContinue) : null;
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
    if (input && samePlaces && commit.places) {
      placesChange = { moves: reversePlaced(input, commit.places.moves), relock: commit.places.unlocked };
    } else if (undoInput && plan) {
      const w = removalWrite(undoInput, plan, choice);
      placesChange = { moves: [...fillBack, ...w.moves], unlock: w.unlockedDeckIds };
    }
    const saveCollection = (queue?: SerialQueue) =>
      stores.collection.save(
        { ...restore, updatedAt: nextUpdatedAt(Date.now(), current?.updatedAt) },
        { replace: true, expected: current, queue },
      );
    const afterwards = async () => {
      // WISH-076: the entries the commit counted down or removed come back, each when unchanged since.
      if (commit.wishlist) await this.wishlist.undoImport(stores, commit.wishlist).catch(() => undefined);
    };
    try {
      if (input) await this.copies.writeWithCollection(stores, input, placesChange, saveCollection, afterwards);
      else {
        await saveCollection();
        await afterwards();
      }
    } catch (err) {
      // Changed since it was read: planned again on what is stored now, which asks first when cards changed (COLL-058).
      if (err instanceof ChangedMeanwhileError && stages < MAX_STAGES) return this.undoCommit(commit, stages + 1);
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
    fillMoves: readonly CopyMove[] = [],
  ): Promise<CommitPlaces | null> {
    const now = await this.copies.stored(stores).catch(() => null); // no wait for the card data: the notice comes next
    if (!now) return null;
    const gone = new Set(unlockedDeckIds);
    // COPY-064 v0.4: each filled deck's copies as the commit left them, so Undo can tell which changed since.
    const filled = new Set(fillMoves.flatMap((m) => (m.to.kind === 'deck' ? [m.to.deckId] : [])));
    const fillDecks: Record<string, string> = {};
    for (const d of now.decks) if (filled.has(d.id)) fillDecks[d.id] = deckCopiesKey(d);
    return {
      moves,
      unlocked: (input.locks?.locks ?? []).filter((l) => gone.has(l.deckId)),
      key: placesKey(now),
      fill: fillMoves,
      fillDecks,
    };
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

/** A commit's inputs (see `CollectionImport.stage`): `input` is what is written over, `planInput` what is planned over. */
interface Staged {
  readonly before: StoredCollection | null;
  readonly after: StoredCollection;
  readonly input: PlacesInput | null;
  readonly planInput: PlacesInput | null;
  readonly plan: RemovalPlan | null;
}

/** What a Replace confirmation is about: the cards it takes away and the places they leave (IMP-050, IMP-050b). */
const replaceKey = (s: Staged): string => JSON.stringify([s.before?.cards ?? {}, s.plan]);

const NO_FILL: ImportFillPlan = { decks: [], taken: 0 };

/** The removal the commit writes (IMP-050a, IMP-050b) and the import fill planned on the state it leaves (COPY-067 (j)). */
function planFill(staged: Staged, choice: RemovalChoice | null): { write: PlacesWrite; fill: ImportFillPlan } {
  const { write, left } = stateLeft(staged, choice);
  return { write, fill: left ? planImportFill(left, addedCardKeys(staged.before, staged.after)) : NO_FILL };
}

/** What a commit's removals write to the places (`removalWrite`). */
type PlacesWrite = ReturnType<typeof removalWrite>;

/**
 * The removal the commit writes and the state it leaves (COPY-067 (j): the collection after the import, after the
 * removals and re-keys, without the locks those removals drop); `left` is null when the places can't be read.
 */
function stateLeft(staged: Staged, choice: RemovalChoice | null): { write: PlacesWrite; left: PlacesInput | null } {
  const { planInput, plan, after } = staged;
  const write: PlacesWrite = planInput && plan ? removalWrite(planInput, plan, choice) : { moves: [], unlockedDeckIds: [] };
  if (!planInput) return { write, left: null };
  const applied = applyMoves({ folders: planInput.folders, decks: planInput.decks }, write.moves, after.updatedAt);
  const gone = new Set(write.unlockedDeckIds);
  const left: PlacesInput = {
    ...planInput,
    collection: after,
    folders: applied.folders ?? planInput.folders,
    decks: planInput.decks.map((d) => applied.decks.find((x) => x.id === d.id) ?? d),
    locks: planInput.locks ? { ...planInput.locks, locks: planInput.locks.locks.filter((l) => !gone.has(l.deckId)) } : null,
  };
  return { write, left };
}

/**
 * COPY-064 v0.4: the moves that take an import fill's copies back out of every filled deck whose copies are as the
 * commit left them, each to the place it came from (as far as they are still there, `planUndo`).
 */
function undoFillMoves(input: PlacesInput, places: CommitPlaces): CopyMove[] {
  const unchanged = new Set(
    Object.entries(places.fillDecks ?? {})
      .filter(([id, key]) => {
        const d = input.decks.find((x) => x.id === id);
        return !!d && deckCopiesKey(d) === key;
      })
      .map(([id]) => id),
  );
  const back = (places.fill ?? []).filter((m) => m.to.kind === 'deck' && unchanged.has(m.to.deckId));
  return back.length ? planUndo(input, back).moves : [];
}

/** `input` with `moves` applied to its folders and decks. */
function withMoves(input: PlacesInput, moves: readonly CopyMove[]): PlacesInput {
  const applied = applyMoves({ folders: input.folders, decks: input.decks }, moves, input.collection.updatedAt || '');
  return {
    ...input,
    folders: applied.folders ?? input.folders,
    decks: input.decks.map((d) => applied.decks.find((x) => x.id === d.id) ?? d),
  };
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
