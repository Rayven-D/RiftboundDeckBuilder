import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import type { CollectionCatalogView } from '../../core/decks/types';
import { FriendsBadge } from '../../core/friends/friends-badge';
import { FriendsService, type RowActionResult } from '../../core/friends/friends.service';
import { ProfileCards } from '../../core/friends/profile-cards.service';
import { SyncService } from '../../core/sync/sync.service';
import { TradesService } from '../../core/trades/trades.service';
import { usernameInitial } from '../../shared/account/username';
import { addCardsDialogConfig } from '../../shared/add-cards/add-cards-shell';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';
import { Banner } from '../../shared/banner';
import { EmptyState } from '../../shared/empty-state';
import { DISPLAYED_CARDS_TEXT } from '../../shared/friends/displayed-cards';
import { FriendTile, type WaitingTrades } from '../../shared/friends/friend-tile';
import { FRIENDS_TEXT, type FriendRequestRow, type FriendRow } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { injectNotices } from '../../shared/notice/notice-snack-bar';
import { noticeOptions } from '../../shared/sync/notice';
import { MESSAGES } from '../../shared/sync/sync-engine';
import { headingAfterBanner } from '../../shared/trades/focus-heading';
import { friendOf } from '../../shared/trades/trade-screen';
import { TradesList } from '../trades/trades-list';
import { AddFriendDialog, type AddFriendDialogData } from './add-friend-dialog';
import { DISPLAYED_CARDS_TITLE_ID, DisplayedCardsPicker, type DisplayedCardsResult } from './displayed-cards-picker';

export type FriendsTab = 'friends' | 'trades';

type ListName = 'incoming' | 'outgoing' | 'friends';

/** Where focus goes after a row leaves (brief §4.2): the same button in the row now at `index`, else the one before. */
interface PendingFocus {
  list: ListName;
  uid: string;
  index: number;
  button: string;
}

/**
 * SPEC-018 FRND-004, FRND-005 (H-832; layout Brief H-830 §4, tiles Brief H-1883 §1): the Friends page. Header with Add
 * friend, the ⋮ with Your Displayed Cards (FRND-078, H-1892) and "Your username: {name}" with Copy; the Friends | Trades tab links; the Friends tab holds Requests (incoming
 * with Accept and Decline, then outgoing with Cancel request) and one tile per friend (sorted by name, FRND-075). The
 * Trades tab is SPEC-019's (H-834). Without a username only the FRND-004 panel shows.
 */
@Component({
  selector: 'app-friends-page',
  imports: [Banner, EmptyState, FriendTile, Icon, MatButton, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger, RouterLink, TradesList],
  templateUrl: './friends-page.html',
  styleUrl: './friends-page.scss',
})
export class FriendsPage {
  readonly tab = input<FriendsTab>('friends');

  protected readonly friendsSvc = inject(FriendsService);
  protected readonly sync = inject(SyncService);
  private readonly badge = inject(FriendsBadge);
  private readonly trades = inject(TradesService);
  private readonly dialog = inject(MatDialog);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly notices = injectNotices();
  protected readonly profileCards = inject(ProfileCards);
  private picker: MatDialogRef<DisplayedCardsPicker, DisplayedCardsResult> | null = null;

  protected readonly cardsText = DISPLAYED_CARDS_TEXT;
  protected readonly text = FRIENDS_TEXT;
  protected readonly offlineText = MESSAGES.offline;

  protected readonly username = this.sync.username;
  protected readonly hasUsername = this.friendsSvc.hasUsername;
  protected readonly incoming = this.friendsSvc.incoming;
  protected readonly outgoing = this.friendsSvc.outgoing;
  protected readonly friends = this.friendsSvc.friends;
  protected readonly hasRequests = computed(() => this.incoming().length > 0 || this.outgoing().length > 0);
  /** FRND-005 (c): each tab's plain-text count of what waits for you (left out at 0). */
  protected readonly friendsCount = computed(() => this.incoming().length);
  protected readonly tradesCount = this.badge.trades;
  /**
   * FRND-005 (f) (H-1125): per friend, the pending trades waiting for you (TRADE-110's listener; trades waiting for the
   * friend show nothing). One trade links to it; two or more link to the Trades tab filtered to that friend (TRADE-111).
   */
  protected readonly waiting = computed(() => {
    const me = this.trades.me();
    const out = new Map<string, WaitingTrades>();
    if (!me) return out;
    for (const t of this.trades.awaitingMe()) {
      const uid = friendOf(t, me);
      const prev = out.get(uid);
      out.set(
        uid,
        prev
          ? { count: prev.count + 1, link: ['/friends', 'trades'], query: { with: uid } }
          : { count: 1, link: ['/friends', 'trades', t.id], query: null },
      );
    }
    return out;
  });
  /** H-1882: "No friends yet." only once the server has said so. */
  protected readonly noFriends = computed(() => this.friendsSvc.listAnswered() && this.friends().length === 0);
  /** FRND-075 (f): skeleton tiles until there is a list, the server's "none", a failure or the offline banner. */
  protected readonly loading = computed(
    () => this.sync.online() && !this.friends().length && !this.noFriends() && !this.friendsSvc.loadFailed(),
  );

