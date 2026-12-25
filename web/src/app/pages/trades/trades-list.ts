import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { FriendsService } from '../../core/friends/friends.service';
import { SyncService } from '../../core/sync/sync.service';
import { TradesService } from '../../core/trades/trades.service';
import { usernameInitial } from '../../shared/account/username';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { Banner } from '../../shared/banner';
import { EmptyState } from '../../shared/empty-state';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { noticeOptions } from '../../shared/sync/notice';
import { headingAfterBanner } from '../../shared/trades/focus-heading';
import {
  TRADE_TEXT,
  closedStatus,
  friendName,
  friendOf,
  relativeTime,
  roundText,
  rowSummary,
  type TradeSummary,
} from '../../shared/trades/trade-screen';
import { tradeErrorText, type TradeHistoryCursor, type TradeRow } from '../../shared/trades/trades';

/** One Trades row (TRADE-111), from the viewer's side. */
interface TradeListRow {
  readonly id: string;
  readonly name: string;
  readonly initial: string;
  readonly round: string;
  readonly summary: TradeSummary;
  readonly time: string;
  readonly iso: string;
  readonly full: string;
  readonly status: { text: string; icon: 'check_circle' | 'block' | 'close' } | null;
  readonly trade: TradeRow;
}

/**
 * SPEC-019 TRADE-110, TRADE-111 (H-834; brief H-830 §4.5, §9): the Trades tab. "Waiting for you" (Review) and "Waiting
 * for friends" (View, Cancel trade) come from the TRADE-110 listener (`TradesService.open`); "History" is read once
 * each time the tab opens (newest `closedAt` first, 20 at a time, **Show older trades**). Empty groups are left out;
 * all empty shows "No trades yet", once the server has answered for all of them (H-1882).
 *
 * TRADE-111 v0.1.13 (H-1125): `?with=<uid>` limits the three groups to that friend's trades (a client-side filter of the
 * rows already loaded), under "Showing trades with {friend}" and **Show all trades**; an unknown or removed uid shows the
 * unfiltered tab. The tab count and the badge are unchanged.
 */
