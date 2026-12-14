import { displayName } from '../../core/cards/display-names';
import { FillNotices } from '../../shared/deck/fill-notices';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked, PendingTasks } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { pageTitle } from '../../core/page-title';
import { storedLockState, type CollectionCatalogView, type AnyLock, type UserDeck } from '../../core/decks';
import { DECK_SAVE_TEXT, NEW_DECK_ID } from '../../core/import/deck-import';
import { AppStores } from '../../core/storage/app-stores';
import { DeckStoreError } from '../../core/storage/local-stores';
import { DETAIL_TEXT, isReadOnlyDeck, newerDeckRecord } from '../../shared/deck-detail/detail-view';
import { askConflict, confirmRestore } from '../../shared/deck-editor/editor-dialogs';
import {
  HISTORY_TEXT,
  forkedDeck,
  listVersions,
  restoredRecord,
  shownLines,
  versionZones,
  type VersionRow,
} from '../../shared/deck-history/deck-history';
import { VersionCards } from '../../shared/deck-history/version-cards';
import { DeckVersionRow } from '../../shared/deck-history/version-row';
import { openVersionDialog } from '../../shared/deck-history/version-dialog';
import { localDateText } from '../../shared/deck/local-date';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { Sharing } from '../../core/sharing/sharing.service';
import { isDeckHidden } from '@shared/sharing';
import { BackLink } from '../../shared/back-link';
import { afterPaint, skeletonSlots } from '../../shared/skeleton';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PageNotices } from '../../shared/notice/page-notices';
import { noticeOptions } from '../../shared/sync/notice';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { GuestBanner } from '../collection/guest-banner';
import { RAW_DECK_RECORD } from '../deck-detail/deck-detail';

type Phase = 'loading' | 'ready' | 'not-found';

interface Loaded {
  deck: UserDeck;
  readOnly: boolean;
  locked: boolean;
  catalog: CollectionCatalogView | null;
}

const PHONE = '(max-width: 40rem)';
const DESKTOP = '(min-width: 64rem)';

