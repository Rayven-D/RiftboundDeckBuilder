import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FriendViews } from '../../core/friends/friend-view.service';
import { pageTitle } from '../../core/page-title';
import { FriendsService } from '../../core/friends/friends.service';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { SyncService } from '../../core/sync/sync.service';
import { TradesService } from '../../core/trades/trades.service';
import { ListenerState } from '../../core/friends/listener-state';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { BackLink } from '../../shared/back-link';
import { Banner } from '../../shared/banner';
import { STAND_IN_LINE_TEXT } from '../../shared/cards/stand-in-text';
import { CardThumb } from '../../shared/deck/card-thumb';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { PriceAttribution } from '../../shared/prices/card-price';
import { noticeOptions } from '../../shared/sync/notice';
import { focusHeading, focusLost, headingAfterBanner } from '../../shared/trades/focus-heading';
import {
  TRADE_TEXT,
  acceptBody,
  acceptDoneText,
  closedStatus,
  deckLossLines,
  friendName,
  friendOf,
  historyRounds,
  liveChange,
  myCounts,
  oneSidedSentence,
  relativeTime,
  roundParts,
  statusText,
  takeSources,
  takenText,
  tradeTitle,
  tradeTotals,
  viewerEmpty,
} from '../../shared/trades/trade-screen';
import {
  copiesOf,
  tradeErrorText,
  viewerSides,
  type TradeCallFailure,
  type TradeLine,
  type TradeReceiptView,
  type TradeRow,
} from '../../shared/trades/trades';
import { REDUCE_ON_COUNTER } from './trade-editor';
import { TradeCards } from './trade-cards';
import { type DetailsLine, lineId, openLineDetails, lineLandscape } from './trade-line-details';

/** The TRADE-099 alert at the top of the trade. */
interface TradeAlert {
  readonly text: string;
  /** Counter (reduced) and Decline stay available (a failed accept); none when the trade itself changed. */
  readonly actions: boolean;
}

/** A trade that is gone (its document can no longer be read) shows as cancelled by the friend, as the TRADE-115 message says. */
const closedByFriend = (t: TradeRow, friendUid: string, at: number): TradeRow => ({
  ...t,
  status: 'cancelled',
  awaiting: null,
  closedAt: at,
  history: [...t.history, { revision: t.revision, by: friendUid, action: 'cancelled', at }],
});

interface ShownLine extends DetailsLine {
  readonly landscape: boolean | null;
  /** TRADE-018: the giver's current available count ("You have a available" when short). */
  readonly available: string | null;
  readonly short: boolean;
}

/**
 * SPEC-019 TRADE-018, 032, 033, 063…065, 099, 102, 112…115 (H-834; brief H-830 §7.5, §7.7): one trade at
 * `/friends/trades/<tradeId>`, the same page for both parties, from the viewer's side and read-only. Awaiting: Decline ·
 * Counter · Accept trade; the proposer: Cancel trade; closed: the History state with the rounds (TRADE-112) and, after
 * an accept, where my copies came from (TRADE-114, my own receipt). The page watches its trade (TRADE-115): a counter-offer
 * from the friend shows a banner and disables the actions until **Show it**; a trade the friend closed shows as closed at
 * once (H-1890: its status chip, no actions) under a banner with a link back to Trades.
 */
@Component({
  selector: 'app-trade-detail',
  providers: [TradeCards],
  imports: [BackLink, Banner, CardThumb, EmptyState, Icon, MetaChip, MatButton, NgTemplateOutlet, PriceAttribution, RouterLink, SignInPanel],
  templateUrl: './trade-detail.html',
  styleUrls: ['./trade-page.scss', './trade-detail.scss'],
})
export class TradeDetailPage {
  protected readonly gate = inject(SignInGate);
  protected readonly sync = inject(SyncService);
  private readonly trades = inject(TradesService);
  private readonly friends = inject(FriendsService);
  private readonly views = inject(FriendViews);
  protected readonly cards = inject(TradeCards);
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly text = TRADE_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly lineId = lineId;
  protected readonly friendsText = FRIENDS_TEXT;

  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly tradeId = computed(() => this.params().get('tradeId') ?? '');
  protected readonly me = computed(() => this.sync.uid() ?? '');
  protected readonly hasUsername = computed(() => !!this.sync.username());

