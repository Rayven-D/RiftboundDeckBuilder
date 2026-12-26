import { Component, ElementRef, Injectable, effect, inject, untracked } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Icon } from '../../shared/icon';
import { noticeOptions } from '../../shared/sync/notice';
import {
  TRADE_TEXT,
  deckShortText,
  friendActionText,
  friendName,
  friendOf,
  signInNoticeText,
} from '../../shared/trades/trade-screen';
import { wishlistLeftSentence } from '../../shared/storage/wishlist-entries';
import type { TradeRow } from '../../shared/trades/trades';
import { FriendsService } from '../friends/friends.service';
import { SyncService } from '../sync/sync.service';
import { TradeBanner } from './trade-banner';
import { TradesService } from './trades.service';

export interface TradeNoticeData {
  readonly text: string;
  /** The text button's label: **View trades** (TRADE-110a, the default) or **View** (TRADE-113). */
  readonly action?: string;
  readonly view: () => void;
}

/**
 * SPEC-019 TRADE-110a (H-834; brief H-830 §2.4): the trades notice body. The `swap_horiz` icon, the text, **View trades**
 * (a text button in the notice's action style) and **Dismiss** (a 44 px icon button). Material's snack bar has one
 * action, so this small body is opened with `openFromComponent` and the usual notice options. H-900: the TRADE-113
 * notices use it too, with **View** as the text button, so every trade notice can be closed.
 *
 * H-900 "focus isn't lost": Dismiss removes the focused button, so focus goes back to where it was before it entered
 * the notice; if that element is gone, to the open dialog (H-198's `keepDialogFocus` puts it inside) or else to `#main`
 * (*default, proposed*).
 */
@Component({
  selector: 'app-trade-notice',
  imports: [Icon, MatButton, MatIconButton],
  template: `
    <div class="trade-notice" (focusin)="entered($event)">
      <app-icon name="swap_horiz" class="lead" />
      <span class="text">{{ data.text }}</span>
      <span class="actions">
        <button matButton type="button" class="view-trades" (click)="view()">{{ data.action ?? text.viewTrades }}</button>
        <button matIconButton type="button" class="dismiss" [attr.aria-label]="text.dismiss" (click)="dismiss()">
          <app-icon name="close" />
        </button>
      </span>
    </div>
  `,
  styles: `
    .trade-notice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .lead {
      flex: none;
      font-size: 20px;
      color: var(--color-accent-text);
    }
    .text {
      flex: 1 1 12rem;
    }
    .actions {
      display: flex;
      align-items: center;
      margin-inline-start: auto;
    }
    .dismiss {
      width: 44px;
      height: 44px;
    }
  `,
})
export class TradeNoticeBody {
  protected readonly data = inject<TradeNoticeData>(MAT_SNACK_BAR_DATA);
  protected readonly ref = inject<MatSnackBarRef<TradeNoticeBody>>(MatSnackBarRef);
  protected readonly text = TRADE_TEXT;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The element focus came from when it entered the notice (H-900). */
  private from: HTMLElement | null = null;

  protected entered(e: FocusEvent): void {
    const from = e.relatedTarget as HTMLElement | null;
    if (from && !this.host.nativeElement.contains(from)) this.from = from;
  }

  protected view(): void {
    this.ref.dismiss();
    this.data.view();
  }

  /** H-900: close it, and keep focus on the page when it was on the notice. */
  protected dismiss(): void {
    const doc = this.host.nativeElement.ownerDocument;
    const active = doc.activeElement;
    const hadFocus = !active || active === doc.body || this.host.nativeElement.contains(active);
    this.ref.dismiss();
    if (!hadFocus) return;
    if (this.from?.isConnected) this.from.focus({ preventScroll: true });
    else if (!doc.querySelector('mat-dialog-container')) doc.getElementById('main')?.focus({ preventScroll: true });
  }
}

/** TRADE-113 (v0.1.11): a live notice closes after 10 s (SYNC-161). */
export const LIVE_NOTICE_MS = 10_000;

/** The Trades tab's address (TRADE-110a: View trades goes there; the notice isn't shown while the user is on it). */
export const TRADES_PATH = '/friends/trades';

/**
 * SPEC-019 TRADE-110a and TRADE-113 (H-834), started next to `TradesService` by the account menu so it runs on every page.
 *
 * - **TRADE-110a, the sign-in notice:** after the TRADE-110 listener's first result, once per signed-in session (a
 *   sign-out ends it; the app opening already signed in starts one), when at least one trade waits for me, I'm online
 *   and not on `/friends/trades`. One trade: "`<friend>` sent you a trade." / "… a counter-offer."; more: "You have `<n>`
 *   trades waiting for you." **View trades** goes to `/friends/trades` (focus to the Trades tab) and closes it; it also
 *   closes when the user gets there another way. Friend requests aren't in it (RJ-approved, brief §11.23).
 * - **TRADE-113, the other party's notices** while the app is open, from the same listener: "`<friend>` accepted your
 *   trade." (plus the deck and wishlist sentences from my receipt), "… declined your trade.", "… sent a counter-offer."
 *   and "… cancelled the trade.", each with **View**. Not shown on that trade's own page (it has the TRADE-115 alert).
 */
