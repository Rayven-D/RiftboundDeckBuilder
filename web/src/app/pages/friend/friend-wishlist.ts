import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesView } from '../../core/copies/types';
import { banStatus, deckLocksFrom, type AnyLock, type BanListFile, type CollectionCatalogView } from '../../core/decks';
import { AppStores } from '../../core/storage/app-stores';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { computeWishlistView } from '../../core/wishlist/wishlist';
import { PHONE as SHEET_PHONE } from '../../shared/card-sheet/card-sheet';
import { DESKTOP } from '../../shared/deck-detail/deck-body';
import { EmptyState } from '../../shared/empty-state';
import { type FriendCardMine, type FriendCardRow, FriendWishDetails } from '../../shared/friends/friend-wish-details';
import { openFriendWishDialog } from '../../shared/friends/friend-wish-dialog';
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
import { isTyping } from '../../shared/wishlist/wishlist-dialog';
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
import { type FriendCount, showFriendCount } from './friend-header';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };

/** One entry of a friend's wishlist with the viewer's side (FRND-056; brief §5.5). */
export interface FriendWishRow extends FriendCardRow {
  readonly view: WishlistEntryView;
  readonly mine: FriendCardMine;
  /** "2 Owned by you", or null at 0. */
  readonly owned: string | null;
}

/**
 * SPEC-018 FRND-055, FRND-056, FRND-058 (H-860; Brief H-830 §5.5): a friend's wishlist, read-only. `app-wishlist-tile`
 * in full colour with the wanted count on the card (no "Needed for" chip: FRND-055 leaves it out, the spec wins over the brief, Open
 * question 15 (d)), then "{X} Owned by you" from the viewer's own collection (never sent, FRND-056) and Trade when the
 * viewer has a sendable copy (SPEC-019), or "All in locked decks".
 * FRND-058 (b), (e), (f) (H-1880): the search bar, filters, sorts and no-match block of your own Wishlist, without the
 * Deck sort. The query is in the address only; the Owned filter reads the viewer's own collection, in the browser.
 * FRND-071 (h) (H-1891): from 64rem the read-only details show in the side panel of your own Wishlist (WISH-030,
 * WISH-032; its stylesheet), the first entry selected; below that in the dialog. Selecting adds no history entry.
 */