  /** H-1882: what the listener has told us; a trade the cache doesn't hold isn't "Trade not found". */
  protected readonly load = new ListenerState(this.sync.online);
  private readonly retries = signal(0);
  /** The trade as it is now (undefined while loading, null when gone or not readable). */
  private readonly latest = signal<TradeRow | null | undefined>(undefined);
  /** The revision the page shows (TRADE-115: kept until the viewer presses Show it). */
  protected readonly shown = signal<TradeRow | null | undefined>(undefined);
  protected readonly change = signal<{ text: string; showIt: boolean } | null>(null);
  protected readonly busy = signal<'accept' | 'decline' | 'cancel' | null>(null);
  protected readonly alert = signal<TradeAlert | null>(null);
  private readonly shortKeys = signal<ReadonlySet<string>>(new Set());
  protected readonly receipt = signal<TradeReceiptView | null>(null);
  private readonly now = signal(Date.now());

  protected readonly friendUid = computed(() => {
    const t = this.shown();
    return t ? friendOf(t, this.me()) : '';
  });
  protected readonly name = computed(() => {
    const t = this.shown();
    if (!t) return '';
    const uid = this.friendUid();
    return friendName(t, this.me(), this.friends.friends().find((f) => f.uid === uid)?.username ?? null);
  });
  protected readonly sides = computed(() => {
    const t = this.shown();
    return t ? viewerSides(t, this.me()) : null;
  });
  protected readonly empty = computed(() => {
    const t = this.shown();
    return t ? viewerEmpty(t, this.me()) : 'none';
  });
  protected readonly pending = computed(() => this.shown()?.status === 'pending');
  protected readonly awaitingMe = computed(() => this.pending() && this.shown()?.awaiting === this.me());
  protected readonly proposerMe = computed(() => this.pending() && this.shown()?.proposer === this.me());
  /** The action bar shows (TRADE-032). */
  protected readonly hasBar = computed(() => this.awaitingMe() || this.proposerMe());
  /** The user confirmed Accept, Decline or Cancel trade here: when the bar leaves, focus goes to the h1 (H-1889). */
  private acted = false;
  /** Counts the trades this page has shown: View in a notice goes from one trade to another on the same page. */
  private visit = 0;
  /** The open confirm of Accept, Decline or Cancel trade. */
  private confirm: MatDialogRef<unknown, unknown> | null = null;
  protected readonly failedBanner = computed(() => this.sync.online() && !this.shown() && this.load.failed());
  protected readonly notFound = computed(() => this.gate.open() && this.hasUsername() && this.shown() === null);
  protected readonly heading = computed(() => {
    const t = this.shown();
    // T15 (H-1423): not found → "Trade not found" is the page's one h1.
    return t ? tradeTitle(t, this.me(), this.name()) : t === null ? TRADE_TEXT.notFoundHeading : TRADE_TEXT.trades;
  });
  protected readonly round = computed(() => roundParts(this.shown()?.revision ?? 1));
  protected readonly when = computed(() => {
    const t = this.shown();
    if (!t) return null;
    const at = t.closedAt ?? t.updatedAt;
    return { text: relativeTime(at, this.now()), iso: new Date(at).toISOString(), full: new Date(at).toLocaleString() };
  });
  protected readonly status = computed(() => {
    const t = this.shown();
    return t ? statusText(t, this.me(), this.name()) : '';
  });
  /** H-912: the action bar's totals from the viewer's side (TRADE-016's text). */
  protected readonly totals = computed(() => {
    const t = this.shown();
    return t ? tradeTotals(t, this.me()) : { items: [], chip: null, text: '' };
  });
  protected readonly statusIcon = computed(() => {
    const t = this.shown();
    return t ? (closedStatus(t, this.me())?.icon ?? null) : null;
  });
  /** TRADE-014a: the trade page header's One-sided sentence. */
  protected readonly oneSided = computed(() => {
    const t = this.shown();
    if (!t) return null;
    const v = viewerSides(t, this.me());
    return oneSidedSentence('header', t.emptySide, t.proposer === this.me(), this.name(), this.name(), copiesOf(v.give) || copiesOf(v.get));
  });
  protected readonly giveCount = computed(() => copiesOf(this.sides()?.give ?? []));
  protected readonly getCount = computed(() => copiesOf(this.sides()?.get ?? []));
  protected readonly giveLines = computed(() => this.lines('give'));
  protected readonly getLines = computed(() => this.lines('get'));
  protected readonly rounds = computed(() => {
    const t = this.shown();
    return t ? historyRounds(t, this.me(), this.name()) : [];
  });
  /** TRADE-114: "From Card Inbox (3)" from my own receipt (FRND-C16). */
  protected readonly taken = computed(() => {
    const r = this.receipt();
    return r && r.taken.length ? TRADE_TEXT.takenFrom(takenText(r.taken, this.cards.info())) : null;
  });
  /** TRADE-115 / offline: actions `aria-disabled`. */
  protected readonly blocked = computed(() => !!this.change() || !this.sync.online() || this.busy() !== null);

