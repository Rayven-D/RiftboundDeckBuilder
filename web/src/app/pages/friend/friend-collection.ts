import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { computePlaces } from '../../core/copies/copies';
import type { BanListFile, CollectionCatalogView } from '../../core/decks';
import { PriceData } from '../../core/prices/price-data';
import { AppStores } from '../../core/storage/app-stores';
import type { StoredCollection, StoredPrintingCodes, StoredTags } from '../../shared/storage/records';
import { PHONE as SHEET_PHONE, SHEET_HEIGHT, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import {
  CARD_DIALOG_TITLE_ID,
  CardDialog,
  type CardDialogData,
  type CardDialogResult,
} from '../../shared/collection/card-dialog';
import { CollectionTile } from '../../shared/collection/collection-tile';
import {
  type CollectionQueryBase,
  collectionSearchInput,
  countCollection,
  emptyPlaceText,
  noMatchText,
  priceFilters,
  queryCollection,
  shownSort,
  tilePrices,
} from '../../shared/collection/collection-query';
import {
  type CollectionSort,
  PRICE_SORTS,
  SORTS,
  buildCollectionView,
  cardDetail,
  distinctCards,
  isPriceSort,
  showingLine,
} from '../../shared/collection/collection-view';
import { PlaceRail, PlaceSheet, type PlaceSheetData, type PlaceSheetResult } from '../../shared/collection/place-rail';
import {
  MASTER,
  parsePlace,
  placeCountLine,
  placeIcon,
  placeParam,
  samePlaceSel,
  cardPlaceDetail,
  copyKeyOf,
  deckBandOf,
  placeName,
  placeTiles,
  railRows,
  type DeckBand,
  type PlaceNames,
  type PlaceSel,
} from '../../shared/collection/places-view';
import { TileRows, TileRowsTile } from '../../shared/collection/tile-rows';
import { NO_PRICE_RANGE, type PriceRange } from '../../shared/collection/price-filter';
import { EmptyState } from '../../shared/empty-state';
import { FRIEND_COLLECTION_QUERY } from '../../shared/friends/friend-queries';
import {
  FRIEND_TEXT,
  askQuery,
  sendable,
  type FriendStores,
  type FriendView,
} from '../../shared/friends/friend-view';
import { Icon } from '../../shared/icon';
import { type ListItems, restoreListScroll, saveListScrollOnLeave, takeListScroll } from '../../shared/list-scroll';
import type { CopyPrice } from '../../shared/prices/prices';
import { AddressState } from '../../shared/search/address-state';
import { type CardFilters, buildGroups, filterRecord, hasFilters, hasNoMatchFilters, parseFilterParams } from '../../shared/search/card-search';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import type { CardQuery } from '../../shared/search/card-query-address';
import { showListFromTop, stuckUnderHeader } from '../../shared/search/sticky-bar';
import { showFriendCount } from './friend-header';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const EMPTY_CODES: StoredPrintingCodes = { schemaVersion: 1, updatedAt: '', codes: {} };

/** FRND-093 (e): the tiles, for the scroll position a browser Back restores. */
const TILES: ListItems = { selector: '[data-entry]', key: (el) => el.getAttribute('data-entry') };

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * SPEC-018 FRND-050, FRND-051, FRND-054, FRND-058 (H-860; Brief H-830 §5.2): a friend's collection, read-only. The
 * friend's visible copies go through the owner's own engines (`buildCollectionView`, `computePlaces`), so the place
 * rail (Master collection, Card Inbox, In decks, the visible folders), the tiles with their `×N` badge and the deck
 * band ("2 in Jinx Aggro", the "in a deck" marker; locked decks show in the card dialog with the lock) read as on your
 * own Collection. No New folder, Move, Remove, Delete, Hide or Select. The card dialog opens in friend mode with Ask
 * for this card (SPEC-019).
 * FRND-058 (b), (c), (f) (H-1880): the search bar, filters, sorts, place switcher and no-match block of your own
 * Collection, without tags. The query is in the address only: your own saved search is never read or written here.
 * FRND-093 (H-2060): the tiles are drawn by `app-tile-rows`, as on your own Collection: only the rows near the view.
 */
@Component({
  selector: 'app-friend-collection',
  imports: [CardSearchBar, CollectionTile, EmptyState, Icon, PlaceRail, TileRows, TileRowsTile],
  template: `
    @if (!catalog()) {
      <p class="muted" role="status">Loading…</p>
    } @else if (total() === 0) {
      <app-empty-state [heading]="text.emptyCollection" />
    } @else {
      <div class="layout" [class.layout--rail]="wide()">
        @if (wide()) {
          <app-place-rail class="rail" [rows]="rows()" [active]="place()" [showFolders]="false" [baseHref]="'/friends/' + uid() + '/collection'" (picked)="pick($event)" />
        }
        <div class="main">
          <h2 class="place-heading">
            @if (wide()) {
              {{ placeLabel() }}
            } @else {
              <!-- FRND-058 (c) / COLL-121: the place switcher of your own Collection, the heading itself. -->
              <button #placeSwitcher type="button" class="place-switcher" aria-haspopup="dialog" [attr.aria-label]="'Location: ' + placeLabel()" (click)="openPlaces()">
                <app-icon [name]="placeIcon()" class="place-switcher-icon" /><span class="place-switcher-name">{{ placeLabel() }}</span
                ><app-icon name="expand_more" class="place-switcher-chevron" />
              </button>
            }
          </h2>
          <div #sentinel class="sentinel" aria-hidden="true"></div>
          <app-card-search
            [text]="query().text"
            (textChange)="change({ text: $event })"
            [filters]="filters()"
            (filtersChange)="setFilters($event)"
            [groups]="groups()"
            [sorts]="sorts()"
            [sort]="sort()"
            (sortChange)="setSort($event)"
            [price]="prices.shown() ? query().price : null"
            (priceChange)="change({ price: $event })"
            (cleared)="clearPrice()"
            [phone]="phone()"
            [stuck]="stuck()"
            [countMatches]="countMatches"
          />
          @if (here().length === 0) {
            <!-- COPY-017: the place itself holds nothing. -->
            <app-empty-state [heading]="emptyPlace()" />
          } @else if (tiles().length === 0) {
            <!-- FRND-058 (f) / SEARCH-052: the bar and its chips stay above; Clear all keeps the typed name. -->
            <app-empty-state [heading]="noMatch()">
              @if (filtered()) {
                <button type="button" class="button button--outlined" (click)="bar()?.clearAll()">Clear all</button>
              } @else {
                <button type="button" class="button" (click)="bar()?.clear()">Clear search</button>
              }
              @if (place().kind !== 'master') {
                <button type="button" class="button button--text" (click)="pick(master)">Search Master collection</button>
              }
            </app-empty-state>
          } @else {
            <!-- FRND-093 (b): the gap is 16 px at every width above the phone's, so never the tablet size. -->
            <app-tile-rows [tiles]="tiles()" [label]="placeLabel()" describedBy="count-line" [size]="phone() ? 'phone' : 'desktop'">
              <ng-template appTileRowsTile let-t let-i="index" let-focusable="focusable" let-eager="eager">
                <app-collection-tile
                  [tile]="t"
                  [card]="cardOf(t.cardKey)"
                  [band]="bandOf(t.entryId)"
                  [eager]="eager"
                  [setSize]="tiles().length"
                  [posInSet]="i + 1"
                  [focusable]="focusable"
                  [price]="chipPrice(t.entryId)"
                  (open)="openCard(t.entryId)"
                />
              </ng-template>
            </app-tile-rows>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './friend-sections.scss',
})
export class FriendCollection {
  readonly view = input.required<FriendView>();
  readonly stores = input.required<FriendStores>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly uid = input.required<string>();
  readonly name = input.required<string>();

  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly appStores = inject(AppStores);
  protected readonly text = FRIEND_TEXT;
  protected readonly wide = toSignal(this.breakpoints.observe('(min-width: 64rem)').pipe(map((s) => s.matches)), { initialValue: false });
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly rawPlace = toSignal(this.route.queryParamMap.pipe(map((p) => p.get('in'))), { initialValue: null });
  /** H-902: the place is the `in` of the address (as on your own Collection), so Back, a new tab and a copied link work. */
  protected readonly place = computed<PlaceSel>(() => parsePlace(this.rawPlace(), this.stores().folders.folders).place);
  protected readonly master = MASTER;
  protected readonly phone = toSignal(this.breakpoints.observe(SHEET_PHONE).pipe(map((s) => s.matches)), { initialValue: false });

  // ---- FRND-058 (b), (c): the query, in the address only
  private readonly address = new AddressState(this.uid, FRIEND_COLLECTION_QUERY);
  protected readonly query = computed(() => this.address.value());
  /** PRICE-080: your own price switch decides. */
  protected readonly prices = inject(PriceData);
  protected readonly bar = viewChild(CardSearchBar);
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  protected readonly stuck = stuckUnderHeader(this.sentinel);
  private readonly placeSwitcher = viewChild<ElementRef<HTMLElement>>('placeSwitcher');
  private readonly tileRows = viewChild(TileRows);
  /** The viewer's own collection, for "You own N of this card" (never sent anywhere, FRND-056). */
  private readonly mine = signal<StoredCollection | null>(null);

  constructor() {
    showFriendCount(() => (this.total() > 0 ? { section: 'collection', id: 'count-line', text: this.countLine() } : null));
    this.prices.want(); // PRICE-112: the price filter, the price sorts and the card details
    // Another place is another list: its Tab stop is its first tile.
    effect(() => {
      this.rawPlace();
      untracked(() => this.firstTabStop());
    });
    // FRND-093 (e) / COLL-093 (e): one position per friend. The page is reused from friend to friend, so the path is
    // read when it is left, and a saved position is taken once for each friend.
    const path = () => `/friends/${this.uid()}/collection`;
    saveListScrollOnLeave(this.router, path, () => this.tiles().length > 0, TILES);
    effect(() => {
      const list = path();
      untracked(() => {
        const pos = takeListScroll(this.router, list);
        if (pos) afterNextRender(() => void restoreListScroll(pos, TILES), { injector: this.injector });
      });
    });
    void this.appStores.stores.collection.load().then(
      (c) => this.mine.set(c),
      () => this.mine.set(null),
    );
  }

  private readonly model = computed(() => {
    const catalog = this.catalog();
    if (!catalog) return null;
    const st = this.stores();
    const ownership = { collection: st.collection, tags: EMPTY_TAGS, printingCodes: EMPTY_CODES, catalog };
    const view = buildCollectionView({ ownership, decks: st.decks, locks: st.locks.locks, folders: st.folders, banData: this.banData(), today: localToday() });
    const places = computePlaces({ collection: st.collection, tags: EMPTY_TAGS, folders: st.folders, decks: st.decks, locks: st.locks, catalog });
    const labels = new Map(view.tiles.map((t) => [`${t.cardKey}|${copyKeyOf(t.entryId)}`, t.printingLabel] as const));
    const names: PlaceNames = {
      folders: st.folders.folders,
      decks: st.decks,
      locked: new Set(st.locks.locks.map((l) => l.deckId)),
      tags: EMPTY_TAGS,
      printingLabel: (cardKey, ck) => labels.get(`${cardKey}|${ck}`) ?? (ck === 'u' ? 'Printing not specified' : ck),
    };
    return { view, places, names, deckNames: new Map(st.decks.map((d) => [d.id, d.name] as const)) };
  });

  protected readonly total = computed(() => this.model()?.view.tiles.length ?? 0);
  protected readonly rows = computed(() => {
    const m = this.model();
    return m ? railRows(m.view.totals.copies, m.places, this.stores().folders.folders, undefined, m.view.unresolved) : [];
  });
  protected readonly placeLabel = computed(() => placeName(this.place(), this.stores().folders.folders));
  protected readonly placeIcon = computed(() => placeIcon(this.place(), this.stores().folders.folders));
  /** SEARCH-061: the friend's visible entries; no tags are sent, so there is no Your tags group (FRND-057). */
  private readonly searchInput = computed(() => {
    const m = this.model();
    const catalog = this.catalog();
    return m && catalog ? collectionSearchInput(m.view, catalog) : null;
  });
  protected readonly groups = computed(() => {
    const input = this.searchInput();
    return input ? buildGroups(input) : [];
  });
  protected readonly filters = computed(() => {
    const raw = this.query().filters;
    return parseFilterParams((k) => raw[k] ?? null, this.groups()).filters;
  });
  private readonly tilePrices = computed(() => {
    const m = this.model();
    const catalog = this.catalog();
    return m && catalog && this.prices.shown() ? tilePrices(m.view, catalog, this.prices.doc()) : null;
  });
  /** The place's tiles, unfiltered. */
  protected readonly here = computed(() => {
    const m = this.model();
    return m ? placeTiles(m.view, m.places, this.place()) : [];
  });
  private readonly base = computed((): CollectionQueryBase | null => {
    const input = this.searchInput();
    return input ? { input, groups: this.groups(), tiles: this.here(), prices: this.tilePrices() } : null;
  });
  protected readonly tiles = computed(() => {
    const base = this.base();
    return base ? queryCollection(base, { ...this.query(), filters: this.filters() }) : [];
  });
  /** SEARCH-053: the phone sheet's live "Show n cards". */
  protected readonly countMatches = (filters: CardFilters, price?: PriceRange | null): number => {
    const base = this.base();
    return base ? countCollection(base, { ...this.query(), filters, price: price ?? NO_PRICE_RANGE }) : 0;
  };
  /** COLL-141, COLL-142 (g): the price sorts only while prices are shown. */
  protected readonly sorts = computed(() => (this.prices.shown() ? [...SORTS, ...PRICE_SORTS] : SORTS));
  protected readonly sort = computed(() => shownSort(this.query().sort, this.prices.shown()));
  private readonly priceOn = computed(() => {
    const base = this.base();
    return !!base && priceFilters(base, this.query().price);
  });
  /** SEARCH-052 (c): a filter with a value is on, so the block offers Clear all. */
  protected readonly filtered = computed(() => hasNoMatchFilters(this.filters()) || this.priceOn());
  protected readonly noMatch = computed(() =>
    noMatchText({ text: this.query().text, filtered: this.filtered(), place: this.place().kind === 'master' ? null : this.placeLabel() }),
  );
  protected readonly emptyPlace = computed(() => emptyPlaceText(this.place().kind === 'folder' ? this.placeLabel() : null));
  /** COLL-010: "6 copies of 3 cards"; with a search or filter "Showing 1 of 3 cards". */
  private readonly countLine = computed(() => {
    const here = this.here();
    const narrowed = !!this.query().text.trim() || hasFilters(this.filters()) || this.priceOn();
    return narrowed ? showingLine(distinctCards(this.tiles()), distinctCards(here)) : placeCountLine(here);
  });
  /** COLL-115 / FRND-054: the deck band in Master and In decks. */
  private readonly bands = computed((): ReadonlyMap<string, DeckBand | null> | null => {
    const m = this.model();
    const kind = this.place().kind;
    if (!m || (kind !== 'master' && kind !== 'decks')) return null;
    const out = new Map<string, DeckBand | null>();
    for (const t of this.tiles()) {
      const b = deckBandOf(m.places, m.deckNames, t.cardKey, copyKeyOf(t.entryId));
      out.set(t.entryId, b.copies > 0 ? b : null);
    }
    return out;
  });

  protected bandOf(entryId: string): DeckBand | null {
    return this.bands()?.get(entryId) ?? null;
  }

  protected cardOf(cardKey: string) {
    return this.model()?.view.cards.get(cardKey);
  }

  /** PRICE-131: the tile's price chip, only while a price sort is on. */
  protected chipPrice(entryId: string): CopyPrice | null {
    return isPriceSort(this.sort()) ? (this.tilePrices()?.get(entryId) ?? null) : null;
  }

  /** Every change of the bar. On phones it can come from the filters sheet, whose history entry has to go first. */
  protected change(patch: Partial<CardQuery<CollectionSort>>): void {
    const run = () => {
      this.address.update(patch);
      this.firstTabStop();
      showListFromTop(this.sentinel());
    };
    if (this.phone()) void this.address.afterDialog(run);
    else run();
  }

  protected setFilters(f: CardFilters): void {
    this.change({ filters: filterRecord(f) });
  }

  protected setSort(sort: string): void {
    this.change({ sort: sort as CollectionSort });
  }

  protected clearPrice(): void {
    this.change({ price: NO_PRICE_RANGE });
  }

  /** H-902: a place is a history entry; the search, filters and sort go along (from the address: the router lags behind). */
  protected pick(sel: PlaceSel): void {
    if (samePlaceSel(sel, this.place())) return;
    void this.router.navigateByUrl(this.address.path('in', placeParam(sel)));
  }

  /** FRND-058 (c): below 64rem the places are the "Show" sheet of your own Collection, with no folder actions. */
  protected openPlaces(): void {
    const ref = this.dialog.open<PlaceSheet, PlaceSheetData, PlaceSheetResult>(PlaceSheet, {
      ...cardDialogConfig(this.phone(), { width: 'min(24rem, calc(100vw - 2 * var(--content-gutter)))', maxHeight: SHEET_HEIGHT }),
      data: { rows: this.rows(), active: this.place(), showFolders: false, atLimit: false },
      height: 'auto',
      maxHeight: SHEET_HEIGHT,
      ariaLabelledBy: 'place-sheet-title',
      restoreFocus: false,
    });
    ref.afterClosed().subscribe((r) => {
      this.placeSwitcher()?.nativeElement.focus();
      if (r && r !== 'new') void this.address.afterDialog(() => this.pick(r));
    });
  }

  /** A new list starts with its first tile as the Tab stop: the old one may be in a row that is not drawn. */
  private firstTabStop(): void {
    this.tileRows()?.activeIndex.set(0);
  }

  /** FRND-054 / FRND-058: the read-only card dialog (brief §5.2): no Move, Remove, Delete or Hide. */
  protected openCard(entryId: string): void {
    const name = this.name();
    const uid = this.uid();
    const data: CardDialogData = {
      entryId,
      // FRND-071 (f) / COLL-136: Previous / Next on every screen size (the step bar on the phone sheet).
      stepping: true,
      detail: (id) => {
        const m = this.model();
        const d = m ? cardDetail(m.view, id) : null;
        return d ? { ...d, excludedLine: null, ownedHeading: d.ownedHeading ? FRIEND_TEXT.ownsAll(d.card.owned) : null } : null;
      },
      neighbour: (id, step) => {
        const ts = this.tiles();
        const i = ts.findIndex((t) => t.entryId === id);
        return i < 0 ? null : (ts[i + step]?.entryId ?? null);
      },
      places: (id) => {
        const m = this.model();
        const tile = m?.view.tiles.find((t) => t.entryId === id);
        if (!m || !tile) return null;
        const d = cardPlaceDetail(m.places, m.names, this.place(), tile.cardKey, copyKeyOf(id));
        return { ...d, canMove: false, remove: null, deleteLabel: null, needs: [] };
      },
      friend: {
        uid,
        name,
        askText: FRIEND_TEXT.ask,
        whereHeading: FRIEND_TEXT.whereHeading,
        ownLine: (cardKey) => {
          const n = this.mine()?.cards[cardKey]?.quantity ?? 0;
          return n > 0 ? FRIEND_TEXT.youOwn(n) : FRIEND_TEXT.youDontOwn;
        },
        ask: (id) => {
          const m = this.model();
          const tile = m?.view.tiles.find((t) => t.entryId === id);
          if (!m || !tile) return null;
          const ck = copyKeyOf(id);
          // This tile's own id only (no catalog): the trade asks for exactly that copy key, and each id has its own tile.
          const s = sendable(m.places, tile.cardKey, ck);
          if (s.owned === 0) return null;
          if (s.count === 0) return { locked: FRIEND_TEXT.allLocked };
          return { query: askQuery(uid, tile.cardKey, ck), label: FRIEND_TEXT.askName(tile.name, tile.printingLabel) };
        },
      },
    };
    const ref = this.dialog.open<CardDialog, CardDialogData, CardDialogResult>(CardDialog, {
      data,
      ariaLabelledBy: CARD_DIALOG_TITLE_ID,
      restoreFocus: false,
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), {
        width: this.wide() ? 'min(56rem, calc(100vw - 2 * var(--content-gutter)))' : 'min(40rem, calc(100vw - 2 * var(--content-gutter)))',
        maxHeight: 'min(90svh, 52rem)',
      }),
    });
    // FRND-071 (b) / COLL-136 (g): focus returns to the tile of the card last shown (the pressed one if it is gone).
    ref.afterClosed().subscribe((r) => {
      if (r?.navigated) return;
      const ts = this.tiles();
      const shown = r?.entryId ?? ref.componentInstance?.entryId() ?? entryId;
      const target = ts.find((t) => t.entryId === shown) ?? ts.find((t) => t.entryId === entryId) ?? ts[0];
      if (target) this.tileRows()?.focusTile(target.entryId);
    });
  }
}
