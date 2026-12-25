import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PageNotices } from '../../shared/notice/page-notices';
import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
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
  summarizeDeck,
  type CollectionCatalogView,
  type CollectionOwnership,
  type AnyLock,
  type DeckOwnershipInput,
  type DeckOwnershipView,
  type DeckTileSummary,
  type DeckZone,
  type OwnershipCard,
  type SharedPool,
  type StoredTags,
  type UserDeck,
  type ZoneSection,
} from '../../core/decks';
import { gridMove } from '../../shared/collection/collection-view';
import { CollectionImport } from '../../core/import/collection-import';
import { DECK_SAVE_TEXT, DeckImport, NEW_DECK_ID } from '../../core/import/deck-import';
import { AppStores } from '../../core/storage/app-stores';
import { GuestTestData } from '../../core/test-data/guest-test-data';
import { GuestBanner } from '../collection/guest-banner';
import { KEY_PREFIX } from '../../core/storage/kv-backend';
import { DeckStoreError, STORAGE_KEYS } from '../../core/storage/local-stores';
import { refocusAfterDialog } from '../../core/sync/sync.service';
import { DeckCardContent } from '../../shared/deck-detail/deck-card-content';
import {
  DECK_CARD_DIALOG_KIND,
  DECK_CARD_DIALOG_TITLE_ID,
  DeckCardDialog,
  DeckCardDialogData,
  DeckCardDialogResult,
} from '../../shared/deck-detail/deck-card-dialog';
import { DeckCardRow } from '../../shared/deck-detail/deck-card-row';
import { PHONE as SHEET_PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { takeDialogReopen } from '../../shared/dialog-history';
import { routeSettled } from '../../shared/route-transition';
import { startScopedTransition } from '../../shared/scoped-transition';
import { longJumpStart, playEnter, playHeight } from '../../shared/motion';
import { SectionBox, anchorScrollDelta, captureAnchor } from '../../shared/deck-detail/view-anchor';
import { ListItems, restoreListScroll, saveListScrollOnLeave, takeListScroll } from '../../shared/list-scroll';

/** The page's card tiles / rows for the Back scroll restore, keyed by card id. */
const DECK_CARDS: ListItems = { selector: '[data-card]', key: (el) => el.getAttribute('data-card') };
import type { NameLockContext } from '../../shared/deck-detail/name-lock-action';
import { DeckCardTile } from '../../shared/deck-detail/deck-card-tile';
import { confirmDelete, openRenameDialog, openRuleCheck } from '../../shared/deck-detail/deck-dialogs';
import { CopyMode, DeckMissing } from '../../shared/deck-detail/deck-missing';
import {
  DECK_VIEW_KEY,
  DETAIL_TEXT,
  DeckViewMode,
  ZONE_LABEL,
  cardId,
  duplicateDeck,
  exportDeckText,
  exportFileName,
  findCard,
  firstCardId,
  fullArtUrl,
  headerSummary,
  ownershipMeter,
  isReadOnlyDeck,
  mergedMissingText,
  navLabel,
  neighbourId,
  newerDeckRecord,
  parseViewMode,
  sectionCounts,
  sourceParts,
} from '../../shared/deck-detail/detail-view';
import { DeckListFocus } from '../../shared/deck/deck-list-focus';
import { DeckLocks } from '../../shared/deck/deck-locks.service';
import { LockActions } from '../../shared/deck/lock-actions';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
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
import { BackLink } from '../../shared/back-link';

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

/** OWN-114: where the Card view / List view choice is kept (this device only). Replaceable in tests. */
export const DEVICE_STORAGE = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'> | null>('DEVICE_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  },
});

type Phase = 'loading' | 'ready' | 'not-found';
type PanelTab = 'card' | 'missing';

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
}