@Component({
  selector: 'app-trades-list',
  imports: [Banner, EmptyState, Icon, MetaChip, MatButton, NgTemplateOutlet, RouterLink],
  templateUrl: './trades-list.html',
  styleUrls: ['../friends/friends-page.scss', './trades-list.scss'],
})
export class TradesList {
  protected readonly trades = inject(TradesService);
  private readonly friends = inject(FriendsService);
  protected readonly sync = inject(SyncService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  /** Friends finding 2 (H-1423): a trade cancelled here; once its row has left "Waiting for friends", focus moves on. */
  private readonly cancelledId = signal<string | null>(null);

  protected readonly text = TRADE_TEXT;
  protected readonly friendsText = FRIENDS_TEXT;
  private readonly now = signal(Date.now());
  private readonly historyRows = signal<TradeRow[]>([]);
  private cursor: TradeHistoryCursor | null = null;
  /** undefined while the first page loads; false when it failed. */
  protected readonly historyLoaded = signal<boolean | undefined>(undefined);
  protected readonly hasOlder = signal(false);
  protected readonly loadingOlder = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly rowError = signal<{ id: string; text: string } | null>(null);

  private readonly withParam = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('with'))), {
    initialValue: null,
  });
  /**
   * TRADE-111 filter: the friend named by `?with=`, while they are a friend (an unknown or removed uid shows the
   * unfiltered tab). Before the friends list has loaded the uid is trusted, so the tab doesn't flash unfiltered.
   */
  protected readonly filter = computed<{ uid: string; name: string } | null>(() => {
    const uid = this.withParam();
    if (!uid) return null;
    const friend = this.friends.friends().find((f) => f.uid === uid);
    if (friend) return { uid, name: friend.username };
    if (this.friends.listLoaded()) return null;
    const me = this.trades.me() ?? '';
    const known = [...this.trades.open(), ...this.historyRows()].find((t) => friendOf(t, me) === uid);
    return known ? { uid, name: friendName(known, me) } : null;
  });
  private readonly shown = (t: TradeRow): boolean => {
    const f = this.filter();
    return !f || friendOf(t, this.trades.me() ?? '') === f.uid;
  };

  protected readonly waitingForYou = computed(() => this.trades.awaitingMe().filter(this.shown).map((t) => this.row(t)));
  protected readonly waitingForFriends = computed(() => this.trades.awaitingFriends().filter(this.shown).map((t) => this.row(t)));
  protected readonly history = computed(() => {
    const open = new Set(this.trades.open().map((t) => t.id));
    return this.historyRows()
      .filter((t) => !open.has(t.id) && this.shown(t))
      .map((t) => this.row(t));
  });
  private readonly nothing = computed(() => !this.waitingForYou().length && !this.waitingForFriends().length && !this.history().length);
  /** H-1882: "none" only once the server has answered for the open trades and for History. */
  protected readonly allEmpty = computed(() => this.nothing() && this.trades.answered() && this.historyLoaded() === true);
  protected readonly loading = computed(
    () =>
      this.sync.online() &&
      !this.trades.loadFailed() &&
      this.nothing() &&
      (!this.trades.answered() || this.historyLoaded() === undefined),
  );

  protected readonly failedBanner = computed(() => this.sync.online() && (this.trades.loadFailed() || this.historyLoaded() === false));
  /** TRADE-111 (H-1882): offline, with nothing to show and no "none" from the server. */
  protected readonly offlineUnknown = computed(() => !this.sync.online() && this.nothing() && !this.allEmpty());

  constructor() {
    headingAfterBanner('.load-failed', this.failedBanner);
    inject(DestroyRef).onDestroy(this.friends.watchList());
    const tick = setInterval(() => this.now.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
    // History is read once the account is known (a cold load restores the session first), and again for another account.
    effect(() => {
      const me = this.trades.me();
      untracked(() => {
        this.historyRows.set([]);
        this.cursor = null;
        this.hasOlder.set(false);
        this.historyLoaded.set(undefined);
        if (me) void this.loadHistory(true);
      });
    });
    // H-1882: a History read that failed while offline runs again once the device is back online.
    let wasOffline = false;
    effect(() => {
      const online = this.sync.online();
      untracked(() => {
        if (online && wasOffline && this.trades.me() && this.historyLoaded() === false) {
          this.historyLoaded.set(undefined);
          void this.loadHistory(true);
        }
        wasOffline = !online;
      });
    });
    // Friends finding 2 (H-1423, WCAG 2.4.3): the Cancel trade button leaves with its row; focus goes to a stable
    // group heading ("Waiting for friends" while it has rows, else "History"), as /friends does after Accept.
    effect(() => {
      const id = this.cancelledId();
      if (!id || this.waitingForFriends().some((r) => r.id === id)) return;
      untracked(() => this.cancelledId.set(null));
      afterNextRender(() => this.focusAfterCancel(), { injector: this.injector });
    });
  }

  private focusAfterCancel(): void {
    const root = this.host.nativeElement;
    const target =
      root.querySelector<HTMLElement>('#trades-friends-heading') ??
      root.querySelector<HTMLElement>('#trades-history-heading') ??
      root.querySelector<HTMLElement>('#trades-you-heading') ??
      document.querySelector<HTMLElement>('main h1, h1');
    if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target?.focus();
  }

  private row(t: TradeRow): TradeListRow {
    const me = this.trades.me() ?? '';
    const uid = friendOf(t, me);
    const name = friendName(t, me, this.friends.friends().find((f) => f.uid === uid)?.username ?? null);
    const at = t.status === 'pending' ? t.updatedAt : (t.closedAt ?? t.updatedAt);
    return {
      id: t.id,
      name,
      initial: usernameInitial(name) || '?',
      round: roundText(t.revision, true),
      summary: rowSummary(t, me),
      time: relativeTime(at, this.now()),
      iso: new Date(at).toISOString(),
      full: new Date(at).toLocaleString(),
      status: t.status === 'pending' ? null : closedStatus(t, me),
      trade: t,
    };
  }

  /** TRADE-111: History, 20 at a time (Show older trades for the next 20). */
  protected async loadHistory(first = false): Promise<void> {
    if (!first && (this.loadingOlder() || !this.cursor)) return;
    this.loadingOlder.set(!first);
    const page = await this.trades.history(first ? null : this.cursor);
    this.loadingOlder.set(false);
    if (!page) {
      if (first) this.historyLoaded.set(false);
      return;
    }
    this.cursor = page.cursor;
    this.hasOlder.set(page.cursor !== null);
    this.historyRows.update((rows) => (first ? page.rows : [...rows, ...page.rows]));
    this.historyLoaded.set(true);
  }

  /** TRADE-111: Cancel trade on a "Waiting for friends" row, with TRADE-018's confirm. */
  protected async cancel(r: TradeListRow): Promise<void> {
    if (this.busy() || !this.sync.online()) return;
    const ref = openConfirmDialog(this.dialog, {
      title: TRADE_TEXT.cancelTitle,
      body: TRADE_TEXT.cancelBody(r.name),
      cancel: TRADE_TEXT.keepTrade,
      confirm: TRADE_TEXT.cancelTrade,
      danger: true,
    });
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
    if (this.busy()) return;
    this.busy.set(r.id);
    this.rowError.set(null);
    const res = await this.trades.cancel({ tradeId: r.id, expectedRevision: r.trade.revision });
    this.busy.set(null);
    if (res.ok) {
      this.cancelledId.set(r.id);
      this.snackBar.open(TRADE_TEXT.cancelled, 'OK', noticeOptions('success'));
      void this.loadHistory(true);
    } else {
      this.rowError.set({ id: r.id, text: tradeErrorText(res, { friend: r.name }) });
    }
  }

  /** Try again: the banner stays until the answer is there (FRND-074 (c)). */
  protected retry(): void {
    if (this.trades.loadFailed()) this.trades.retry();
    if (this.historyLoaded() === false) void this.loadHistory(true);
  }
}