@Injectable({ providedIn: 'root' })
export class TradeNotices {
  private readonly trades = inject(TradesService);
  private readonly sync = inject(SyncService);
  private readonly friends = inject(FriendsService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly banner = inject(TradeBanner);

  /** The uid this session's sign-in notice was decided for (shown or not); null after a sign-out. */
  private decidedFor: string | null = null;

  constructor() {
    // TRADE-110a (b): wait for the listener's first result, at most once per session.
    effect(() => {
      const me = this.trades.me();
      const loaded = this.trades.loaded();
      untracked(() => {
        if (!me) {
          this.decidedFor = null; // signed out (or no username yet): the next sign-in is a new session
          return;
        }
        if (!loaded || this.decidedFor === me) return;
        this.decidedFor = me;
        this.signIn(me);
      });
    });
    // H-2144: once no trade waits for me any more, wherever it was answered, the banner goes for good (also on a sign-out).
    effect(() => {
      if (!this.banner.current() || (this.trades.me() && (!this.trades.answered() || this.trades.awaitingMe().length))) return;
      untracked(() => this.banner.dismiss());
    });
    // TRADE-113: what changed in my open trades.
    let before: Map<string, TradeRow> | null = null;
    let owner: string | null = null;
    effect(() => {
      const me = this.trades.me();
      const loaded = this.trades.loaded();
      const rows = this.trades.open();
      untracked(() => {
        if (!me || !loaded) {
          before = null;
          return;
        }
        if (before && owner === me) this.diff(before, rows, me);
        before = new Map(rows.map((r) => [r.id, r] as const));
        owner = me;
      });
    });
    // TRADE-110a (c): not while on /friends/trades.
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      if (this.banner.current() && onTradesTab(e.urlAfterRedirects)) this.banner.dismiss();
    });
  }

  private nameOf = (uid: string): string | null => this.friends.friends().find((f) => f.uid === uid)?.username ?? null;

  private signIn(me: string): void {
    if (!this.sync.online() || onTradesTab(this.router.url)) return;
    const text = signInNoticeText(this.trades.awaitingMe(), me, this.nameOf);
    if (!text) return;
    // H-932: a banner above the page, not a floating notice (no timer; polite; no focus).
    this.banner.show({ text, view: () => void this.viewTrades() });
  }

  /** TRADE-110a (f): View trades moves focus to the Trades tab. */
  private async viewTrades(): Promise<void> {
    await this.router.navigateByUrl(TRADES_PATH);
    setTimeout(() => document.querySelector<HTMLElement>('#trades-tab')?.focus());
  }

  private diff(before: Map<string, TradeRow>, rows: readonly TradeRow[], me: string): void {
    const now = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      const prev = before.get(r.id);
      if (prev) this.tell(prev, r, me);
    }
    for (const [id, prev] of before) {
      if (now.has(id)) continue;
      void this.trades.get(id).then((after) => this.tell(prev, after, me));
    }
  }

  private async tell(prev: TradeRow, after: TradeRow | null, me: string): Promise<void> {
    if (!after || this.router.url.startsWith(`${TRADES_PATH}/${after.id}`)) return;
    const f = friendName(after, me, this.nameOf(friendOf(after, me)));
    let text = friendActionText(prev, after, me, f);
    if (!text) return;
    if (after.status === 'accepted') {
      // TRADE-113: the same deck and wishlist sentences after the TRADE-103 sync, from my receipt.
      const receipt = await this.trades.receipt(after.id).catch(() => null);
      if (receipt) text += deckShortText(receipt.decksShort) + wishlistLeftSentence(receipt.wishlistRemoved);
    }
    // H-900: **Dismiss** too. H-932 (TRADE-113): closes after 10 s like other notices with an action (SYNC-161); the badge stays.
    this.snackBar.openFromComponent(TradeNoticeBody, {
      ...noticeOptions('info'),
      duration: LIVE_NOTICE_MS,
      data: { text, action: TRADE_TEXT.view, view: () => void this.router.navigate(['/friends', 'trades', after.id]) } satisfies TradeNoticeData,
    });
  }
}

const onTradesTab = (url: string) => url.split(/[?#]/)[0] === TRADES_PATH;
