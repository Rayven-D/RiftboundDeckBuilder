import { BreakpointObserver } from '@angular/cdk/layout';
import { PriceData } from '../../core/prices/price-data';
import { PriceChip } from '../../shared/prices/price-chip';
import { PriceAttribution } from '../../shared/prices/card-price';
import { formatUsd, noPricePart, noPriceText, wishlistTotal } from '../../shared/prices/prices';
import { Location } from '@angular/common';
import {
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
  viewChildren,
  PendingTasks,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute } from '@angular/router';
import { map, merge } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { Copies } from '../../core/copies/copies.service';
import { computePlaces } from '../../core/copies';
import type { PlacesView } from '../../core/copies/types';
import { banStatus } from '../../core/decks';
import { catalogId } from '../../core/decks/printing-of';
import type { BanListFile, CollectionCatalogView } from '../../core/decks/types';
import { CollectionImport } from '../../core/import/collection-import';
import { AppStores } from '../../core/storage/app-stores';
import { KEY_PREFIX } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { CARD_DATA_REASON, Wishlist } from '../../core/wishlist/wishlist.service';
import type { WishlistEntryView } from '../../core/wishlist/types';
import {
  WISH_MAX_ENTRIES,
  WISH_TEXT,
  computeWishlistView,
  removedNotice,
  wantedCopies,
} from '../../core/wishlist/wishlist';
import { PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { addCardsDialogConfig } from '../../shared/add-cards/add-cards-shell';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { PageNotices } from '../../shared/notice/page-notices';
import { NOTICE_POSITION, noticeOptions } from '../../shared/sync/notice';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import {
  CardFilters,
  CardSearchInput,
  FILTER_PARAM_KEYS,
  buildGroups,
  emptyFilters,
  filterParams,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  parseFilterParams,
  pruneFilters,
} from '../../shared/search/card-search';
import type { Folder, StoredCollection, StoredWishlist, UserDeck } from '../../shared/storage/records';
import { WishlistDetails } from '../../shared/wishlist/wishlist-details';
import { WISHLIST_DIALOG_TITLE_ID, WishlistDialog, WishlistDialogData, WishlistDialogResult, isTyping } from '../../shared/wishlist/wishlist-dialog';
import { WISHLIST_ADD_TITLE_ID, WishlistAddDialog, WishlistAddDialogData } from '../../shared/wishlist/wishlist-add-dialog';
import {
  WISHLIST_SORTS,
  WISH_PAGE_TEXT,
  WishlistSort,
  entryName,
  neighbourEntry,
  parseWishSort,
  sortWishlist,
  wishCountLine,
  wishNoMatchText,
  wishlistSearchItems,
} from '../../shared/wishlist/wishlist-page-view';
import { WishlistTile } from '../../shared/wishlist/wishlist-tile';
import { afterPaint, skeletonSlots } from '../../shared/skeleton';

const UNDO_MS = 10_000;
const DESKTOP = '(min-width: 64rem)';

type Phase = 'loading' | 'ready' | 'empty' | 'unreadable' | 'catalog-error';

interface Loaded {
  wishlist: StoredWishlist;
  catalog: CollectionCatalogView;
  bans: BanListFile | null;
  places: PlacesView;
  collection: StoredCollection | null;
  decks: UserDeck[];
  folders: Folder[];
}

/** Local calendar date as `YYYY-MM-DD` (SPEC-002 LEGAL-R02 "today"). */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * SPEC-016 Wishlist page (H-728; Brief H-708 §3, §4): title row with Add cards, the count line (the page's one polite
 * live region, WISH-004 (b)), the SPEC-014 Wishlist host search with Sort, the grid of full-colour tiles and, from
 * 64rem, the sticky card-details sidebar. Below 64rem a tile opens the centred dialog (tablet) or the H-698 sheet
 * (phone). Only signed-in users reach it (`WishlistGate`, WISH-003).
 */
@Component({
  selector: 'app-wishlist-page',
  imports: [CardSearchBar, EmptyState, Icon, MetaChip, WishlistDetails, WishlistTile, PriceChip, PriceAttribution],
  templateUrl: './wishlist-page.html',
  styleUrl: './wishlist-page.scss',
  // WISH-032 (e): `[` / `]` anywhere on the page except while typing (the grid and the sidebar).
  host: { '(keydown)': 'onKeydown($event)' },
})
export class WishlistPage {
  /** R-06 (H-788): the pre-load paint wait counts as pending work (shared/skeleton.ts). */
  private readonly pendingTasks = inject(PendingTasks);
  private readonly app = inject(AppStores);
  private readonly cardData = inject(CardData);
  private readonly copies = inject(Copies);
  private readonly wishlist = inject(Wishlist);
  private readonly importer = inject(CollectionImport);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = injectNotices();
  private readonly pageNotices = inject(PageNotices);
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly text = WISH_PAGE_TEXT;
  protected readonly sorts = WISHLIST_SORTS;
  protected readonly unreadableText = WISH_TEXT.unreadable;
  protected readonly cardDataReason = CARD_DATA_REASON;

  protected readonly phase = signal<Phase>('loading');
  protected readonly skeleton = skeletonSlots(8);
  private readonly loaded = signal<Loaded | null>(null);
  /** SPEC-021 (H-1513). */
  protected readonly prices = inject(PriceData);
  /**
   * PRICE-066 (Brief H-1511 §3.3): "Wishlist total: $23.08" over every entry, whatever the search and filters; shown
   * only with at least one entry; the no-price part is in its accessible text (PRICE-071).
   */
  protected readonly wishTotal = computed(() => {
    const l = this.loaded();
    if (!l?.wishlist.entries.length || !this.prices.shown()) return null;
    // CARD-087 (d): never the price of another card that has the entry's id now.
    const entries = l.wishlist.entries.map((e) => ({ want: e.want, printingId: catalogId(l.catalog, e.cardKey, e.printingId) }));
    const t = wishlistTotal(this.prices.doc(), entries);
    return { text: `Wishlist total: ${formatUsd(t.cents)}`, extra: noPricePart(t.noPrice), tooltip: noPriceText(t.noPrice) || null };
  });

  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly isDesktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: false });

  // ---- query (WISH-006, WISH-020; SEARCH-070 URL keys)
  protected readonly query = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal<WishlistSort>('recent');
  private pendingParams: URLSearchParams | null = null;

  // ---- selection (desktop sidebar, WISH-032)
  protected readonly selectedId = signal<string | null>(null);
  private autoSelected = false;
  protected readonly status = signal('');
  private dialogOpen = false;
  /** Entries removed here: their leaving is announced by the Remove notice, not "That card left". */
  private readonly removedHere = new Set<string>();
  /** Wishlist finding 1 (H-1423): an entry removed from the dialog or sheet → the tile next to it in the shown order. */
  private readonly removedNeighbour = new Map<string, string | null>();

  private readonly sidebarHeading = viewChild<ElementRef<HTMLElement>>('sidebarHeading');
  private readonly sidebarBody = viewChild<ElementRef<HTMLElement>>('sidebarBody');
  private readonly addButton = viewChild<ElementRef<HTMLElement>>('addButton');
  private readonly emptyAdd = viewChild<ElementRef<HTMLElement>>('emptyAdd');
  private readonly tiles = viewChildren(WishlistTile);
  private readonly search = viewChild(CardSearchBar);

  // ---- derived
  protected readonly catalog = computed(() => this.loaded()?.catalog ?? null);
  protected readonly folders = computed(() => this.loaded()?.folders ?? []);
  protected readonly decks = computed(() => this.loaded()?.decks ?? []);
  private readonly today = localToday();

  private readonly allViews = computed((): WishlistEntryView[] => {
    const l = this.loaded();
    if (!l) return [];
    const bans = l.bans;
    return computeWishlistView({
      wishlist: l.wishlist,
      decks: l.decks,
      places: l.places,
      catalog: l.catalog,
      banStatus: (k) => (bans ? banStatus(bans, k, 'standard', 'global', this.today) : 'unknown'),
    }).entries;
  });
  private readonly byId = computed(() => new Map(this.allViews().map((v) => [v.entry.id, v] as const)));

  private readonly searchInput = computed((): CardSearchInput | null => {
    const l = this.loaded();
    if (!l) return null;
    return {
      host: 'wishlist',
      items: wishlistSearchItems(this.allViews(), l.catalog),
      sets: l.catalog.sets,
      ownedQuantity: (k) => l.collection?.cards[k]?.quantity ?? 0,
      banStatus: l.bans ? (k) => banStatus(l.bans!, k, 'standard', 'global', this.today).status : null,
    };
  });
  protected readonly groups = computed(() => {
    const i = this.searchInput();
    return i ? buildGroups(i) : [];
  });
  protected readonly filtering = computed(() => hasFilters(this.filters()) || this.query().trim() !== '');
  /**
   * WISH-081 (a), (b): with a filter value on, "… match these filters." + Clear all; with only text (Include rules text
   * and a mode with no value are not filters, SEARCH-052 (c)), the text message + Clear search.
   */
  protected readonly noMatchText = computed(() =>
    !hasNoMatchFilters(this.filters()) && this.query().trim() ? wishNoMatchText() : null,
  );

  /** The entries shown, in the current order (WISH-006, WISH-020). */
  protected readonly shown = computed((): WishlistEntryView[] => {
    const l = this.loaded();
    if (!l) return [];
    let views = this.allViews();
    const i = this.searchInput();
    if (i && this.filtering()) {
      const ids = new Set(matchItems(i, this.groups(), { ...this.filters(), text: this.query() }));
      views = views.filter((v) => ids.has(v.entry.id));
    }
    return sortWishlist(views, this.sort(), l.catalog);
  });
  private readonly order = computed(() => this.shown().map((v) => v.entry.id));
  protected readonly countText = computed(() => wishCountLine(this.shown()));
  protected readonly countMatches = computed(() => {
    const i = this.searchInput();
    const t = this.query();
    return (f: CardFilters) => (i ? matchItems(i, this.groups(), { ...f, text: t }).length : 0);
  });
  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.byId().get(id) ?? null) : null;
  });
  /** WISH-022 / WISH-083: why Add cards is unavailable, or null. */
  protected readonly addBlocked = computed(() =>
    this.phase() === 'unreadable' ? WISH_TEXT.unreadable : this.catalogMissing() ? CARD_DATA_REASON : null,
  );
  /** The card data did not load (WISH-022, WISH-082 (a)). */
  private readonly catalogMissing = signal(false);

  constructor() {
    this.prices.want(); // PRICE-112: the Wishlist shows its total and card prices
    // URL → query (SEARCH-070 keys; `sort` per WISH-006).
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      this.query.set(p.get('q') ?? '');
      this.sort.set(parseWishSort(p.get('sort')));
      const params = new URLSearchParams();
      for (const k of FILTER_PARAM_KEYS) {
        const v = p.get(k);
        if (v !== null) params.set(k, v);
      }
      this.pendingParams = params;
      this.applyPendingFilters();
    });
    // Query → URL (replaceState: no history entry per keystroke).
    effect(() => {
      const q = this.query();
      const s = this.sort();
      const f = this.filters();
      untracked(() => this.mirrorUrl(q, s, f));
    });
    // Filters arrive before the groups: apply them once the data is there; prune values the data no longer has.
    effect(() => {
      this.groups();
      untracked(() => this.applyPendingFilters());
    });
    // WISH-032 (b): on load (desktop) the first entry in the current order is selected; (g) one that leaves clears.
    effect(() => {
      const desktop = this.isDesktop();
      const order = this.order();
      const all = this.byId();
      untracked(() => {
        if (this.phase() !== 'ready') return;
        const id = this.selectedId();
        if (id && !all.has(id)) {
          this.selectedId.set(null);
          if (this.removedHere.has(id)) this.removedHere.delete(id);
          else this.announce(WISH_TEXT.left);
          return;
        }
        // H-1056 (11), *default, proposed*: a search or filter that hides the selected card selects the first shown
        // entry (the hint only when nothing matches).
        if (id && !order.includes(id)) this.selectedId.set(desktop ? (order[0] ?? null) : null);
        if (desktop && !this.autoSelected && order.length > 0) {
          this.autoSelected = true;
          if (!this.selectedId()) this.selectedId.set(order[0]);
        }
      });
    });

    const reload = () => this.scheduleReload();
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || (e.key.startsWith(KEY_PREFIX) && e.key !== STORAGE_KEYS.viewState)) reload();
    };
    addEventListener('storage', onStorage);
    merge(this.wishlist.changed, this.copies.changed, this.importer.written, this.cardData.sourceChanged)
      .pipe(takeUntilDestroyed())
      .subscribe(reload);
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      removeEventListener('storage', onStorage);
    });
    void this.load(true);
  }

  // ---------------------------------------------------------------- data

  private destroyed = false;
  private loadSeq = 0;
  private reloadScheduled = false;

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

  private async load(first: boolean): Promise<void> {
    const id = ++this.loadSeq;
    const current = () => id === this.loadSeq && !this.destroyed;
    // R-06 (H-788): while nothing is shown yet, let the frame with the (delayed) skeleton paint before the work.
    if (first || this.phase() === 'loading') {
      await afterPaint(this.pendingTasks);
      if (!current()) return;
    }
    const w = await this.wishlist.load();
    if (!current()) return;
    if (w === 'unreadable') {
      this.loaded.set(null);
      this.phase.set('unreadable'); // WISH-083: never overwritten
      return;
    }
    const result = await this.cardData.loadCatalog().catch(() => ({ status: 'error' as const }));
    if (!current()) return;
    this.catalogMissing.set(result.status === 'error');
    if (w.entries.length === 0) {
      // WISH-080: the empty state, also without card data (then its Add cards gives the COLL-090 reason, WISH-022).
      this.loaded.set(
        result.status === 'ok'
          ? { wishlist: w, catalog: result.catalog, bans: null, places: emptyPlaces(), collection: null, decks: [], folders: [] }
          : null,
      );
      this.phase.set('empty');
      return;
    }
    if (result.status === 'error') {
      this.loaded.set(null);
      this.phase.set('catalog-error'); // WISH-082 (a)
      return;
    }
    const [bans, input] = await Promise.all([this.cardData.loadBans().catch(() => null), this.copies.input()]);
    if (!current()) return;
    const places = input ? computePlaces({ ...input, catalog: result.catalog }) : emptyPlaces();
    this.loaded.set({
      wishlist: w,
      catalog: result.catalog,
      bans,
      places,
      collection: input?.collection ?? null,
      decks: input ? input.decks.filter((d) => !input.readOnlyDeckIds?.has(d.id)) : [],
      folders: input?.folders.folders ?? [],
    });
    this.phase.set('ready');
  }

  protected async retryCatalog(): Promise<void> {
    this.phase.set('loading');
    await this.cardData.reload();
    await this.load(true);
  }

  protected reloadPage(): void {
    location.reload();
  }

  // ---------------------------------------------------------------- query and URL

  private applyPendingFilters(): void {
    const params = this.pendingParams;
    const groups = this.groups();
    if (!params || groups.length === 0) return;
    this.pendingParams = null;
    this.filters.set(parseFilterParams((k) => params.get(k), groups).filters);
  }

  private mirrorUrl(q: string, sort: WishlistSort, f: CardFilters): void {
    if (this.pendingParams && this.pendingParams.size > 0) return; // filters still waiting for the data
    const [path, search = ''] = this.location.path().split('?');
    const params = new URLSearchParams(search);
    params.delete('q');
    params.delete('sort');
    for (const k of FILTER_PARAM_KEYS) params.delete(k);
    if (q.trim()) params.set('q', q);
    if (sort !== 'recent') params.set('sort', sort);
    for (const [k, v] of filterParams(f)) params.set(k, v);
    const next = params.toString();
    if (next === search) return;
    this.location.replaceState(path, next);
  }

  protected setQuery(t: string): void {
    this.query.set(t);
  }

  protected setSort(s: string): void {
    this.sort.set(parseWishSort(s));
  }

  protected setFilters(f: CardFilters): void {
    this.filters.set(pruneFilters(f, this.groups()).filters);
  }

  /** WISH-081 (a), (c): Clear all keeps the typed text (SEARCH-050); focus goes to the search field. */
  protected clearFilters(): void {
    this.filters.set(emptyFilters());
    afterNextRender(() => this.search()?.focus(), { injector: this.injector });
  }

  /** WISH-081 (b), (c): Clear search empties the box (the URL drops `q`), keeps every filter and toggle, focuses the field. */
  protected clearSearch(): void {
    const bar = this.search();
    if (bar) bar.clear();
    else this.query.set('');
  }

  // ---------------------------------------------------------------- tiles and details

  protected pressTile(v: WishlistEntryView, keyboard: boolean): void {
    if (this.isDesktop()) {
      this.selectedId.set(v.entry.id);
      this.sidebarBody()?.nativeElement.scrollTo?.({ top: 0 });
      if (keyboard) afterNextRender(() => this.sidebarHeading()?.nativeElement.focus(), { injector: this.injector });
      return;
    }
    this.openDialog(v.entry.id);
  }

  /** WISH-032 (d); H-1050 (c): ✕ leaves the sidebar, so focus goes to the tile that was selected. */
  protected clearSelection(id: string): void {
    this.selectedId.set(null);
    this.focusEntry(id);
  }

  protected skipToDetails(): void {
    this.sidebarHeading()?.nativeElement.focus();
  }

  /** WISH-032 (e): `[` / `]` step through the shown order while focus is in the grid or the sidebar. */
  protected onKeydown(e: KeyboardEvent): void {
    if ((e.key !== '[' && e.key !== ']') || !this.isDesktop() || isTyping(e.target)) return;
    const id = this.selectedId();
    const next = id ? neighbourEntry(this.order(), id, e.key === '[' ? -1 : 1) : this.order()[0];
    if (!next) return;
    e.preventDefault();
    this.selectedId.set(next);
    this.sidebarBody()?.nativeElement.scrollTo?.({ top: 0 });
  }

  private openDialog(entryId: string): void {
    const l = this.loaded();
    if (!l || this.dialogOpen) return;
    this.dialogOpen = true;
    const phone = this.isPhone();
    const data: WishlistDialogData = {
      entryId,
      view: (id) => this.byId().get(id) ?? null,
      neighbour: (id, step) => neighbourEntry(this.order(), id, step),
      catalog: () => this.loaded()?.catalog ?? l.catalog,
      folders: () => this.folders(),
      decks: () => this.decks(),
      onWant: (id, n) => this.setWant(id, n),
      onPrinting: (id, c) => this.setPrinting(id, c),
      onRemove: (id) => this.remove(id),
    };
    const ref = this.dialog.open<WishlistDialog, WishlistDialogData, WishlistDialogResult>(WishlistDialog, {
      ...cardDialogConfig(phone, { width: '40rem', maxHeight: '90vh' }),
      data,
      ariaLabelledBy: WISHLIST_DIALOG_TITLE_ID,
      restoreFocus: false,
    });
    ref.afterClosed().subscribe((r) => {
      this.dialogOpen = false;
      if (!r || r.navigated) return;
      let target = r.entryId;
      if (r.gone) {
        if (this.removedHere.has(r.entryId)) this.removedHere.delete(r.entryId);
        else this.snackBar.open(WISH_TEXT.left, undefined, noticeOptions('success'));
        // Wishlist finding 1 (H-1423): removed from the sheet → focus the next tile in the shown order (as the sidebar
        // does, H-1050 (a)), not the first tile, so the page doesn't jump to the top under the notice.
        target = this.removedNeighbour.get(r.entryId) ?? r.entryId;
      }
      this.removedNeighbour.delete(r.entryId);
      this.focusTile(target);
    });
  }

  /** Focus returns to the tile, or the first tile when it left; with no tiles left, H-1050 (e): the next control. */
  private focusTile(entryId: string): void {
    this.focusWhen(
      () => this.phase() !== 'loading',
      () => {
        const tiles = this.tiles();
        const tile = tiles.find((t) => t.view().entry.id === entryId) ?? tiles[0];
        if (tile) tile.focus();
        else this.focusFallback();
      },
    );
  }

  /**
   * H-1050 / H-1066: focus after the page has caught up. `ready` says the data shows the change (the reload runs on
   * a later frame); once it has held for two frames (so the view has rendered it), `focus` runs once, and again while
   * focus is still on `<body>` (a re-render or a closing sheet can drop it), for up to about 2 s.
   */
  private focusWhen(ready: () => boolean, focus: () => void): void {
    const frame = (fn: () => void) =>
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16);
    const lost = () => !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
    let readyFrames = 0;
    let held = 0;
    let focused = false;
    let left = 120;
    const step = () => {
      if (this.destroyed || left-- <= 0) return;
      if (readyFrames < 2) {
        readyFrames = ready() ? readyFrames + 1 : 0;
      } else if (!focused || lost()) {
        focused = true;
        held = 0;
        focus();
      } else if (++held >= 10) {
        return;
      }
      frame(step);
    };
    frame(step);
  }

  /**
   * H-1050 (WCAG 2.4.3): focus the entry's tile now, or, when it is not shown, the search field, the empty state's
   * Add cards or the page heading, so focus never falls to `<body>`.
   */
  private focusEntry(entryId: string | null): void {
    const tile = entryId ? this.tiles().find((t) => t.view().entry.id === entryId) : undefined;
    if (tile) tile.focus();
    else this.focusFallback();
  }

  private focusFallback(): void {
    const candidates = [
      this.host.querySelector<HTMLElement>('app-card-search input[type="search"]'),
      this.emptyAdd()?.nativeElement,
      this.addButton()?.nativeElement,
      this.host.querySelector<HTMLElement>('h1'),
    ];
    for (const el of candidates) {
      el?.focus();
      if (el && document.activeElement === el) return;
    }
  }


  protected setWant(id: string, n: number): void {
    void this.wishlist.setWant(id, n).then((ok) => !ok && this.unavailable());
  }

  protected async setPrinting(id: string, choice: string): Promise<string> {
    const r = await this.wishlist.setPrinting(id, choice === 'any' ? 'any' : choice);
    if (r === 'unavailable') {
      this.unavailable();
      return id;
    }
    const target = r.mergedInto ?? id;
    if (r.notice) this.snackBar.open(r.notice, undefined, noticeOptions('success'));
    if (this.selectedId() === id) this.selectedId.set(target);
    return target;
  }

  /** WISH-042: no confirmation; "Removed <card>." (W7, H-1423) with Undo for 10 s. */
  protected async remove(id: string): Promise<void> {
    const v = this.byId().get(id);
    if (!v) return;
    // H-1050 (a): from the sidebar, focus goes to the next tile in the shown order (the previous one at the end).
    const fromSidebar = !this.dialogOpen && this.isDesktop();
    const order = this.order();
    const at = order.indexOf(id);
    const next = at < 0 ? null : (order[at + 1] ?? order[at - 1] ?? null);
    const wasSelected = this.selectedId() === id;
    this.removedHere.add(id);
    if (this.dialogOpen) this.removedNeighbour.set(id, next);
    const undo = await this.wishlist.remove(id);
    if (undo === 'unavailable') {
      this.removedHere.delete(id);
      return this.unavailable();
    }
    if (fromSidebar) {
      // Move focus off the Remove button now (it leaves with the entry), then settle it once the page shows the change.
      this.focusEntry(next);
      this.focusWhen(() => !this.byId().has(id), () => this.focusEntry(next));
    }
    const notice = this.snackBar.open(removedNotice(entryName(v)), 'Undo', { duration: UNDO_MS, politeness: 'polite', ...NOTICE_POSITION });
    notice.onAction().subscribe(() => {
      void this.wishlist.undo(undo).then(async (r) => {
        if (r === 'unavailable') this.unavailable();
        else if (r.partial) this.snackBar.open(WISH_TEXT.undidPart, undefined, noticeOptions('success'));
        // H-1050 (b): the Undo button leaves with the notice: focus goes to the restored tile (selected again in the
        // sidebar when it was selected before the Remove, *default, proposed*).
        if (this.destroyed) return;
        this.focusWhen(
          () => r === 'unavailable' || this.byId().has(id),
          () => {
            if (wasSelected && this.isDesktop() && this.selectedId() === null && this.byId().has(id)) this.selectedId.set(id);
            this.focusEntry(id);
          },
        );
      });
    });
  }

  private unavailable(): void {
    this.snackBar.open(WISH_TEXT.unreadable, undefined, noticeOptions('error'));
  }

  private announce(text: string): void {
    this.status.set('');
    setTimeout(() => !this.destroyed && this.status.set(text), 50);
  }

  // ---------------------------------------------------------------- Add cards (WISH-021, WISH-022)

  protected openAdd(): void {
    const blocked = this.addBlocked();
    if (blocked) {
      this.pageNotices.info(this.snackBar, blocked);
      return;
    }
    const l = this.loaded();
    if (!l || this.dialogOpen) return;
    this.dialogOpen = true;
    const phone = this.isPhone();
    const wishlist = () => this.loaded()?.wishlist ?? l.wishlist;
    const data: WishlistAddDialogData = {
      catalog: l.catalog,
      bans: l.bans,
      today: this.today,
      phone,
      ownedQuantity: (k) => this.loaded()?.collection?.cards[k]?.quantity ?? 0,
      wanted: (k) => wantedCopies(wishlist(), k),
      anyWant: (k) => wishlist().entries.find((e) => e.cardKey === k && e.anyPrinting)?.want ?? null,
      full: () => wishlist().entries.length >= WISH_MAX_ENTRIES,
      add: async (card) => {
        const out = await this.wishlist.addCard(card);
        await this.load(false);
        return out;
      },
      remove: async (cardKey) => {
        // The user removed it here: the selected entry leaving is not "That card left your wishlist." (WISH-032 (g)).
        const sel = this.selectedId();
        const mine = sel !== null && wishlist().entries.some((e) => e.id === sel && e.cardKey === cardKey);
        if (mine) this.removedHere.add(sel);
        const out = await this.wishlist.removeOneCard(cardKey);
        await this.load(false);
        if (mine && wishlist().entries.some((e) => e.id === sel)) this.removedHere.delete(sel);
        return out;
      },
    };
    const ref = this.dialog.open(WishlistAddDialog, {
      // SEARCH-067 (a), (d): the shared Add cards shell's size and focus on open.
      ...addCardsDialogConfig(phone),
      data,
      ariaLabelledBy: WISHLIST_ADD_TITLE_ID,
      restoreFocus: false,
    });
    ref.afterClosed().subscribe(() => {
      this.dialogOpen = false;
      afterNextRender(() => (this.addButton() ?? this.emptyAdd())?.nativeElement.focus(), { injector: this.injector });
    });
  }
}

function emptyPlaces(): PlacesView {
  const none = { copies: 0, cards: 0 };
  return { byCard: {}, byDeck: {}, folderCounts: {}, noneCounts: none, inDecksCounts: none, locksIgnored: false };
}
