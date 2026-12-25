import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesView } from '../../core/copies/types';
import { banStatus, deckLocksFrom, type AnyLock, type BanListFile, type CollectionCatalogView } from '../../core/decks';
import { catalogId } from '../../core/decks/printing-of';
import { AppStores } from '../../core/storage/app-stores';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { computeWishlistView } from '../../core/wishlist/wishlist';
import { STAND_IN_PICTURE_TEXT } from '../../shared/cards/stand-in-text';
import { CardArt } from '../../shared/deck/card-art';
import { CardPrice } from '../../shared/prices/card-price';
import { CardFactsSection } from '../../shared/card-facts/card-facts-section';
import { CardSheet, PHONE as SHEET_PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { KEYWORD_INDEX, KeywordList, keywordRowsFor } from '../../shared/collection/keyword-list';
import { playEnter } from '../../shared/motion';
import { isTyping } from '../../shared/wishlist/wishlist-dialog';
import { EmptyState } from '../../shared/empty-state';
import { FRIEND_WISH_QUERY, FRIEND_WISH_SORTS } from '../../shared/friends/friend-queries';
import {
  FRIEND_TEXT,
  TRADE_NEW_PATH,
  offerQuery,
  ownedByYou,
  ownedByYouText,
  sendable,
  type FriendStores,
  type FriendView,
} from '../../shared/friends/friend-view';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { AddressState } from '../../shared/search/address-state';
import {
  type CardFilters,
  type CardSearchInput,
  buildGroups,
  filterRecord,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  parseFilterParams,
} from '../../shared/search/card-search';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import type { CardQuery } from '../../shared/search/card-query-address';
import { showListFromTop, stuckUnderHeader } from '../../shared/search/sticky-bar';
import type { StoredCollection, StoredFolders, StoredTags, UserDeck } from '../../shared/storage/records';
import { WishlistTile } from '../../shared/wishlist/wishlist-tile';
import {
  WISH_PAGE_TEXT,
  type WishlistSort,
  entryName,
  neighbourEntry,
  sortWishlist,
  wishCountLine,
  wishlistSearchItems,
} from '../../shared/wishlist/wishlist-page-view';
import { localToday } from './friend-decks';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };

/** One entry of a friend's wishlist with the viewer's side (FRND-056; brief §5.5). */
export interface FriendWishRow {
  readonly view: WishlistEntryView;
  readonly name: string;
  /** "2 Owned by you", or null at 0. */
  readonly owned: string | null;
  /** The Trade link's query (your card in Sending), or null when you have no sendable copy. */
  readonly offer: Record<string, string> | null;
  /** You own it but every copy is in a locked deck ("All in locked decks"). */
  readonly allLocked: boolean;
  readonly offerLabel: string;
  readonly wants: string;
}

/** What the page gives the read-only details (FRND-071): its rows in page order, read live from the page. */
export interface FriendWishDialogData {
  readonly entryId: string;
  row(entryId: string): FriendWishRow | null;
  neighbour(entryId: string, step: -1 | 1): string | null;
  catalog(): CollectionCatalogView | null;
}

/** Closed result: the tile to return focus to; `navigated` = Trade was followed. */
export interface FriendWishDialogResult {
  readonly entryId: string;
  readonly navigated?: boolean;
}

export const FRIEND_WISH_DIALOG_TITLE_ID = 'friend-wish-dialog-title';

/**
 * The read-only details of a friend's wishlist entry (brief §5.5 Details, `readOnly`; FRND-071): the card details
 * frame of the user's own Wishlist (the centred dialog, the H-698 bottom sheet on phones with the step bar), with what
 * the page shows: Want n, the printing, what you own and Trade, then the Card facts and Keywords (catalog data, no
 * friend data). No stepper, no printing select, no "Needed for", no Remove. Previous / Next in the page's order.
 */
