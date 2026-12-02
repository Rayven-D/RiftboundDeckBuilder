import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, skip, take } from 'rxjs';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountMenu } from './core/sync/account-menu';
import { AccountTab } from './core/sync/account-tab';
import { ThemeToggle } from './core/theme/theme-toggle';
import { Icon, IconName } from './shared/icon';

interface NavItem {
  path: string;
  label: string;
  /** WISH-002: only the Wishlist tab has an icon on the desktop tabs (outlined; `activeIcon` when active). */
  icon?: IconName;
  activeIcon?: IconName;
}

interface TabItem extends NavItem {
  icon: IconName;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Icon, AccountMenu, ThemeToggle],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(window:scroll)': 'onScroll()' },
})
export class App {
  /**
   * Brief H-733 S14: true for the first page only (the first paint, which skips the route transition). `.cold` makes
   * `<main>` keep a viewport of height and fades that page in once (app.scss). Cleared when that fade ends or on the
   * second navigation, so later pages are left to the route transition.
   */
  protected readonly cold = signal(true);

  constructor() {
    // SPEC-015 (H-721): the one-time copies migration (COPY-090) and the load repair (COPY-065) run on every page.
    // Loaded after the first frame, so the copies engine stays out of the initial bundle.
    const injector = inject(Injector);
    let destroyed = false;
    inject(DestroyRef).onDestroy(() => (destroyed = true));
    afterNextRender(() => {
      void import('./core/copies/copies.service')
        .then((m) => {
          if (!destroyed) injector.get(m.Copies).watch();
        })
        .catch(() => undefined);
    });
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationStart),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.cold.set(false));
    // The fade may not run at all (reduced motion, Home), so `animationend` is not enough: clear it a moment after the
    // first page has rendered, once the fade (--dur-med, 220 ms) is over.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        take(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => setTimeout(() => this.cold.set(false), 400));
  }

  /** Main tabs. There is no Import page (SYNC-159): each import opens from its own page. */
  protected readonly nav: NavItem[] = [
    { path: '/decks', label: 'Decks' },
    { path: '/collection', label: 'Collection' },
    { path: '/wishlist', label: 'Wishlist', icon: 'bookmark', activeIcon: 'bookmark_filled' },
    { path: '/tournaments', label: 'Tournaments' },
  ];

  /**
   * Phone bottom bar (RJ, 2026-11-24; SYNC-150: no Import), each an icon over its label. The fourth item, the
   * account (SYNC-150 g), comes from the deferred account menu through `accountTab`.
   */
  protected readonly tabs: TabItem[] = [
    { path: '/decks', label: 'Decks', icon: 'playing_cards' },
    { path: '/collection', label: 'Collection', icon: 'stacks' },
    // SPEC-016 WISH-001 / SPEC-010 SYNC-150 (h): five tabs; "Events" is Tournaments' phone label only.
    { path: '/wishlist', label: 'Wishlist', icon: 'bookmark', activeIcon: 'bookmark_filled' },
    { path: '/tournaments', label: 'Events', icon: 'trophy' },
  ];

  protected readonly accountTab = inject(AccountTab);

  /** The header shows its bottom border once the page has scrolled under it. */
  protected readonly scrolled = signal(false);

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected onScroll(): void {
    this.scrolled.set(window.scrollY > 4);
  }

  /**
   * With `<base href="/">` a bare `#main` href resolves to `/#main`, which would navigate home from
   * any other route. Keep the href for semantics, but move focus to `<main>` in place instead.
   */
  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
