import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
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
import { BackLink } from '../../shared/back-link';
import { STAND_IN_LINE_TEXT } from '../../shared/cards/stand-in-text';
import { CardArt } from '../../shared/deck/card-art';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { noticeOptions } from '../../shared/sync/notice';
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

/** The TRADE-099 alert at the top of the trade. */
interface TradeAlert {
  readonly text: string;
  /** Counter (reduced) and Decline stay available (a failed accept); none when the trade itself changed. */
  readonly actions: boolean;
}

interface ShownLine {
  readonly line: TradeLine;
  readonly name: string;
  readonly printing: string;
  /** TRADE-020: "Stand-in picture" after the printing label. */
  readonly standIn: boolean;
  readonly thumb: string | null;
  /** TRADE-018: the giver's current available count ("You have a available" when short). */
  readonly available: string | null;
  readonly short: boolean;
}

/**
 * SPEC-019 TRADE-018, 032, 033, 063…065, 099, 102, 112…115 (H-834; brief H-830 §7.5, §7.7): one trade at
 * `/friends/trades/<tradeId>`, the same page for both parties, from the viewer's side and read-only. Awaiting: Decline ·
 * Counter · Accept trade; the proposer: Cancel trade; closed: the History state with the rounds (TRADE-112) and, after
 * an accept, where my copies came from (TRADE-114, my own receipt). The page watches its trade (TRADE-115): a change
 * the viewer didn't make shows an alert and disables the actions until **Show it**.
 */
@Component({
  selector: 'app-trade-detail',
  providers: [TradeCards],
  imports: [BackLink, CardArt, EmptyState, Icon, MetaChip, MatButton, NgTemplateOutlet, RouterLink, SignInPanel],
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
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly text = TRADE_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly friendsText = FRIENDS_TEXT;

  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly tradeId = computed(() => this.params().get('tradeId') ?? '');
  protected readonly me = computed(() => this.sync.uid() ?? '');
  protected readonly hasUsername = computed(() => !!this.sync.username());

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
    // TRADE-115: watch the trade.
    effect((onCleanup) => {
      const id = this.tradeId();
      if (!id || !this.gate.open() || !this.me()) return;
      onCleanup(
        this.trades.watch(
          id,
          (row) => untracked(() => this.arrived(row)),
          () => untracked(() => this.latest() === undefined && this.arrived(null)),
        ),
      );
    });
    // TRADE-114: my receipt once the trade is accepted.
    effect(() => {
      const t = this.shown();
      if (t?.status !== 'accepted') return;
      untracked(() => void this.trades.receipt(t.id).then((r) => this.receipt.set(r)));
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

  private arrived(row: TradeRow | null): void {
    const shown = this.shown();
    this.latest.set(row);
    if (shown === undefined || shown === null) {
      this.shown.set(row);
      return;
    }
    const c = liveChange(shown, row, this.me(), this.name());
    if (c) {
      this.change.set(c);
      return;
    }
    if (row) this.shown.set(row);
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
        line,
        name: this.cards.name(line.cardKey),
        printing: this.cards.printing(line.copyKey, line.cardKey),
        standIn: this.cards.standIn(line.cardKey, line.copyKey),
        thumb: this.cards.thumb(line.cardKey, line.copyKey),
        available,
        short: isShort,
      };
    });
  }

  /** TRADE-115: Show it. */
  protected showIt(): void {
    const t = this.latest();
    this.change.set(null);
    this.alert.set(null);
    this.shortKeys.set(new Set());
    if (t !== undefined) this.shown.set(t);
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
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
    if (this.busy()) return;
    this.busy.set('accept');
    this.alert.set(null);
    const r = await this.trades.accept({ tradeId: t.id, expectedRevision: t.revision });
    this.busy.set(null);
    if (r.ok) {
      // FRND-069 / H-834: the friend's view is stale after an accepted trade.
      this.views.drop(this.friendUid());
      this.snackBar.open(acceptDoneText(r.value.receipt), 'OK', noticeOptions('success'));
      void this.cards.readMine();
      return;
    }
    this.failed(r, 'accept');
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
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
    await this.run('decline', () => this.trades.decline({ tradeId: t.id, expectedRevision: t.revision }), TRADE_TEXT.declined);
  }

  /**
   * Friends finding 3 (H-1423, WCAG 2.4.3): after Decline or Cancel trade the bar (and the focused button) leaves; focus
   * moves to the page's h1, a stable heading, once the closed trade shows (or after about 2 s at the most).
   */
  private focusHeadingWhenClosed(): void {
    let left = 120;
    const step = () => {
      if (left-- <= 0) return;
      const barGone = !this.awaitingMe() && !this.proposerMe();
      const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
      if (barGone || lost) {
        this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus();
        if (barGone) return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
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
    const r = await call();
    this.busy.set(null);
    if (r.ok) {
      this.snackBar.open(done, 'OK', noticeOptions('success'));
      this.focusHeadingWhenClosed();
    } else this.failed(r, kind);
  }

  /** TRADE-099 / TRADE-150: the inline alert (focus moves to it), with the short lines marked. */
  private failed(r: TradeCallFailure, kind: 'accept' | 'decline' | 'cancel'): void {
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
        this.shown.set(this.latest()!);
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