@Component({
  selector: 'app-friend-wish-dialog',
  imports: [CardArt, CardFactsSection, KeywordList, MatButton, MatIconButton, RouterLink, Icon, CardPrice],
  template: `
    @if (row(); as r) {
      <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="head-row">
          <h2 #title class="title" [id]="titleId">{{ r.name }}</h2>
          <div class="head-actions">
            <button matIconButton type="button" class="head-step" aria-label="Previous card" [disabled]="!prev()" (click)="step(-1)">
              <app-icon name="chevron_left" />
            </button>
            <button matIconButton type="button" class="head-step" aria-label="Next card" [disabled]="!next()" (click)="step(1)">
              <app-icon name="chevron_right" />
            </button>
            <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
              <app-icon name="close" />
            </button>
          </div>
        </div>
      </div>
      <div #sheetBody class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
        <div #content class="wish-details">
          <!-- OWN-171: the details art is always full colour. -->
          <div class="wish-art">
            <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.view.imageUrl" decorative />
            @if (r.view.standInPicture) {
              <!-- FRND-072 / CARD-086 (b): worked out here from the printing id; the friend view has no field for it. -->
              <p class="muted stand-in-note">{{ standInPictureText }}</p>
            }
          </div>
          <div class="wish-info">
            <div class="section">
              <p class="strong">{{ r.wants }}</p>
              <p class="muted">{{ r.view.entry.anyPrinting ? 'Any printing' : r.view.printingLabel }}</p>
              <!-- FRND-071 (g) (H-1513): the entry's printing's link chip (Any: the default printing), no marks. -->
              <app-card-price [cardName]="r.name" [printingLabel]="r.view.printingLabel" [printingId]="priceId()" />
              <p>{{ r.owned ?? youOwnNone }}</p>
              @if (r.allLocked) {
                <p class="muted"><app-icon name="lock" class="inline-icon" />{{ allLocked }}</p>
              }
              @if (r.offer) {
                <a matButton="filled" class="trade" [routerLink]="tradeNew" [queryParams]="r.offer" [attr.aria-label]="r.offerLabel" (click)="leave()"
                  ><app-icon matButtonIcon name="swap_horiz" />{{ trade }}</a
                >
              }
            </div>
            @if (card(); as c) {
              <!-- FRND-071 (c) / OWN-014a: the one Card facts block every card dialog shows. -->
              <app-card-facts class="section" [card]="c" />
              @if (keywordRows().length > 0) {
                <section class="section">
                  <h3>Keywords</h3>
                  <app-keyword-list [rows]="keywordRows()" [asOf]="keywordIndex().asOf" [domains]="c.domains" />
                </section>
              }
            }
          </div>
        </div>
      </div>
      <!-- Brief H-698 S5: on phones Previous / Next live in a bar at the bottom of the sheet (last in tab order). -->
      <div class="step-bar">
        <button matButton type="button" aria-label="Previous card" [disabled]="!prev()" (click)="step(-1)">
          <span class="step-label"><app-icon name="chevron_left" />Previous</span>
        </button>
        <button matButton type="button" class="step-next" aria-label="Next card" [disabled]="!next()" (click)="step(1)">
          <span class="step-label">Next<app-icon name="chevron_right" /></span>
        </button>
      </div>
    }
  `,
  styleUrl: './friend-wish-dialog.scss',
})
export class FriendWishDialog {
  protected readonly data = inject<FriendWishDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<FriendWishDialog, FriendWishDialogResult>>(MatDialogRef);
  private readonly injector = inject(Injector);
  protected readonly titleId = FRIEND_WISH_DIALOG_TITLE_ID;
  protected readonly tradeNew = TRADE_NEW_PATH;
  protected readonly trade = FRIEND_TEXT.trade;
  protected readonly standInPictureText = STAND_IN_PICTURE_TEXT;
  protected readonly allLocked = FRIEND_TEXT.allInLockedDecks;
  protected readonly youOwnNone = "You don't own any yet";
  readonly entryId = signal(this.data.entryId);
  protected readonly row = computed(() => this.data.row(this.entryId()));
  protected readonly card = computed(() => {
    const r = this.row();
    return r ? (this.data.catalog()?.cards[r.view.entry.cardKey] ?? null) : null;
  });
  /** SPEC-001 CARD-087 (d): the id the entry's price is under. */
  protected readonly priceId = computed(() => {
    const e = this.row()?.view.entry;
    const catalog = this.data.catalog();
    return e && catalog ? catalogId(catalog, e.cardKey, e.printingId) : (e?.printingId ?? null);
  });
  protected readonly keywordIndex = inject(KEYWORD_INDEX);
  protected readonly keywordRows = keywordRowsFor(this.keywordIndex, () => this.card());
  protected readonly prev = computed(() => this.data.neighbour(this.entryId(), -1));
  protected readonly next = computed(() => this.data.neighbour(this.entryId(), 1));
  private readonly sheetBody = viewChild<ElementRef<HTMLElement>>('sheetBody');
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  /** Brief H-698: the phone bottom sheet (animated close, swipe down, head divider) and Back closing it. */
  protected readonly sheet = new CardSheet(this.ref, () => this.report());