  constructor() {
    inject(DestroyRef).onDestroy(this.friends.watchList());
    const tick = setInterval(() => this.now.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
    headingAfterBanner('.load-failed', this.failedBanner);
    // TRADE-115: watch the trade. The same trade again is Try again (H-1882).
    let watched = '';
    let trade = untracked(this.tradeId);
    effect((onCleanup) => {
      const tradeId = this.tradeId();
      if (tradeId !== trade) {
        trade = tradeId;
        untracked(() => this.leaveTrade());
      }
      const id = this.gate.open() && this.me() ? tradeId : '';
      this.retries();
      const again = id === watched;
      watched = id;
      if (!id) return this.load.stop();
      if (again) this.load.restart();
      else this.load.start();
      let current = true;
      const stop = this.trades.watch(
        id,
        (row, fromServer) =>
          untracked(() => {
            if (current && this.load.accept(row ? 1 : 0, fromServer)) this.arrived(row);
          }),
        () => {
          if (current) this.load.fail();
        },
      );
      onCleanup(() => {
        current = false;
        stop();
      });
    });
    // TRADE-114: my receipt once the trade is accepted.
    const acceptedId = computed(() => {
      const t = this.shown();
      return t?.status === 'accepted' ? t.id : null;
    });
    effect(() => {
      const id = acceptedId();
      if (id) void this.trades.receipt(id).then((r) => acceptedId() === id && this.receipt.set(r));
    });
    // PRICE-145 (H-1776): an unknown printing in the trade or its rounds may cause the early re-read of the stand-in list.
    effect(() => {
      const t = this.shown();
      if (t) this.cards.checkPrintings([t, ...t.history].flatMap((r) => [...(r.sending ?? []), ...(r.receiving ?? [])]));
    });
    effect(() => {
      const h = this.heading();
      this.title.setTitle(pageTitle(h));
    });
  }

  /** Another trade in the same page: nothing of the one before stays, its running action included. */
  private leaveTrade(): void {
    this.visit++;
    this.confirm?.close();
    this.latest.set(undefined);
    this.shown.set(undefined);
    this.change.set(null);
    this.busy.set(null);
    this.alert.set(null);
    this.shortKeys.set(new Set());
    this.receipt.set(null);
    this.acted = false;
  }

  private arrived(row: TradeRow | null): void {
    const shown = this.shown();
    this.latest.set(row);
    if (shown === undefined || shown === null) {
      this.shown.set(row);
      return;
    }
    const c = liveChange(shown, row, this.me(), this.name());
    if (c && row?.status === 'pending') {
      this.change.set(c);
      return;
    }
    if (c) {
      // H-1890: the friend closed it. Its actions can't work any more, so it shows as closed now, under the message.
      this.change.set({ text: c.text, showIt: false });
      if (this.alert()?.actions) this.alert.set(null);
      this.show(row ?? closedByFriend(shown, this.friendUid(), Date.now()));
      return;
    }
    if (row) this.show(row);
  }

  /**
   * H-1889 / H-1890 (WCAG 2.4.3): shows `row`. When that takes the action bar away with the focused button, or after the
   * user's own action, focus goes to the h1.
   */
  private show(row: TradeRow): void {
    const had = this.hasBar();
    const active = document.activeElement;
    const held = !!active?.closest('.trade-bar, .alert, .live-alert') && this.host.nativeElement.contains(active);
    this.shown.set(row);
    if (had && !this.hasBar() && (held || this.acted)) this.keepFocus();
  }

  /** Once rendered: focus on the h1 if the focused control has gone. */
  private keepFocus(): void {
    afterNextRender(
      () => {
        if (focusLost()) focusHeading(this.host.nativeElement);
      },
      { injector: this.injector },
    );
  }

  protected retry(): void {
    if (!this.load.retrying()) this.retries.update((n) => n + 1);
  }

  /** A confirm's answer. The trade may have closed under the dialog, taking the button that opened it (H-1890). */
  private async confirmed(ref: MatDialogRef<unknown, unknown>): Promise<boolean> {
    const visit = this.visit;
    this.confirm = ref;
    const yes = (await firstValueFrom(ref.afterClosed())) === true;
    this.confirm = null;
    if (visit !== this.visit) return false;
    if (!this.hasBar()) {
      this.keepFocus();
      return false;
    }
    this.acted = yes;
    return yes;
  }

  private lines(side: 'give' | 'get'): ShownLine[] {
    const v = this.sides();
    if (!v) return [];
    const places = this.cards.places();
    const short = this.shortKeys();
    return v[side].map((line) => {
      let available: string | null = null;
      let isShort = short.has(`${side}|${line.cardKey}|${line.copyKey}`);
      if (side === 'give' && this.pending() && places) {
        const a = myCounts(places, line.cardKey, line.copyKey).available;
        // T13 (H-1423): "3 available" in every case (the warning icon marks a short line).
        available = TRADE_TEXT.available(a);
        if (a < line.count) isShort = true;
      }
      return {
        side,
        line,
        name: this.cards.name(line.cardKey),
        printing: this.cards.printing(line.copyKey, line.cardKey),
        standIn: this.cards.standIn(line.cardKey, line.copyKey),
        thumb: this.cards.thumb(line.cardKey, line.copyKey),
        landscape: lineLandscape(this.cards, line.cardKey),
        available,
        short: isShort,
      };
    });
  }

  /** TRADE-021: a line's read-only card details; Previous / Next through Sending, then Receiving. */
  protected openDetails(l: ShownLine): void {
    const lines = () => [...this.giveLines(), ...this.getLines()];
    openLineDetails(this.dialog, this.breakpoints.isMatched(PHONE), this.cards, this.host.nativeElement, lines, lineId(l.side, l.line));
  }

  /** TRADE-115: Show it. */
  protected showIt(): void {
    const t = this.latest();
    this.change.set(null);
    this.alert.set(null);
    this.shortKeys.set(new Set());
    if (t) this.show(t);
    this.keepFocus(); // the button leaves with its banner
  }

  // ---- actions (TRADE-032) ----

  /** TRADE-018 / TRADE-063 / TRADE-102: confirm, accept (flush first; `syncNow()` after), then the TRADE-113 notice. */
  protected async accept(): Promise<void> {
    const t = this.shown();
    if (!t || this.blocked() || !this.awaitingMe()) return;
    const f = this.name();
    const info = this.cards.info();
    const places = this.cards.places();
    const losses = (viewerSides(t, this.me()).give ?? []).flatMap((l) =>
      takeSources(places?.byCard[l.cardKey]?.rows ?? [], l.copyKey, l.count, info)
        .filter((s) => s.place.kind === 'deck')
        .map((s) => ({ deck: s.place.kind === 'deck' ? (info.decks[s.place.deckId]?.name ?? '') : '', card: this.cards.name(l.cardKey), count: s.count })),
    );
    const ref = openConfirmDialog(this.dialog, {
      title: TRADE_TEXT.acceptTitle(f),
      body: acceptBody(t, this.me(), f, f),
      note: deckLossLines(losses).join(' ') || undefined,
      confirm: TRADE_TEXT.acceptTrade,
    });
    if (!(await this.confirmed(ref))) return;
    if (this.busy()) return;
    this.busy.set('accept');
    this.alert.set(null);
    const visit = this.visit;
    const r = await this.trades.accept({ tradeId: t.id, expectedRevision: t.revision });
    const here = visit === this.visit;
    if (here) this.busy.set(null);
    if (r.ok) {
      // FRND-069 / H-834: the friend's view is stale after an accepted trade.
      this.views.drop(friendOf(t, this.me()));
      this.snackBar.open(acceptDoneText(r.value.receipt), 'OK', noticeOptions('success'));
      void this.cards.readMine();
      if (here) this.keepFocus();
    } else if (here) this.failed(r, 'accept');
  }

  protected async decline(): Promise<void> {
    const t = this.shown();
    if (!t || this.blocked() || !this.awaitingMe()) return;
    const f = this.name();
    const ref = openConfirmDialog(this.dialog, {
      title: TRADE_TEXT.declineTitle(f),
      body: TRADE_TEXT.declineBody,
      confirm: TRADE_TEXT.declineConfirm,
      danger: true,
    });
    if (!(await this.confirmed(ref))) return;
    await this.run('decline', () => this.trades.decline({ tradeId: t.id, expectedRevision: t.revision }), TRADE_TEXT.declined);
  }

  protected async cancelTrade(): Promise<void> {
    const t = this.shown();
    if (!t || this.blocked() || !this.proposerMe()) return;
    const f = this.name();
    const ref = openConfirmDialog(this.dialog, {
      title: TRADE_TEXT.cancelTitle,
      body: TRADE_TEXT.cancelBody(f),
      cancel: TRADE_TEXT.keepTrade,
      confirm: TRADE_TEXT.cancelTrade,
      danger: true,
    });
    if (!(await this.confirmed(ref))) return;
    await this.run('cancel', () => this.trades.cancel({ tradeId: t.id, expectedRevision: t.revision }), TRADE_TEXT.cancelled);
  }

  protected counter(reduce = false): void {
    const t = this.shown();
    if (!t || (this.blocked() && !reduce) || !this.awaitingMe()) return;
    if (reduce) REDUCE_ON_COUNTER.add(t.id);
    void this.router.navigate(['/friends', 'trades', t.id, 'counter']);
  }

  /** TRADE-099's alert offers Decline as well. */
  protected declineFromAlert(): void {
    this.alert.set(null);
    void this.decline();
  }

  private async run(kind: 'decline' | 'cancel', call: () => Promise<{ ok: true } | TradeCallFailure>, done: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(kind);
    this.alert.set(null);
    const visit = this.visit;
    const r = await call();
    const here = visit === this.visit;
    if (here) this.busy.set(null);
    if (r.ok) {
      this.snackBar.open(done, 'OK', noticeOptions('success'));
      if (here) this.keepFocus(); // the trade may have closed on screen already; otherwise `show` moves focus when it does
    } else if (here) this.failed(r, kind);
  }

  /** TRADE-099 / TRADE-150: the inline alert (focus moves to it), with the short lines marked. */
  private failed(r: TradeCallFailure, kind: 'accept' | 'decline' | 'cancel'): void {
    this.acted = false;
    const f = this.name();
    const d = r.details;
    let alert: TradeAlert;
    if (kind === 'accept' && d?.reason === 'TRADE_CLOSED' && d.status === 'cancelled') {
      alert = { text: TRADE_TEXT.cancelledBeforeAccept(f), actions: false };
    } else if (kind === 'accept' && d?.reason === 'ACCEPT_UNAVAILABLE') {
      alert = { text: tradeErrorText(r, { friend: f, cardLabel: (k, c) => this.cards.label(k, c) }), actions: true };
      this.shortKeys.set(new Set((d.lines ?? []).map((l) => `${l.side === 'self' ? 'give' : 'get'}|${l.cardKey}|${l.copyKey}`)));
    } else {
      alert = { text: tradeErrorText(r, { friend: f, cardLabel: (k, c) => this.cards.label(k, c) }), actions: false };
      // STALE_REVISION: "Here's the latest version." (TRADE-150).
      if (d?.reason === 'STALE_REVISION' && this.latest()) {
        this.change.set(null);
        this.show(this.latest()!);
      }
    }
    this.alert.set(alert);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.alert')?.focus(), { injector: this.injector });
  }

  protected iso(ms: number): string {
    return new Date(ms).toISOString();
  }

  protected date(ms: number): string {
    return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  /** TRADE-112: a round's lines, "2 × <card label>, 1 × <card label>", no dot between the lines. */
  protected linesText(lines: readonly TradeLine[]): string {
    return lines.map((l) => `${l.count} × ${this.cards.label(l.cardKey, l.copyKey)}`).join(', ');
  }

  protected addUsername(e: Event): void {
    void this.sync.openAddUsername(e.currentTarget as HTMLElement);
  }
}
