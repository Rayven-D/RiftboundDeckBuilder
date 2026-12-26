import { playEnter } from '../../shared/motion';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location, NgTemplateOutlet } from '@angular/common';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollableWindow,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
  PendingTasks,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { OverlayContainer } from '@angular/cdk/overlay';
import { AddAction, AddMenu, AddMenuData, addMenuConfig, overlayBox } from '../../shared/import/add-menu';
import {
  COLLECTION_ADD_TITLE_ID,
  CollectionAddDialog,
  CollectionAddDialogData,
  CollectionAddResult,
} from '../../shared/import/collection-add-dialog';
import { COMMIT_TEXT } from '../../core/import/collection-import';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { firstValueFrom, map, merge } from 'rxjs';
import { GuestBanner } from './guest-banner';
import { CardData } from '../../core/cards/card-data';
import { pageTitle } from '../../core/page-title';
import type { DeckOwnershipInput, AnyLock, StoredTags } from '../../core/decks';
import { AppStores } from '../../core/storage/app-stores';
import { refocusAfterDialog } from '../../core/sync/sync.service';
import { KEY_PREFIX } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import {
  CARD_DIALOG_KIND,
  CARD_DIALOG_TITLE_ID,
  CardDialog,
  CardDialogData,
  CardDialogResult,
  MarkControl,
} from '../../shared/collection/card-dialog';
import { CollectionTile } from '../../shared/collection/collection-tile';
import { PHONE as SHEET_PHONE, SHEET_HEIGHT, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { addCardsDialogConfig } from '../../shared/add-cards/add-cards-shell';
import {
  SET_CHECKLIST_TITLE_ID,
  SetChecklistDialog,
  SetChecklistDialogData,
  SetChecklistResult,
  setChecklistDialogConfig,
} from '../../shared/set-checklist/set-checklist-dialog';
import { FULL_SCREEN_DIALOG_PANEL, TALL_SHEET_PANEL } from '../../shared/app-dialog';
import { DIALOG_MOTION } from '../../shared/motion';
import { preparedFromList } from '../../shared/import/add-list';
import { Chime } from '../../shared/scan/scan-signals';
import { accountLeft, clearScanLists, sessionStore, type ScanList } from '../../shared/scan/scan-list';
import type { ScanScreen, ScanScreenData, ScanScreenResult } from '../../shared/scan/scan-screen';
import { catalogId, copiesOfPrinting, printingOf } from '../../core/decks/printing-of';
import type { CollectionCatalogView, Printing } from '../../core/decks/types';
import { SyncService } from '../../core/sync/sync.service';
import { ListItems, keepListScroll, restoreListScroll } from '../../shared/list-scroll';
import { takeDialogReopen } from '../../shared/dialog-history';
import { readyForDialog, routeSettled } from '../../shared/route-transition';
import {
  CollectionSort,
  CollectionView,
  DECKS_UNREADABLE,
  PRICE_SORTS,
  SORTS,
  isPriceSort,
  buildCollectionView,
  cardDetail,
  chunkRows,
  gridLayout,
  countLine,
  gridMove,
  ignoredNotice,
  parseUrlQuery,
  queryUnresolved,
  rowHeightFor,
  searchItems,
  showingLine,
  distinctCards,
  sortFromStored,
  sortTiles,
  storedSort,
  urlParams,
  baseEntryId,
  copiesText,
  markedLabel,
  tagTargetOf,
  tileHasMark,
} from '../../shared/collection/collection-view';
import {
  NO_PRICE_RANGE,
  PRICE_PARAM_KEYS,
  type PriceRange,
  parsePriceParams,
  priceActive,
  priceMatches,
  priceParams,
  samePrice,
  tilePrice,
} from '../../shared/collection/price-filter';
import { PriceData } from '../../core/prices/price-data';
import { PriceAttribution } from '../../shared/prices/card-price';
import { PriceChip } from '../../shared/prices/price-chip';
import {
  type CopyPrice,
  type Total,
  collectionTotal,
  formatUsd,
  noPricePart,
  noPriceText,
  placeTotal,
} from '../../shared/prices/prices';
import { kindCount, markedCount } from '@shared/marks';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import {
  CardFilters,
  CardSearchInput,
  FILTER_PARAM_KEYS,
  NO_MATCH_FILTERS,
  buildGroups,
  emptyFilters,
  filterParams,
  filterRecord,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  parseFilterParams,
  pruneFilters,
  urlValue,
} from '../../shared/search/card-search';
import { exportCollectionCsv } from '../../shared/collection/export-csv';
import { EmptyState } from '../../shared/empty-state';
import { FileDrop } from '../../shared/import/file-drop';
import { ImportDialog, ImportDialogData, ImportDialogResult, type ScannedRow } from '../../shared/import/import-dialog';
import { IMPORT_PARAMS, dialogOpener, importFocusTarget, launchDecision } from '../../shared/import/import-launch';
import { CollectionImport } from '../../core/import/collection-import';
import { PageFab } from '../../shared/page-fab';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import type { StoredPrintingCodes } from '../../shared/storage/records';
import { NOTICE_POSITION, noticeOptions } from '../../shared/sync/notice';
import { TEST_TEXT, TestSetId, isTestCollection } from '../../shared/collection/test-data';
import { TEST_DATA_ENABLED } from '../../core/test-data/test-data-flag';
import { GuestTestData } from '../../core/test-data/guest-test-data';
import { loadTestData, removeTestData } from '../../core/test-data/test-data-ops';
import { TestLoadDialog, TestLoadDialogData, TestLoadOutcome, confirmTestData } from './test-data-dialogs';
import { Title } from '@angular/platform-browser';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { computePlaces } from '../../core/copies/copies';
import { NONE } from '../../core/copies/copies';
import type { CopyMove, PlaceRef, PlacesView } from '../../core/copies/types';
import { COPIES_UNREADABLE, Copies, PARTIAL_UNDO_NOTICE } from '../../core/copies/copies.service';
import { deckLocksFrom } from '../../core/decks';
import { FillNotices } from '../../shared/deck/fill-notices';
import type { Folder, StoredFolders, UserDeck } from '../../shared/storage/records';
import {
  CARD_INBOX,
  FOLDER_TEXT,
  MASTER,
  MAX_FOLDERS,
  PlaceNames,
  PlaceSel,
  cardPlaceDetail,
  actionMark,
  copyKeyOf,
  deckBandOf,
  deleteFolderText,
  deletedNotice,
  folderTagLine,
  moveDestinations,
  moveSources,
  movedManyNotice,
  movedNotice,
  parsePlace,
  placeCountLine,
  placeIcon,
  placeName,
  placeParam,
  placeTiles,
  railRows,
  samePlaceSel,
  tileKind,
  useForDecksNotice,
  type DeckBand,
} from '../../shared/collection/places-view';
import { hasNonFoilVersion, hasPromoVersion, markCopiesIn } from '../../shared/collection/foil-option';
import type { MarkName, MarkScope } from '../../core/copies/set-mark';
import { StandInData } from '../../core/prices/stand-in-data';
import { PlaceRail, PlaceSheet, PlaceSheetData, PlaceSheetResult } from '../../shared/collection/place-rail';
import { FolderDialog, FolderDialogData, FolderDialogResult } from '../../shared/collection/folder-dialog';
import { MoveDialog, MoveDialogData, MoveItem } from '../../shared/collection/move-dialog';
import { DeleteCopiesDialog, DeleteCopiesData, DeleteCopiesResult } from '../../shared/collection/delete-copies-dialog';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';
import { afterPaint, skeletonSlots } from '../../shared/skeleton';
import { SHARING_TEXT, SHARING_UNDO_MS, Sharing, type SharingResult } from '../../core/sharing/sharing.service';
import { distinctCardKeys, hiddenSets, isCardHidden, isFolderHidden } from '@shared/sharing';
import type { StoredSharing } from '../../shared/storage/records';
import { closeWith } from '../../shared/dialog/close-with';
import { confirmDialog } from '../../shared/dialog/confirm-dialog';
import { COLLECTION_SELECT_TEXT, removeManyText, spreadMoves } from './collection-select';
import { TagsDialog, type TagsDialogData } from '../../shared/collection/tags-dialog';
import { BulkTagsDialog, type BulkTagsDialogData } from '../../shared/collection/bulk-tags-dialog';
import type { CardDialogTags, CardTagResult } from '../../shared/collection/card-tags';
import {
  BULK_TAG_TEXT,
  type BulkDone,
  type BulkMode,
  type BulkPick,
  TAG_TEXT,
  type TagEdit,
  bulkConfirm,
  bulkFlagEffect,
  bulkNotice,
  bulkTag,
  bulkUndo,
  addTagByLabel,
  assignTag,
  createTag,
  deleteConfirm,
  deleteTag,
  deletedNotice as tagDeletedNotice,
  excludeConfirm,
  flagEffect,
  ownedTargets,
  renameTag,
  setExclude,
  tagUsage,
  unassignTag,
} from '../../shared/collection/tag-edit';
import type { TagId, TagTarget } from '../../shared/storage/records';

type Phase = 'loading' | 'empty' | 'ready' | 'unreadable' | 'catalog-error';

/** SPEC-007 COLL-094 (g) empty state (v0.12, H-174). */
export const COLLECTION_EMPTY = {
  heading: 'Your collection is empty',
} as const;

/** The list's tiles for the COLL-093 (e) Back restore, keyed by entry id (virtual rows: only rendered ones match). */
const COLLECTION_TILES: ListItems = { selector: '[data-entry]', key: (el) => el.getAttribute('data-entry') };
const PHONE = '(max-width: 39.99rem)';
const DESKTOP = '(min-width: 64rem)';

/** Not in SPEC-013: a local store write failed during Remove (storage full or a newer-schema area). */
const MESSAGE_REMOVE_FAILED = "Couldn't remove test data. Reload the page and try again.";

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const EMPTY_CODES: StoredPrintingCodes = { schemaVersion: 1, updatedAt: '', codes: {} };
const EMPTY_FOLDERS: StoredFolders = { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null };
/** COPY-015 / COPY-073: Undo lasts 10 s (H-087 notice rules, at the top). */
const UNDO_MS = 10_000;
/** Brief H-707 §11 (default, proposed). */
export const FOLDERS_UNREADABLE_BANNER = "Folders couldn't be read.";
export const NO_COPIES_HERE = 'No copies here.';

/**
 * `q=…&sort=…` then the SPEC-014 filter keys (SEARCH-070), defaults left out (encodeURIComponent, so a space is `%20`;
 * filter values are already encoded and comma-joined).
 */
function queryString(params: { q: string | null; sort: string | null }, filters: readonly [string, string][]): string {
  return [
    ...Object.entries(params)
      .filter((e): e is [string, string] => e[1] !== null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`),
    ...filters.map(([k, v]) => `${k}=${urlValue(v)}`),
  ].join('&');
}

/** Raw filter params as pairs in SEARCH-070 order, values as `filterParams` gives them (for params not applied yet). */
function rawPairs(record: Readonly<Record<string, string>>): [string, string][] {
  return FILTER_PARAM_KEYS.filter((k) => k in record).map((k) => [k, record[k]]);
}

/** The remembered filter keys (SEARCH-071), or null when the record holds none or something unreadable. */
function storedFilters(v: unknown): Record<string, string> | null {
  if (!v || typeof v !== 'object') return null;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>))
    if (typeof val === 'string' && FILTER_PARAM_KEYS.includes(k)) out[k] = val;
  return Object.keys(out).length ? out : null;
}

/** The remembered price range (COLL-142 (e)): kept with the filters, read like the address. */
function storedPrice(v: unknown): PriceRange {
  const record = (v ?? {}) as Record<string, unknown>;
  return parsePriceParams((k) => (typeof record[k] === 'string' ? (record[k] as string) : null)).range;
}

/** Local calendar date as `YYYY-MM-DD` (SPEC-002 LEGAL-R02 "today"). */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface Loaded {
  ownership: DeckOwnershipInput;
  view: CollectionView;
  /** H-723 (SPEC-015): every place, computed once per load (the UI never computes held or free itself). */
  places: PlacesView;
  /** null = the folders record couldn't be read (COLL-119: Master only, no actions). */
  folders: Folder[] | null;
  decks: UserDeck[];
}

/**
 * Collection page (H-086; brief brain/04-UI/Collection.md rev 3, components
 * brain/04-UI/Collection Components.md): every owned entry as an image-only tile, search, three
 * sorts, read-only card dialog, CSV export, unresolved cards, virtual scroll by rows.
 *
 * "Add to your collection" opens here (COLL-094, SYNC-159: floating button, empty state, `?add=1`, a dropped file);
 * its commit and Undo are `CollectionImport` (H-158, SPEC-003 IMP-072…075): the page stays put and refreshes in place
 * (COLL-091).
 *
 * Seams left on purpose:
 * - H-091: the SPEC-007 parts the brief §9 defers (tags, exclude, steppers, filters, group view).
 *
 * The dialog's Keywords section is SPEC-011 0.3.0 (H-1001): reminder text from the card snapshot, `KEYWORD_INDEX`.
 */
@Component({
  selector: 'app-collection-page',
  imports: [
    GuestBanner,
    EmptyState,
    Icon,
    MetaChip,
    PageFab,
    FileDrop,
    CollectionTile,
    CdkVirtualScrollViewport,
    CdkVirtualScrollableWindow,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    CardSearchBar,
    MatIconButton,
    MatButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    PlaceRail,
    NgTemplateOutlet,
    PriceChip,
    PriceAttribution,
  ],
  templateUrl: './collection-page.html',
  styleUrl: './collection-page.scss',
  host: { '(document:keydown)': 'onDocumentKey($event)' },
})
export class CollectionPage {
  /** R-06 (H-788): the pre-load paint wait counts as pending work (shared/skeleton.ts). */
  private readonly pendingTasks = inject(PendingTasks);
  private readonly stores = inject(AppStores).stores;
  private readonly cardData = inject(CardData);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly injector = inject(Injector);
  private readonly importer = inject(CollectionImport);
  private readonly copies = inject(Copies);
  private readonly fillNotices = inject(FillNotices);
  private readonly title = inject(Title);
  /** H-833 (SPEC-018 FRND-041…047): the owner's hide settings; null until read or while unreadable. */
  private readonly sharingService = inject(Sharing);
  protected readonly sharing = signal<StoredSharing | null>(null);
  protected readonly sharingText = SHARING_TEXT;
  protected readonly hidden = computed(() => hiddenSets(this.sharing()));

  protected readonly phase = signal<Phase>('loading');
  /** COLL-093 (e): a Back navigation to this page restores the list's scroll position once the rows are shown. */
  private restoreScroll = keepListScroll('/collection', () => this.phase() === 'ready', COLLECTION_TILES);
  /** R-06 (H-788): rendered whenever the phase is `loading`, shown after 200 ms by CSS (shared/skeleton.ts). */
  protected readonly skeleton = skeletonSlots(12);
  private readonly loaded = signal<Loaded | null>(null);
  protected readonly view = computed(() => this.loaded()?.view ?? null);

  // ---- query (the search field debounces; the count line and results follow `query`)
  protected readonly query = signal('');
  /** SPEC-014 Collection host filters (COLL-111). */
  protected readonly filters = signal<CardFilters>(emptyFilters());
  /** Filter params read from the URL or memory before the card data is in; applied once the groups are known. */
  private pendingFilters: Record<string, string> | null = null;
  /** `sort` values ignored while the filter params wait (one COLL-062 notice counts both). */
  private sortIgnored = 0;
  protected readonly noMatchFilters = NO_MATCH_FILTERS;
  protected readonly sort = signal<CollectionSort>('set');
  /** COLL-142 (H-1733): the price range and toggle as chosen, linked or remembered; kept while prices aren't shown. */
  private readonly price = signal<PriceRange>(NO_PRICE_RANGE, { equal: samePrice });
  private queryReady = false;

  protected readonly urlNotice = signal<string | null>(null);

  // ---- SPEC-007 0.28 section P: the Collection tag editor (H-1029; RJ 2026-12-09: "Bring the tag editor only to
  // collection"; the rest is *default, proposed*, Open question 19).
  /** The stored tags; null while the tag store can't be read (COLL-126 (c): no Tags button; COLL-128 (f)). */
  protected readonly tagState = signal<StoredTags | null>(null);
  protected readonly tagText = TAG_TEXT;
  /** COLL-126 (c): on the list and on the empty collection, not on the COLL-071 / COLL-090 banners. */
  protected readonly canEditTags = computed(() => (this.phase() === 'ready' || this.phase() === 'empty') && this.tagState() !== null);
  /** The owned entries by tag target, for the "`<c>` copies" counts and the confirmations (COLL-127). */
  private readonly ownedByTarget = computed(() => {
    const own = this.loaded()?.ownership;
    return ownedTargets(own?.collection ?? null, own?.catalog);
  });
  private readonly tagsButton = viewChild<ElementRef<HTMLElement>>('tagsButton');
  /** COLL-027 (a): Select mode's Tags… action (focus comes back to it, (h)). */
  private readonly bulkTagsButton = viewChild('bulkTagsButton', { read: ElementRef<HTMLElement> });
  protected readonly bulkTagText = BULK_TAG_TEXT;
  /** COLL-094 (g) empty state. */
  protected readonly emptyText = COLLECTION_EMPTY;
  private readonly fab = viewChild(PageFab);
  private readonly emptyAdd = viewChild<ElementRef<HTMLButtonElement>>('emptyAdd');
  /** SPEC-007 COLL-131 (H-1106): which button the open Add menu stands on; null while it is closed. */
  protected readonly addMenuOpen = signal<AddMenuData['variant'] | null>(null);
  private addMenuRef: MatDialogRef<AddMenu, AddAction> | null = null;
  /** SPEC-020 (H-1229): the Scan cards view while it is open (one at a time). */
  private scanRef: MatDialogRef<ScanScreen, ScanScreenResult> | null = null;
  private scanOpening = false;
  private readonly sync = inject(SyncService);
  private readonly addFile = viewChild<ElementRef<HTMLInputElement>>('addFile');
  private readonly overlayContainer = inject(OverlayContainer);
  /** COLL-134 (b): the picker's filter, the same as the dialog's own upload (IMP-001; `.xlsx` *default, proposed*). */
  protected readonly importAccept =
    '.csv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  /** SYNC-159 (c): the `add` parameter as the page was opened; handled once. */
  private addParam: string | null = null;
  private addHandled = false;
  protected readonly banDismissed = signal(false);
  protected readonly locksDismissed = signal(false);
  protected readonly decksDismissed = signal(false);
  protected readonly decksUnreadable = DECKS_UNREADABLE;
  protected readonly foldersBanner = FOLDERS_UNREADABLE_BANNER;
  protected readonly noCopiesHere = NO_COPIES_HERE;
  protected readonly master = MASTER;

  // ---- SPEC-013 test data (H-205)
  /** TEST-001 / TEST-040: the build flag; false hides Load and Change set, never the banner or Remove (TEST-041). */
  protected readonly testDataEnabled = inject(TEST_DATA_ENABLED);
  /** TEST-030: the stored collection has cards and the `test-data-` marker. */
  protected readonly testData = signal(false);
  /** H-679: signed-out guest test data (memory only): the guest banner (TEST-063), no imports (TEST-062). */
  protected readonly guest = inject(AppStores).guest;
  private readonly guestData = inject(GuestTestData);
  protected readonly testText = TEST_TEXT;
  private readonly emptyLoad = viewChild<ElementRef<HTMLButtonElement>>('emptyLoad');

  /** Id of the newest `load()`; results of older ones are dropped (H-086 review 2). */
  private loadSeq = 0;
  /** The newest `load`. */
  private lastLoad: Promise<void> = Promise.resolve();
  /** A storage-event reload is scheduled for the next frame (bursts coalesce into one). */
  private reloadScheduled = false;
  /** View-state saves run one after another, so the last query always wins (H-086 review 4). */
  private saveChain: Promise<void> = Promise.resolve();

  /** SPEC-014 SEARCH-061: the Collection host's base set is the user's entries (owned-only, no Owned group). */
  protected readonly searchInput = computed((): CardSearchInput | null => {
    const loaded = this.loaded();
    if (!loaded) return null;
    const v = loaded.view;
    return {
      host: 'collection',
      items: searchItems(v, loaded.ownership.catalog),
      sets: loaded.ownership.catalog.sets,
      banStatus: v.banUnknown ? null : (key) => v.cards.get(key)?.ban.status ?? 'unknown',
      // SEARCH-036 (d): Your tags; an entry's own tag target (`p:<printingId>`, `u:<cardKey>`).
      tags: loaded.ownership.tags,
    };
  });
  /** Groups with data (SEARCH-004): a group the entries have no values for has no button, menu, chip or URL key. */
  protected readonly groups = computed(() => {
    const input = this.searchInput();
    return input ? buildGroups(input) : [];
  });
  protected readonly filtering = computed(() => hasFilters(this.filters()) || !!this.activePrice());
  /** SEARCH-052 (c): which no-match state shows (Include rules text and a mode with no value are not filters). */
  protected readonly noMatchFiltered = computed(() => hasNoMatchFilters(this.filters()) || !!this.activePrice());

  // ---- H-723 places (SPEC-015 COPY-075, SPEC-007 COLL-112…119; Brief H-707)
  /** The `in` value as the URL has it; resolved against the folders once they are read. */
  private readonly rawPlace = signal<string | null>(null);
  protected readonly place = signal<PlaceSel>(MASTER);
  /** SEARCH-038 "Excluded from decks" view (`excluded=1`). */
  protected readonly excludedOnly = signal(false);
  protected readonly folders = computed(() => this.loaded()?.folders ?? null);
  /** H-1821: before the first read is done, what the stored record itself says. */
  private readonly foldersUnreadableAtStart = signal(false);
  protected readonly foldersUnreadable = computed(() => {
    const loaded = this.loaded();
    return loaded ? loaded.folders === null : this.foldersUnreadableAtStart();
  });
  /** The places shown in the rail and used for actions; null while the folders can't be read (COLL-119). */
  protected readonly places = computed(() => (this.loaded()?.folders ? this.loaded()!.places : null));
  protected readonly railRows = computed(() => {
    const v = this.view();
    const rows = v ? railRows(v.totals.copies, this.places(), this.folders(), this.hidden().folders, v.unresolved) : [];
    const total = this.placeTotalOf();
    if (!this.isDesktop()) return rows; // COLL-138 (b): below 64rem only the place header shows a total
    if (!total) return this.prices.pending() ? rows.map((r) => ({ ...r, total: '' })) : rows;
    // PRICE-064 (a) / COLL-138 (b) (H-1513): "Master collection, 12 copies, total $4.40, 2 copies with no price info".
    return rows.map((r) => {
      const t = total(r.sel);
      if (!t) return r;
      const label = r.label.replace(`${r.name}, ${copiesText(r.count)}`, `${r.name}, ${copiesText(r.count)}, total ${formatUsd(t.cents)}`);
      return { ...r, total: formatUsd(t.cents), label: `${label}${noPricePart(t.noPrice)}`, ...(t.noPrice ? { totalTooltip: noPriceText(t.noPrice) } : {}) };
    });
  });
  /** SPEC-021 (H-1513): prices for this page (PRICE-112: asked for once the page shows). */
  protected readonly prices = inject(PriceData);
  /** COLL-143, PRICE-146: holds the list of printings that have a promo version. */
  private readonly standIns = inject(StandInData);
  // ---- COLL-141, COLL-142 (H-1733): with prices not shown (COLL-142 (g)) there are no price sorts, filter or chips.
  /** The Sort control's options. */
  protected readonly sorts = computed(() => (this.prices.shown() ? [...SORTS, ...PRICE_SORTS] : SORTS));
  /** The order the list is in: a price sort with no prices to read is the default order. */
  protected readonly shownSort = computed((): CollectionSort =>
    isPriceSort(this.sort()) && !this.prices.shown() ? 'set' : this.sort(),
  );
  /** The bar's price filter; null = not offered. */
  protected readonly priceFilter = computed(() => (this.prices.shown() ? this.price() : null));
  private readonly activePrice = computed(() => {
    const p = this.priceFilter();
    return p && priceActive(p) ? p : null;
  });
  /** PRICE-130: each tile's one-copy price, from the document already held; null while prices aren't shown. */
  private readonly tilePrices = computed((): ReadonlyMap<string, CopyPrice> | null => {
    const v = this.view();
    if (!v || !this.prices.shown()) return null;
    const doc = this.prices.doc();
    const catalog = this.loaded()?.ownership.catalog;
    const id = (t: { cardKey: string; printingId: string | null }) =>
      catalog && t.printingId ? catalogId(catalog, t.cardKey, t.printingId) : t.printingId; // CARD-087 (d)
    return new Map(
      v.tiles.map((t) => [
        t.entryId,
        tilePrice(doc, { kind: t.kind, printingId: id(t), mark: t.mark }, v.cards.get(t.cardKey)?.card.defaultPrintingId),
      ]),
    );
  });
  private centsOf(entryId: string): number | null {
    return this.tilePrices()?.get(entryId)?.cents ?? null;
  }
  /** PRICE-131: the tile's price chip, only while a price sort is on. */
  protected chipPrice(entryId: string): CopyPrice | null {
    return isPriceSort(this.shownSort()) ? (this.tilePrices()?.get(entryId) ?? null) : null;
  }
  /**
   * PRICE-064 / PRICE-065: a place's total, every copy with that place's marks, whatever the search and filters; null
   * while prices are not shown. Without readable folders only Master exists (COLL-119), from the collection record.
   */
  private readonly placeTotalOf = computed((): ((sel: PlaceSel) => Total | null) | null => {
    const loaded = this.loaded();
    if (!loaded || !this.prices.shown()) return null;
    const doc = this.prices.doc();
    const catalog = loaded.ownership.catalog;
    const def = (k: string) => catalog.cards[k]?.defaultPrintingId;
    const idOf = (k: string, id: string) => catalogId(catalog, k, id);
    const known = (k: string) => !!catalog.cards[k];
    const places = this.places();
    const memo = new Map<string, Total>();
    return (sel) => {
      if (!places && sel.kind !== 'master') return null;
      const key = placeParam(sel) ?? 'master';
      let t = memo.get(key);
      if (!t) memo.set(key, (t = places ? placeTotal(doc, places, sel, def, idOf, known) : collectionTotal(doc, loaded.ownership.collection.cards, def, idOf, known)));
      return t;
    };
  });
  /** COLL-138 (b) below 64rem: the selected place's "Total: $4.40" chip, with the no-price part in its name. */
  protected readonly headerTotal = computed(() => {
    const t = this.placeTotalOf()?.(this.place());
    if (!t) return null;
    const text = `Total: ${formatUsd(t.cents)}`;
    return { text, extra: noPricePart(t.noPrice), tooltip: noPriceText(t.noPrice) || null };
  });
  /** H-833 FRND-042: the open folder is hidden from friends. */
  protected readonly folderHidden = computed(() => {
    const f = this.currentFolder();
    return !!f && isFolderHidden(this.sharing(), f.id);
  });
  protected readonly atFolderLimit = computed(() => (this.folders()?.length ?? 0) >= MAX_FOLDERS);
  protected readonly placeTilesAll = computed(() => {
    const v = this.view();
    return v ? placeTiles(v, this.places(), this.place()) : [];
  });
  protected readonly placeName = computed(() => placeName(this.place(), this.folders()));
  protected readonly placeIcon = computed(() => placeIcon(this.place(), this.folders()));
  protected readonly currentFolder = computed(() => {
    const p = this.place();
    return p.kind === 'folder' ? (this.folders()?.find((f) => f.id === p.folderId) ?? null) : null;
  });
  protected readonly tagLine = computed(() => {
    const f = this.currentFolder();
    const places = this.places();
    return f && places ? folderTagLine(places, f) : null;
  });
  /** COLL-115: the deck band per tile in Master and In decks (null = none); undefined elsewhere. */
  protected readonly bands = computed((): ReadonlyMap<string, DeckBand | null> | null => {
    const kind = this.place().kind;
    const loaded = this.loaded();
    if (!loaded || (kind !== 'master' && kind !== 'decks')) return null;
    const names = new Map(loaded.decks.map((d) => [d.id, d.name] as const));
    const out = new Map<string, DeckBand | null>();
    for (const t of this.placeTilesAll()) {
      const b = deckBandOf(loaded.places, names, t.cardKey, copyKeyOf(t.entryId), tileKind(loaded.view, t));
      out.set(t.entryId, b.copies > 0 ? b : null);
    }
    return out;
  });
  protected bandOf(entryId: string): DeckBand | null | undefined {
    const b = this.bands();
    return b ? (b.get(entryId) ?? null) : null;
  }
  /** The place block and the two sections need these names (folders, decks, locks, tags, printing labels). */
  private readonly placeNames = computed((): PlaceNames | null => {
    const loaded = this.loaded();
    if (!loaded) return null;
    // H-1514: a printing's label, whichever of its tiles (unmarked or a mark tile) is there.
    const labels = new Map<string, string>();
    for (const t of loaded.view.tiles) labels.set(`${t.cardKey}|${copyKeyOf(t.entryId)}`, t.printingLabel);
    const locked = new Set(Object.entries(loaded.places.byDeck).filter(([, d]) => d.locked).map(([id]) => id));
    return {
      folders: loaded.folders ?? [],
      decks: loaded.decks,
      locked,
      tags: loaded.ownership.tags,
      printingLabel: (cardKey, ck) => labels.get(`${cardKey}|${ck}`) ?? (ck === 'u' ? 'Printing not specified' : ck),
    };
  });
  /**
   * Select mode (COLL-118 v0.24, H-833): in every place (§11.27). Hide works by card everywhere; Move to… and Remove from
   * collection need a clear From place (Card Inbox or a folder) and readable folders (COPY-024, COPY-026).
   */
  protected readonly selecting = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly selectText = COLLECTION_SELECT_TEXT;
  protected readonly canSelect = computed(() => this.placeTilesAll().length > 0);
  protected readonly selectedTiles = computed(() => {
    const ids = this.selected();
    return this.placeTilesAll().filter((t) => ids.has(t.entryId));
  });
  /** COLL-118 (e) v0.40 (H-1212): "`<n>` cards selected" with the chip "`<c>` copies" (phones: "`<n>` selected"). */
  protected readonly selectionText = computed(() => {
    const tiles = this.selectedTiles();
    const copies = tiles.reduce((s, t) => s + t.count, 0);
    const chip = `${copies} ${copies === 1 ? 'copy' : 'copies'}`;
    if (this.isPhone()) return { text: `${tiles.length} selected`, chip };
    return { text: `${tiles.length} ${tiles.length === 1 ? 'card' : 'cards'} selected`, chip };
  });
  /** FRND-047 (a): K, the distinct cardKeys of the selection. */
  protected readonly selectedKeys = computed(() => distinctCardKeys(this.selectedTiles()));
  /** FRND-047 (b): Show when every key in K is hidden, else Hide (a mix gets hidden). */
  protected readonly bulkHideAction = computed(() => this.sharingService.bulkAction(this.sharing(), this.selectedKeys()));
  /** COLL-118 (e), (f): why an action is `aria-disabled` (null = it works). */
  protected readonly hideReason = computed(() => (this.selectedTiles().length ? null : COLLECTION_SELECT_TEXT.none));
  /** COLL-027 (b): Tags… works in every place; only n = 0 disables it. */
  protected readonly bulkTagsReason = computed(() => (this.selectedTiles().length ? null : COLLECTION_SELECT_TEXT.none));
  /** RJ 2026-12-10: Move to… and Remove work in every place (Master and In decks too), not only Card Inbox or a folder. */
  protected readonly moveReason = computed(() => this.placeReason());
  protected readonly removeReason = computed(() => this.placeReason());
  private placeReason(): string | null {
    if (!this.selectedTiles().length) return COLLECTION_SELECT_TEXT.none;
    if (!this.places()) return COPIES_UNREADABLE;
    return this.selectionSources().length ? null : COLLECTION_SELECT_TEXT.allLocked;
  }
  /**
   * RJ 2026-12-10: where the selected copies are, as moves out of each place (`to` is Card Inbox, a placeholder).
   * A tile's copies are the ones it counts: Master = every place, In decks = every deck, else this place. Card Inbox
   * first, then folders, then decks (Rows order, COPY-070), so free copies go before deck copies. A locked deck keeps
   * its copies (COPY-022), so it is left out; `locked` = true lists only those locked-deck copies instead.
   */
  private selectionSources(locked = false): CopyMove[] {
    const loaded = this.loaded();
    const names = this.placeNames();
    if (!loaded || !names) return [];
    const sel = this.place();
    const inScope = (p: PlaceRef) =>
      sel.kind === 'master' ||
      (sel.kind === 'decks' && p.kind === 'deck') ||
      (sel.kind === 'none' && p.kind === 'none') ||
      (sel.kind === 'folder' && p.kind === 'folder' && p.folderId === sel.folderId);
    const out: CopyMove[] = [];
    for (const t of this.selectedTiles()) {
      const ck = copyKeyOf(t.entryId);
      // COLL-137 (f) (H-1514): a tile's copies are those of its kind.
      const kind = tileKind(loaded.view, t);
      for (const r of loaded.places.byCard[t.cardKey]?.rows ?? []) {
        const count = kind ? kindCount(r.count, r.marks, kind) : r.count;
        if (r.copyKey !== ck || count < 1 || !inScope(r.place)) continue;
        if ((r.place.kind === 'deck' && names.locked.has(r.place.deckId)) !== locked) continue;
        const mark = actionMark(kind, r.marks);
        out.push({ cardKey: t.cardKey, copyKey: ck, ...(mark ? { mark } : {}), count, from: r.place, to: NONE });
      }
    }
    return out;
  }
  /** Hide is card-level, so a write is busy for the whole bar (a second press does nothing). */
  protected readonly selectBusy = signal(false);
  private placeChanges = 0;
  /** Set by an in-app place pick: only then does focus move to the place heading (not on a direct load, H-723 critique). */
  private focusPlace = false;
  private readonly placeHeading = viewChild<ElementRef<HTMLElement>>('placeHeading');
  private readonly pageHeading = viewChild<ElementRef<HTMLElement>>('pageHeading');
  private readonly placeSwitcher = viewChild<ElementRef<HTMLElement>>('placeSwitcher');
  /** The folder's ⋮ ("Folder actions for <name>"): where focus returns after its Rename / Delete dialogs close. */
  private readonly folderMore = viewChild('folderMore', { read: ElementRef<HTMLElement> });
  /** COLL-121 (a): on phones, with places readable, the location switcher is the heading row (the h1 is hidden). */
  protected readonly phoneSwitcher = computed(() => this.isPhone() && this.phase() === 'ready' && !!this.places());
  /** Where focus goes after an in-app place pick: the place heading, else (phones) the switcher, else the h1. */
  private placeFocusTarget(): HTMLElement | undefined {
    return (this.placeHeading() ?? this.placeSwitcher() ?? this.pageHeading())?.nativeElement;
  }
  protected readonly results = computed(() => {
    const v = this.view();
    const input = this.searchInput();
    if (!v || !input) return [];
    const ids = new Set(matchItems(input, this.groups(), { ...this.filters(), text: this.query() }));
    const excludedOnly = this.excludedOnly();
    // COLL-142 (d): tested per tile, so a printing's FOIL tile can match while its unmarked tile does not.
    const price = this.activePrice();
    return sortTiles(
      this.placeTilesAll().filter(
        (t) =>
          ids.has(t.entryId) &&
          (!price || priceMatches(this.centsOf(t.entryId), price)) &&
          (!excludedOnly || this.excludedHere(t.cardKey, t.entryId)),
      ),
      this.shownSort(),
      (t) => this.centsOf(t.entryId),
    );
  });
  /** COLL-015: the name search applies to unresolved cards; they have no card data, so no filter can match them. */
  protected readonly unresolved = computed(() => {
    const v = this.view();
    return v && !this.filtering() ? queryUnresolved(v.unresolved, this.query()) : [];
  });
  protected readonly countText = computed(() => {
    const v = this.view();
    if (!v) return '';
    const all = this.placeTilesAll();
    if (this.query().trim() || this.filtering() || this.excludedOnly()) return showingLine(distinctCards(this.results()), distinctCards(all));
    return this.place().kind === 'master' ? countLine(v.totals.copies, v.totals.cards) : placeCountLine(all);
  });
  /**
   * The phone sheet's live "Show n cards" (SEARCH-053): the distinct cards (not tiles: a tile is one printing) a pending
   * filter set would show with today's text, the unit of the count line (UI sweep 2026-12-13 finding 3).
   */
  protected readonly countMatches = (f: CardFilters, price?: PriceRange | null): number => {
    const input = this.searchInput();
    if (!input) return 0;
    const cardOf = this.cardKeyOf();
    let ids = matchItems(input, this.groups(), { ...f, text: this.query() });
    if (price && priceActive(price)) ids = ids.filter((id) => priceMatches(this.centsOf(id), price));
    return new Set(ids.map((id) => cardOf.get(id) ?? id)).size;
  };
  /** entryId -> cardKey over every tile (for counting distinct cards). */
  private readonly cardKeyOf = computed(() => new Map((this.view()?.tiles ?? []).map((t) => [t.entryId, t.cardKey])));
  private readonly indexOf = computed(() => new Map(this.results().map((t, i) => [t.entryId, i])));

  /** SEARCH-038: the entry holds at least one excluded copy in the current place. */
  private excludedHere(cardKey: string, entryId: string): boolean {
    const places = this.loaded()?.places;
    if (!places) return false;
    const ck = copyKeyOf(entryId);
    const sel = this.place();
    return (places.byCard[cardKey]?.rows ?? []).some(
      (r) =>
        r.excluded &&
        r.copyKey === ck &&
        (sel.kind === 'master' ||
          (sel.kind === 'none' && r.place.kind === 'none') ||
          (sel.kind === 'decks' && r.place.kind === 'deck') ||
          (sel.kind === 'folder' && r.place.kind === 'folder' && r.place.folderId === sel.folderId)),
    );
  }

  // ---- layout
  protected readonly isPhone = toSignal(
    this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)),
    {
      initialValue: false,
    },
  );
  protected readonly isDesktop = toSignal(
    this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)),
    {
      initialValue: true,
    },
  );
  private readonly gridWidth = signal(0);
  /** COLL-123: three across with an 8 px gap on phones; the column minimum decides above 40rem. */
  private readonly layout = computed(() =>
    gridLayout(this.width(), this.tileMin(), this.isPhone() ? 'phone' : this.isDesktop() ? 'desktop' : 'tablet'),
  );
  protected readonly gap = computed(() => this.layout().gap);
  protected readonly cols = computed(() => this.layout().cols);
  protected readonly rowHeight = computed(() =>
    rowHeightFor(this.width(), this.cols(), this.gap()),
  );
  protected readonly rows = computed(() => chunkRows(this.results(), this.cols()));
  /**
   * Rows in the first screen load their images eagerly: any of them can be the LCP image (NG0913,
   * H-095 fix 9). Rows further down stay lazy (COLL-067).
   */
  protected readonly eagerRows = computed(() =>
    Math.ceil((globalThis.innerHeight || 1000) / Math.max(1, this.rowHeight())),
  );
  private readonly width = computed(() => this.gridWidth() || 1152);
  private readonly tileMin = signal(144);

  // ---- roving focus (brief §7)
  protected readonly activeIndex = signal(0);
  private readonly gridHost = viewChild<ElementRef<HTMLElement>>('gridHost');
  private readonly search = viewChild(CardSearchBar);
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  protected readonly stuck = signal(false);
  private dialogOpen = false;
  /** The entry the card dialog's Delete from collection… just deleted from (its own "Deleted n copies" notice wins). */
  private deletedEntry: string | null = null;
  private destroyed = false;

  constructor() {
    this.prices.want(); // PRICE-112: this page shows place totals
    const rem =
      Number.parseFloat(globalThis.getComputedStyle?.(document.documentElement).fontSize ?? '') ||
      16;
    this.tileMin.set(9 * rem);

    // URL ↔ query (COLL-060…063): URL wins; without params the remembered query comes back.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      if (!this.addHandled) this.addParam = p.get(IMPORT_PARAMS.collection);
      void this.applyUrl(p);
    });
    // SYNC-159 (c) / COLL-094 (h), COLL-132 (c): `?add=1` opens the Add menu once the page can import (list or empty state) and is
    // then removed from the address without a history entry; a page that cannot import (unreadable store, no card
    // data) opens nothing and still removes it. Any other value is left alone. The gate is open here (CollectionGate).
    effect(() => {
      const phase = this.phase();
      if (this.addHandled) return;
      const page = this.guest() ? 'cannot' : phase === 'ready' || phase === 'empty' ? 'ready' : phase === 'loading' ? 'waiting' : 'cannot';
      const decision = launchDecision(this.addParam, page);
      if (decision === 'none' || decision === 'wait') return;
      this.addHandled = true;
      untracked(() => {
        this.mirrorUrl();
        if (decision === 'open') afterNextRender(() => void this.openWhenFree(), { injector: this.injector });
      });
    });
    // COLL-133 (a): the Add menu closes when the page stops being importable (sign-out, a banner, Select mode) or the
    // button it stands on goes away (the first cards replace the empty state).
    effect(() => {
      const open = this.addMenuOpen();
      if (!open) return;
      const phase = this.phase();
      const ok = !this.guest() && (open === 'fab' ? phase === 'ready' && !this.selecting() : phase === 'empty');
      if (!ok) untracked(() => this.addMenuRef?.close());
    });
    // SPEC-020 SCAN-004: the Scan cards view closes when the page stops being importable (sign-out, a banner); the
    // camera stops with it (SCAN-080) and its list is discarded.
    effect(() => {
      const phase = this.phase();
      const ok = !this.guest() && (phase === 'ready' || phase === 'empty' || phase === 'loading');
      if (!ok) untracked(() => this.closeScan());
    });
    // SEARCH-043 / SEARCH-063: once the groups are known (and whenever the data changes them) the query is checked
    // against them: waiting URL or remembered params are applied, values no longer offered are dropped with the notice.
    effect(() => {
      const groups = this.groups();
      if (!this.view()) return;
      untracked(() => {
        if (this.pendingFilters) return this.applyPendingNow();
        const cur = this.filters();
        const pruned = pruneFilters(cur, groups);
        if (JSON.stringify(filterRecord(pruned.filters)) === JSON.stringify(filterRecord(cur))) return;
        this.filters.set(pruned.filters);
        if (pruned.dropped) this.showIgnored(pruned.dropped);
      });
    });
    effect(() => {
      const q = this.query();
      const sort = this.sort();
      const filters = this.filters();
      const price = this.price();
      if (!this.queryReady) return;
      untracked(() => {
        this.persistQuery(q, sort, filters, price);
        // COLL-093 (d), but never while a COLL-093 (e) Back restore is still waiting for the rows.
        if (this.restoreScroll === null) this.scrollListToTop();
      });
    });
    // H-723 COPY-075: `in` → the place, once the folders are read; an unknown id (or any `in` while the folders can't be
    // read) shows Master with the COLL-062 notice and leaves the address.
    effect(() => {
      const loaded = this.loaded();
      const raw = this.rawPlace();
      if (!loaded) return;
      untracked(() => {
        const r = parsePlace(raw, loaded.folders);
        if (!samePlaceSel(r.place, this.place())) {
          this.place.set(r.place);
          // Redesign B round 6 (RM-06 b): the new place's cards fade in (the grid only, Brief H-733 S12's pattern).
          this.fadeInPlaceGrid();
        }
        if (r.ignored) {
          this.showIgnored(r.ignored);
          this.rawPlace.set(null);
          this.mirrorUrl();
        }
      });
    });
    // COLL-113 title; a place change resets the scroll and moves focus to the place heading (Brief H-707 §2.3, §12).
    effect(() => {
      const p = this.place();
      const name = this.placeName();
      untracked(() => {
        this.title.setTitle(p.kind === 'master' ? pageTitle('Collection') : pageTitle(name, 'Collection'));
        if (this.placeChanges++ === 0) return;
        this.selecting.set(false);
        this.selected.set(new Set());
        this.activeIndex.set(0);
        const focus = this.focusPlace;
        this.focusPlace = false;
        afterNextRender(
          () => {
            scrollTo({ top: 0 });
            if (focus) this.placeFocusTarget()?.focus({ preventScroll: true });
          },
          { injector: this.injector },
        );
      });
    });
    // COLL-118 (a): a tile that a search or filter hides is deselected (no action touches a card the user can't see).
    effect(() => {
      const shown = new Set(this.results().map((t) => t.entryId));
      const sel = untracked(this.selected);
      if ([...sel].some((id) => !shown.has(id))) this.selected.set(new Set([...sel].filter((id) => shown.has(id))));
    });
    // Keep the roving tab stop on a tile that exists.
    effect(() => {
      const n = this.results().length;
      if (untracked(this.activeIndex) >= n) this.activeIndex.set(0);
    });

    effect((onCleanup) => {
      const host = this.gridHost()?.nativeElement;
      if (!host || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver((entries) => this.gridWidth.set(entries[0].contentRect.width));
      ro.observe(host);
      onCleanup(() => ro.disconnect());
    });
    effect((onCleanup) => {
      const el = this.sentinel()?.nativeElement;
      if (!el || typeof IntersectionObserver === 'undefined') return;
      const io = new IntersectionObserver(([e]) => this.stuck.set(!e.isIntersecting), {
        rootMargin: `-${(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 4) * 16 + 1}px 0px 0px 0px`,
      });
      io.observe(el);
      onCleanup(() => io.disconnect());
    });

    // COLL-073: another tab changed the stores → refresh in place (scroll and dialog stay).
    const onStorage = (e: StorageEvent) => {
      // H-1255 #23 (SCAN-004): signed out in another tab: the scan view closes and this tab's kept list goes.
      if (accountLeft(e, STORAGE_KEYS.syncLog)) {
        clearScanLists(sessionStore());
        this.closeScan();
      }
      if (e.key === STORAGE_KEYS.sharing || e.key === null) void this.readSharing();
      if (e.key === STORAGE_KEYS.sharing) return;
      if (e.key === null || (e.key.startsWith(KEY_PREFIX) && e.key !== STORAGE_KEYS.viewState))
        this.scheduleReload();
    };
    addEventListener('storage', onStorage);
    // COLL-091: a commit or an Undo written in this tab (from any screen) refreshes the list in place.
    this.importer.written.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.scheduleReload());
    // H-723: a move, a folder edit, a delete, an Undo, a migration or a repair changed places.
    this.copies.changed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.scheduleReload());
    // H-833: a hide or show here, a pull (AppStores.written) or another tab (storage) re-reads the hide settings.
    merge(this.sharingService.changed, inject(AppStores).written)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.readSharing());
    void this.readSharing();
    // H-679 TEST-070: the catalog source changed (a first sync or pull brought test data) or a guest Change set
    // wrote: read again, so a "Card data couldn't load" or an empty state shown before it never needs a reload.
    merge(this.cardData.sourceChanged, this.guestData.changed)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.scheduleReload());
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      removeEventListener('storage', onStorage);
      this.closeScan(); // SCAN-004: the page is gone (signed out): the scan view and its list go too
    });

    // H-1749, H-1821: known before the first render, so these banners are drawn with the skeleton, never after it.
    this.testData.set(this.stores.holdsTestCards());
    this.foldersUnreadableAtStart.set(this.stores.foldersUnreadable());
    void this.load(true);
  }

  // ---------------------------------------------------------------- data

  /**
   * One reload per frame however many keys another tab wrote (COLL-073). A hidden tab gets no
   * frames, so it rebuilds once when it is shown again.
   */
  private scheduleReload(): void {
    if (this.reloadScheduled) return;
    this.reloadScheduled = true;
    const run = () => {
      this.reloadScheduled = false;
      if (!this.destroyed) void this.load(false);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 0);
  }

  private load(first: boolean): Promise<void> {
    return (this.lastLoad = this.read(first));
  }

  private async read(first: boolean): Promise<void> {
    const id = ++this.loadSeq;
    const current = () => id === this.loadSeq;
    // R-06 (H-788): while nothing is shown yet, let the frame with the (delayed) skeleton paint before the work.
    if (first || this.phase() === 'loading') {
      await afterPaint(this.pendingTasks);
      if (!current()) return;
    }
    let collection;
    try {
      collection = await this.stores.collection.load();
    } catch {
      if (current()) this.phase.set('unreadable'); // COLL-071, SYNC-033: never overwritten
      return;
    }
    if (current()) this.testData.set(isTestCollection(collection));
    const tagRead = await this.readTags();
    if (!current()) return;
    this.tagState.set(tagRead);
    if (!collection || Object.keys(collection.cards).length === 0) {
      if (!current()) return;
      this.loaded.set(null);
      this.phase.set('empty');
      return;
    }
    const [tags, printingCodes, decks, locks, folderRead] = await Promise.all([
      Promise.resolve(tagRead),
      this.stores.printingCodes.load().catch(() => null),
      this.stores.decks.list().catch(() => null), // flagged
      this.stores.locks.load().then(
        (l): readonly AnyLock[] => l?.locks ?? [],
        () => null, // SHARE-061: unreadable → locks ignored
      ),
      // COPY-104 / COLL-119: an unreadable folders record shows Master only.
      this.stores.folders.load().then(
        (f) => ({ ok: true as const, f }),
        () => ({ ok: false as const, f: null }),
      ),
    ]);
    const result = await this.cardData.loadCatalog();
    if (!current()) return;
    if (result.status === 'error') {
      this.phase.set('catalog-error');
      return;
    }
    const banData = await this.cardData.loadBans();
    if (!current()) return;
    const ownership: DeckOwnershipInput = {
      collection,
      tags: tags ?? EMPTY_TAGS,
      printingCodes: printingCodes ?? EMPTY_CODES,
      catalog: result.catalog,
    };
    const folders = folderRead.f;
    const view = buildCollectionView({ ownership, decks, locks, folders, banData, today: localToday(), splitMarks: true });
    const places = computePlaces({
      collection,
      tags: ownership.tags,
      folders: folders ?? EMPTY_FOLDERS,
      decks: decks ?? [],
      locks: locks === null ? null : { schemaVersion: 3, updatedAt: '', locks: deckLocksFrom(locks, decks ?? []) },
      catalog: result.catalog,
    });
    this.loaded.set({ ownership, view, places, folders: folderRead.ok ? (folders?.folders ?? []) : null, decks: decks ?? [] });
    // H-1956 (SPEC-014 SEARCH-065 (e)): a write that lands after its dialog was closed fills the empty page, and the empty
    // state goes away with the button that has the focus: the floating button takes it. Focus anywhere else stays.
    const focusLeaves = !!this.emptyAdd()?.nativeElement.closest('app-empty-state')?.contains(document.activeElement);
    this.phase.set('ready');
    if (focusLeaves)
      afterNextRender(() => refocusAfterDialog(importFocusTarget({ fab: this.fab()?.element() })), { injector: this.injector });
    // COLL-093 (e): Back to this page restores the list first; then a card dialog that was open when a link in it
    // was followed opens again on its own history entry (H-699, RJ 2026-11-28). A stale record opens nothing.
    const pos = this.restoreScroll;
    this.restoreScroll = null;
    const reopen = takeDialogReopen(this.router, CARD_DIALOG_KIND);
    if (pos !== null || reopen) {
      afterNextRender(
        () => {
          void (pos ? restoreListScroll(pos, COLLECTION_TILES) : Promise.resolve()).then(() => {
            const v = this.view();
            if (reopen && v && cardDetail(v, reopen.id))
              void routeSettled(this.router).then(() => !this.destroyed && !this.dialogOpen && this.openCard(reopen.id, reopen.token));
          });
        },
        { injector: this.injector },
      );
    }
  }

  protected reload(): void {
    location.reload();
  }

  protected async retryCatalog(): Promise<void> {
    this.phase.set('loading');
    await this.cardData.reload();
    await this.load(true);
  }

  // ---------------------------------------------------------------- query and URL

  private async applyUrl(p: ParamMap): Promise<void> {
    const place = p.get('in');
    // COLL-062 (H-1747): the notice is about the address it came with, so another place, picked or by Back, drops it.
    if (this.queryReady && place !== this.rawPlace()) this.urlNotice.set(null);
    this.rawPlace.set(place);
    this.excludedOnly.set(p.get('excluded') === '1');
    // Closing a dialog takes its history entry off, and the router then reads the address again. When it says what the
    // page already shows, nothing is set: new values would rebuild every tile and drop the focus just put on one.
    if (this.queryReady && this.location.path() === this.mirroredPath()) return;
    const q = p.get('q');
    const sort = p.get('sort');
    const keys = FILTER_PARAM_KEYS.filter((k) => p.has(k));
    if (q === null && sort === null && keys.length === 0 && !PRICE_PARAM_KEYS.some((k) => p.has(k))) {
      if (!this.queryReady) {
        // COLL-063 / SEARCH-071: no URL params on first load → the remembered query (filters wait for the groups).
        try {
          const stored = await this.stores.viewState.load();
          const text = typeof stored?.query['text'] === 'string' ? stored.query['text'] : '';
          this.setQuery(text, sortFromStored(stored?.query['sort']));
          this.pendingFilters = storedFilters(stored?.query['filters']);
          this.price.set(storedPrice(stored?.query['filters']));
        } catch {
          // an unreadable view state is left alone (COLL-071)
        }
      } else {
        this.filters.set(emptyFilters()); // a link to the bare `/collection` while the page is open
        this.price.set(NO_PRICE_RANGE);
      }
      this.queryReady = true;
      this.applyPendingNow();
      this.mirrorUrl();
      return;
    }
    const parsed = parseUrlQuery({ q, sort });
    this.setQuery(parsed.text, parsed.sort);
    // COLL-142 (e): the price keys need no card data, so they apply at once.
    const price = parsePriceParams((k) => p.get(k));
    this.price.set(price.range);
    const ignored = parsed.ignored + price.ignored;
    this.queryReady = true;
    if (keys.length === 0) {
      this.pendingFilters = null;
      this.filters.set(emptyFilters());
      this.showIgnored(ignored);
      if (ignored) this.mirrorUrl();
      return;
    }
    this.pendingFilters = Object.fromEntries(keys.map((k) => [k, p.get(k) ?? '']));
    this.sortIgnored = ignored;
    this.applyPendingNow();
  }

  /** Applies waiting filter params once the card data (so the groups) is in; before that it does nothing. */
  private applyPendingNow(): void {
    const raw = this.pendingFilters;
    if (!raw || !this.view()) return;
    this.pendingFilters = null;
    const parsed = parseFilterParams((k) => raw[k] ?? null, this.groups());
    this.filters.set(parsed.filters);
    this.showIgnored(this.sortIgnored + parsed.dropped);
    this.sortIgnored = 0;
    this.mirrorUrl();
  }

  /** COLL-062 (v0.42, COLL-C8): "Some link filters were ignored."; nothing when no value was dropped. */
  private showIgnored(n: number): void {
    this.urlNotice.set(ignoredNotice(n) ? 'Some link filters were ignored.' : null);
  }

  private setQuery(text: string, sort: CollectionSort): void {
    this.query.set(text);
    this.sort.set(sort);
  }

  /**
   * Mirrors `q` and `sort` in the address bar with `Location.replaceState`, not a router
   * navigation, so typing never runs the route view transition (H-095 fix 1) and adds no history.
   */
  private mirrorUrl(): void {
    const to = this.mirroredPath();
    if (this.location.path() === to) return;
    const [path, query = ''] = to.split('?');
    this.location.replaceState(path, query);
  }

  /** The current address with the page's own keys as they are now. */
  private mirroredPath(): string {
    const want = urlParams(this.query(), this.sort());
    const filters = this.pendingFilters ? rawPairs(this.pendingFilters) : filterParams(this.filters());
    const [path, search = ''] = this.location.path().split('?');
    // Other parameters are left alone (SYNC-159 c), except a handled one-shot `add=1`.
    const others = new URLSearchParams(search);
    others.delete('q');
    others.delete('sort');
    others.delete('excluded');
    // H-723: an `in` that named no folder was dropped (COLL-062); a valid one stays beside the search keys.
    if (this.rawPlace() === null) others.delete('in');
    for (const k of FILTER_PARAM_KEYS) others.delete(k);
    for (const k of PRICE_PARAM_KEYS) others.delete(k);
    if (this.addHandled && others.get(IMPORT_PARAMS.collection) === '1') others.delete(IMPORT_PARAMS.collection);
    const price = priceParams(this.price()).map(([k, v]) => `${k}=${v}`);
    const query = [queryString(want, filters), ...price, this.excludedOnly() ? 'excluded=1' : '', others.toString()]
      .filter(Boolean)
      .join('&');
    return query ? `${path}?${query}` : path;
  }

  private persistQuery(text: string, sort: CollectionSort, filters: CardFilters, price: PriceRange): void {
    this.mirrorUrl();
    // Filters still waiting for the card data are remembered as they came (not as the empty set shown meanwhile).
    const record = { ...(this.pendingFilters ?? filterRecord(filters)), ...Object.fromEntries(priceParams(price)) };
    this.saveChain = this.saveChain.then(() => this.saveQuery(text, sort, record));
  }

  /**
   * SEARCH-071: `StoredViewState` v2 keeps its shape; the SPEC-014 filters ride in `query.filters` as the SEARCH-070
   * keys with decoded values (an older record has none = no filters, so no migration is needed; H-710).
   */
  private async saveQuery(text: string, sort: CollectionSort, filters: Record<string, string>): Promise<void> {
    try {
      const stored = await this.stores.viewState.load();
      const base = stored?.query ?? { tags: { ids: [], mode: 'any' as const } };
      await this.stores.viewState.save({
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        query: { ...base, text, sort: storedSort(sort), filters },
        ...(stored?.savedViews ? { savedViews: stored.savedViews } : {}),
        ...(stored?.checklistSet ? { checklistSet: stored.checklistSet } : {}),
      });
    } catch {
      // memory is best effort; never overwrite an unreadable record
    }
  }

  /** SEARCH-075: the Set checklist's set, kept with the view state, so signing out clears it (SYNC-091). */
  private async loadChecklistSet(): Promise<string | null> {
    try {
      await this.saveChain;
      const code: unknown = (await this.stores.viewState.load())?.checklistSet;
      return typeof code === 'string' ? code : null;
    } catch {
      return null;
    }
  }

  private async saveChecklistSet(code: string): Promise<void> {
    try {
      const stored = await this.stores.viewState.load();
      await this.stores.viewState.save({
        ...(stored ?? { schemaVersion: 2 as const, query: { tags: { ids: [], mode: 'any' as const } } }),
        updatedAt: new Date().toISOString(),
        checklistSet: code,
      });
    } catch {
      // memory is best effort; never overwrite an unreadable record
    }
  }

  /** The search field committed its text (after its 150 ms debounce). */
  protected onText(value: string): void {
    this.query.set(value);
  }

  protected clearSearch(focus = true): void {
    this.setQuery('', this.sort());
    this.search()?.clear(focus);
  }

  /** SEARCH-052: the no-match state's Clear all (the typed name stays, SEARCH-050). */
  protected clearFilters(): void {
    this.search()?.clearAll();
    this.setExcluded(false);
  }

  /** SEARCH-038: the "Excluded from decks" view (the folder tag line's Show, the chip's remove). */
  protected setExcluded(on: boolean): void {
    if (this.excludedOnly() === on) return;
    this.excludedOnly.set(on);
    this.mirrorUrl();
  }

  protected setFilters(f: CardFilters): void {
    this.filters.set(f);
    this.urlNotice.set(null);
  }

  /** COLL-142: a released handle, the toggle, the chip's remove or Clear all. */
  protected setPrice(price: PriceRange): void {
    this.price.set(price);
    this.urlNotice.set(null);
  }

  /** Clear all: the range is full and the toggle off, also while prices aren't shown (COLL-142 (c), (g)). */
  protected clearPrice(): void {
    this.price.set(NO_PRICE_RANGE);
  }

  protected setSort(sort: CollectionSort): void {
    this.sort.set(sort);
    this.urlNotice.set(null);
    // Brief H-733 S12: the new order fades in (the grid only; toolbar and count stay still). Nothing under reduced motion.
    afterNextRender(
      () => playEnter(this.gridHost()?.nativeElement, { dur: '--dur-fast', ease: '--ease-out' }),
      { injector: this.injector },
    );
  }

  /** RM-06 (b): after a place change, the grid fades in over --dur-fast; nothing under reduced motion (playEnter). */
  private fadeInPlaceGrid(): void {
    afterNextRender(
      () => playEnter(this.gridHost()?.nativeElement, { dur: '--dur-fast', ease: '--ease-out' }),
      { injector: this.injector },
    );
  }

  protected onDocumentKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.selecting() && this.dialog.openDialogs.length === 0) {
      this.selecting.set(false);
      this.selected.set(new Set());
      return;
    }
    if (e.key !== '/' || this.dialogOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    if (this.phase() !== 'ready' || !this.search()) return;
    e.preventDefault();
    this.search()?.focus();
  }

  // ---------------------------------------------------------------- grid keyboard

  /** The tile's button of the list item `el` is in: also from its price chip, a sibling of the button (PRICE-131). */
  private tileButton(el: EventTarget | null): HTMLElement | null {
    return (el as HTMLElement).closest('app-collection-tile')?.querySelector<HTMLElement>('[data-entry]') ?? null;
  }

  protected onGridKey(e: KeyboardEvent): void {
    const target = this.tileButton(e.target);
    if (!target) return;
    const index = this.indexOf().get(target.dataset['entry'] ?? '') ?? this.activeIndex();
    const next = gridMove(e.key, e.ctrlKey || e.metaKey, index, this.results().length, this.cols());
    if (next === null) return;
    e.preventDefault();
    this.activeIndex.set(next);
    this.focusTile(this.results()[next].entryId);
  }

  protected onGridFocus(e: FocusEvent): void {
    const id = this.tileButton(e.target)?.dataset['entry'];
    const i = id ? this.indexOf().get(id) : undefined;
    if (i !== undefined) this.activeIndex.set(i);
  }

  /**
   * COLL-093 (d): a search or sort change shows the result from the top of the list. Only scrolls back when the
   * list's top has gone under the sticky header and toolbar; the page above the list is left as it is.
   */
  private scrollListToTop(): void {
    const host = this.gridHost()?.nativeElement;
    if (!host) return;
    const header =
      host.ownerDocument.querySelector('.site-header')?.getBoundingClientRect().height ?? 64;
    const toolbar =
      host.ownerDocument.querySelector('.toolbar')?.getBoundingClientRect().height ?? 56;
    const top = Math.max(0, host.getBoundingClientRect().top + scrollY - header - toolbar);
    if (scrollY > top) scrollTo({ top });
  }

  /** Scrolls the tile's row into view (it may not be rendered yet) and focuses its button. */
  private focusTile(entryId: string): void {
    const host = this.gridHost()?.nativeElement;
    const index = this.indexOf().get(entryId);
    if (!host || index === undefined) return;
    this.activeIndex.set(index);
    const h = this.rowHeight();
    const top = host.getBoundingClientRect().top + scrollY + Math.floor(index / this.cols()) * h;
    const header =
      host.ownerDocument.querySelector('.site-header')?.getBoundingClientRect().height ?? 64;
    const toolbar =
      host.ownerDocument.querySelector('.toolbar')?.getBoundingClientRect().height ?? 56;
    const visibleTop = scrollY + header + toolbar;
    // H-245 Accept 6 (COLL-094 e): keep the row clear of the floating button (and the phone tab bar). A scripted
    // scroll ignores scroll-padding, so read the page's bottom padding (the FAB clearance; 0 without a button).
    const bottomPad = parseFloat(getComputedStyle(host.ownerDocument.documentElement).scrollPaddingBottom) || 0;
    const visibleBottom = scrollY + innerHeight - bottomPad;
    if (top < visibleTop) scrollTo({ top: top - header - toolbar });
    else if (top + h > visibleBottom) scrollTo({ top: top + h - innerHeight + bottomPad });
    // The Tab stop moves in the same step as the focus: a Tab pressed before the next render would skip the tile's price link.
    this.changes.detectChanges();
    let tries = 0;
    const attempt = () => {
      const el = host.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entryId)}"]`);
      if (el) el.focus({ preventScroll: true });
      else if (tries++ < 10) requestAnimationFrame(attempt);
    };
    attempt();
  }

  // ---------------------------------------------------------------- dialog

  protected openCard(entryId: string, historyToken: string | null = null): void {
    const promoShown = { base: '' };
    this.standIns.want(); // PRICE-145: the card details need to know whether the Promo row shows
    const data: CardDialogData = {
      entryId,
      historyToken,
      detail: (id) => {
        const v = this.view();
        return v ? cardDetail(v, id) : null;
      },
      neighbour: (id, step) => {
        const i = this.indexOf().get(id);
        return i === undefined ? null : (this.results()[i + step]?.entryId ?? null);
      },
      // COLL-136 (a), (d): on every screen size (head buttons from 40rem, the step bar on the phone sheet).
      stepping: true,
      places: (id) => this.cardPlaces(id),
      onMove: (id, from) => this.openMove(id, from),
      onRemove: (id, n) => void this.removeFromFolder(id, n),
      onDelete: (id) => this.openDelete(id),
      // H-833 FRND-043: card-level Hide from friends / Show to friends (reads the page's signal, so it follows Undo).
      hidden: (cardKey) => isCardHidden(this.sharing(), cardKey),
      onHide: (cardKey, hide) => void this.runHide('card', [cardKey], hide, false),
      // SPEC-007 0.28 COLL-128 (H-1029): the Tags section, for the clicked entry's own tag target.
      tags: this.cardTags,
      // SPEC-007 0.49 COLL-139, COLL-140, COLL-143 (H-1641, H-1765): the Foil copies and Promo copies controls.
      foil: (id) => this.foilControl(id),
      promo: (id) => this.promoControl(id, promoShown),
      onSetMark: (id, mark, n) => this.setMark(id, mark, n),
      shownHere: (id) => this.placeTilesAll().some((t) => t.entryId === id),
    };
    const ref = this.dialog.open<CardDialog, CardDialogData, CardDialogResult>(CardDialog, {
      data,
      ariaLabelledBy: CARD_DIALOG_TITLE_ID,
      restoreFocus: false,
      // H-699 (Brief H-698): phones get the bottom sheet; larger screens the centred dialog, sized as before.
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), {
        width: this.isDesktop()
          ? 'min(56rem, calc(100vw - 2 * var(--content-gutter)))'
          : 'min(40rem, calc(100vw - 2 * var(--content-gutter)))',
        maxHeight: 'min(90svh, 52rem)',
      }, historyToken !== null),
    });
    this.dialogOpen = true;
    ref.afterClosed().subscribe((result) => {
      this.dialogOpen = false;
      const id = result?.entryId ?? ref.componentInstance?.entryId() ?? entryId;
      const deletedHere = this.deletedEntry !== null && this.deletedEntry === id;
      this.deletedEntry = null;
      if (result?.navigated) return; // H-699: a deck link left the page
      if (result?.gone) {
        // UI sweep 2026-12-13 finding 2 (COLL-C9): the last copy went through Delete from collection…, whose
        // "Deleted 1 copy of <card>." notice with Undo is already showing; the gone notice would replace it.
        if (!deletedHere) {
          this.snackBar.open('This card is no longer in your collection.', undefined, {
            duration: 6000,
            ...NOTICE_POSITION,
          });
        }
        const fallback = this.results()[Math.min(this.activeIndex(), this.results().length - 1)];
        if (fallback) this.focusTile(fallback.entryId);
        return;
      }
      // COLL-136 (g), (h): the tile of the card last shown; if it is no longer among the tiles shown (moved out of
      // the place), the nearest remaining tile.
      if (!this.indexOf().has(id)) {
        const near = this.results()[Math.min(this.activeIndex(), this.results().length - 1)];
        if (near) this.focusTile(near.entryId);
        return;
      }
      this.focusTile(id);
    });
  }

  // ---------------------------------------------------------------- tags (H-1029, SPEC-007 0.28 section P)

  /** The stored tags, or null when the store can't be read (COLL-126 (c), COLL-128 (f)). */
  private async readTags(): Promise<StoredTags | null> {
    try {
      return (await this.stores.tags.load()) ?? EMPTY_TAGS;
    } catch {
      return null;
    }
  }

  /** SYNC-016: a new short id must not reuse a tag tombstone's id. */
  private async takenTagIds(): Promise<Set<string>> {
    const log = await this.stores.log.load().catch(() => null);
    return new Set(Object.keys(log?.tags ?? {}));
  }

  /**
   * COLL-129 (a), (e): one edit = read the stored record, apply the pure edit, write it through `TagStore.save` (new
   * `updatedAt`, `schemaVersion` 3; the collection record is never written). A failed save shows "Your tags couldn't be
   * saved." and the page goes back to the stored state. Resolves the edit, or null when it failed.
   */
  private async editTags<R extends TagEdit | BulkDone | { ok: false; error: string }>(
    op: (stored: StoredTags, now: string, taken: Set<string>) => R,
    saved?: (r: R & { ok: true }) => void,
  ): Promise<R | null> {
    let stored: StoredTags;
    let taken: Set<string>;
    try {
      stored = (await this.stores.tags.load()) ?? EMPTY_TAGS;
      taken = await this.takenTagIds();
    } catch {
      this.tagsFailed();
      return null;
    }
    const r = op(stored, new Date().toISOString(), taken);
    if (!r.ok || r.tags === stored) return r;
    try {
      await this.stores.tags.save(r.tags);
    } catch {
      this.tagsFailed();
      return null;
    }
    // COLL-129 (b), (c): Decks counts, places, the dialog line and the Your tags filter follow on this read.
    this.tagState.set(r.tags);
    saved?.(r as R & { ok: true });
    await this.load(false);
    return r;
  }

  private tagsFailed(): void {
    this.snackBar.open(TAG_TEXT.saveFailed, undefined, noticeOptions('error'));
    void this.readTags().then((t) => this.tagState.set(t));
    this.scheduleReload();
  }

  /** COLL-126 (c): the Tags button opens Your tags (COLL-127); focus returns to the button on close. */
  protected openTags(): void {
    if (!this.canEditTags()) return;
    const data: TagsDialogData = {
      tags: computed(() => this.tagState() ?? EMPTY_TAGS),
      usage: (id) => tagUsage(this.tagState() ?? EMPTY_TAGS, this.ownedByTarget(), id),
      create: async (label, exclude) => {
        const r = await this.editTags((s, now, taken) => createTag(s, label, exclude, now, undefined, taken));
        return r === null ? null : r.ok ? null : r.error;
      },
      rename: async (id, label) => {
        const r = await this.editTags((s, now) => renameTag(s, id, label, now));
        return r === null ? null : r.ok ? null : r.error;
      },
      setExclude: (id, on) => this.setTagExclude(id, on),
      remove: (id) => this.deleteTag(id),
    };
    const ref = this.dialog.open(TagsDialog, dialogConfig('medium', { data }));
    this.dialogOpen = true;
    ref.afterClosed().subscribe(() => {
      this.dialogOpen = false;
      // Material restores focus to the opener; this covers a header re-rendered while the dialog was open.
      if (document.activeElement === document.body) this.tagsButton()?.nativeElement.focus();
    });
  }

  /** COLL-127 (d) / COLL-084: asks first when the flip changes how many copies count in Decks. */
  private async setTagExclude(id: TagId, on: boolean): Promise<void> {
    const stored = this.tagState();
    if (!stored) return;
    const ask = excludeConfirm(on, flagEffect(stored, this.ownedByTarget(), id));
    if (ask && !(await confirmDialog(this.dialog, { body: ask.body, confirm: ask.confirm }))) return;
    await this.editTags((s, now) => setExclude(s, id, on, now));
  }

  /** COLL-127 (e) / COLL-025: a danger confirmation naming the cards and copies; no Undo; the notice after. */
  private async deleteTag(id: TagId): Promise<void> {
    const stored = this.tagState();
    const tag = stored?.tags.find((t) => t.id === id);
    if (!stored || !tag) return;
    const owned = this.ownedByTarget();
    const q = deleteConfirm(tag, tagUsage(stored, owned, id), flagEffect(stored, owned, id));
    if (!(await confirmDialog(this.dialog, { title: q.title, body: q.body, note: q.note, confirm: TAG_TEXT.deleteTag, danger: true }))) return;
    // COLL-129 (c) / SEARCH-036 (j): a deleted tag leaves an active selection and the `tag` URL value with the COLL-062
    // notice, even when the Your tags group goes with it (a hidden group's values would otherwise go silently).
    const r = await this.editTags(
      (s, now) => deleteTag(s, id, now),
      () => {
        const f = this.filters();
        if (!f.tag.includes(id)) return;
        this.filters.set({ ...f, tag: f.tag.filter((x) => x !== id) });
        this.showIgnored(1);
      },
    );
    if (r?.ok) this.snackBar.open(tagDeletedNotice(r.tag.label), undefined, noticeOptions('success'));
  }

  /**
   * SPEC-007 0.35 COLL-027 (H-1144; RJ 2026-12-10: "let's start the bulk tagging now"; the rest *default, proposed*):
   * Select mode's Tags… opens the bulk dialog for one tag target per selected tile (their entry ids, (c)). The dialog
   * only picks; the page asks first for an excluded tag (f), writes once (e), shows the notice with Undo (g), and keeps
   * Select mode and the selection (h). Focus returns to Tags….
   */
  protected openBulkTags(): void {
    if (!this.canEditTags() || this.bulkTagsReason() || this.selectBusy()) return;
    const tiles = this.selectedTiles();
    const data: BulkTagsDialogData = {
      tags: computed(() => this.tagState() ?? EMPTY_TAGS),
      // COLL-137 (g): a mark tile's tags are its printing's; one target per printing.
      targets: [...new Set(tiles.map((t) => tagTargetOf(t.entryId)))],
      owned: () => this.ownedByTarget(),
      copies: tiles.reduce((s, t) => s + t.count, 0),
      apply: (mode, pick) => this.applyBulkTags(data.targets, mode, pick),
    };
    const ref = this.dialog.open(BulkTagsDialog, dialogConfig('medium', { data }));
    this.dialogOpen = true;
    ref.afterClosed().subscribe(() => {
      this.dialogOpen = false;
      if (document.activeElement === document.body || !document.activeElement) this.bulkTagsButton()?.nativeElement.focus();
    });
  }

  /** COLL-027 (e), (f), (g), (i): resolves true when written, an inline error, or null (Cancel, or a failed save). */
  private async applyBulkTags(targets: readonly TagTarget[], mode: BulkMode, pick: BulkPick): Promise<true | string | null> {
    const before = this.tagState();
    if (!before) return null;
    // (f): a dry run on the page's record decides the confirmation; the write below re-applies on the stored record.
    const dry = bulkTag(before, targets, mode, pick, new Date().toISOString(), undefined, undefined, this.ownedByTarget());
    if (!dry.ok) return dry.error;
    const ask = bulkConfirm(mode, bulkFlagEffect(before, this.ownedByTarget(), dry));
    if (ask && !(await confirmDialog(this.dialog, { body: ask.body, confirm: ask.confirm }))) return null;
    this.selectBusy.set(true);
    try {
      const r = await this.editTags((s, now, taken) => bulkTag(s, targets, mode, pick, now, undefined, taken, this.ownedByTarget()));
      if (r === null) return null;
      if (!r.ok) return r.error;
      const done = r;
      const notice = this.snackBar.open(bulkNotice(done), SHARING_TEXT.undo, {
        duration: SHARING_UNDO_MS,
        politeness: 'polite',
        ...NOTICE_POSITION,
      });
      notice.onAction().subscribe(() => void this.editTags((s, now) => bulkUndo(s, done, now)));
      return true;
    } finally {
      this.selectBusy.set(false);
    }
  }

  /** COLL-128: what the card dialog's Tags section calls (reads the page's signal, so it follows every change). */
  private readonly cardTags: CardDialogTags = {
    tags: () => this.tagState(),
    owned: () => this.ownedByTarget(),
    add: async (target: TagTarget, pick): Promise<CardTagResult> => {
      const r = await this.editTags((s, now, taken) =>
        'id' in pick ? assignTag(s, target, pick.id, now, this.ownedByTarget()) : addTagByLabel(s, target, pick.text, now, undefined, taken, this.ownedByTarget()),
      );
      return r === null ? { ok: false, error: null } : r.ok ? { ok: true, label: r.tag.label } : { ok: false, error: r.error };
    },
    remove: async (target, id): Promise<CardTagResult> => {
      const r = await this.editTags((s, now) => unassignTag(s, target, id, now, this.ownedByTarget()));
      return r === null ? { ok: false, error: null } : r.ok ? { ok: true, label: r.tag.label } : { ok: false, error: r.error };
    },
  };

  // ---------------------------------------------------------------- places (H-723)

  /** The address for a place, with the current search keys (`in` replaced). */
  private placeUrl(sel: PlaceSel): string {
    const [path, search = ''] = this.location.path().split('?');
    const parts = search.split('&').filter((x) => x && !x.startsWith('in=') && !x.startsWith('excluded='));
    const v = placeParam(sel);
    if (v) parts.push(`in=${encodeURIComponent(v)}`);
    return parts.length ? `${path}?${parts.join('&')}` : path;
  }

  /** COPY-075: shows a place (a history entry, so Back returns to the last place). */
  protected selectPlace(sel: PlaceSel): void {
    this.excludedOnly.set(false);
    if (samePlaceSel(sel, this.place())) {
      afterNextRender(() => this.placeFocusTarget()?.focus(), { injector: this.injector });
      return;
    }
    this.focusPlace = true;
    void this.router.navigateByUrl(this.placeUrl(sel));
  }

  /** Brief H-707 §2.2: the location button: a menu on tablets (in the template), a "Show" sheet on phones. */
  protected openPlaceSheet(): void {
    const data: PlaceSheetData = {
      rows: this.railRows(),
      active: this.place(),
      showFolders: !!this.places(),
      atLimit: this.atFolderLimit(),
    };
    // OWN-163 (d), H-1300: fits its content, capped at the shared sheet height (it was 85dvh).
    const config = cardDialogConfig(true, { width: '100vw', maxHeight: SHEET_HEIGHT });
    const ref = this.dialog.open<PlaceSheet, PlaceSheetData, PlaceSheetResult>(PlaceSheet, {
      ...config,
      data,
      height: 'auto',
      maxHeight: SHEET_HEIGHT,
      ariaLabelledBy: 'place-sheet-title',
    });
    ref.afterClosed().subscribe((r) => {
      if (!r) return;
      if (r === 'new') this.openNewFolder();
      else this.selectPlace(r);
    });
  }

  private unavailable(): void {
    this.snackBar.open(COPIES_UNREADABLE, undefined, noticeOptions('error'));
  }

  /** COPY-010: New folder; the app opens it (empty state) with "Folder created." (Brief H-707 §4, default, proposed). */
  protected openNewFolder(): void {
    if (this.atFolderLimit() || !this.places()) return;
    const ref = this.dialog.open<FolderDialog, FolderDialogData, FolderDialogResult>(FolderDialog, dialogConfig('small', { data: { folders: this.folders() ?? [] }, autoFocus: 'input', panelClass: TALL_SHEET_PANEL }));
    ref.afterClosed().subscribe(async (r) => {
      if (!r) return;
      try {
        const f = await this.copies.createFolder(r.name, r.icon, r.useForDecks);
        if (!f) return;
        await this.load(false);
        this.selectPlace({ kind: 'folder', folderId: f.id });
        this.snackBar.open(FOLDER_TEXT.created, undefined, noticeOptions('success'));
      } catch {
        this.unavailable();
      }
    });
  }

  /** COPY-013: Rename / Change icon (the same dialog, "Edit folder"). */
  protected editFolder(): void {
    const f = this.currentFolder();
    if (!f) return;
    const ref = this.dialog.open<FolderDialog, FolderDialogData, FolderDialogResult>(FolderDialog, dialogConfig('small', { data: { folder: f, folders: this.folders() ?? [] }, autoFocus: 'input', restoreFocus: false }));
    ref.afterClosed().subscribe(async (r) => {
      this.refocusFolderMore();
      if (!r) return;
      try {
        await this.copies.updateFolder(f.id, r);
      } catch {
        this.unavailable();
      }
    });
  }

  /**
   * WCAG 2.4.3 (UI sweep 2026-12-13 finding 1): a dialog opened from the folder's ⋮ menu can't restore focus itself (its
   * opener, the menu item, is gone), so focus goes back to the "Folder actions for <name>" button. Not when something
   * else already took focus (a place change moves it to the place heading).
   */
  private refocusFolderMore(): void {
    const el = this.folderMore()?.nativeElement;
    const active = document.activeElement;
    if (el?.isConnected && (!active || active === document.body)) el.focus();
  }

  /** COPY-013: the Use for decks switch toggles at once (moves nothing) with its notice. */
  protected async toggleUseForDecks(): Promise<void> {
    const f = this.currentFolder();
    if (!f) return;
    try {
      const next = await this.copies.updateFolder(f.id, { useForDecks: !f.useForDecks });
      if (next) this.snackBar.open(useForDecksNotice(next.name, next.useForDecks), undefined, noticeOptions('success'));
    } catch {
      this.unavailable();
    }
  }

  /** COPY-015: confirm with the copy count, delete, land on Card Inbox, "Folder deleted." with Undo for 10 s. */
  protected async deleteFolder(): Promise<void> {
    const f = this.currentFolder();
    if (!f) return;
    const n = this.places()?.folderCounts[f.id]?.copies ?? 0;
    const ok = await confirmTestData(this.dialog, { text: deleteFolderText(f.name, n), confirm: 'Delete folder', danger: true });
    if (!ok) return this.refocusFolderMore();
    let snap;
    try {
      snap = await this.copies.deleteFolder(f.id);
    } catch {
      return this.unavailable();
    }
    if (!snap) return;
    // H-833 FRND-045 (b): the deleted folder's hide entry becomes a tombstone; its Undo restores the entry.
    const wasHidden = await this.sharingService.forget('folder', f.id);
    await this.load(false);
    this.selectPlace({ kind: 'none' });
    const ref = this.snackBar.open(FOLDER_TEXT.deleted, 'Undo', { duration: UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
    ref.onAction().subscribe(async () => {
      try {
        const r = await this.copies.restoreFolder(snap);
        if (r === 'unavailable') return this.unavailable();
        if (wasHidden) await this.sharingService.set('folder', [snap.folder.id], true);
        if (r.partial) this.snackBar.open(PARTIAL_UNDO_NOTICE, undefined, noticeOptions('info'));
      } catch {
        this.unavailable();
      }
    });
  }

  /** The tile `entryId` or, when a mark change has just taken its last copy, another tile of the same printing. */
  private printingTile(entryId: string) {
    const tiles = this.view()?.tiles ?? [];
    const base = baseEntryId(entryId);
    return tiles.find((t) => t.entryId === entryId) ?? tiles.find((t) => baseEntryId(t.entryId) === base);
  }

  /** COLL-140: the Foil copies control for a tile, or null where it is hidden. */
  private foilControl(entryId: string): MarkControl | null {
    return this.markControl(entryId, 'foil', (p) => hasNonFoilVersion(p, this.prices.shown() ? this.prices.doc() : null));
  }

  /**
   * COLL-143 (H-1765; RJ 2026-12-24): the Promo copies control, for a printing that has a promo version, or of which the
   * user has a promo copy in any place. `shown` is the printing this dialog last showed the row for: it stays while the
   * dialog is on that printing, also when its number reaches 0.
   */
  private promoControl(entryId: string, shown: { base: string }): MarkControl | null {
    const base = baseEntryId(entryId);
    if (shown.base !== base) shown.base = '';
    return this.markControl(entryId, 'promo', (p, cardKey, ck) => {
      const marks = this.loaded()?.ownership.collection?.cards[cardKey]?.marks?.[ck];
      if (hasPromoVersion(p.aliasOf ?? p.printingId, this.standIns.promo()) || marks?.p || marks?.fp) shown.base = base;
      return shown.base === base;
    });
  }

  /**
   * SPEC-007 0.49 COLL-139 (a), (b), (g), COLL-143 (H-1641, H-1765): a mark control on any of a printing's four tiles, or
   * null where it is hidden: a missing printing, a print that doesn't offer the mark, no copy here the app can change, or
   * the data unreadable (the collection, or the folders: nothing can be written then, COPY-026). Copy key `u` follows
   * the card's default printing (IMP-083 (m6)).
   */
  private markControl(
    entryId: string,
    mark: MarkName,
    offered: (p: Printing, cardKey: string, ck: string) => boolean,
  ): MarkControl | null {
    const loaded = this.loaded();
    const tile = this.printingTile(entryId);
    if (!loaded || !tile || loaded.folders === null || this.phase() !== 'ready') return null;
    const catalog = loaded.ownership.catalog;
    const ck = copyKeyOf(entryId);
    const printing = printingOf(catalog, tile.cardKey, ck === 'u' ? (catalog.cards[tile.cardKey]?.defaultPrintingId ?? '') : ck);
    if (!printing || !offered(printing, tile.cardKey, ck)) return null;
    const held = this.copies.heldDecks();
    const readOnly = (id: string) => held.some((d) => d.id === id) || (loaded.decks.find((d) => d.id === id)?.schemaVersion as number) > 1;
    const gone = held.filter((h) => !loaded.decks.some((d) => d.id === h.id));
    const c = markCopiesIn(loaded.places, this.place(), tile.cardKey, ck, mark, readOnly, gone);
    return c.max < 1 ? null : { ...c, printingLabel: tile.printingLabel };
  }

  /**
   * COLL-139 (c), (d), COLL-144: one `setMark` over the place in view (Master: every place), saved at once, no notice; the
   * copies whose other mark is as on tile `entryId` change first. Resolves once the page shows the result.
   */
  private async setMark(entryId: string, mark: MarkName, n: number): Promise<void> {
    const tile = this.printingTile(entryId);
    if (!tile) return; // no copy of the printing is left
    const sel = this.place();
    const scope: MarkScope = sel.kind === 'master' || sel.kind === 'decks' ? sel : sel.kind === 'none' ? NONE : { kind: 'folder', folderId: sel.folderId };
    const match = tileHasMark(entryId, mark === 'foil' ? 'promo' : 'foil');
    let r;
    try {
      r = await this.copies.setMark(tile.cardKey, copyKeyOf(entryId), scope, mark, n, match);
    } catch {
      r = 'unavailable' as const;
    }
    if (r === 'unavailable') return this.unavailable();
    // The dialog follows the new tiles before it reads them again. A load that a later one replaced (the reload the write
    // itself schedules) ends early, so wait for the newest.
    let seen = this.load(false);
    await seen;
    while (seen !== this.lastLoad) await (seen = this.lastLoad);
  }

  /** COLL-116: the card dialog's place block and sections for an entry. */
  private cardPlaces(entryId: string) {
    const loaded = this.loaded();
    const names = this.placeNames();
    const v = this.view();
    const tile = v?.tiles.find((t) => t.entryId === entryId);
    if (!loaded || !names || !tile) return null;
    const d = cardPlaceDetail(loaded.places, names, this.place(), tile.cardKey, copyKeyOf(entryId), tileKind(loaded.view, tile));
    // COPY-026 / COLL-119: while the folders can't be read nothing moves.
    return loaded.folders === null ? { ...d, unavailable: COPIES_UNREADABLE } : d;
  }

  /** COPY-021: the Move dialog for one card (from a row's place, the current folder / Card Inbox, or a select). */
  protected openMove(entryId: string, from: PlaceRef | null): void {
    const loaded = this.loaded();
    const names = this.placeNames();
    const tile = this.view()?.tiles.find((t) => t.entryId === entryId);
    if (!loaded || !names || !tile || loaded.folders === null) return this.unavailable();
    const sel = this.place();
    const fixed = from ?? (sel.kind === 'none' ? NONE : sel.kind === 'folder' ? { kind: 'folder' as const, folderId: sel.folderId } : null);
    const data: MoveDialogData = {
      cardName: tile.name,
      cardKey: tile.cardKey,
      sources: moveSources(loaded.places, tile.cardKey, names),
      from: fixed,
      copyKey: copyKeyOf(entryId),
      // COPY-108 (c) (H-1536): the dialog starts on this tile's kind.
      mark: tile.mark ?? 'n',
      printingLabel: (ck) => names.printingLabel(tile.cardKey, ck),
      destinations: (f, picks) => moveDestinations(loaded.places, names, f, picks),
    };
    if (data.sources.length === 0) return;
    const ref = this.dialog.open<MoveDialog, MoveDialogData, CopyMove[]>(MoveDialog, dialogConfig('medium', { data }));
    ref.afterClosed().subscribe((moves) => {
      if (moves?.length) void this.runMove(moves, tile.name);
    });
  }

  /** COPY-020…023: writes the moves, then "Moved n copies of <card> to <place>." (+ short sentence) with Undo. */
  private async runMove(moves: CopyMove[], cardName: string | null): Promise<void> {
    let r;
    try {
      r = await this.copies.move(moves);
    } catch {
      r = 'unavailable' as const;
    }
    if (r === 'unavailable') return this.unavailable();
    if (!r.moves.length) return;
    const n = r.moves.reduce((s, m) => s + m.count, 0);
    const to = r.moves[0].to;
    const loaded = this.loaded();
    const toName =
      to.kind === 'none'
        ? CARD_INBOX
        : to.kind === 'folder'
          ? (loaded?.folders?.find((f) => f.id === to.folderId)?.name ?? '')
          : (loaded?.decks.find((d) => d.id === to.deckId)?.name ?? '');
    const text = cardName ? movedNotice(n, cardName, toName) : movedManyNotice(n, toName);
    this.fillNotices.movedNotice(text, r.moves);
  }

  /** COPY-072: Remove from folder: n copies to Card Inbox; no confirmation; the copies stay owned. */
  private async removeFromFolder(entryId: string, n: number): Promise<void> {
    const sel = this.place();
    const tile = this.view()?.tiles.find((t) => t.entryId === entryId);
    if (sel.kind !== 'folder' || !tile) return;
    const ck = copyKeyOf(entryId);
    const row = this.loaded()?.places.byCard[tile.cardKey]?.rows.find((r) => r.copyKey === ck && r.place.kind === 'folder' && r.place.folderId === sel.folderId);
    // COLL-137 (f): Remove from folder takes the copies of the tile's kind.
    const mark = actionMark(tile.mark ?? 'n', row?.marks);
    await this.runMove([{ cardKey: tile.cardKey, copyKey: ck, ...(mark ? { mark } : {}), count: n, from: { kind: 'folder', folderId: sel.folderId }, to: NONE }], tile.name);
  }

  /** COPY-073: Delete from collection (From asked in Master; never a deck, COPY-066). */
  protected openDelete(entryId: string): void {
    const loaded = this.loaded();
    const names = this.placeNames();
    const tile = this.view()?.tiles.find((t) => t.entryId === entryId);
    if (!loaded || !names || !tile || loaded.folders === null) return this.unavailable();
    const ck = copyKeyOf(entryId);
    const sel = this.place();
    // COLL-137 (f) / IMP-083 (g2) (H-1514): a tile deletes the copies of its kind; the counts offered are that kind's.
    const kind = tile.mark ?? 'n';
    const rows = (loaded.places.byCard[tile.cardKey]?.rows ?? []).filter((r) => r.copyKey === ck && r.place.kind !== 'deck');
    const mark = kind !== 'n' || rows.some((r) => markedCount(r.marks) > 0) ? kind : undefined;
    const sources = rows
      .filter((r) => kindCount(r.count, r.marks, kind) > 0)
      .filter((r) =>
        sel.kind === 'none' ? r.place.kind === 'none' : sel.kind === 'folder' ? r.place.kind === 'folder' && r.place.folderId === sel.folderId : true,
      )
      .map((r) => ({
        place: r.place,
        name: r.place.kind === 'none' ? CARD_INBOX : (loaded.folders!.find((f) => f.id === (r.place as { folderId: string }).folderId)?.name ?? ''),
        count: kindCount(r.count, r.marks, kind),
      }));
    if (!sources.length) return;
    const ref = this.dialog.open<DeleteCopiesDialog, DeleteCopiesData, DeleteCopiesResult>(DeleteCopiesDialog, dialogConfig('small', {
      data: { cardName: tile.name, sources, fixed: sel.kind === 'none' || sel.kind === 'folder' },
      ariaLabelledBy: 'delete-copies-q',
    }));
    ref.afterClosed().subscribe(async (r) => {
      if (!r) return;
      // Set before the write: the card dialog may close (its card gone) before the write resolves.
      if (this.dialogOpen) this.deletedEntry = entryId;
      let done;
      try {
        done = await this.copies.deleteFromCollection(tile.cardKey, ck, r.count, r.from, mark);
      } catch {
        done = 'unavailable' as const;
      }
      if (done === 'unavailable' || done.count < 1) {
        if (this.deletedEntry === entryId) this.deletedEntry = null;
        if (done === 'unavailable') this.unavailable();
        return;
      }
      const count = done.count;
      const marks = done.marks;
      const notice = this.snackBar.open(deletedNotice(count, tile.name), 'Undo', { duration: UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
      notice.onAction().subscribe(() => {
        void this.copies.undoDelete(tile.cardKey, ck, count, r.from, marks).catch(() => this.unavailable());
      });
    });
  }

  // ---- H-833 Hide from friends (SPEC-018 FRND-041…047)

  private async readSharing(): Promise<void> {
    const s = await this.sharingService.load();
    if (!this.destroyed) this.sharing.set(s === 'unreadable' ? null : s);
  }

  /** FRND-042: the folder's ⋮ → Hide from friends / Show to friends (Card Inbox has no ⋮, so it can't be hidden). */
  protected toggleFolderHidden(): void {
    const f = this.currentFolder();
    if (f) void this.runHide('folder', [f.id], !this.folderHidden(), false);
  }

  /**
   * FRND-041…047: one hide or show, then its notice with Undo (6 s, FRND-046). `bulk` = the Select bar (FRND-047 (f):
   * "{n} cards hidden from friends.", n = the size of K).
   */
  private async runHide(kind: 'card' | 'folder', keys: string[], hide: boolean, bulk: boolean): Promise<SharingResult> {
    const r = await this.sharingService.set(kind, keys, hide);
    if (r.status === 'too-many') this.snackBar.open(SHARING_TEXT.tooMany, 'OK', noticeOptions('error'));
    else if (r.status === 'unavailable') this.snackBar.open(r.reason, 'OK', noticeOptions('error'));
    else if (r.changed.length || bulk) {
      const text = this.sharingService.notice(r, bulk, keys.length);
      const ref = this.snackBar.open(text, SHARING_TEXT.undo, { duration: SHARING_UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
      ref.onAction().subscribe(() => void this.sharingService.undo(r.undo));
    }
    return r;
  }

  // ---- Select mode: Hide, Move to…, Remove from collection (COLL-118 v0.24, COPY-024, FRND-047)

  protected toggleSelecting(): void {
    this.selecting.update((v) => !v);
    this.selected.set(new Set());
  }

  private endSelecting(): void {
    this.selecting.set(false);
    this.selected.set(new Set());
  }

  /** FRND-047: Hide from friends / Show to friends on K; Select mode stays on with the same selection (g). */
  protected async bulkHide(): Promise<void> {
    if (this.hideReason() || this.selectBusy()) return;
    const keys = this.selectedKeys();
    this.selectBusy.set(true);
    try {
      await this.runHide('card', keys, this.bulkHideAction() === 'hide', true);
    } finally {
      this.selectBusy.set(false);
    }
  }

  /**
   * RJ 2026-12-10 (was COLL-118 (i)): in every place, always confirm ("Delete 4 copies?", C19 wording in
   * `removeManyText`), then every copy the selected tiles count leaves the collection as one write set, decks included
   * (a locked deck keeps its copies); "Deleted `<c>` copies." with no Undo (§11.28); Select mode ends. Cancel keeps the
   * selection.
   */
  protected async removeMany(): Promise<void> {
    if (this.removeReason() || this.selectBusy()) return;
    const sources = this.selectionSources();
    const copies = sources.reduce((s, m) => s + m.count, 0);
    if (!copies) return;
    const text = removeManyText(copies, sources.some((m) => m.from.kind === 'deck'), this.selectionSources(true).length > 0);
    const ok = await confirmDialog(this.dialog, { title: text.title, body: text.body, note: text.note, confirm: text.confirm, danger: true });
    if (!ok) return;
    this.selectBusy.set(true);
    let r;
    try {
      r = await this.copies.deleteAcross(sources);
    } catch {
      r = 'unavailable' as const;
    } finally {
      this.selectBusy.set(false);
    }
    if (r === 'unavailable') return this.unavailable();
    this.endSelecting();
    if (r.count > 0) this.snackBar.open(text.done(r.count), undefined, noticeOptions('success'));
  }

  protected onTile(entryId: string): void {
    if (!this.selecting()) return this.openCard(entryId);
    const next = new Set(this.selected());
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    this.selected.set(next);
  }

  /**
   * COPY-024 Select's Move to…, in every place (RJ 2026-12-10): pick the place and how many of each printing; the copies
   * come from wherever the tile counts them (`selectionSources`), Card Inbox and folders before decks. When any would
   * leave a deck, "Some decks contain these cards you are about to move. Proceed?" asks first.
   */
  protected openMoveMany(): void {
    if (this.moveReason()) return;
    const loaded = this.loaded();
    const names = this.placeNames();
    const sel = this.place();
    if (!loaded || !names) return;
    const from: PlaceRef | null = sel.kind === 'none' ? NONE : sel.kind === 'folder' ? { kind: 'folder', folderId: sel.folderId } : null;
    const items: MoveItem[] = this.selectedTiles().map((t) => ({
      cardKey: t.cardKey,
      copyKey: copyKeyOf(t.entryId),
      label: `${t.name} (${markedLabel(t.printingLabel, t.mark)})`,
      name: t.name,
      code: markedLabel(t.printingLabel, t.mark),
      max: t.count,
      // COPY-108 (c) / COLL-137 (f): each selected tile moves its kind.
      ...(t.mark ? { mark: t.mark } : {}),
    }));
    if (!items.length) return;
    const sources = this.selectionSources();
    const ref = this.dialog.open<MoveDialog, MoveDialogData, CopyMove[]>(MoveDialog, dialogConfig('medium', {
      data: {
        cardName: '',
        cardKey: items[0].cardKey,
        sources: [],
        from,
        copyKey: null,
        items,
        printingLabel: (ck) => ck,
        destinations: (f, picks) => moveDestinations(loaded.places, names, f, picks),
      },
    }));
    ref.afterClosed().subscribe(async (picked) => {
      if (!picked?.length) return;
      const moves = spreadMoves(picked, sources);
      if (!moves.length) return;
      // RJ 2026-12-10: copies in a locked deck stay; when the selection has some, the confirmation says so.
      const fromDecks = moves.some((m) => m.from.kind === 'deck');
      const locked = this.selectionSources(true).length > 0;
      if (fromDecks || locked) {
        const ok = await confirmDialog(this.dialog, {
          title: fromDecks ? COLLECTION_SELECT_TEXT.moveFromDecks : COLLECTION_SELECT_TEXT.lockedIgnored,
          note: fromDecks && locked ? COLLECTION_SELECT_TEXT.lockedIgnored : undefined,
          confirm: COLLECTION_SELECT_TEXT.moveFromDecksConfirm,
        });
        if (!ok) return;
      }
      await this.runMove(moves, items.length === 1 ? (this.view()?.cards.get(items[0].cardKey)?.name ?? null) : null);
      this.endSelecting();
    });
  }

  // ---------------------------------------------------------------- export (IMP-055)

  /**
   * `?add=1` (COLL-132 (c)): the Add menu, focus on its first pill. Waits for a dialog already open (e.g. the SYNC-154
   * username prompt) to close, so they never stack, and (H-1505) for the view transition of the navigation that led here
   * (Home's Add to your collection). `openAddMenu` checks the page again: left or no longer importable opens nothing.
   */
  private async openWhenFree(): Promise<void> {
    if (!(await readyForDialog(this.dialog, this.router))) return;
    this.openAddMenu(this.phase() === 'empty' ? 'inline' : 'fab', true);
  }

  // ---------------------------------------------------------------- the Add menu (SPEC-007 COLL-131 to COLL-134)

  /** The button the menu stands on (and returns focus to): the floating button, or the empty state's button. */
  private addAnchor(variant: AddMenuData['variant']): HTMLElement | undefined {
    return variant === 'fab' ? this.fab()?.element() : this.emptyAdd()?.nativeElement;
  }

  /**
   * COLL-131 / COLL-132: the floating button, the empty state's button and `?add=1` open the Add menu (not the dialog).
   * Opened by keyboard, focus goes to Paste; by a pointer, it stays on the x (COLL-133 (b)). Opening writes nothing.
   */
  protected openAddMenu(variant: AddMenuData['variant'], keyboard: boolean): void {
    if (this.guest() || this.addMenuRef || this.destroyed) return;
    const anchor = this.addAnchor(variant);
    if (!anchor?.isConnected) return;
    const data: AddMenuData = { variant, anchor, pickFile: () => this.addFile()?.nativeElement.click() };
    const box = overlayBox(this.overlayContainer.getContainerElement());
    const ref = this.dialog.open<AddMenu, AddMenuData, AddAction>(AddMenu, addMenuConfig(data, keyboard, box));
    this.addMenuRef = ref;
    this.addMenuOpen.set(variant);
    ref.afterClosed().subscribe((action) => {
      this.addMenuRef = null;
      this.addMenuOpen.set(null);
      if (this.destroyed) return;
      // COLL-134 (a), (c): Paste opens the dialog on its text box, Search for a card the add search. Import's picker
      // is already open (from the press); the ×, Escape, the scrim and Back return focus to the button.
      if (action === 'paste') return this.openImport();
      if (action === 'search') return void this.openAddSearch();
      if (action === 'checklist') return void this.openSetChecklist();
      if (action === 'scan') return this.openScan();
      afterNextRender(() => refocusAfterDialog(this.addAnchor(variant) ?? this.fab()?.element()), { injector: this.injector });
    });
  }

  /** COLL-134 (b): a file chosen from the Add menu's Import goes into the dialog by the one upload path (IMP-062). */
  protected onAddFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.openImport(file);
  }

  /** COLL-134 (b): a cancelled picker opens nothing, writes nothing; focus is on the button that opened the menu. */
  protected onAddFileCancel(): void {
    const target = this.fab()?.element() ?? this.emptyAdd()?.nativeElement;
    if (target?.isConnected && document.activeElement !== target) target.focus();
  }

  /**
   * COLL-134 (c) / SPEC-014 SEARCH-065: the add search over the card snapshot (the catalog the import commit resolves
   * against). Its list commits through the import commit as an Add (SPEC-003 IMP-082 (c)); a commit lands as every
   * import does (IMP-072): the list refreshes here and focus returns to the floating button. A write that ends after it is
   * closed lands by `importer.written`; a failed one is told here.
   */
  private async openAddSearch(): Promise<void> {
    if (this.guest() || this.destroyed) return;
    if (this.testData()) return this.blockedImport(() => void this.openAddSearch());
    const c = await this.cardData.loadSnapshotCatalog();
    if (this.destroyed) return;
    const refocus = (): void =>
      void afterNextRender(
        () => refocusAfterDialog(importFocusTarget({ fab: this.fab()?.element(), emptyButton: this.emptyAdd()?.nativeElement })),
        { injector: this.injector },
      );
    if (c.status === 'error') {
      this.snackBar.open(COMMIT_TEXT.catalogError, 'OK', noticeOptions('error'));
      return refocus();
    }
    const catalog = c.catalog;
    const phone = this.breakpoints.isMatched(SHEET_PHONE);
    const data: CollectionAddDialogData = {
      catalog,
      phone,
      ownedCopies: (printingId) => {
        const p = catalog.printings[printingId];
        const card = p ? this.loaded()?.ownership.collection.cards[p.cardKey] : undefined;
        return Math.max(0, Math.trunc(card ? copiesOfPrinting(catalog, p.cardKey, card.byPrinting, printingId) : 0));
      },
      commit: (prepared, hooks) => this.importer.commit(prepared, 'add', hooks),
      failedAfterClose: (message) => void this.snackBar.open(message, 'OK', noticeOptions('error')),
    };
    const ref = this.dialog.open<CollectionAddDialog, CollectionAddDialogData, CollectionAddResult>(CollectionAddDialog, {
      // SEARCH-067 (a), (d): the shared Add cards shell's size and focus on open (the sheet, not the box, on phones).
      ...addCardsDialogConfig(phone),
      data,
      ariaLabelledBy: COLLECTION_ADD_TITLE_ID,
      restoreFocus: false,
    });
    ref.afterClosed().subscribe(async (result) => {
      if (this.destroyed) return;
      if (result === 'committed') await this.load(false);
      if (this.destroyed) return;
      refocus();
    });
  }

  /**
   * COLL-134 (h) / SPEC-014 SEARCH-082 (H-1101): the Set checklist, with the add search's gates, commit (SPEC-003 IMP-086)
   * and focus return. A write that ends after it is closed lands by `importer.written`; a failed one is told here.
   */
  private async openSetChecklist(): Promise<void> {
    if (this.guest() || this.destroyed) return;
    if (this.testData()) return this.blockedImport(() => void this.openSetChecklist());
    const [c, lastSet] = await Promise.all([this.cardData.loadSnapshotCatalog(), this.loadChecklistSet()]);
    if (this.destroyed) return;
    const refocus = (): void =>
      void afterNextRender(
        () => refocusAfterDialog(importFocusTarget({ fab: this.fab()?.element(), emptyButton: this.emptyAdd()?.nativeElement })),
        { injector: this.injector },
      );
    if (c.status === 'error') {
      this.snackBar.open(COMMIT_TEXT.catalogError, 'OK', noticeOptions('error'));
      return refocus();
    }
    const catalog = c.catalog;
    const phone = this.breakpoints.isMatched(SHEET_PHONE);
    const data: SetChecklistDialogData = {
      catalog,
      phone,
      lastSet,
      rememberSet: (code) => void (this.saveChain = this.saveChain.then(() => this.saveChecklistSet(code))),
      ownedCopies: (printingId) => {
        const p = catalog.printings[printingId];
        const card = p ? this.loaded()?.ownership.collection.cards[p.cardKey] : undefined;
        return Math.max(0, Math.trunc(card ? copiesOfPrinting(catalog, p.cardKey, card.byPrinting, printingId) : 0));
      },
      commit: (prepared, hooks) => this.importer.commit(prepared, 'add', hooks),
      failedAfterClose: (message) => void this.snackBar.open(message, 'OK', noticeOptions('error')),
    };
    const ref = this.dialog.open<SetChecklistDialog, SetChecklistDialogData, SetChecklistResult>(SetChecklistDialog, {
      ...setChecklistDialogConfig(phone),
      data,
      ariaLabelledBy: SET_CHECKLIST_TITLE_ID,
      restoreFocus: false,
    });
    ref.afterClosed().subscribe(async (result) => {
      if (this.destroyed) return;
      if (result === 'committed') await this.load(false);
      if (this.destroyed) return;
      refocus();
    });
  }

  /**
   * COLL-134 (g) / SPEC-020 SCAN-001, SCAN-004, SCAN-010 (H-1229): Scan cards opens the full-screen scan view (loaded
   * lazily, with the reader it loads, SCAN-081). Same gate as every add (sign-in, test data asks first). The chime's
   * audio is made inside the menu press (SCAN-042). It lands as every import (IMP-072) and returns focus to the button.
   */
  private openScan(): void {
    if (this.guest() || this.destroyed || this.scanRef || this.scanOpening) return;
    if (this.testData()) return void this.blockedImport(() => this.openScan());
    const chime = new Chime();
    chime.prime();
    this.scanOpening = true;
    void this.launchScan(chime).finally(() => (this.scanOpening = false));
  }

  private async launchScan(chime: Chime): Promise<void> {
    const { ScanScreen } = await import('../../shared/scan/scan-screen');
    const uid = this.sync.uid() ?? (await this.stores.log.load().catch(() => null))?.uid ?? null;
    if (this.destroyed || this.guest()) return chime.close();
    const data: ScanScreenData = {
      uid,
      chime,
      loadCatalog: async () => {
        const c = await this.cardData.loadSnapshotCatalog();
        // SPEC-020 SCAN-177, SCAN-180 (a) (H-1777): Riot's printings and the stand-ins, with the promo ids of the same list.
        return c.status === 'ok' ? { catalog: c.catalog, promo: this.standIns.promo() } : null;
      },
      review: (list, catalog, rows) => this.reviewScan(list, catalog, rows),
    };
    const ref = this.dialog.open<ScanScreen, ScanScreenData, ScanScreenResult>(ScanScreen, {
      ...DIALOG_MOTION,
      data,
      panelClass: FULL_SCREEN_DIALOG_PANEL,
      width: '100%',
      maxWidth: '100%',
      height: '100dvh',
      ariaLabelledBy: 'scan-title',
      autoFocus: 'app-scan-screen .error-message, #scan-title', // SCAN-092: an error that is there at once takes the focus
      restoreFocus: false,
    });
    this.scanRef = ref;
    ref.afterClosed().subscribe(async (result) => {
      this.scanRef = null;
      if (this.destroyed) return;
      if (result === 'search') return void this.openAddSearch();
      if (result === 'committed') await this.load(false);
      if (this.destroyed) return;
      afterNextRender(
        () => refocusAfterDialog(importFocusTarget({ fab: this.fab()?.element(), emptyButton: this.emptyAdd()?.nativeElement })),
        { injector: this.injector },
      );
    });
  }

  /**
   * SPEC-003 IMP-084: the scan list in the Add to your collection dialog, opened on its review step; Add only. Resolves
   * `'committed'` after a written Add (the importer shows the notice and its Undo, IMP-073), else `'back'`.
   */
  private async reviewScan(list: ScanList, catalog: CollectionCatalogView, rows: readonly ScannedRow[]): Promise<'committed' | 'back'> {
    const ref = this.dialog.open<ImportDialog, ImportDialogData, ImportDialogResult>(
      ImportDialog,
      dialogConfig('large', {
        data: { kind: 'collection', committer: this.importer, scan: { prepared: preparedFromList(list, catalog), rows } },
        autoFocus: '.review-heading',
        panelClass: TALL_SHEET_PANEL,
      }),
    );
    // SCAN-004 (H-1782): signed out, or the page left: the review goes with the scan view.
    if (this.scanRef) closeWith(ref, this.scanRef);
    return (await firstValueFrom(ref.afterClosed())) === 'committed' ? 'committed' : 'back';
  }

  /** SCAN-004: closes the scan view at once (no question) and discards its list from this tab. */
  private closeScan(): void {
    const ref = this.scanRef;
    if (!ref) return;
    this.scanRef = null;
    clearScanLists(sessionStore());
    ref.close();
  }

  /**
   * SPEC-003 IMP-060 / COLL-094 (g): the shared dialog titled "Add to your collection", opened on this page; focus
   * returns to the floating button, else the opener, else the empty state's button, else #main, chosen when the dialog
   * closes (H-189: a `?add=1` launch may open before the floating button exists).
   */
  protected openImport(file?: File): void {
    if (this.guest()) return; // H-679: imports stay sign-in only
    if (this.testData()) {
      void this.blockedImport(() => this.openImport(file));
      return;
    }
    const opener = dialogOpener(document);
    const committer = this.importer;
    const ref = this.dialog.open<ImportDialog, ImportDialogData, ImportDialogResult>(
      ImportDialog,
      dialogConfig('large', { data: file ? { kind: 'collection', file, committer } : { kind: 'collection', committer }, autoFocus: 'textarea', restoreFocus: false, panelClass: TALL_SHEET_PANEL }),
    );
    ref.afterClosed().subscribe(async (result) => {
      if (this.destroyed) return;
      // IMP-072: a written commit stays here; the list (or, after the first import, the grid that replaced the empty
      // state) is read again before focus goes back to the floating button.
      if (result === 'committed') await this.load(false);
      if (this.destroyed) return;
      afterNextRender(
        () =>
          refocusAfterDialog(
            importFocusTarget({ fab: this.fab()?.element(), opener, emptyButton: this.emptyAdd()?.nativeElement }),
          ),
        { injector: this.injector },
      );
    });
  }

  // ---------------------------------------------------------------- test data (SPEC-013)

  /**
   * TEST-002 / TEST-010 Change set: the TEST-003 dialog. With test data present a choice asks the TEST-022
   * confirmation (inside the dialog). Focus goes back to the opener, or to #main when it is gone (the list replaced
   * the empty state).
   */
  protected openTestLoad(): void {
    if (!this.testDataEnabled) return;
    const opener = dialogOpener(document);
    const data: TestLoadDialogData = {
      replacing: this.testData(),
      load: (set) => this.runTestLoad(set),
    };
    const ref = this.dialog.open<TestLoadDialog, TestLoadDialogData, boolean>(TestLoadDialog, dialogConfig('medium', { data, restoreFocus: false }));
    this.dialogOpen = true;
    ref.afterClosed().subscribe((ok) => {
      this.dialogOpen = false;
      if (this.destroyed) return;
      if (ok) this.snackBar.open(TEST_TEXT.loaded, 'OK', noticeOptions('success'));
      afterNextRender(() => refocusAfterDialog(opener ?? undefined), { injector: this.injector });
    });
  }

  private async runTestLoad(set: TestSetId): Promise<TestLoadOutcome> {
    const result = await loadTestData(this.stores, set, () => Date.now());
    await this.load(false);
    return result;
  }

  /** TEST-050…052: confirm, then remove only what the tool wrote; the empty state (with Load) comes back. */
  protected async confirmRemoveTest(): Promise<void> {
    const ok = await confirmTestData(this.dialog, {
      title: TEST_TEXT.removeTitle,
      text: TEST_TEXT.removeText,
      confirm: 'Remove',
      danger: true,
    });
    if (ok) await this.runTestRemove();
    else afterNextRender(() => refocusAfterDialog(undefined), { injector: this.injector });
  }

  private async runTestRemove(): Promise<boolean> {
    try {
      await removeTestData(this.stores, () => Date.now());
    } catch {
      this.snackBar.open(MESSAGE_REMOVE_FAILED, 'OK', noticeOptions('error'));
      return false;
    }
    await this.load(false);
    if (this.destroyed) return true;
    this.snackBar.open(TEST_TEXT.removed, 'OK', noticeOptions('success'));
    afterNextRender(
      () => refocusAfterDialog(this.emptyLoad()?.nativeElement ?? this.emptyAdd()?.nativeElement),
      { injector: this.injector },
    );
    return true;
  }

  /**
   * TEST-032: "Add to your collection" (the dialog, or the Add menu's search, H-1106) while test data is present asks
   * to remove it first, then opens it (`next`).
   */
  private async blockedImport(next: () => void): Promise<void> {
    const opener = dialogOpener(document) ?? this.fab()?.element();
    const ok = await confirmTestData(this.dialog, { text: TEST_TEXT.addBlocked, confirm: TEST_TEXT.removeButton });
    if (!ok) {
      if (!this.destroyed) afterNextRender(() => refocusAfterDialog(opener ?? undefined), { injector: this.injector });
      return;
    }
    if ((await this.runTestRemove()) && !this.destroyed && !this.testData()) next();
  }

  protected exportCsv(): void {
    const loaded = this.loaded();
    if (!loaded) return;
    const out = exportCollectionCsv(loaded.ownership);
    const blob = new Blob([out.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rift-builder-collection-${localToday()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const message = [`Exported ${countLine(out.copies, out.cards)}.`, ...out.notices].join(' ');
    this.snackBar.open(message, undefined, { duration: 6000, ...NOTICE_POSITION });
  }
}