  constructor() {
    // The entry left the cached view (a Refresh): close, focus goes back to the page.
    effect(() => {
      if (!this.row()) this.ref.close({ entryId: this.entryId() });
    });
    this.ref.disableClose = true; // Escape and backdrop go through close() to report the tile
    this.ref.backdropClick().subscribe(() => this.close());
    this.ref.keydownEvents().subscribe((e) => this.onKey(e));
  }

  protected close(): void {
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.close();
  }

  private report(): void {
    this.ref.close({ entryId: this.entryId() });
  }

  /** Trade: the dialog closes and the page follows the link. */
  protected leave(): void {
    this.ref.close({ entryId: this.entryId(), navigated: true });
  }

  /** FRND-071 (f): Previous / Next in the page's order; the body starts at its top (Brief H-698 S5, H-733 S6). */
  protected step(dir: -1 | 1): void {
    const id = dir === -1 ? this.prev() : this.next();
    if (!id) return;
    this.entryId.set(id);
    this.sheetBody()?.nativeElement.scrollTo?.({ top: 0 });
    afterNextRender(
      () => {
        playEnter(this.content()?.nativeElement, { axis: 'x', shift: '--move-shift', sign: dir });
        playEnter(this.title()?.nativeElement, { dur: '--dur-fast' });
      },
      { injector: this.injector },
    );
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if ((e.key === '[' || e.key === ']') && !isTyping(e.target)) {
      e.preventDefault();
      this.step(e.key === '[' ? -1 : 1);
    }
  }
}

/**
 * SPEC-018 FRND-055, FRND-056, FRND-058 (H-860; Brief H-830 §5.5): a friend's wishlist, read-only. `app-wishlist-tile`
 * in full colour with "Want N" (no "Needed for" chip: FRND-055 leaves it out, the spec wins over the brief, Open
 * question 15 (d)), then "{X} Owned by you" from the viewer's own collection (never sent, FRND-056) and Trade when the
 * viewer has a sendable copy (SPEC-019), or "All in locked decks".
 * FRND-058 (b), (e), (f) (H-1880): the search bar, filters, sorts and no-match block of your own Wishlist, without the
 * Deck sort. The query is in the address only; the Owned filter reads the viewer's own collection, in the browser.
 */
@Component({
  selector: 'app-friend-wishlist',
  imports: [CardSearchBar, WishlistTile, EmptyState, RouterLink, Icon, MetaChip],
  template: `
    @if (view().wishlist.length === 0) {
      <app-empty-state [message]="text.emptyWishlist" />
    } @else if (!rows()) {
      <p class="muted" role="status">Loading…</p>
    } @else {
      <p id="wish-count" class="count-line" role="status" aria-live="polite">@if (shown().length > 0) {<span class="chip-row">{{ countLine().text }}<app-meta-chip [text]="countLine().chip" /></span>} @else {<span class="visually-hidden">{{ wishText.noMatch }}</span>}</p>
      <div #sentinel class="sentinel" aria-hidden="true"></div>
      <app-card-search
        [text]="query().text"
        (textChange)="change({ text: $event })"
        [filters]="filters()"
        (filtersChange)="setFilters($event)"
        [groups]="groups()"
        [sorts]="sorts"
        [sort]="query().sort"
        (sortChange)="setSort($event)"
        [phone]="phone()"
        [stuck]="stuck()"
        [countMatches]="countMatches"
        countId="wish-count"
      />
      @if (shown().length === 0) {
        <!-- FRND-058 (f) / WISH-081: the block of your own Wishlist; the bar and its chips stay above it. -->
        <app-empty-state [heading]="wishText.noMatch">
          @if (filtered()) {
            <button type="button" class="button button--outlined" (click)="bar()?.clearAll()">Clear all</button>
          } @else {
            <button type="button" class="button" (click)="bar()?.clear()">{{ wishText.clearSearch }}</button>
          }
        </app-empty-state>
      } @else {
      <ul class="wish-grid" role="list" aria-describedby="wish-count">
        @for (r of shown(); track r.view.entry.id) {
          <li class="wish-cell">
            <app-wishlist-tile [view]="r.view" (pressed)="open(r)" />
            @if (r.owned; as owned) {
              <span class="owned-chip"><app-icon name="check_circle" />{{ owned }}</span>
            }
            @if (r.offer) {
              <a class="button button--outlined trade" [routerLink]="tradeNew" [queryParams]="r.offer" [attr.aria-label]="r.offerLabel"
                ><app-icon name="swap_horiz" />{{ text.trade }}</a
              >
            } @else if (r.allLocked) {
              <span class="all-locked">{{ text.allInLockedDecks }}</span>
            }
          </li>
        }
      </ul>
      }
    }
  `,
  styleUrl: './friend-sections.scss',
})
export class FriendWishlist {
  readonly view = input.required<FriendView>();
  readonly stores = input.required<FriendStores>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly uid = input.required<string>();
  readonly name = input.required<string>();

