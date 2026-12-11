import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesView } from '../../core/copies/types';
import { banStatus, deckLocksFrom, type AnyLock, type BanListFile, type CollectionCatalogView } from '../../core/decks';
import { AppStores } from '../../core/storage/app-stores';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { computeWishlistView } from '../../core/wishlist/wishlist';
import { CardArt } from '../../shared/deck/card-art';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';
import { EmptyState } from '../../shared/empty-state';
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
import type { StoredCollection, StoredFolders, StoredTags, UserDeck } from '../../shared/storage/records';
import { WishlistTile } from '../../shared/wishlist/wishlist-tile';
import { entryName } from '../../shared/wishlist/wishlist-page-view';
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

/**
 * The read-only details of a friend's wishlist entry (brief §5.5 Details, `readOnly`): what the friend wants, the
 * printing, what you own and Trade. No stepper, no printing select, no Remove.
 */
@Component({
  selector: 'app-friend-wish-dialog',
  imports: [DialogShell, CardArt, MatButton, MatDialogClose, RouterLink, Icon],
  template: `
    @let r = data.row;
    <app-dialog-shell [title]="r.name">
      <div class="wish-details">
        <div class="wish-art"><app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.view.imageUrl" decorative /></div>
        <div>
          <p class="strong">{{ r.wants }}</p>
          <p class="muted">{{ r.view.entry.anyPrinting ? 'Any printing' : r.view.printingLabel }}</p>
          <p>{{ r.owned ?? youOwnNone }}</p>
          @if (r.allLocked) {
            <p class="muted"><app-icon name="lock" class="inline-icon" />{{ allLocked }}</p>
          }
        </div>
      </div>
      <ng-container dialogActions>
        <button matButton type="button" mat-dialog-close>Close</button>
        @if (r.offer) {
          <a matButton="filled" [routerLink]="tradeNew" [queryParams]="r.offer" [aria-label]="r.offerLabel" mat-dialog-close
            ><app-icon matButtonIcon name="swap_horiz" />{{ trade }}</a
          >
        }
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .wish-details {
      display: grid;
      grid-template-columns: 8rem minmax(0, 1fr);
      gap: var(--space-4);
      align-items: start;
    }
    .wish-art {
      width: 8rem;
    }
    p {
      margin: 0 0 var(--space-2);
    }
    .strong {
      font-weight: 600;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .inline-icon {
      font-size: 16px;
      margin-inline-end: var(--space-1);
      vertical-align: -3px;
    }
    a app-icon {
      margin-inline-end: var(--space-2);
      font-size: 18px;
    }
  `,
})
export class FriendWishDialog {
  protected readonly data = inject<{ row: FriendWishRow }>(MAT_DIALOG_DATA);
  protected readonly tradeNew = TRADE_NEW_PATH;
  protected readonly trade = FRIEND_TEXT.trade;
  protected readonly allLocked = FRIEND_TEXT.allInLockedDecks;
  protected readonly youOwnNone = "You don't own any yet";
}

/**
 * SPEC-018 FRND-055, FRND-056, FRND-058 (H-860; Brief H-830 §5.5): a friend's wishlist, read-only. `app-wishlist-tile`
 * in full colour with "Want N" (no "Needed for" chip: FRND-055 leaves it out, the spec wins over the brief, Open
 * question 15 (d)), then "{X} Owned by you" from the viewer's own collection (never sent, FRND-056) and Trade when the
 * viewer has a sendable copy (SPEC-019), or "All in locked decks".
 */
@Component({
  selector: 'app-friend-wishlist',
  imports: [WishlistTile, EmptyState, RouterLink, Icon, MetaChip],
  template: `
    @if (view().wishlist.length === 0) {
      <app-empty-state [message]="text.emptyWishlist(name())" />
    } @else if (!rows()) {
      <p class="muted" role="status">Loading card data…</p>
    } @else {
      <p class="count-line" role="status"><span class="chip-row">{{ countLine().text }}<app-meta-chip [text]="countLine().chip" /></span></p>
      <ul class="wish-grid">
        @for (r of rows(); track r.view.entry.id) {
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
  protected readonly text = FRIEND_TEXT;
  protected readonly tradeNew = TRADE_NEW_PATH;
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
    const friend = this.name();
    return wv.entries.map((v) => {
      const e = v.entry;
      const name = entryName(v);
      const owned = ownedByYou(e, collection);
      const s = sendable(places, e.cardKey, e.anyPrinting ? null : e.printingId);
      const count = Math.min(e.want, s.count);
      return {
        view: v,
        name,
        owned: ownedByYouText(owned),
        offer: count >= 1 && s.first ? offerQuery(uid, e.cardKey, s.first, count) : null,
        allLocked: owned >= 1 && s.count === 0,
        offerLabel: FRIEND_TEXT.offer(name, friend),
        wants: FRIEND_TEXT.wants(friend, e.want),
      };
    });
  });

  protected readonly countLine = computed(() => {
    const rows = this.rows() ?? [];
    const copies = rows.reduce((s, r) => s + r.view.entry.want, 0);
    // H-1212 (idea B): "3 cards" with the chip "5 wanted".
    return { text: `${rows.length} ${rows.length === 1 ? 'card' : 'cards'}`, chip: `${copies} wanted` };
  });

  protected open(row: FriendWishRow): void {
    this.dialog.open(FriendWishDialog, dialogConfig('medium', { data: { row } }));
  }
}