@Component({
  selector: 'app-friend-wishlist',
  imports: [CardSearchBar, FriendWishDetails, WishlistTile, EmptyState, RouterLink, Icon],
  host: { '(keydown)': 'onKeydown($event)' },
  template: `
    @if (view().wishlist.length === 0) {
      <app-empty-state [heading]="text.emptyWishlist" />
    } @else if (!rows()) {
      <p class="muted" role="status">Loading…</p>
    } @else {
      <div class="layout" [class.layout--sidebar]="desktop()">
        <div class="main-col">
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
            <ul class="grid" role="list" aria-describedby="wish-count">
              @for (r of shown(); track r.id) {
                <li class="wish-cell">
                  <app-wishlist-tile [view]="r.view" [selected]="desktop() && selected()?.id === r.id" (pressed)="press(r.id, $event.keyboard)" />
                  @if (r.owned; as owned) {
                    <span class="owned-chip"><app-icon name="check_circle" />{{ owned }}</span>
                  }
                  @if (r.mine.offer; as offer) {
                    <a class="button button--outlined trade" [routerLink]="tradeNew" [queryParams]="offer.query" [attr.aria-label]="offer.label"
                      ><app-icon name="swap_horiz" />{{ text.trade }}</a
                    >
                  } @else if (r.mine.allLocked) {
                    <span class="all-locked">{{ text.allInLockedDecks }}</span>
                  }
                </li>
              }
            </ul>
            @if (desktop() && selected()) {
              <button type="button" class="skip" (click)="focusPanel()">{{ wishText.skip }}</button>
            }
          }
        </div>
        @if (desktop()) {
          <!-- FRND-071 (h): not a dialog. After the ✕ it stays, blank and hidden from screen readers. -->
          <aside class="sidebar" aria-label="Card details" [attr.aria-hidden]="selected() ? null : 'true'">
            @if (selected(); as r) {
              <div class="sidebar-head">
                <h2 #sidebarHeading class="sidebar-title" tabindex="-1">{{ r.name }}</h2>
                <button type="button" class="clear" aria-label="Clear selection" (click)="clearSelection(r.id)"><app-icon name="close" /></button>
              </div>
              <div #sidebarBody class="sidebar-body">
                <app-friend-wish-details [row]="r" [catalog]="catalog()" />
              </div>
            } @else {
              <div class="blank"></div>
            }
          </aside>
        }
      </div>
    }
  `,
  // The grid and the side panel are your own Wishlist's; its rules come last, so they win.
  styleUrls: ['./friend-sections.scss', '../wishlist/wishlist-page.scss'],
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
  protected readonly desktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: false });
  private readonly injector = inject(Injector);
  private readonly sidebarHeading = viewChild<ElementRef<HTMLElement>>('sidebarHeading');
  private readonly sidebarBody = viewChild<ElementRef<HTMLElement>>('sidebarBody');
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
    showFriendCount(() => this.count());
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
        id: e.id,
        cardKey: e.cardKey,
        name,
        imageUrl: v.imageUrl,
        standInPicture: !!v.standInPicture,
        amount: FRIEND_TEXT.wants(e.want),
        printing: e.anyPrinting ? 'Any printing' : v.printingLabel,
        printingLabel: v.printingLabel,
        printingId: e.printingId,
        view: v,
        owned: ownedByYouText(owned),
        mine: {
          text: ownedByYouText(owned) ?? "You don't own any yet",
          allLocked: s.owned >= 1 && s.count === 0,
          offer: count >= 1 && s.first ? { query: offerQuery(uid, e.cardKey, s.first, count), label: FRIEND_TEXT.offer(name) } : null,
        },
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
  private readonly count = computed((): FriendCount | null => {
    if (!this.rows()?.length) return null;
    const base = { section: 'wishlist', id: 'wish-count' } as const;
    const shown = this.shown();
    if (shown.length === 0) return { ...base, text: WISH_PAGE_TEXT.noMatch, spokenOnly: true };
    return { ...base, ...wishCountLine(shown.map((r) => r.view)) };
  });

  // ---- FRND-071 (h): the side panel's selection
  /** The entry pressed; undefined before any press, null after the ✕. Another friend starts again. */
  private readonly picked = linkedSignal<string, string | null | undefined>({ source: this.uid, computation: () => undefined });
  /** The first entry shown until one is pressed, and when a search or filter hides the pressed one. */
  protected readonly selected = computed((): FriendWishRow | null => {
    const picked = this.picked();
    if (picked === null) return null;
    const shown = this.shown();
    return shown.find((r) => r.id === picked) ?? shown[0] ?? null;
  });

  private select(id: string): void {
    this.picked.set(id);
    this.sidebarBody()?.nativeElement.scrollTo?.({ top: 0 });
  }

  /** A tile: the panel from 64rem (a keyboard press moves focus to its heading), else the dialog. */
  protected press(id: string, keyboard: boolean): void {
    if (!this.desktop()) {
      this.open(id);
      return;
    }
    this.select(id);
    if (keyboard) afterNextRender(() => this.focusPanel(), { injector: this.injector });
  }

  protected focusPanel(): void {
    this.sidebarHeading()?.nativeElement.focus();
  }

  protected clearSelection(id: string): void {
    this.picked.set(null);
    this.focusTile(id);
  }

  /** `[` / `]` step through the entries shown, as on your own Wishlist. */
  protected onKeydown(e: KeyboardEvent): void {
    if ((e.key !== '[' && e.key !== ']') || !this.desktop() || isTyping(e.target)) return;
    const current = this.selected();
    const next = current ? this.neighbour(current.id, e.key === '[' ? -1 : 1) : this.shown()[0]?.id;
    if (!next) return;
    e.preventDefault();
    this.select(next);
  }

  private neighbour(id: string, step: -1 | 1): string | null {
    return neighbourEntry(this.shown().map((r) => r.id), id, step);
  }

  private focusTile(id: string): boolean {
    const tile = this.tiles().find((t) => t.view().entry.id === id);
    tile?.focus();
    return !!tile;
  }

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
  private open(entryId: string): void {
    openFriendWishDialog(
      this.dialog,
      this.breakpoints.isMatched(SHEET_PHONE),
      {
        entryId,
        row: (id) => this.rows()?.find((r) => r.id === id) ?? null,
        neighbour: (id, step) => this.neighbour(id, step),
        catalog: () => this.catalog(),
      },
      (id) => this.focusTile(id),
    );
  }
}