  protected readonly failedBanner = computed(() => this.sync.online() && this.friendsSvc.loadFailed());
  /** FRND-021 (e): offline with nothing known about the friends list. */
  protected readonly offlineUnknown = computed(() => !this.sync.online() && !this.friends().length && !this.noFriends());
  /** FRND-074 (b): the offline banner goes with something to show. */
  protected readonly offlineBanner = computed(() => !this.sync.online() && (!this.offlineUnknown() || this.hasRequests()));

  /** FRND-076: names and pictures for the tiles; read when there are friends to show, and again when the card data changes. */
  protected readonly catalog = signal<CollectionCatalogView | null>(null);

  /** The row whose action is running (`list:uid`); its buttons show the busy state, the others wait. */
  protected readonly busy = signal<string | null>(null);
  /** Brief §4.2: the inline error under a row whose action failed (`list:uid`). */
  protected readonly rowError = signal<{ key: string; text: string } | null>(null);
  private readonly pendingFocus = signal<PendingFocus | null>(null);

  constructor() {
    const release = this.friendsSvc.watchList();
    inject(DestroyRef).onDestroy(() => {
      release();
      this.picker?.close(); // signed out while it was open
    });
    headingAfterBanner('.load-failed', this.failedBanner);
    const cardData = inject(CardData);
    const tilesShow = computed(() => this.tab() === 'friends' && this.friends().length > 0);
    let catalogSeq = 0;
    const loadCatalog = () => {
      const seq = ++catalogSeq;
      // Without the card data the tiles keep their initials (FRND-076 (c)).
      void cardData.loadCatalog().then((r) => seq === catalogSeq && r.status === 'ok' && this.catalog.set(r.catalog), () => undefined);
    };
    effect(() => {
      if (tilesShow() && !untracked(this.catalog)) loadCatalog();
    });
    // The stand-in list arrived or changed: only if the tiles have asked for the card data.
    cardData.sourceChanged.pipe(takeUntilDestroyed()).subscribe(() => {
      if (catalogSeq < 0) loadCatalog();
    });
    // Brief §4.2: once the row has left the list (the listener dropped it), move focus to its neighbour.
    effect(() => {
      const p = this.pendingFocus();
      if (!p) return;
      if (this.list(p.list).some((r) => r.uid === p.uid)) return;
      this.pendingFocus.set(null);
      afterNextRender(() => this.focusAfterRemoval(p), { injector: this.injector });
    });
  }

  protected initial(name: string): string {
    return usernameInitial(name) || '?';
  }

  protected key(list: ListName, uid: string): string {
    return `${list}:${uid}`;
  }

  // ---- header ----

  protected async openAdd(e: Event): Promise<void> {
    const opener = e.currentTarget as HTMLElement;
    const data: AddFriendDialogData = { online: this.sync.online, send: (name) => this.friendsSvc.send(name) };
    const ref = this.dialog.open<AddFriendDialog, AddFriendDialogData, boolean>(
      AddFriendDialog,
      dialogConfig('small', { data, autoFocus: false, restoreFocus: opener }),
    );
    await firstValueFrom(ref.afterClosed());
    // FRND-010: focus returns to Add friend (the header's, when the empty list's own button has gone).
    const back = opener.isConnected ? opener : this.host.nativeElement.querySelector<HTMLElement>('.add-friend');
    if (back && document.activeElement !== back) back.focus();
  }

  /** FRND-078, FRND-081 (b) (H-1892): the picker; when it closes focus is on ⋮ again, or on Add friend when ⋮ has gone. */
  protected async openDisplayedCards(): Promise<void> {
    if (this.picker) return;
    const more = () => this.host.nativeElement.querySelector<HTMLElement>('.page-more');
    this.picker = this.dialog.open<DisplayedCardsPicker, undefined, DisplayedCardsResult>(DisplayedCardsPicker, {
      ...addCardsDialogConfig(this.breakpoints.isMatched(PHONE)),
      autoFocus: 'dialog', // the search box may not be there yet; the picker moves focus to it
      ariaLabelledBy: DISPLAYED_CARDS_TITLE_ID,
      restoreFocus: more() ?? true,
    });
    const result = await firstValueFrom(this.picker.afterClosed());
    this.picker = null;
    const back = more() ?? this.host.nativeElement.querySelector<HTMLElement>('.add-friend');
    if (back && document.activeElement !== back) back.focus();
    if (result === 'saved') this.notices.open(DISPLAYED_CARDS_TEXT.saved, 'OK', noticeOptions('success'));
  }