  private readonly app = inject(AppStores);
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly tiles = viewChildren(WishlistTile);
  protected readonly text = FRIEND_TEXT;
  protected readonly tradeNew = TRADE_NEW_PATH;
  protected readonly wishText = WISH_PAGE_TEXT;
  protected readonly sorts = FRIEND_WISH_SORTS;
  protected readonly phone = toSignal(this.breakpoints.observe(SHEET_PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly bar = viewChild(CardSearchBar);
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  protected readonly stuck = stuckUnderHeader(this.sentinel);
  private readonly address = new AddressState(this.uid, FRIEND_WISH_QUERY);
  protected readonly query = computed(() => this.address.value());
  /** The viewer's own records (FRND-056: used here only, never sent; read again after every local write). */
  private readonly mine = signal<{ collection: StoredCollection | null; folders: StoredFolders | null; decks: UserDeck[]; locks: readonly AnyLock[] }>({
    collection: null,
    folders: null,
    decks: [],
    locks: [],
  });
  private readonly minePlaces = computed((): PlacesView | null => {
    const { collection, folders, decks, locks } = this.mine();
    const catalog = this.catalog();
    if (!collection || !catalog) return null;
    return computePlaces({
      collection,
      tags: EMPTY_TAGS,
      folders: folders ?? { schemaVersion: 1, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: null },
      decks,
      locks: { schemaVersion: 3, updatedAt: '', locks: deckLocksFrom(locks, decks) },
      catalog,
    });
  });

  constructor() {
    void this.readMine();
    this.app.written.pipe(takeUntilDestroyed()).subscribe(() => void this.readMine());
  }

  private async readMine(): Promise<void> {
    const s = this.app.stores;
    const [collection, folders, decks, locks] = await Promise.all([
      s.collection.load().catch(() => null),
      s.folders.load().catch(() => null),
      s.decks.list().catch(() => []),
      s.locks.load().catch(() => null),
    ]);
    this.mine.set({ collection, folders, decks, locks: locks?.locks ?? [] });
  }

  protected readonly rows = computed((): FriendWishRow[] | null => {
    const catalog = this.catalog();
    if (!catalog) return null;
    const st = this.stores();
    const bans = this.banData();
    const today = localToday();
    const friendPlaces = computePlaces({ collection: st.collection, tags: EMPTY_TAGS, folders: st.folders, decks: st.decks, locks: st.locks, catalog });
    const wv = computeWishlistView({
      wishlist: st.wishlist,
      decks: [],
      places: friendPlaces,
      catalog,
      banStatus: (k) => (bans ? banStatus(bans, k, 'standard', 'global', today) : 'unknown'),
    });
    const collection = this.mine().collection;
    const places = this.minePlaces();
    const uid = this.uid();
    return wv.entries.map((v) => {
      const e = v.entry;
      const name = entryName(v);
      const owned = ownedByYou(e, collection, catalog);
      const s = sendable(places, e.cardKey, e.anyPrinting ? null : e.printingId, catalog);
      const count = Math.min(e.want, s.count);
      return {
        view: v,
        name,
        owned: ownedByYouText(owned),
        offer: count >= 1 && s.first ? offerQuery(uid, e.cardKey, s.first, count) : null,
        allLocked: s.owned >= 1 && s.count === 0,
        offerLabel: FRIEND_TEXT.offer(name),
        wants: FRIEND_TEXT.wants(e.want),
      };
    });
  });

  // ---- FRND-058 (b), (e): search, filters and sort
  private readonly searchInput = computed((): CardSearchInput | null => {
    const catalog = this.catalog();
    const rows = this.rows();
    if (!catalog || !rows) return null;
    const bans = this.banData();
    const today = localToday();
    const mine = this.mine().collection;
    const entries = new Map(rows.map((r) => [r.view.entry.id, r.view.entry] as const));
    return {
      host: 'wishlist',
      items: wishlistSearchItems(rows.map((r) => r.view), catalog),
      sets: catalog.sets,
      banStatus: bans ? (k) => banStatus(bans, k, 'standard', 'global', today).status : null,
      // Per entry, as the "2 Owned by you" chip on its tile: an entry for one printing counts that printing only.
      ownedQuantity: (_, id) => {
        const e = entries.get(id);
        return e ? ownedByYou(e, mine, catalog) : 0;
      },
    };
  });
  protected readonly groups = computed(() => {
    const input = this.searchInput();
    return input ? buildGroups(input) : [];
  });
  protected readonly filters = computed(() => {
    const raw = this.query().filters;
    return parseFilterParams((k) => raw[k] ?? null, this.groups()).filters;
  });
  protected readonly filtered = computed(() => hasNoMatchFilters(this.filters()));
  /** The entries shown, in the chosen order. */
  protected readonly shown = computed((): FriendWishRow[] => {
    const catalog = this.catalog();
    const input = this.searchInput();
    const rows = this.rows() ?? [];
    if (!catalog || !input) return [];
    const { text, sort } = this.query();
    const filters = this.filters();
    // An entry whose card left the card data can't be searched: it shows only with no search and no filter.
    const ids = text.trim() || hasFilters(filters) ? new Set(matchItems(input, this.groups(), { ...filters, text })) : null;
    const byId = new Map(rows.map((r) => [r.view.entry.id, r] as const));
    const views = rows.map((r) => r.view).filter((v) => !ids || ids.has(v.entry.id));
    return sortWishlist(views, sort, catalog).flatMap((v) => byId.get(v.entry.id) ?? []);
  });
  /** SEARCH-053: the phone sheet's live count. */
  protected readonly countMatches = (f: CardFilters): number => {
    const input = this.searchInput();
    return input ? matchItems(input, this.groups(), { ...f, text: this.query().text }).length : 0;
  };
  /** WISH-004 (b): "3 cards" with the chip "5 copies wanted", over the entries shown. */
  protected readonly countLine = computed(() => wishCountLine(this.shown().map((r) => r.view)));

  /** Every change of the bar. On phones it can come from the filters sheet, whose history entry has to go first. */
  protected change(patch: Partial<CardQuery<WishlistSort>>): void {
    const run = () => {
      this.address.update(patch);
      showListFromTop(this.sentinel());
    };
    if (this.phone()) void this.address.afterDialog(run);
    else run();
  }

  protected setFilters(f: CardFilters): void {
    this.change({ filters: filterRecord(f) });
  }

  protected setSort(sort: string): void {
    this.change({ sort: sort as WishlistSort });
  }

  /** FRND-071: the read-only card details, Previous / Next through the entries in the page's order. */
  protected open(row: FriendWishRow): void {
    const entryId = row.view.entry.id;
    const order = () => this.shown().map((r) => r.view.entry.id);
    const data: FriendWishDialogData = {
      entryId,
      row: (id) => this.rows()?.find((r) => r.view.entry.id === id) ?? null,
      neighbour: (id, step) => neighbourEntry(order(), id, step),
      catalog: () => this.catalog(),
    };
    const ref = this.dialog.open<FriendWishDialog, FriendWishDialogData, FriendWishDialogResult>(FriendWishDialog, {
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), { width: '40rem', maxHeight: '90vh' }),
      data,
      ariaLabelledBy: FRIEND_WISH_DIALOG_TITLE_ID,
      restoreFocus: false,
    });
    // FRND-071 (b): focus returns to the tile of the card last shown.
    ref.afterClosed().subscribe((r) => {
      if (r?.navigated) return;
      const shown = r?.entryId ?? ref.componentInstance?.entryId() ?? entryId;
      const tiles = this.tiles();
      (tiles.find((t) => t.view().entry.id === shown) ?? tiles.find((t) => t.view().entry.id === entryId))?.focus();
    });
  }
}
