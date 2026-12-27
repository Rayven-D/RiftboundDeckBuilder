import { Component, ElementRef, Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { Icon } from '../../shared/icon';
import { TRADE_BANNER_TEXT } from '../../shared/trades/trade-banner-text';

export interface TradeBannerData {
  readonly text: string;
  readonly view: () => void;
}

/**
 * SPEC-019 TRADE-110a (v0.1.11, H-932): the sign-in trades notice is a banner at the top of the page content, in the
 * app shell above the page. It is in normal flow, so it pushes the page down and covers nothing (no page header, deck
 * More actions or dialog header); no timer. `TradeNotices` decides when to show it; this holds what is shown.
 */
@Injectable({ providedIn: 'root' })
export class TradeBanner {
  readonly current = signal<TradeBannerData | null>(null);

  show(data: TradeBannerData): void {
    this.current.set(data);
  }

  dismiss(): void {
    this.current.set(null);
  }
}

/**
 * The banner (app shell, between the header and the page). `role="status"` is polite and takes no focus. **View trades**
 * runs the action and closes it; **Dismiss** (a 44 px icon button) closes it and keeps focus on the page (as H-900's
 * Dismiss on the live notices: back to where focus came from, else `#main`).
 */
@Component({
  selector: 'app-trade-banner',
  imports: [Icon],
  template: `
    @if (shown(); as b) {
      <div class="trade-banner" role="status" (focusin)="entered($event)">
        <div class="inner">
          <app-icon name="swap_horiz" class="lead" />
          <span class="text">{{ b.text }}</span>
          <span class="actions">
            <button type="button" class="button view-trades" (click)="view(b)">{{ text.viewTrades }}</button>
            <button type="button" class="dismiss" [attr.aria-label]="text.dismiss" (click)="dismiss()">
              <app-icon name="close" />
            </button>
          </span>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .trade-banner {
      border-bottom: 1px solid var(--color-border-strong);
      background: var(--color-surface-raised);
      color: var(--color-text);
    }
    .inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      max-width: calc(var(--content-max-width) + 2 * var(--content-gutter));
      margin: 0 auto;
      padding: var(--space-2) var(--content-gutter);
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
      gap: var(--space-1);
      margin-inline-start: auto;
    }
    .dismiss {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-control);
      background: transparent;
      color: var(--color-text);
      cursor: pointer;
    }
    .dismiss:hover {
      background: var(--color-sidebar-hover);
    }
  `,
})
export class TradeBannerView {
  protected readonly banner = inject(TradeBanner);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /**
   * FRND-C3 / Friends finding 10 (H-1423): hidden (not dismissed) on every `/friends/*` route, the trades and the
   * trade itself included: the Trades tab count, the row chip and the trade page already say it. It shows again on
   * any other page until it is dismissed or acted on.
   */
  protected readonly shown = computed(() => {
    const path = (this.url() ?? '').split(/[?#]/)[0];
    return path === '/friends' || path.startsWith('/friends/') ? null : this.banner.current();
  });
  protected readonly text = TRADE_BANNER_TEXT;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private from: HTMLElement | null = null;

  protected entered(e: FocusEvent): void {
    const from = e.relatedTarget as HTMLElement | null;
    if (from && !this.host.nativeElement.contains(from)) this.from = from;
  }

  protected view(b: TradeBannerData): void {
    this.banner.dismiss();
    b.view();
  }

  protected dismiss(): void {
    const doc = this.host.nativeElement.ownerDocument;
    const active = doc.activeElement;
    const hadFocus = !active || active === doc.body || this.host.nativeElement.contains(active);
    this.banner.dismiss();
    if (!hadFocus) return;
    if (this.from?.isConnected) this.from.focus({ preventScroll: true });
    else if (!doc.querySelector('mat-dialog-container')) doc.getElementById('main')?.focus({ preventScroll: true });
  }
}