/** DECK-131: OWN-090 date plus the local time, e.g. "Nov 29, 2026, 10:42". */
export function versionWhen(iso: string): string {
  const date = localDateText(iso);
  const t = Date.parse(iso);
  if (!date || Number.isNaN(t)) return date ?? '';
  const time = new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${date}, ${time}`;
}

/**
 * The version history view at `/decks/:id/history` (SPEC-006 DECK-131…144; SPEC-005 OWN-127, OWN-128; Brief H-706
 * Part C). Versions newest first with number, date and time, label and up to 3 change lines ("and n more" expands).
 * Desktop: the opened version in a sticky panel on the right; below 64rem View opens the sheet / dialog. Restore adds
 * a version on top (refused on a locked deck, `aria-disabled` on a read-only one); New deck from this version makes a
 * fork with no confirmation and the page stays. Copy auto-fill (SPEC-015) is not in this build (H-722).
 */
@Component({
  selector: 'app-deck-history',
  imports: [RouterLink, BackLink, MatButton, Icon, MetaChip, EmptyState, GuestBanner, VersionCards, DeckVersionRow],
  templateUrl: './deck-history.html',
  styleUrl: './deck-history.scss',
})
export class DeckHistory {
  /** R-06 (H-788): the pre-load paint wait counts as pending work (shared/skeleton.ts). */
  private readonly pendingTasks = inject(PendingTasks);
  readonly deckId = input.required<string>();

  private readonly app = inject(AppStores);
  protected readonly guest = this.app.guest;
  private readonly stores = this.app.stores;
  private readonly cardData = inject(CardData);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly pageNotices = inject(PageNotices);
  private readonly fillNotices = inject(FillNotices);
  private readonly sharing = inject(Sharing);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly rawRecord = inject(RAW_DECK_RECORD);
  private readonly breakpoints = inject(BreakpointObserver);

  protected readonly text = HISTORY_TEXT;
  protected readonly readOnlyReason = DETAIL_TEXT.readOnly;
  protected readonly notFound = { heading: DETAIL_TEXT.notFoundHeading, message: DETAIL_TEXT.notFoundMessage };
  protected readonly phase = signal<Phase>('loading');
  /** R-06 (H-788, Brief H-786 §2.3): the skeleton's 3 version rows and its screen-reader line. */
  protected readonly skeletonRows = skeletonSlots(3);
  protected readonly loadingText = 'Loading version history…';
  protected readonly loaded = signal<Loaded | null>(null);
  protected readonly busy = signal(false);
  /** A polite status line for the opened version on desktop. */
  protected readonly status = signal('');

  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly isDesktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: true });

  protected readonly rows = computed((): VersionRow[] => {
    const d = this.loaded();
    return d ? listVersions(d.deck) : [];
  });
  /** Desktop: the version open in the panel; null = the current one. */
  private readonly picked = signal<number | null>(null);
  protected readonly openRow = computed((): VersionRow | null => {
    const rows = this.rows();
    const p = this.picked();
    return rows.find((r) => r.n === p) ?? rows[0] ?? null;
  });
  protected readonly openZones = computed(() => {
    const d = this.loaded();
    const r = this.openRow();
    return d && r ? versionZones(d.deck, r.n) : null;
  });
  private readonly expanded = signal<ReadonlySet<number>>(new Set());

  protected readonly imageOf = computed(() => {
    const cat = this.loaded()?.catalog ?? null;
    return (k: string): string | null => {
      const card = cat?.cards[k];
      return card ? (cat!.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null) : null;
    };
  });

  /** H-1415: version lists show the catalog's display name (a Legend's friendlyName). */
  protected readonly nameOf = computed(() => {
    const cat = this.loaded()?.catalog ?? null;
    return (k: string): string | null => {
      const card = cat?.cards[k];
      return card ? displayName(card) : null;
    };
  });

  private loadSeq = 0;
  private destroyed = false;

  constructor() {
    effect(() => {
      const id = this.deckId();
      untracked(() => void this.load(id));
    });
    effect(() => {
      const d = this.loaded();
      if (d) this.title.setTitle(pageTitle(`Version history: ${d.deck.name}`));
    });
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  protected when(r: VersionRow): string {
    return versionWhen(r.savedAt);
  }

  protected shown(r: VersionRow): { lines: readonly string[]; more: number } {
    return shownLines(r.lines, this.expanded().has(r.n));
  }

  protected isExpanded(r: VersionRow): boolean {
    return this.expanded().has(r.n);
  }

  protected toggleMore(r: VersionRow): void {
    const next = new Set(this.expanded());
    if (next.has(r.n)) next.delete(r.n);
    else next.add(r.n);
    this.expanded.set(next);
  }

  // ---------------------------------------------------------------- loading

  private async load(id: string): Promise<void> {
    const seq = ++this.loadSeq;
    const current = () => seq === this.loadSeq && !this.destroyed;
    // R-06 (H-788): while nothing is shown yet, let the frame with the (delayed) skeleton paint before the work.
    if (this.phase() === 'loading') {
      await afterPaint(this.pendingTasks);
      if (!current()) return;
    }
    const result = await this.read(id);
    if (!current()) return;
    if (!result) {
      this.loaded.set(null);
      this.phase.set('not-found');
      return;
    }
    this.loaded.set(result);
    this.phase.set('ready');
  }

  private async read(id: string): Promise<Loaded | null> {
    let deck: UserDeck | null;
    let readOnly = false;
    try {
      deck = await this.stores.decks.get(id);
    } catch {
      // DECK-091 / DECK-139: a newer record shows its history read-only.
      deck = newerDeckRecord(this.rawRecord(id), id);
      readOnly = deck !== null;
    }
    if (!deck) return null;
    readOnly ||= isReadOnlyDeck(deck);
    const locks = await this.stores.locks.load().then(
      (l): readonly AnyLock[] => l?.locks ?? [],
      () => null,
    );
    const catalogResult = await Promise.resolve()
      .then(() => this.cardData.loadCatalog())
      .catch(() => null);
    const catalog = catalogResult?.status === 'ok' ? catalogResult.catalog : null;
    return { deck, readOnly, locked: storedLockState(locks, deck)?.locked ?? false, catalog };
  }

  // ---------------------------------------------------------------- View (desktop panel / sheet / dialog)

  protected view(r: VersionRow): void {
    const d = this.loaded();
    if (!d) return;
    if (this.isDesktop()) {
      this.picked.set(r.n);
      this.status.set(`${HISTORY_TEXT.version(r.n)} shown.`);
      return;
    }
    const zones = versionZones(d.deck, r.n);
    if (!zones) {
      this.snackBar.open(HISTORY_TEXT.forkFailed, undefined, noticeOptions('error'));
      return;
    }
    const ref = openVersionDialog(this.dialog, this.isPhone(), {
      row: r,
      when: this.when(r),
      zones,
      imageOf: this.imageOf(),
      nameOf: this.nameOf(),
      readOnlyReason: d.readOnly ? DETAIL_TEXT.readOnly : null,
    });
    void firstValueFrom(ref.afterClosed()).then((action) => {
      if (action === 'restore') void this.restore(r);
      else if (action === 'fork') void this.fork(r);
    });
  }

  // ---------------------------------------------------------------- Restore (DECK-132…135, DECK-139)

  protected async restore(r: VersionRow): Promise<void> {
    const d = this.loaded();
    if (!d || d.readOnly || r.current || this.busy()) return; // DECK-139: aria-disabled with the reason
    if (d.locked) {
      this.pageNotices.info(this.snackBar, HISTORY_TEXT.lockedRestore); // DECK-135
      return;
    }
    if (!(await confirmRestore(this.dialog, r.n))) return;
    this.busy.set(true);
    try {
      await this.writeRestore(d.deck.id, r.n, this.pageNotices.current());
    } catch (err) {
      this.snackBar.open(saveErrorText(err), undefined, noticeOptions('error'));
    } finally {
      this.busy.set(false);
    }
  }

  private async writeRestore(id: string, n: number, from: string): Promise<void> {
    const fresh = await this.read(id);
    if (!fresh) {
      this.snackBar.open(DETAIL_TEXT.deletedElsewhere, undefined, noticeOptions('error'));
      return;
    }
    if (fresh.locked) {
      this.loaded.set(fresh);
      this.pageNotices.info(this.snackBar, HISTORY_TEXT.lockedRestore, from);
      return;
    }
    const based = this.loaded()!.deck;
    const now = new Date().toISOString();
    const catalogVersion = fresh.catalog?.catalogVersion;
    // DECK-094: the restore is based on the deck this page showed; a change elsewhere asks first.
    if (fresh.deck.updatedAt !== based.updatedAt) {
      const choice = await askConflict(this.dialog);
      if (choice !== 'overwrite') {
        if (choice === 'reload') await this.load(id);
        return;
      }
    }
    const record = restoredRecord(fresh.deck, n, { now, catalogVersion });
    if (record === null) {
      this.snackBar.open(HISTORY_TEXT.restoreFailed, undefined, noticeOptions('error'));
      return;
    }
    if (record !== 'same') {
      const outcome = await this.stores.decks.update(record, fresh.deck.updatedAt);
      if (outcome === 'conflict') {
        await this.load(id);
        this.snackBar.open(HISTORY_TEXT.changedElsewhere, undefined, noticeOptions('error'));
        return;
      }
    }
    await this.load(id);
    this.picked.set(null);
    if (record === 'same') {
      this.snackBar.open(HISTORY_TEXT.restored(n), undefined, noticeOptions('success'));
      return;
    }
    // COPY-030 (b) / DECK-132: auto-fill once after the restore; its notice has Undo when copies moved.
    await this.fillNotices.afterWrite(id, HISTORY_TEXT.restored(n));
    this.app.majorAction(); // DECK-127 / SYNC-126 (a) 7: a Restore syncs at once
  }

  // ---------------------------------------------------------------- Fork (DECK-140…144, OWN-128)

  protected async fork(r: VersionRow): Promise<void> {
    const d = this.loaded();
    if (!d || this.busy()) return;
    this.busy.set(true);
    try {
      // DECK-141: the original is only read, never written (locked and read-only decks included).
      const latest = d.readOnly ? d.deck : ((await this.stores.decks.get(d.deck.id).catch(() => null)) ?? d.deck);
      const deck = forkedDeck(latest, r.n, { id: this.newId(), now: new Date().toISOString() });
      if (!deck) {
        this.snackBar.open(HISTORY_TEXT.forkFailed, undefined, noticeOptions('error')); // DECK-144
        return;
      }
      await this.stores.decks.create(deck);
      // H-833 FRND-045 (d): a fork of a hidden deck starts hidden.
      const sharing = await this.sharing.load();
      if (sharing !== 'unreadable' && isDeckHidden(sharing, latest.id)) await this.sharing.set('deck', [deck.id], true);
      // COPY-030 (c) / DECK-140: the new deck takes free copies; the notice keeps Open and adds Undo (COPY-035 (a)).
      const open = { label: DETAIL_TEXT.open, run: () => void this.router.navigate(['/decks', deck.id]) };
      await this.fillNotices.afterWrite(deck.id, HISTORY_TEXT.forked(r.n), open);
      this.app.majorAction(); // DECK-140 / SYNC-126 (a) 8
    } catch (err) {
      this.snackBar.open(saveErrorText(err), undefined, noticeOptions('error'));
    } finally {
      this.busy.set(false);
    }
  }
}

function saveErrorText(err: unknown): string {
  if (err instanceof DeckStoreError) {
    if (err.code === 'DECK_LIMIT') return DECK_SAVE_TEXT.limit;
    if (err.code === 'STORAGE_FULL') return DECK_SAVE_TEXT.storageFull;
    if (err.code === 'DECK_TOO_LARGE') return DECK_SAVE_TEXT.tooLarge;
  }
  if (err instanceof ReadOnlyAreaError) return err.message;
  return DETAIL_TEXT.saveFailed;
}
