import { NgTemplateOutlet } from '@angular/common';
import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, skip, take } from 'rxjs';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountMenu } from './core/sync/account-menu';
import { AccountTab } from './core/sync/account-tab';
import { ThemeToggle } from './core/theme/theme-toggle';
import { Icon, IconName } from './shared/icon';
import { startScopedTransition } from './shared/scoped-transition';

/** Redesign B: the device's sidebar choice (like `device-theme`: outside the `rift.` cache, never synced). */
export const SIDEBAR_KEY = 'device-sidebar';

interface Crumb {
  label: string;
  path: string;
}

/** Breadcrumb labels for the first path segment. */
const SECTIONS: Record<string, string> = {
  decks: 'Decks',
  collection: 'Collection',
  wishlist: 'Wishlist',
  tournaments: 'Tournaments',
  changelog: "What's new",
  privacy: 'Privacy notice',
  styleguide: 'Component preview',
};

interface NavItem {
  path: string;
  label: string;
  /** Redesign B: every sidebar item has an icon (outlined; `activeIcon` when active). */
  icon: IconName;
  activeIcon?: IconName;
}

type TabItem = NavItem;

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
    this.watchShell();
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
    { path: '/decks', label: 'Decks', icon: 'playing_cards' },
    { path: '/collection', label: 'Collection', icon: 'stacks' },
    { path: '/wishlist', label: 'Wishlist', icon: 'bookmark', activeIcon: 'bookmark_filled' },
    { path: '/tournaments', label: 'Tournaments', icon: 'trophy' },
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

  /** Redesign B: the sidebar's own choice (from 64rem), kept per device. */
  protected readonly collapsed = signal(readCollapsed());

  /** 40rem to 64rem: the sidebar is always an icon rail. */
  private readonly narrow = signal(false);

  /** The sidebar shows icons only. */
  protected readonly railed = computed(() => this.collapsed() || this.narrow());

  private readonly url = signal('/');
  private readonly docTitle = signal('');

  /** Redesign B: Home › section › page; the page's own name comes from the document title (deck names included). */
  protected readonly crumbs = computed<Crumb[]>(() => {
    const segments = this.url().split(/[?#]/)[0].split('/').filter(Boolean);
    const home: Crumb = { label: 'Home', path: '/' };
    if (!segments.length) return [home];
    const section = SECTIONS[segments[0]];
    if (!section) return [home];
    const crumbs = [home, { label: section, path: '/' + segments[0] }];
    if (segments.length > 1) {
      const page = this.docTitle().replace(/\s*·\s*Rift Builder\s*$/, '').trim();
      if (page && page !== section) crumbs.push({ label: page, path: this.url() });
    }
    return crumbs;
  });

  private readonly appRef = inject(ApplicationRef);

  protected toggleSidebar(): void {
    const next = !this.collapsed();
    try {
      if (next) localStorage.setItem(SIDEBAR_KEY, 'collapsed');
      else localStorage.removeItem(SIDEBAR_KEY);
    } catch {
      // storage unavailable: the choice lasts for this page only
    }
    void startScopedTransition(() => {
      this.collapsed.set(next);
      this.appRef.tick();
    }, 'vt-sidebar');
  }

  private watchShell(): void {
    const router = inject(Router);
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.url.set((e as NavigationEnd).urlAfterRedirects));
    const doc = globalThis.document;
    const destroyRef = inject(DestroyRef);
    if (doc) {
      const read = () => this.docTitle.set(doc.title);
      read();
      if (typeof MutationObserver === 'function') {
        const observer = new MutationObserver(read);
        observer.observe(doc.head, { childList: true, subtree: true, characterData: true });
        destroyRef.onDestroy(() => observer.disconnect());
      }
    }
    const mq = globalThis.matchMedia?.('(min-width: 40.0625rem) and (max-width: 63.99rem)');
    if (mq) {
      this.narrow.set(mq.matches);
      const onChange = (ev: MediaQueryListEvent) => this.narrow.set(ev.matches);
      mq.addEventListener?.('change', onChange);
      destroyRef.onDestroy(() => mq.removeEventListener?.('change', onChange));
    }
  }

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

function readCollapsed(): boolean {
  try {
    return globalThis.localStorage?.getItem(SIDEBAR_KEY) === 'collapsed';
  } catch {
    return false;
  }
}
