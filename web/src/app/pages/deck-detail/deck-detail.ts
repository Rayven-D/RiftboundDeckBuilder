import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PageNotices } from '../../shared/notice/page-notices';
import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  PendingTasks,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { pageTitle } from '../../core/page-title';
import {
  computeDeckOwnership,
  computeDeckPool,
  deckLocksFrom,
  summarizeDeck,
  type CollectionCatalogView,
  type CollectionOwnership,
  type AnyLock,
  type DeckOwnershipInput,
  type DeckOwnershipView,
  type DeckTileSummary,
  type OwnershipCard,
  type SharedPool,
  type StoredTags,
  type UserDeck,
} from '../../core/decks';
import { CollectionImport } from '../../core/import/collection-import';
import { DECK_SAVE_TEXT, DeckImport, NEW_DECK_ID } from '../../core/import/deck-import';
import { AppStores } from '../../core/storage/app-stores';
import { GuestTestData } from '../../core/test-data/guest-test-data';
import { removeTestData } from '../../core/test-data/test-data-ops';
import { GuestBanner } from '../collection/guest-banner';
import { confirmTestData } from '../collection/test-data-dialogs';
import { TEST_TEXT } from '../../shared/collection/test-data';
import { KEY_PREFIX } from '../../core/storage/kv-backend';
import { DeckStoreError, STORAGE_KEYS } from '../../core/storage/local-stores';
import { refocusAfterDialog } from '../../core/sync/sync.service';
import { DESKTOP, DeckBody } from '../../shared/deck-detail/deck-body';
import { DeckCardContent } from '../../shared/deck-detail/deck-card-content';
import {
  DECK_CARD_DIALOG_KIND,
  DECK_CARD_DIALOG_TITLE_ID,
  DeckCardDialog,
  DeckCardDialogData,
  DeckCardDialogResult,
} from '../../shared/deck-detail/deck-card-dialog';
import { PHONE as SHEET_PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { takeDialogReopen } from '../../shared/dialog-history';
import { routeSettled } from '../../shared/route-transition';
import { playHeight } from '../../shared/motion';
import { ListItems, restoreListScroll, saveListScrollOnLeave, takeListScroll } from '../../shared/list-scroll';

/** The page's card tiles / rows for the Back scroll restore, keyed by card id. */
const DECK_CARDS: ListItems = { selector: '[data-card]', key: (el) => el.getAttribute('data-card') };
import type { NameLockContext } from '../../shared/deck-detail/name-lock-action';
import { confirmDelete, openRenameDialog, openRuleCheck } from '../../shared/deck-detail/deck-dialogs';
import { CopyMode, DeckMissing } from '../../shared/deck-detail/deck-missing';
import { openOwnDeckDialog } from '../../shared/deck-detail/own-deck-dialog';
import { NOTHING_ABOUT, OWN_DECK_TEXT, type OwnDeckOffer, ownDeckAbout, ownDeckOffer } from '../../shared/deck-detail/own-deck-view';
import type { OwnDeckOutcome } from '../../shared/import/own-deck';
import { DeckSkeleton } from '../../shared/deck-detail/deck-skeleton';
import {
  DETAIL_TEXT,
  duplicateDeck,
  exportDeckText,
  exportFileName,
  findCard,
  fullArtUrl,
  headerSummary,
  ownershipMeter,
  isReadOnlyDeck,
  mergedMissingText,
  neighbourId,
  newerDeckRecord,
  sourceParts,
} from '../../shared/deck-detail/detail-view';
import { DeckListFocus } from '../../shared/deck/deck-list-focus';
import { DeckLocks } from '../../shared/deck/deck-locks.service';
import { LockActions } from '../../shared/deck/lock-actions';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import type { StoredFolders, StoredPrintingCodes } from '../../shared/storage/records';
import type { PlaceRef } from '../../core/copies/types';
import { Copies } from '../../core/copies/copies.service';
import { FillNotices, FILL_UNDO_MS as WISH_UNDO_MS } from '../../shared/deck/fill-notices';
import { COPIES_UNREADABLE } from '../../core/copies/copies.service';
import type { WishlistUndo } from '../../core/wishlist/types';
import { WISH_TEXT } from '../../core/wishlist/wishlist';
import { CARD_DATA_REASON, Wishlist } from '../../core/wishlist/wishlist.service';
import { type DeckCardCopiesView, deckCardCopies, fillableCopies } from '../../shared/deck-detail/copies-view';
import { NOTICE_POSITION, noticeOptions } from '../../shared/sync/notice';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { EDITOR_TEXT } from '../../shared/deck-editor/editor-draft';
import { type DeckFormats, type DeckZones, deckFormats, formatLegality } from '../../shared/deck-detail/format-legality';
import { DeckStatsCompact, openDeckStats } from '../../shared/deck-stats/deck-stats-compact';
import { openTestDraw } from '../../shared/test-draw/open-test-draw';
import { SHARING_TEXT, SHARING_UNDO_MS, Sharing } from '../../core/sharing/sharing.service';
import { HiddenBadge } from '../../shared/deck/hidden-badge';
import { isDeckHidden } from '@shared/sharing';
import type { StoredSharing } from '../../shared/storage/records';
import { deckCards } from '../../shared/storage/records';
import { PriceData } from '../../core/prices/price-data';
import { PriceChip } from '../../shared/prices/price-chip';
import { PriceAttribution } from '../../shared/prices/card-price';
import { type DeckStep, deckChipName, deckChipText, deckTotalOnly, deckTotals, nextStep, noPriceText } from '../../shared/prices/prices';
import { computeDeckStats, statsShowable } from '../../core/decks/deck-stats';
import { catalogId } from '../../core/decks/printing-of';
import { afterPaint } from '../../shared/skeleton';
import { OnePress } from '../../shared/second-press';
import { BackLink } from '../../shared/back-link';

/** The body's device storage seam, still found here by the specs of this and the neighbouring pages. */
export { DEVICE_STORAGE } from '../../shared/deck-detail/deck-body';

const EMPTY_ZONES: DeckZones = { legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [] };

/**
 * DECK-091: reads a deck record as stored (raw JSON), for one the store refuses because it has a newer
 * `schemaVersion`; Deck detail then shows it read-only. Replaceable in tests (the stores there use a memory backend).
 */
export const RAW_DECK_RECORD = new InjectionToken<(id: string) => string | null>('RAW_DECK_RECORD', {
  providedIn: 'root',
  factory: () => (id) => {
    try {
      return globalThis.localStorage?.getItem(`${STORAGE_KEYS.deckPrefix}${id}`) ?? null;
    } catch {
      return null;
    }
  },
});

type Phase = 'loading' | 'ready' | 'not-found';

interface Loaded {
  deck: UserDeck;
  readOnly: boolean;
  view: DeckOwnershipView;
  tile: DeckTileSummary;
  catalog: CollectionCatalogView | null;
  /** The shared pool for Lock in (SHARE-020); null while ownership is unavailable. */
  pool: SharedPool | null;
  /** SHARE-061: the lock store could not be read (locks ignored, Lock in / Unlock refused). */
  locksUnreadable: boolean;
  /** OWN-062: the collection or its tags could not be read. */
  collectionUnreadable: boolean;
  banUnknown: boolean;
  /** OWN-149…151 (H-720): the deck in its main format (the deck's verdict) and one chip per other format. */
  formats: DeckFormats;
  /** SPEC-015 folders (H-722): names and "used for decks" for the card details; null = none or unreadable. */
  folders: StoredFolders | null;
  /** OWN-147 / COPY-104: the folders record could not be read (Fill, Move here are unavailable). */
  foldersUnreadable: boolean;
  /** WISH-055 (H-729): why "Add to wishlist" can't work now (the button is `aria-disabled`), or null. */
  wishlistBlocked: string | null;
  tags: StoredTags | null;
  /** OWN-174 (H-1104): "I own this deck" as the page's data offers it, or null (nothing to add, or it can't run). */
  ownOffer: OwnDeckOffer | null;
}

const PHONE = '(max-width: 39.99rem)';
const DELETE_UNDO_MS = 10_000;
const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const EMPTY_CODES: StoredPrintingCodes = { schemaVersion: 1, updatedAt: '', codes: {} };

/** Local calendar date as `YYYY-MM-DD` (SPEC-002 LEGAL-R02 "today"). */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Deck detail (`/decks/:id`; SPEC-005 OWN-010, OWN-011, OWN-110…119; brief brain/04-UI/Decks.md §6–§10 as changed by
 * RJ's H-260 answers; Decks Components §5, §8, §9, §11, §12, §13). One scrolling page: the header with the summary and
 * the completion percentage (`view.summary.completionPercent`, as it is), then the shared `app-deck-body` (section bar,
 * Card / List view, sections and, from 64rem, the panel with the Card and Missing tabs). Below 64rem a press opens the
 * card dialog and the missing list sits under the header. Rename only (no card editor, DECK-080 deferred).
 *
 * Every number comes from `computeDeckOwnership` / `summarizeDeck` over all decks and one `computeDeckPool` run, as on
 * the list (OWN-073). Lock in / Unlock is H-060's shared `app-lock-actions`, since H-662 an icon-only toggle right after
 * the deck name (no lock badge or lock date in the header); a lock change re-reads the page through `DeckLocks.changed`.
 */
@Component({
  selector: 'app-deck-detail',
  imports: [
    PriceChip,
    PriceAttribution,
    BackLink,
    RouterLink,
    GuestBanner,
    EmptyState,
    Icon,
    DeckBody,
    DeckCardContent,
    DeckMissing,
    DeckSkeleton,
    LockActions,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatDivider,
    DeckStatsCompact,
    HiddenBadge,
    OnePress,
  ],
  templateUrl: './deck-detail.html',
  styleUrl: './deck-detail.scss',
  host: {
    '(window:focus)': 'checkToday()',
    '(document:visibilitychange)': 'checkToday()',
  },
})
export class DeckDetail {
  /** R-06 (H-788): the pre-load paint wait counts as pending work (shared/skeleton.ts). */
  private readonly pendingTasks = inject(PendingTasks);
  /** The deck id from the route. Another deck's link (an "Other decks" row) changes it in place. */
  readonly deckId = input.required<string>();

  private readonly app = inject(AppStores);
  /** H-679: signed-out guest test data (memory only): the guest banner shows (TEST-063). */
  protected readonly guest = this.app.guest;
  private readonly stores = this.app.stores;
  private readonly cardData = inject(CardData);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly pageNotices = inject(PageNotices);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly deckImport = inject(DeckImport);
  private readonly collectionImport = inject(CollectionImport);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly rawRecord = inject(RAW_DECK_RECORD);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly deckLocks = inject(DeckLocks);
  private readonly listFocus = inject(DeckListFocus);
  private readonly copiesService = inject(Copies);
  private readonly fillNotices = inject(FillNotices);
  private readonly wishlist = inject(Wishlist);
  /** H-833 (SPEC-018 FRND-041): the owner's hide settings; null until read (or unreadable: nothing shown as hidden). */
  private readonly sharingService = inject(Sharing);
  private readonly sharing = signal<StoredSharing | null>(null);
  protected readonly sharingText = SHARING_TEXT;
  /** FRND-041: this deck is hidden from friends (independent of the lock, FRND-044). */
  protected readonly deckHidden = computed(() => {
    const d = this.loaded();
    return !!d && isDeckHidden(this.sharing(), d.deck.id);
  });
  /** A second press while the write runs does nothing. */
  private wishlistBusy = false;

  // ---- SPEC-021 PRICE-062, PRICE-063 / OWN-172 (b) to (e) (H-1513): the deck chip
  protected readonly prices = inject(PriceData);
  /** PRICE-062 (c): not saved; another deck, a reload or coming back starts on Deck total. */
  protected readonly deckStep = signal<DeckStep>('deck');
  protected readonly deckChip = computed(() => {
    const d = this.loaded();
    if (!d?.catalog || !this.prices.shown()) return null;
    const doc = this.prices.doc();
    const cards = d.catalog.cards;
    const def = (k: string) => cards[k]?.defaultPrintingId;
    const holdings = d.view.ownershipAvailable ? d.pool?.places?.byDeck[d.deck.id]?.cards : undefined;
    if (!holdings) {
      // PRICE-063 / OWN-062: ownership unavailable: the deck total only, every copy at the default printing; plain.
      const need: Record<string, number> = {};
      for (const c of deckCards(d.deck)) need[c.cardKey] = (need[c.cardKey] ?? 0) + c.qty;
      const t = deckTotalOnly(doc, need, def);
      return { cycles: false, text: deckChipText('deck', t), label: deckChipName('deck', t, false), tooltip: noPriceText(t.noPrice) || null, reserve: [] as string[] };
    }
    const catalog = d.catalog;
    const totals = deckTotals(doc, holdings, def, (k, id) => catalogId(catalog, k, id));
    const step = this.deckStep();
    const t = totals[step];
    // Brief H-1511 §3.1: the other two texts are reserved, so the row never shifts.
    const reserve = (['deck', 'collected', 'missing'] as const).filter((s) => s !== step).map((s) => deckChipText(s, totals[s]));
    return { cycles: true, text: deckChipText(step, t), label: deckChipName(step, t), tooltip: noPriceText(t.noPrice) || null, reserve };
  });
  /** PRICE-062 (b), (d): a press cycles; focus stays on the button and the new text is announced politely. */
  protected cycleDeckChip(): void {
    this.deckStep.update(nextStep);
    const c = this.deckChip();
    if (c) this.status.set(c.text);
  }

  protected readonly text = DETAIL_TEXT;
  protected readonly statsShowable = statsShowable;
  protected readonly phase = signal<Phase>('loading');
  protected readonly loaded = signal<Loaded | null>(null);
  protected readonly view = computed(() => this.loaded()?.view ?? null);
  /** OWN-129 / OWN-138 (b): the deck's stats from the stored deck and the card data; null = card data not loaded. */
  protected readonly deckStats = computed(() => {
    const l = this.loaded();
    return l?.catalog ? computeDeckStats(l.deck, l.catalog.cards) : null;
  });
  /** OWN-149: main format and chips; before the first load a not-computed Standard with no chips. */
  protected readonly formats = computed((): DeckFormats => this.loaded()?.formats ?? { main: formatLegality(null, null, EMPTY_ZONES, 'standard', this.today), chips: [] });
  /** A polite status line (OWN-111 (b), OWN-119 (b)). */
  protected readonly status = signal('');
  protected readonly banDismissed = signal(false);

  // ---- layout
  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly isDesktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: true });

  // ---- header
  protected readonly header = computed(() => {
    const v = this.view();
    return v ? headerSummary(v) : null;
  });
  /** OWN-156 (d) (H-788): the ownership meter's fill (0…1); null = no meter. */
  protected readonly meter = computed(() => {
    const v = this.view();
    return v ? ownershipMeter(v) : null;
  });
  protected readonly source = computed(() => {
    const d = this.loaded();
    return d ? sourceParts(d.deck) : { pilot: null, sourceUrl: null };
  });
  protected readonly locked = computed(() => this.view()?.lock?.locked ?? false);
  /** H-665 (SHARE-094 (a)): what the card dialog / panel's per-name Lock / Unlock reads. */
  protected readonly lockContext = computed((): NameLockContext | null => {
    const d = this.loaded();
    return d ? { deck: d.deck, pool: d.pool, readOnly: d.readOnly, locksUnreadable: d.locksUnreadable } : null;
  });
  /** OWN-143: copies Fill with free copies could move now (0 hides it: locked, read-only, unreadable, nothing free). */
  protected readonly fillable = computed(() => {
    const d = this.loaded();
    if (!d || d.readOnly || d.foldersUnreadable || this.locked()) return 0;
    return fillableCopies(d.pool?.places, d.deck.id);
  });
  /** OWN-174 (c) (H-1104): the button is absent for a guest and whenever IMP-085 doesn't offer the action. */
  protected readonly ownable = computed(() => !this.guest() && !!this.loaded()?.ownOffer);
  /** A second press while the test data question or the removal runs does nothing. */
  private ownBusy = false;
  protected readonly nameExpanded = signal(false);
  /** H-668: the clamped name overflows its two lines (measured on render and resize). */
  protected readonly nameOverflows = signal(false);
  /** H-668: the name is a toggle only when it is (or was, while expanded) actually clamped. */
  protected readonly nameInteractive = computed(() => this.nameOverflows() || this.nameExpanded());
  private readonly nameText = viewChild<ElementRef<HTMLElement>>('nameText');
  protected readonly descExpanded = signal(false);
  protected readonly descOverflows = signal(false);
  private readonly desc = viewChild<ElementRef<HTMLElement>>('desc');

  /** The card picked in the body's panel; null = the first card (OWN-111 (b)). Never stored. */
  protected readonly picked = signal<string | null>(null);
  /** OWN-161 (c): the Missing disclosure below 64rem; in memory only, collapsed whenever a deck opens. */
  protected readonly missingOpen = signal(false);

  private loadSeq = 0;
  private reloadScheduled = false;
  private today = localToday();
  private destroyed = false;
  private loadedId: string | null = null;
  /** Set once a delete is under way: the page is leaving, so lock-change re-reads are skipped. */
  private leaving = false;

  constructor() {
    this.prices.want(); // PRICE-112: Deck detail shows the deck chip
    // OWN-084 / COLL-093 (e): this deck's scroll position, saved when the page is left (the component is reused from
    // deck to deck, so the key is read then); restored by afterBack().
    saveListScrollOnLeave(this.router, () => `/decks/${this.deckId()}`, () => this.phase() === 'ready', DECK_CARDS);
    // A new id (first load, or another deck's link): reset what belongs to the old deck and read again.
    effect(() => {
      const id = this.deckId();
      untracked(() => {
        this.picked.set(null);
        this.missingOpen.set(false);
        this.descExpanded.set(false);
        this.nameExpanded.set(false);
        this.banDismissed.set(false);
        this.deckStep.set('deck'); // PRICE-062 (c)
        this.loadedId = null;
        void this.load(id, true);
      });
    });

    // Document title: "<deck name> | Rift Builder" (brief §6; the pipe joins tab-title parts only).
    effect(() => {
      const d = this.loaded();
      const phase = this.phase();
      if (phase === 'ready' && d) this.title.setTitle(pageTitle(d.deck.name));
      else if (phase === 'not-found') this.title.setTitle(pageTitle('Deck detail'));
    });

    // H-668: the name is interactive only when the two-line clamp actually cuts it (no polling: ResizeObserver).
    effect((onCleanup) => {
      const el = this.nameText()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') {
        this.nameOverflows.set(false);
        return;
      }
      const measure = () => {
        if (!untracked(this.nameExpanded)) this.nameOverflows.set(el.scrollHeight > el.clientHeight + 1);
      };
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      measure();
      onCleanup(() => ro.disconnect());
    });

    // OWN-010 (c): "Show more" only when the description is longer than three lines.
    effect((onCleanup) => {
      const el = this.desc()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') {
        this.descOverflows.set(false);
        return;
      }
      const measure = () => {
        if (!this.descExpanded()) this.descOverflows.set(el.scrollHeight > el.clientHeight + 1);
      };
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      measure();
      onCleanup(() => ro.disconnect());
    });

    // OWN-070 / OWN-071: another tab changed the stores → recompute in place (scroll, selection and dialog stay).
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || (e.key.startsWith(KEY_PREFIX) && e.key !== STORAGE_KEYS.viewState)) this.scheduleReload();
    };
    addEventListener('storage', onStorage);
    this.deckImport.saved.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    this.collectionImport.written.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    this.collectionImport.undoEnded.pipe(takeUntilDestroyed()).subscribe(() => void this.keepFocus());
    // H-679: the catalog source changed (a pull brought test data): read again, so "Card data not loaded" clears.
    this.cardData.sourceChanged.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    inject(GuestTestData).changed.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    // SHARE-029 / SHARE-064: a lock change this tab wrote raises no storage event; recompute in place.
    this.deckLocks.changed.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    // H-722: an auto-fill, Fill, Move here or Undo this tab wrote (COPY-025: the fill changes at once, OWN-070).
    this.copiesService.changed.pipe(takeUntilDestroyed()).subscribe(() => this.scheduleReload());
    // H-833: a hide or show (this tab) or a pull / another tab (storage event) re-reads the hide settings.
    this.sharingService.changed.pipe(takeUntilDestroyed()).subscribe(() => void this.readSharing());
    addEventListener('storage', this.onSharingStorage);
    this.app.written.pipe(takeUntilDestroyed()).subscribe(() => void this.readSharing());
    void this.readSharing();
    this.destroyRef.onDestroy(() => {
      removeEventListener('storage', this.onSharingStorage);
      this.destroyed = true;
      removeEventListener('storage', onStorage);
    });
  }

  // ---------------------------------------------------------------- data

  private scheduleReload(): void {
    if (this.reloadScheduled) return;
    this.reloadScheduled = true;
    const run = () => {
      this.reloadScheduled = false;
      if (!this.destroyed && !this.leaving) void this.load(this.deckId(), false);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 0);
  }

  /** Reads the page again now and resolves on the newest read, also when another one overtook this. */
  private async reloadNow(): Promise<void> {
    const id = this.deckId();
    let seq: number;
    do {
      const read = this.load(id, false);
      seq = this.loadSeq;
      await read;
    } while (seq !== this.loadSeq && !this.destroyed && this.deckId() === id);
  }

  /** OWN-072: a new local date while the page is open → ban status and legality on the next focus or visibility. */
  protected checkToday(): void {
    if (this.doc.visibilityState === 'hidden') return;
    const now = localToday();
    if (now === this.today) return;
    this.today = now;
    this.scheduleReload();
  }

  private async load(id: string, first: boolean): Promise<void> {
    const seq = ++this.loadSeq;
    const current = () => seq === this.loadSeq && !this.destroyed;
    if (first) {
      this.phase.set('loading');
      this.loaded.set(null);
    }
    // R-06 (H-788): while nothing is shown yet, let the frame with the (delayed) skeleton paint before the work.
    if (this.phase() === 'loading') {
      await afterPaint(this.pendingTasks);
      if (!current()) return;
    }
    const result = await this.read(id);
    if (!current()) return;
    if (result === null) {
      // OWN-119 (b): also when the open deck is deleted elsewhere, with a polite status.
      if (this.loadedId === id) this.status.set(DETAIL_TEXT.deletedElsewhere);
      this.loadedId = null;
      this.loaded.set(null);
      this.phase.set('not-found');
      return;
    }
    this.loadedId = id;
    this.loaded.set(result);
    this.phase.set('ready');
    if (first) this.afterBack(id);
  }

  /**
   * H-699 (RJ 2026-11-28): reached by Back / Forward, this deck page gets its scroll position back (OWN-084, COLL-093
   * (e)), then the card dialog that was open when a link in it was followed opens again on its own history entry, on
   * the card it showed (the current step). Desktop has no dialog: the card is selected in the panel instead. A record
   * for a card no longer in the deck opens nothing.
   */
  private afterBack(id: string): void {
    const pos = takeListScroll(this.router, `/decks/${id}`);
    const reopen = takeDialogReopen(this.router, DECK_CARD_DIALOG_KIND);
    if (pos === null && !reopen) return;
    afterNextRender(
      () => {
        void (pos ? restoreListScroll(pos, DECK_CARDS, this.doc) : Promise.resolve()).then(() => {
          const v = this.view();
          if (!reopen || this.destroyed || this.loadedId !== id || !v || !findCard(v, reopen.id)) return;
          if (this.isDesktop()) {
            this.picked.set(reopen.id);
          } else {
            // After the route's view transition: an overlay added mid-transition crashed Chromium (H-699 e2e).
            void routeSettled(this.router).then(() => {
              if (!this.destroyed && this.loadedId === id && this.dialog.openDialogs.length === 0) this.openCard(reopen.id, reopen.token);
            });
          }
        });
      },
      { injector: this.injector },
    );
  }

  /** Reads every input of the engine and computes this deck's view (OWN-025, OWN-073); null = no such deck. */
  private async read(id: string): Promise<Loaded | null> {
    const s = this.stores;
    let deck: UserDeck | null;
    let readOnly = false;
    try {
      deck = await s.decks.get(id);
    } catch {
      // DECK-091: a newer record is shown read-only (and never overwritten); a corrupt one is not shown.
      deck = newerDeckRecord(this.rawRecord(id), id);
      readOnly = deck !== null;
    }
    if (!deck) return null;
    readOnly ||= isReadOnlyDeck(deck);

    let collectionUnreadable = false;
    let foldersUnreadable = false;
    let wishlistUnreadable = false;
    const [decks, locks, collection, tags, printingCodes, folders] = await Promise.all([
      s.decks.list().catch((): UserDeck[] => []),
      s.locks.load().then(
        (l): readonly AnyLock[] => l?.locks ?? [],
        () => null, // SHARE-061: unreadable → locks ignored
      ),
      s.collection.load().catch(() => {
        collectionUnreadable = true; // OWN-062
        return null;
      }),
      s.tags.load().catch(() => {
        collectionUnreadable = true; // OWN-062: exclusions unknown
        return null;
      }),
      s.printingCodes.load().catch(() => null),
      s.folders.load().catch(() => {
        foldersUnreadable = true; // OWN-147 / COPY-104
        return null;
      }),
    ]);
    await s.wishlist.load().catch(() => {
      wishlistUnreadable = true; // WISH-083
    });
    // OWN-063 / OWN-015: a card data or ban list failure degrades the page (banner, "ban status unknown"), never breaks it.
    const catalogResult = await Promise.resolve()
      .then(() => this.cardData.loadCatalog())
      .catch(() => null);
    const catalog = catalogResult?.status === 'ok' ? catalogResult.catalog : null;
    // SPEC-002 data (ban list and formats); `banData` null = "The ban list couldn't load" (OWN-015).
    const legality = await Promise.resolve()
      .then(() => this.cardData.loadLegalityData())
      .catch(() => null);
    const banData = legality?.bans ?? null;

    const all = decks.some((d) => d.id === deck.id) ? decks.map((d) => (d.id === deck.id ? deck : d)) : [...decks, deck];
    let ownership: CollectionOwnership;
    let ownOffer: OwnDeckOffer | null = null;
    if (collectionUnreadable || !catalog) {
      ownership = { status: 'unavailable', locks };
    } else {
      const input: DeckOwnershipInput = {
        collection: collection ?? { schemaVersion: 1, updatedAt: '', catalogVersion: catalog.catalogVersion, cards: {} },
        tags: tags ?? EMPTY_TAGS,
        printingCodes: printingCodes ?? EMPTY_CODES,
        catalog,
      };
      ownership = { status: 'ok', input, shared: computeDeckPool({ decks: all, locks, folders, ownership: input, readOnlyDeckIds: readOnly ? new Set([deck.id]) : undefined }) };
      const places = ownership.shared.places;
      if (places && folders && locks) {
        const held = { schemaVersion: 3 as const, updatedAt: '', locks: deckLocksFrom(locks, all) };
        ownOffer = readOnly ? null : ownDeckOffer({ collection: input.collection, tags: input.tags, folders, decks: all, locks: held, catalog }, places, deck.id);
      }
    }
    const view = computeDeckOwnership(deck, ownership, catalog, banData, this.today);
    const pool = ownership.status === 'ok' ? ownership.shared : null;
    // H-720 (OWN-149, LEGAL-F08 (d)): the deck's verdict is its main format's, evaluated as of today; each other
    // format is a chip. Per-card ban status already follows deck.format (OWN-150, computeDeckOwnership).
    const formats = deckFormats(legality, catalog, deck, deck.format, this.today);
    const main = formats.main;
    const tile = summarizeDeck(deck, view, main.result, main.result ? { id: deck.format, name: main.name } : null);
    return {
      deck,
      readOnly,
      view,
      tile,
      pool,
      locksUnreadable: locks === null,
      catalog,
      collectionUnreadable,
      banUnknown: banData === null,
      formats,
      folders,
      foldersUnreadable,
      tags,
      ownOffer,
      wishlistBlocked: wishlistUnreadable
        ? WISH_TEXT.addMissingUnreadable
        : foldersUnreadable
          ? COPIES_UNREADABLE
          : !catalog
            ? CARD_DATA_REASON
            : null,
    };
  }

  protected async retryCatalog(): Promise<void> {
    await this.cardData.reload();
    await this.load(this.deckId(), false);
  }

  protected fullUrl(card: OwnershipCard): string | null {
    return fullArtUrl(card, this.loaded()?.catalog ?? null);
  }

  // ---------------------------------------------------------------- copies (H-722: OWN-142, OWN-143, COPY-079, COPY-080)

  /** OWN-142: the card's copies view, or null before the copies migration (the SPEC-008 breakdown stays). */
  protected copiesFor(card: OwnershipCard): DeckCardCopiesView | null {
    const d = this.loaded();
    const places = d?.pool?.places;
    if (!d || !places) return null;
    return deckCardCopies({
      places,
      deckId: d.deck.id,
      card,
      folders: d.folders?.folders ?? [],
      tags: d.tags,
      canMove: !d.readOnly && !d.foldersUnreadable && !this.locked(),
      foldersUnreadable: d.foldersUnreadable,
    });
  }

  /** COPY-080 / OWN-143: Fill with free copies, the whole deck (Missing area) or one card (card details). */
  protected fillFree(card?: OwnershipCard): void {
    const d = this.loaded();
    if (!d || d.readOnly || this.locked()) return;
    const after = card ? undefined : () => void this.keepFocus();
    void this.fillNotices.fillFree(d.deck.id, d.deck.name, card?.cardKey, after).then(after);
  }

  /** COPY-079 Move here. */
  protected moveHere(card: OwnershipCard, from: PlaceRef): void {
    const d = this.loaded();
    if (!d || d.readOnly || this.locked()) return;
    void this.fillNotices.moveHere(d.deck.id, d.deck.name, card.cardKey, card.name, from);
  }

  // ---------------------------------------------------------------- "I own this deck" (H-1104: OWN-174 to OWN-177)

  /** The button's press. Over test data it asks to remove that first, then computes the list again (IMP-085 (i)). */
  protected async ownDeck(): Promise<void> {
    if (!this.ownable() || this.ownBusy) return;
    if (this.loaded()?.ownOffer?.testData) {
      this.ownBusy = true;
      try {
        if (!(await this.removeTestDataFirst())) return;
      } finally {
        this.ownBusy = false;
      }
    }
    const d = this.loaded();
    if (this.destroyed || !d) return;
    // Nothing left to add once the test data is gone: the page shows it.
    if (!this.ownable() || !d.ownOffer || d.ownOffer.testData) return this.focusMissing(false);
    const deckId = d.deck.id;
    const ref = openOwnDeckDialog(this.dialog, {
      list: d.ownOffer.list,
      about: () => {
        const now = this.loaded();
        const places = now?.pool?.places;
        return now && places ? ownDeckAbout(now.view, places) : NOTHING_ABOUT;
      },
      commit: (list) =>
        this.collectionImport.commitOwnDeck(deckId, list).catch((): OwnDeckOutcome => ({ status: 'error', message: DETAIL_TEXT.saveFailed })),
      reload: () => this.reloadNow().catch(() => undefined),
      endedAfterClose: (out) => void this.ownDeckEnded(out),
    });
    ref.afterClosed().subscribe(async (result) => {
      if (result) await this.reloadNow(); // added or refused: the state the focus goes to
      if (!this.destroyed) this.focusMissing(result !== 'added');
    });
  }

  /** OWN-176 (b): the review was closed while its write ran. A write that went through shows its own notice. */
  private async ownDeckEnded(out: OwnDeckOutcome): Promise<void> {
    if (out.status !== 'written') {
      const message = out.status === 'error' ? out.message : OWN_DECK_TEXT.changed;
      this.snackBar.open(message, 'OK', noticeOptions('error'));
      return;
    }
    if (this.destroyed) return;
    await this.reloadNow();
    // The button that got the focus back is gone now.
    const active = this.doc.activeElement;
    if (!this.destroyed && (!active || active === this.doc.body || active.matches('[data-test="own-deck"]'))) this.focusMissing(true);
  }

  /** OWN-176 (a), (e): focus on the button (`button`, while it is there), else on the Missing heading. */
  private focusMissing(button: boolean, ifLost = false): void {
    afterNextRender(
      () => {
        if (ifLost && !this.focusLost()) return;
        const own = button ? this.doc.querySelector<HTMLElement>('app-deck-missing [data-test="own-deck"]') : null;
        const heading = this.doc.querySelector<HTMLElement>('app-deck-missing .missing-title');
        const target = own ?? heading ?? (ifLost ? this.doc.querySelector<HTMLElement>('app-deck-body .zone-title') : null);
        if (target) target.focus();
        else refocusAfterDialog(undefined, this.doc);
      },
      { injector: this.injector },
    );
  }

  /**
   * H-2140, WCAG 2.4.3: Fill with free copies and an Undo leave with their button. Focus that would be lost with it goes to
   * the Missing heading, or to the first section's when another tab is open; focus the user has moved stays.
   */
  private async keepFocus(): Promise<void> {
    if (this.destroyed) return;
    await this.reloadNow();
    if (!this.destroyed) this.focusMissing(false, true);
  }

  /** Nothing has focus, or a notice that is closing; an open dialog keeps its own. */
  private focusLost(): boolean {
    const active = this.doc.activeElement;
    return !this.dialog.openDialogs.length && (!active || active === this.doc.body || !!active.closest('mat-snack-bar-container'));
  }

  /** IMP-085 (i) / TEST-050: "Remove test data first."; true once it is removed and the page is read again. */
  private async removeTestDataFirst(): Promise<boolean> {
    const ok = await confirmTestData(this.dialog, { text: TEST_TEXT.addBlocked, confirm: TEST_TEXT.removeButton });
    if (this.destroyed) return false;
    if (!ok) {
      this.focusMissing(true);
      return false;
    }
    try {
      await removeTestData(this.stores, () => Date.now());
    } catch {
      this.snackBar.open(OWN_DECK_TEXT.removeFailed, 'OK', noticeOptions('error'));
      this.focusMissing(true);
      return false;
    }
    await this.reloadNow();
    this.snackBar.open(TEST_TEXT.removed, 'OK', noticeOptions('success'));
    return !this.destroyed;
  }

  // ---------------------------------------------------------------- card dialog (OWN-113)

  protected openCard(id: string, historyToken: string | null = null): void {
    const data: DeckCardDialogData = {
      cardId: id,
      historyToken,
      card: (cid) => {
        const v = this.view();
        return v ? findCard(v, cid) : null;
      },
      fullUrl: (c) => this.fullUrl(c),
      neighbour: (cid, step) => {
        const v = this.view();
        return v ? neighbourId(v, cid, step) : null;
      },
      locked: () => this.locked(),
      ownershipAvailable: () => this.view()?.ownershipAvailable ?? false,
      lockContext: () => this.lockContext(),
      copies: (c) => this.copiesFor(c),
      fill: (c) => this.fillFree(c),
      moveHere: (c, from) => this.moveHere(c, from),
    };
    const ref = this.dialog.open<DeckCardDialog, DeckCardDialogData, DeckCardDialogResult>(DeckCardDialog, {
      data,
      ariaLabelledBy: DECK_CARD_DIALOG_TITLE_ID,
      restoreFocus: false,
      // H-699 (Brief H-698): phones get the bottom sheet; tablets the centred dialog, sized as before.
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), {
        width: 'min(44rem, calc(100vw - 2 * var(--content-gutter)))',
        maxHeight: 'min(90svh, 52rem)',
      }, historyToken !== null),
    });
    ref.afterClosed().subscribe((result) => {
      if (this.destroyed || result?.navigated) return; // H-699: a link left the page (its scroll is saved as it was)
      if (result?.gone) {
        this.snackBar.open(DETAIL_TEXT.cardLeftDialog, undefined, noticeOptions('success'));
        refocusAfterDialog(undefined, this.doc);
        return;
      }
      const target = result?.cardId ?? id;
      const el = this.doc.querySelector<HTMLElement>(`[data-card="${CSS.escape(target)}"]`);
      if (el) {
        el.scrollIntoView?.({ block: 'nearest' });
        el.focus();
      } else refocusAfterDialog(undefined, this.doc);
    });
  }

  // ---------------------------------------------------------------- header actions

  /** OWN-117 / OWN-151: the Rule check next to the legality label is the main format's ("Rule check: Standard"). */
  protected openRuleCheck(): void {
    const d = this.loaded();
    if (!d) return;
    openRuleCheck(this.dialog, d.formats.main.ruleCheck);
  }

  /** SPEC-023 DRAW-010: Test draw, from the stored deck. */
  protected testDraw(e: Event): void {
    const d = this.loaded();
    if (d) void openTestDraw(this.dialog, this.snackBar, { main: d.deck.main, catalog: d.catalog }, e.currentTarget as HTMLElement);
  }

  /** RJ 2026-12-01: the compact header card's Expand opens the full Deck stats in a dialog. */
  protected openStats(): void {
    openDeckStats(this.dialog, this.deckStats);
  }

  /** OWN-052 / OWN-053: the DECK-085 layout, or the merged list. */
  protected async copyMissing(mode: CopyMode): Promise<void> {
    const v = this.view();
    if (!v) return;
    await this.copyText(mode === 'sections' ? v.missingText : mergedMissingText(v.missing), DETAIL_TEXT.missingCopied);
  }

  /**
   * OWN-152 / WISH-050…056 (H-729): add this deck's shortfall to the wishlist in one write, no dialog. It never
   * changes the deck (read-only decks included). The notice offers Undo for 10 s when something was added.
   */
  protected async addToWishlist(): Promise<void> {
    const d = this.loaded();
    if (!d || this.guest() || this.wishlistBusy) return;
    if (d.wishlistBlocked !== null) {
      this.pageNotices.info(this.snackBar, d.wishlistBlocked);
      return;
    }
    this.wishlistBusy = true;
    const from = this.pageNotices.current();
    const pin = this.app.pin();
    // H-1050 (b): the control that had focus before the action (Add to wishlist) gets it back after Undo.
    const before = this.doc.activeElement instanceof HTMLElement && this.doc.activeElement !== this.doc.body ? this.doc.activeElement : null;
    try {
      const r = await this.wishlist.addMissing(d.deck.id, d.readOnly ? d.deck : undefined);
      if (!pin.valid()) return;
      if (r.status === 'unavailable') {
        this.pageNotices.info(this.snackBar, r.reason, from);
        return;
      }
      if (r.notice.kind === 'info') {
        this.pageNotices.info(this.snackBar, r.notice.text, from);
        return;
      }
      // WISH-054 (a) / OWN-152 (c): "Added <m> cards." (H-1423's W7 form; the H-1422 merge keeps it, Copy Review DECK-C14).
      const ref = this.snackBar.open(r.notice.text, 'Undo', { duration: WISH_UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
      // H-681: a sign-in, sign-out or guest switch inside the window ends the Undo.
      const ended = pin.ended.subscribe(() => ref.dismiss());
      ref.afterDismissed().subscribe(() => ended.unsubscribe());
      ref.onAction().subscribe(() => {
        this.refocus(before);
        if (pin.valid()) void this.undoWishlistAdd(r.undo);
      });
    } catch (err) {
      this.snackBar.open(saveErrorText(err), 'OK', noticeOptions('error'));
    } finally {
      this.wishlistBusy = false;
    }
  }

  /**
   * H-1050 (b), WCAG 2.4.3: the Undo button leaves with its notice; focus goes back to the control that had it before
   * the action, or to the Add to wishlist button when that control is gone (never to `<body>`).
   */
  private refocus(before: HTMLElement | null): void {
    const target = before?.isConnected ? before : this.doc.querySelector<HTMLElement>('[data-test="add-to-wishlist"]');
    target?.focus();
  }

  /** WISH-054 (a): Undo, one write; an entry changed since is left as it is. */
  private async undoWishlistAdd(undo: WishlistUndo): Promise<void> {
    try {
      const r = await this.wishlist.undo(undo);
      if (r === 'unavailable') this.snackBar.open(WISH_TEXT.unreadable, undefined, noticeOptions('error'));
      else if (r.partial) this.snackBar.open(WISH_TEXT.undidPart, undefined, noticeOptions('success'));
    } catch (err) {
      this.snackBar.open(saveErrorText(err), 'OK', noticeOptions('error'));
    }
  }

  /** DECK-085 Export: copy the deck list. */
  protected async copyDeckList(): Promise<void> {
    const d = this.loaded();
    if (d) await this.copyText(exportDeckText(d.deck, d.catalog), DETAIL_TEXT.deckListCopied);
  }

  /** DECK-085 Export: download `<name>.txt`. */
  protected downloadDeckList(): void {
    const d = this.loaded();
    if (!d) return;
    const blob = new Blob([exportDeckText(d.deck, d.catalog)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = this.doc.createElement('a');
    a.href = url;
    a.download = exportFileName(d.deck.name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private async copyText(value: string, done: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.snackBar.open(done, undefined, noticeOptions('success'));
    } catch {
      this.snackBar.open(DETAIL_TEXT.copyFailed, 'OK', noticeOptions('error'));
    }
  }

  /** DECK-084: a copy, unlocked (SHARE-026); the page stays and the snack bar offers Open. */
  protected async duplicate(): Promise<void> {
    const d = this.loaded();
    if (!d || d.readOnly) return;
    const copy = duplicateDeck(d.deck, this.newId(), new Date().toISOString());
    try {
      await this.stores.decks.create(copy);
    } catch (err) {
      this.snackBar.open(saveErrorText(err), 'OK', noticeOptions('error'));
      return;
    }
    this.scheduleReload(); // the shared lines of this deck change too
    // H-833 FRND-045 (d): a Duplicate of a hidden deck starts hidden (no notice of its own).
    if (this.deckHidden()) await this.sharingService.set('deck', [copy.id], true);
    // COPY-038 / OWN-146: the copy holds no placements and takes its own free copies; the notice keeps Open, adds Undo.
    const open = { label: DETAIL_TEXT.open, run: () => void this.router.navigate(['/decks', copy.id]) };
    await this.fillNotices.afterWrite(copy.id, DETAIL_TEXT.duplicated, open);
    this.app.majorAction(); // SYNC-126 (a) 5: Duplicate
  }

  /** OWN-118 / DECK-081: Rename on every deck, locked and tournament decks included; read-only decks excepted. */
  /**
   * OWN-122 / DECK-110 / DECK-123: Edit cards opens `/decks/:id/edit`. A locked deck shows "Can't edit cards. This deck
   * is locked." and stays; a read-only deck (DECK-091) does nothing (its button is `aria-disabled` with the reason).
   */
  protected editCards(): void {
    const d = this.loaded();
    if (!d || d.readOnly) return;
    if (this.locked()) {
      this.pageNotices.info(this.snackBar, EDITOR_TEXT.lockedEdit);
      return;
    }
    void this.router.navigate(['/decks', d.deck.id, 'edit']);
  }

  protected rename(): void {
    const d = this.loaded();
    if (!d || d.readOnly) return;
    const opener = this.doc.activeElement as HTMLElement | null;
    const ref = openRenameDialog(this.dialog, {
      deck: d.deck,
      save: async (result) => {
        try {
          const outcome = await this.stores.decks.update(result.deck, d.deck.updatedAt);
          if (outcome === 'conflict') {
            this.scheduleReload();
            return DETAIL_TEXT.saveConflict;
          }
        } catch (err) {
          return err instanceof ReadOnlyAreaError ? err.message : DETAIL_TEXT.saveFailed;
        }
        await this.load(this.deckId(), false);
        this.snackBar.open(result.nameChanged ? DETAIL_TEXT.renamed : DETAIL_TEXT.changesSaved, undefined, noticeOptions('success'));
        return null;
      },
    });
    ref.afterClosed().subscribe(() => {
      if (!this.destroyed) afterNextRender(() => this.focusMore(opener), { injector: this.injector });
    });
  }

  // H-462: `read: ElementRef`; without it the ref is the MatIconButton instance, which has no nativeElement.
  private readonly moreButtonRef = viewChild('moreButton', { read: ElementRef<HTMLElement> });
  private moreButton(): HTMLElement | undefined {
    return this.moreButtonRef()?.nativeElement;
  }

  /**
   * H-462 (WCAG 2.4.3): after a dialog opened from the More menu closes, focus goes back to More actions (the menu
   * item that opened it is gone). Always moved: the dialog's own restore leaves focus on `<main>`, not `<body>`, so
   * `refocusAfterDialog` alone would keep it there.
   */
  private focusMore(fallback?: HTMLElement | null): void {
    const more = this.moreButton();
    if (more?.isConnected) more.focus();
    else refocusAfterDialog(fallback?.isConnected ? fallback : undefined, this.doc);
  }

  /**
   * DECK-082 / DECK-083 / SHARE-024: confirm, delete the deck and its lock, go to `/decks`, "Deck deleted." with Undo
   * for 10 s; Undo restores the identical record, unlocked.
   */
  protected async delete(): Promise<void> {
    const d = this.loaded();
    if (!d || d.readOnly) return;
    const held = Object.values(d.deck.copies ?? {}).reduce((t, m) => t + Object.values(m).reduce((a, n) => a + n, 0), 0);
    const ok = await confirmDelete(this.dialog, { name: d.deck.name, locked: this.locked(), copies: held });
    if (!ok) {
      afterNextRender(() => this.focusMore(), { injector: this.injector });
      return;
    }
    let removed: UserDeck | null;
    this.leaving = true;
    // H-681: the Undo writes back into the same stores instance, and only while the mode is unchanged.
    const pin = this.app.pin();
    try {
      removed = await pin.stores.decks.delete(d.deck.id);
    } catch (err) {
      this.leaving = false;
      this.snackBar.open(err instanceof ReadOnlyAreaError ? err.message : DETAIL_TEXT.saveFailed, 'OK', noticeOptions('error'));
      return;
    }
    if (!removed) {
      this.leaving = false;
      return;
    }
    // COPY-055: during the 10 s Undo window the deck's copies stay with it (not free); they go to Card Inbox after.
    const copies = this.copiesService;
    copies.holdDeleted(removed);
    // SHARE-024 / SYNC-035 / AC 87: the deck's name locks stay stored, ignored while the deck is gone (SHARE-062), and
    // leave with the deck tombstone when the 10 s Undo window ends; an Undo keeps them as they were.
    const stores = pin.stores;
    const saved = this.deckImport.saved;
    const listFocus = this.listFocus;
    listFocus.request({ kind: 'first' }); // H-462: the first tile, or the empty state's Import deck
    void this.router.navigate(['/decks']);
    const ref = this.snackBar.open(DETAIL_TEXT.deleted, DETAIL_TEXT.undo, { duration: DELETE_UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
    // H-681: a sign-in, sign-out or guest switch inside the window ends the Undo and closes its notice.
    const ended = pin.ended.subscribe(() => ref.dismiss());
    const sharing = this.sharingService;
    ref.afterDismissed().subscribe(({ dismissedByAction }) => {
      ended.unsubscribe();
      copies.releaseDeleted(removed.id);
      // H-833 FRND-045 (a): the delete is final once the Undo window ends: the deck's hide entry becomes a tombstone,
      // pushed with the deck tombstone (both wait for the window); an Undo keeps it hidden.
      if (!dismissedByAction && pin.valid()) void sharing.forget('deck', removed.id, pin.stores);
    });
    ref.onAction().subscribe(async () => {
      if (!pin.valid()) return;
      try {
        listFocus.request({ kind: 'deck', deckId: removed.id }); // H-462: the restored deck's tile
        await stores.decks.create(removed); // SYNC-035: within the window this cancels the tombstone
        saved.next(removed); // the Decks page re-reads its list (DECK-098 seam)
      } catch (err) {
        this.snackBar.open(saveErrorText(err), 'OK', noticeOptions('error'));
      }
    });
  }

  // ---- H-833 Hide from friends (SPEC-018 FRND-041, FRND-044…046)
  private readonly onSharingStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEYS.sharing) void this.readSharing();
  };

  private async readSharing(): Promise<void> {
    const s = await this.sharingService.load();
    if (!this.destroyed) this.sharing.set(s === 'unreadable' ? null : s);
  }

  /**
   * FRND-041: More actions → Hide from friends / Show to friends, on every deck (locked, read-only and tournament decks
   * too). Never locks, unlocks or moves anything (FRND-044). Notice with Undo, 6 s (FRND-046).
   */
  protected async toggleHidden(): Promise<void> {
    const d = this.loaded();
    if (!d) return;
    const r = await this.sharingService.set('deck', [d.deck.id], !this.deckHidden());
    if (r.status === 'unavailable') return void this.snackBar.open(r.reason, 'OK', noticeOptions('error'));
    if (r.status !== 'done' || !r.changed.length) return;
    const ref = this.snackBar.open(this.sharingService.notice(r, false), SHARING_TEXT.undo, {
      duration: SHARING_UNDO_MS,
      politeness: 'polite',
      ...NOTICE_POSITION,
    });
    ref.onAction().subscribe(() => void this.sharingService.undo(r.undo));
  }

  /** `app-lock-actions` saved a change: recompute (DeckLocks.changed does the same; the reload is coalesced). */
  protected lockChanged(): void {
    this.scheduleReload();
  }

  /** H-668: a tap (or Enter / Space) on a clamped name shows it in full, or clamps it again. */
  protected toggleName(): void {
    if (!this.nameInteractive()) return;
    const from = this.nameText()?.nativeElement.offsetHeight ?? 0;
    this.nameExpanded.update((x) => !x);
    afterNextRender(() => playHeight(this.nameText()?.nativeElement, from), { injector: this.injector });
  }

  protected onNameKey(e: KeyboardEvent): void {
    if (!this.nameInteractive()) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.toggleName();
    } else if (e.key === 'Escape' && this.nameExpanded()) {
      e.preventDefault();
      this.nameExpanded.set(false);
    }
  }

  /** H-668: losing focus clamps the name again (tapping elsewhere, Tab away). */
  protected collapseName(): void {
    this.nameExpanded.set(false);
  }

  protected toggleDesc(): void {
    // Brief H-733 S13: the notes grow and shrink over --dur-med (the clamp can't transition, so the height is animated).
    const from = this.desc()?.nativeElement.offsetHeight ?? 0;
    this.descExpanded.update((x) => !x);
    afterNextRender(() => playHeight(this.desc()?.nativeElement, from), { injector: this.injector });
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