const PHONE = '(max-width: 39.99rem)';
const DESKTOP = '(min-width: 64rem)';
/** OWN-110: gap between the sticky bars and a section heading after a jump; the current-section test uses the same line. */
const LAND_GAP = 12;
/** OWN-110: a jump counts as finished after this long without a scroll event (for browsers without `scrollend`, or a
 * jump stopped short). H-1218: it is decided one frame later, after that frame's scroll event (see `armJumpEnd`). */
const JUMP_IDLE_MS = 150;
/** OWN-160: frames after a Card / List switch in which the place is held. */
const PLACE_FRAMES = 6;
/** OWN-110: a jump has arrived within this distance of its target (fractional scroll positions, rounded page height). */
const JUMP_ARRIVED_PX = 1.5;
/** OWN-110: moving this much further from the target during a jump means the user scrolled away. */
const JUMP_AWAY_PX = 40;
/** OWN-110: room left beside the current link when the section bar scrolls sideways to show it. */
const NAV_MARGIN = 8;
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
 * the completion percentage (`view.summary.completionPercent`, as it is), the sticky section bar with the Card / List
 * view toggle, the six sections in Riot order, and on desktop (64rem and wider) the persistent panel with the Card and
 * Missing tabs, the first card selected on load. Below 64rem a press opens the card dialog and the missing list sits
 * under the header. Rename only (no card editor, DECK-080 deferred).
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
    MetaChip,
    BackLink,
    RouterLink,
    GuestBanner,
    EmptyState,
    Icon,
    DeckCardTile,
    DeckCardRow,
    DeckCardContent,
    DeckMissing,
    LockActions,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatDivider,
    DeckStatsCompact,
    HiddenBadge,
  ],
  templateUrl: './deck-detail.html',
  styleUrls: ['./deck-detail.scss', './deck-detail-sections.scss'],
  host: {
    '(window:scroll)': 'onScroll()',
    '(window:scrollend)': 'onScrollEnd()',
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
  private readonly appRef = inject(ApplicationRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly deckImport = inject(DeckImport);
  private readonly collectionImport = inject(CollectionImport);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly rawRecord = inject(RAW_DECK_RECORD);
  private readonly device = inject(DEVICE_STORAGE);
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
  protected readonly zoneLabel = ZONE_LABEL;
  protected readonly statsShowable = statsShowable;
  protected readonly phase = signal<Phase>('loading');
  protected readonly skeletonTiles = [0, 1, 2, 3, 4];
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
  protected readonly nameExpanded = signal(false);
  /** H-668: the clamped name overflows its two lines (measured on render and resize). */
  protected readonly nameOverflows = signal(false);
  /** H-668: the name is a toggle only when it is (or was, while expanded) actually clamped. */
  protected readonly nameInteractive = computed(() => this.nameOverflows() || this.nameExpanded());
  private readonly nameText = viewChild<ElementRef<HTMLElement>>('nameText');
  protected readonly descExpanded = signal(false);
  protected readonly descOverflows = signal(false);
  private readonly desc = viewChild<ElementRef<HTMLElement>>('desc');

  // ---- sections, view mode and selection (OWN-110…114)
  protected readonly mode = signal<DeckViewMode>(parseViewMode(this.readDevice()));
  protected readonly currentZone = signal<DeckZone>('legend');
  /** The card the user picked; null = the first card (OWN-111 (b)). Never stored. */
  private readonly picked = signal<string | null>(null);
  protected readonly selectedId = computed(() => {
    const v = this.view();
    if (!v) return null;
    const p = this.picked();
    return p !== null && findCard(v, p) ? p : firstCardId(v);
  });
  protected readonly selected = computed(() => {
    const v = this.view();
    return v ? findCard(v, this.selectedId()) : null;
  });
  protected readonly tab = signal<PanelTab>('card');
  /** OWN-161 (c): the Missing disclosure below 64rem; in memory only, collapsed whenever a deck opens. */
  protected readonly missingOpen = signal(false);
  /** Roving tab stop per section grid (OWN-038). */
  private readonly active = signal<Partial<Record<DeckZone, number>>>({});
  private readonly panelBody = viewChild<ElementRef<HTMLElement>>('panelBody');

  private loadSeq = 0;
  private reloadScheduled = false;
  private today = localToday();
  private destroyed = false;
  private loadedId: string | null = null;
  /** OWN-110: a section-bar jump in flight (its scroll target and last distance to it), and the section it pinned as current once it ended. */
  private jumping: { zone: DeckZone; top: number; left: number } | null = null;
  private pinned: { zone: DeckZone; y: number } | null = null;
  /** OWN-160 (c): the place a Card / List switch cut short by the page end left; `mode` is the view it was in. */
  private keptPlace: { mode: DeckViewMode; index: number; top: number; endY: number } | null = null;
  /** Ends the frames of `holdPlace()` in progress. */
  private stopHold: () => void = () => undefined;
  private jumpTimer: ReturnType<typeof setTimeout> | undefined;
  private jumpFrame = 0;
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
        this.tab.set('card');
        this.missingOpen.set(false);
        this.stopHold();
        this.keptPlace = null;
        this.active.set({});
        this.descExpanded.set(false);
        this.nameExpanded.set(false);
        this.banDismissed.set(false);
        this.deckStep.set('deck'); // PRICE-062 (c)
        this.loadedId = null;
        void this.load(id, true);
      });
    });

    // OWN-111 (b): a picked card that left the deck is replaced by the first card, with a polite status.
    effect(() => {
      const v = this.view();
      const p = untracked(this.picked);
      if (v && p !== null && !findCard(v, p)) {
        untracked(() => {
          this.picked.set(null);
          this.status.set(DETAIL_TEXT.cardLeft);
        });
      }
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
      this.stopHold();
      this.clearJumpEnd();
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
            this.tab.set('card');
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

  // ---------------------------------------------------------------- sections

  protected sectionCounts(s: ZoneSection): string[] {
    const v = this.view();
    return v ? sectionCounts(s, v) : [];
  }

  protected readonly navLabel = navLabel;
  protected readonly cardId = cardId;

  protected isActive(zone: DeckZone, i: number): boolean {
    return (this.active()[zone] ?? 0) === i;
  }

  /**
   * OWN-110: the section in view gets `aria-current="location"`: the last section whose heading has reached the
   * landing line (the bottom of the sticky bars plus `LAND_GAP`, the same line `jump()` scrolls a heading to). While a
   * jump is in flight the target stays current; after it, the target stays current until the user scrolls the page
   * (a section near the end of the page may not be able to reach the line). H-791: only an arrival ends a jump (or the
   * user scrolling away), so a late `scrollend` of an earlier scroll does not.
   */
  protected onScroll(): void {
    const v = this.view();
    if (!v) return;
    const y = this.scrollY();
    if (this.keptPlace && Math.abs(y - this.keptPlace.endY) >= 2) this.keptPlace = null;
    if (this.jumping) {
      const left = this.jumpDistance(this.jumping.top);
      if (left <= this.jumping.left + JUMP_AWAY_PX) {
        this.jumping.left = left;
        this.armJumpEnd();
        return;
      }
      this.clearJumpEnd();
      this.jumping = null;
    }
    if (this.pinned) {
      if (Math.abs(y - this.pinned.y) < 2) return;
      this.pinned = null;
    }
    const line = this.stickyOffset() + LAND_GAP + 2;
    let current: DeckZone = v.sections[0]?.zone ?? 'legend';
    for (const s of v.sections) {
      const el = this.doc.getElementById(`zone-${s.zone}`);
      if (el && el.getBoundingClientRect().top <= line) current = s.zone;
    }
    this.setCurrentZone(current);
  }

  private scrollY(): number {
    return this.doc.defaultView?.scrollY ?? 0;
  }

  private stickyOffset(): number {
    const header = this.doc.querySelector('.site-header')?.getBoundingClientRect().height ?? 64;
    const bar = this.doc.querySelector('.deck-bar')?.getBoundingClientRect().height ?? 52;
    return header + bar;
  }

  /** Marks the current section and keeps its link visible in the bar by scrolling only the bar (never the page). */
  private setCurrentZone(zone: DeckZone): void {
    if (zone === this.currentZone()) return;
    this.currentZone.set(zone);
    const nav = this.doc.querySelector<HTMLElement>('.section-nav');
    const link = nav?.querySelector<HTMLElement>(`a[data-zone="${zone}"]`);
    if (!nav || !link) return;
    const n = nav.getBoundingClientRect();
    const l = link.getBoundingClientRect();
    // Instant and on the bar only: a page scroll (a jump in flight) is never touched.
    if (l.left < n.left) nav.scrollLeft += Math.floor(l.left - n.left) - NAV_MARGIN;
    else if (l.right > n.right) nav.scrollLeft += Math.ceil(l.right - n.right) + NAV_MARGIN;
  }

  /**
   * OWN-110: an in-page link scrolls the page so the section heading lands just under the sticky bars (smoothly
   * unless reduced motion), focuses the heading and marks the section current at once. The page scroll is the only
   * scroll started; `onScroll` leaves it alone until it ends (`scrollend` at the target, or no scroll event for `JUMP_IDLE_MS`).
   */
  protected jump(e: Event, zone: DeckZone): void {
    e.preventDefault();
    const heading = this.doc.getElementById(`zone-${zone}`);
    const win = this.doc.defaultView;
    if (!heading || !win) return;
    const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    const top = Math.max(0, Math.round(this.scrollY() + heading.getBoundingClientRect().top - this.stickyOffset() - LAND_GAP));
    this.stopHold();
    this.pinned = null;
    this.jumping = { zone, top, left: Infinity };
    this.setCurrentZone(zone);
    heading.focus({ preventScroll: true });
    // Brief H-733 S15: a target more than 1.5 screens away is reached by an instant jump to one screen short of it,
    // then smooth scrolling for the last screen. Short jumps scroll smoothly all the way.
    const pre = longJumpStart(this.scrollY(), top, win.innerHeight);
    if (pre !== null && !reduce) win.scrollTo({ top: pre, behavior: 'instant' });
    win.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    this.armJumpEnd();
  }

  /** How far the page still is from `top`, or from the end of the page when it can't scroll that far. */
  private jumpDistance(top: number): number {
    const max = Math.max(0, this.doc.documentElement.scrollHeight - (this.doc.defaultView?.innerHeight ?? 0));
    return Math.abs(Math.min(top, max) - this.scrollY());
  }

  /** H-791: the `scrollend` of an earlier scroll can arrive right after a jump starts; only an arrival ends the jump. */
  protected onScrollEnd(): void {
    if (this.jumping && this.jumpDistance(this.jumping.top) <= JUMP_ARRIVED_PX) this.endJump();
  }

  /** At the target the section is pinned as current; a jump the user stopped short goes back to the normal test. */
  private endJump(): void {
    const jump = this.jumping;
    if (!jump) return;
    this.clearJumpEnd();
    this.jumping = null;
    if (this.jumpDistance(jump.top) <= JUMP_ARRIVED_PX) this.pinned = { zone: jump.zone, y: this.scrollY() };
    else this.onScroll();
  }

  /**
   * H-1218: the quiet moment is checked again in the next frame, after that frame's scroll event. A long task on the
   * main thread (150 ms or more) lets the timer run before the scroll event of a jump still under way; ending the jump
   * then dropped its target, and a short page's last section was never marked current. A scroll event in that frame
   * re-arms the timer (`onScroll`), so only a page that has really stopped ends the jump.
   */
  private armJumpEnd(): void {
    this.clearJumpEnd();
    const win = this.doc.defaultView;
    this.jumpTimer = setTimeout(() => {
      if (win?.requestAnimationFrame) this.jumpFrame = win.requestAnimationFrame(() => this.endJump());
      else this.endJump();
    }, JUMP_IDLE_MS);
  }

  private clearJumpEnd(): void {
    clearTimeout(this.jumpTimer);
    if (this.jumpFrame) this.doc.defaultView?.cancelAnimationFrame(this.jumpFrame);
    this.jumpFrame = 0;
  }

  /**
   * OWN-114 Card / List. Brief H-733 S1: the section at the reading line stays where it was (the views differ in
   * height, so the browser would otherwise clamp or keep a scroll offset that lands elsewhere), and the cards
   * cross-fade in place (`vt-view-swap`, styles.scss; the header, section bar and panel stay still). Reduced motion
   * or no view transitions: the same anchor, an instant swap. OWN-160: when the other view's page ends first, the
   * page stops at its end and the place is kept in memory; switching straight back returns to it.
   */
  protected setMode(mode: DeckViewMode): void {
    const v = this.view();
    const win = this.doc.defaultView;
    if (mode !== this.mode() && v && win) {
      const zones = v.sections.map((s) => s.zone);
      const line = this.stickyOffset() + LAND_GAP + 2;
      const boxes = this.sectionBoxes(zones);
      const anchor = captureAnchor(boxes, line, this.scrollY());
      const from = this.mode();
      const kept = this.keptPlace;
      this.keptPlace = null;
      const back = kept && kept.mode === mode && Math.abs(this.scrollY() - kept.endY) < 2 ? kept : null;
      void startScopedTransition(
        () => {
          this.mode.set(mode);
          this.appRef.tick();
          if (back) {
            this.holdPlace(() => this.sectionBoxes(zones)[back.index].top - back.top);
          } else if (anchor) {
            const left = () => anchorScrollDelta(anchor, this.sectionBoxes(zones)[anchor.index], line);
            this.holdPlace(left, () => {
              const cut = Math.abs(left()) >= 2;
              this.keptPlace = cut ? { mode: from, index: anchor.index, top: boxes[anchor.index].top, endY: this.scrollY() } : null;
            });
          }
        },
        'vt-view-swap',
        this.doc,
      );
    } else this.mode.set(mode);
    try {
      this.device?.setItem(DECK_VIEW_KEY, mode);
    } catch {
      // a full or blocked storage keeps the choice for this page only
    }
  }

  /**
   * Scrolls by what `left` says is missing, now and over the next `PLACE_FRAMES` frames (the new view can still change
   * height in its first frames), then reports with `placed`. The user's own input, or another switch, ends it.
   */
  private holdPlace(left: () => number, placed?: () => void): void {
    const win = this.doc.defaultView!;
    this.stopHold();
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    let frame = 0;
    let handle = 0;
    const stop = () => {
      win.cancelAnimationFrame(handle);
      for (const type of inputs) win.removeEventListener(type, stop);
      this.stopHold = () => undefined;
    };
    for (const type of inputs) win.addEventListener(type, stop, { passive: true });
    this.stopHold = stop;
    const step = () => {
      const dy = Math.round(left());
      if (dy !== 0) win.scrollBy({ top: dy, behavior: 'instant' });
      placed?.();
      if (++frame > PLACE_FRAMES) stop();
      else handle = win.requestAnimationFrame(step);
    };
    step();
  }

  /** Each section's heading top and section bottom, in viewport coordinates (S1 anchor). */
  private sectionBoxes(zones: readonly DeckZone[]): SectionBox[] {
    return zones.map((z) => {
      const top = this.doc.getElementById(`zone-${z}`)?.getBoundingClientRect().top ?? 0;
      const bottom = this.doc.getElementById(`section-${z}`)?.getBoundingClientRect().bottom ?? top;
      return { top, bottom };
    });
  }

  private readDevice(): string | null {
    try {
      return this.device?.getItem(DECK_VIEW_KEY) ?? null;
    } catch {
      return null;
    }
  }

  /** OWN-038: arrow-key roving inside one section's grid or list (one Tab stop per section). */
  protected onGridKey(e: KeyboardEvent, section: ZoneSection): void {
    const list = e.currentTarget as HTMLElement;
    const buttons = Array.from(list.querySelectorAll<HTMLElement>('[data-card]'));
    const index = buttons.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-card]')!);
    if (index < 0) return;
    const top = buttons[0].offsetTop;
    const cols = Math.max(1, buttons.filter((b) => b.offsetTop === top).length);
    const next = gridMove(e.key, e.ctrlKey || e.metaKey, index, buttons.length, cols);
    if (next === null) return;
    e.preventDefault();
    this.active.update((a) => ({ ...a, [section.zone]: next }));
    buttons[next]?.focus();
  }

  protected onGridFocus(e: FocusEvent, section: ZoneSection): void {
    const list = e.currentTarget as HTMLElement;
    const buttons = Array.from(list.querySelectorAll<HTMLElement>('[data-card]'));
    const i = buttons.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-card]')!);
    if (i >= 0 && i !== this.active()[section.zone]) this.active.update((a) => ({ ...a, [section.zone]: i }));
  }

  /** OWN-038: select the card in the panel (desktop) or open the card dialog (below 64rem). */
  protected press(card: OwnershipCard): void {
    const id = cardId(card);
    if (this.isDesktop()) {
      const changed = this.selectedId() !== id || this.tab() !== 'card';
      this.picked.set(id);
      this.tab.set('card');
      // H-468 (10): tell screen-reader users where the result went (the panel updates silently otherwise).
      this.status.set(DETAIL_TEXT.showing(card.name));
      this.panelBody()?.nativeElement.scrollTo?.({ top: 0 });
      // Brief H-733 S6: the panel's card rises 4 px into place (no direction: any card can be picked).
      if (changed)
        afterNextRender(() => playEnter(this.panelBody()?.nativeElement.firstElementChild, { axis: 'y', shift: '4px' }), {
          injector: this.injector,
        });
      return;
    }
    this.openCard(id);
  }

  // ---------------------------------------------------------------- panel tabs (OWN-111 (c))

  protected selectTab(tab: PanelTab, focus = false): void {
    // Brief H-733 S6: Card / Missing swap their content with a short fade (--dur-fast).
    if (tab !== this.tab())
      afterNextRender(() => playEnter(this.panelBody()?.nativeElement, { dur: '--dur-fast' }), { injector: this.injector });
    this.tab.set(tab);
    if (focus) afterNextRender(() => this.doc.getElementById(`deck-tab-${tab}`)?.focus(), { injector: this.injector });
  }

  protected onTabKey(e: KeyboardEvent): void {
    const order: PanelTab[] = ['card', 'missing'];
    const i = order.indexOf(this.tab());
    let next: PanelTab | null = null;
    if (e.key === 'ArrowRight') next = order[(i + 1) % 2];
    else if (e.key === 'ArrowLeft') next = order[(i + 1) % 2];
    else if (e.key === 'Home') next = 'card';
    else if (e.key === 'End') next = 'missing';
    if (next === null) return;
    e.preventDefault();
    this.selectTab(next, true);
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
    void this.fillNotices.fillFree(d.deck.id, d.deck.name, card?.cardKey);
  }

  /** COPY-079 Move here. */
  protected moveHere(card: OwnershipCard, from: PlaceRef): void {
    const d = this.loaded();
    if (!d || d.readOnly || this.locked()) return;
    void this.fillNotices.moveHere(d.deck.id, d.deck.name, card.cardKey, card.name, from);
  }

  // ---------------------------------------------------------------- card dialog (OWN-113)

  private openCard(id: string, historyToken: string | null = null): void {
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
    if (d) void openTestDraw(this.dialog, { main: d.deck.main, catalog: d.catalog }, e.currentTarget as HTMLElement);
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