  protected copy(): void {
    void this.friendsSvc.copyUsername();
  }

  protected addUsername(e: Event): void {
    void this.sync.openAddUsername(e.currentTarget as HTMLElement);
  }

  // ---- rows ----

  protected accept(row: FriendRequestRow, index: number): void {
    void this.run('incoming', row.uid, index, 'accept', () => this.friendsSvc.accept(row), FRIENDS_TEXT.acceptFailed);
  }

  protected decline(row: FriendRequestRow, index: number): void {
    void this.run('incoming', row.uid, index, 'decline', () => this.friendsSvc.decline(row), FRIENDS_TEXT.declineFailed);
  }

  protected cancel(row: FriendRequestRow, index: number): void {
    void this.run('outgoing', row.uid, index, 'cancel', () => this.friendsSvc.cancel(row), FRIENDS_TEXT.cancelFailed);
  }

  /**
   * FRND-022: the confirmation, then `removeFriend`. Friends finding 1 (H-1423, WCAG 2.4.3): the menu item that opened
   * the confirm is gone when it closes, so Cancel and Escape return focus to the row's More button, not `<body>`.
   */
  protected async remove(friend: FriendRow, index: number): Promise<void> {
    const trades = this.friendsSvc.openTrades().get(friend.uid) ?? 0;
    const more = () =>
      this.host.nativeElement.querySelector<HTMLElement>(`[data-list="friends"] > li[data-uid="${CSS.escape(friend.uid)}"] [data-action="more"]`);
    const opener = more();
    const ref = openConfirmDialog(
      this.dialog,
      {
        title: FRIENDS_TEXT.removeTitle(friend.username),
        body: FRIENDS_TEXT.removeBody,
        note: trades > 0 ? FRIENDS_TEXT.removeTrades(friend.username) : undefined,
        confirm: FRIENDS_TEXT.removeConfirm,
        danger: true,
      },
      opener ? { restoreFocus: opener } : {},
    );
    if ((await firstValueFrom(ref.afterClosed())) !== true) {
      const back = more();
      if (back && (document.activeElement === document.body || !document.activeElement?.isConnected)) back.focus();
      return;
    }
    await this.run('friends', friend.uid, index, 'more', () => this.friendsSvc.remove(friend), FRIENDS_TEXT.removeFailed);
  }

  private async run(
    list: ListName,
    uid: string,
    index: number,
    button: string,
    action: () => Promise<RowActionResult>,
    failed: string,
  ): Promise<void> {
    if (this.busy()) return;
    const key = this.key(list, uid);
    this.rowError.set(null);
    this.busy.set(key);
    const r = await action().catch(() => 'failed' as const);
    this.busy.set(null);
    if (r === 'ok' || r === 'gone') {
      this.pendingFocus.set({ list, uid, index, button });
    } else {
      this.rowError.set({ key, text: r === 'offline' ? this.offlineText : failed });
    }
  }

  private list(name: ListName): readonly { uid: string }[] {
    return name === 'incoming' ? this.incoming() : name === 'outgoing' ? this.outgoing() : this.friends();
  }

  /** Brief §4.2: the same button in the next row, else the previous row, else the section heading. */
  private focusAfterRemoval(p: PendingFocus): void {
    const root = this.host.nativeElement;
    const rows = Array.from(root.querySelectorAll<HTMLElement>(`[data-list="${p.list}"] > li`));
    const row = rows[p.index] ?? rows[p.index - 1];
    const target =
      row?.querySelector<HTMLElement>(`[data-action="${p.button}"]`) ??
      row?.querySelector<HTMLElement>('button') ??
      (p.list === 'friends' || !this.hasRequests()
        ? root.querySelector<HTMLElement>('#friends-heading')
        : root.querySelector<HTMLElement>('#requests-heading')) ??
      // FRND-C2: without Requests there is no Friends h2; the page h1 ("Friends") takes focus.
      root.querySelector<HTMLElement>('h1');
    target?.focus();
  }

  protected retry(): void {
    this.friendsSvc.retry();
  }
}
