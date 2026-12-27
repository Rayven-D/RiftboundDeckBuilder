import { MatTooltip } from '@angular/material/tooltip';
import { NgTemplateOutlet, ViewportScroller } from '@angular/common';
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
import { filter, first, skip } from 'rxjs';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountMenu } from './core/sync/account-menu';
import { AccountTab } from './core/sync/account-tab';
import { ThemeToggle } from './core/theme/theme-toggle';
import { Icon, IconName } from './shared/icon';
import { scrollTopOnNewPage } from './shared/list-scroll';
import { startScopedTransition } from './shared/scoped-transition';
// ---- H-832 friends (SPEC-018 FRND-002, FRND-003) ----
import { AttentionBadge } from './shared/attention-badge';
import { TradeBannerView } from './core/trades/trade-banner';
import { FriendsBadge } from './core/friends/friends-badge';
import { PriceNotice } from './core/prices/price-notice';
import { TCGPLAYER_NOTICE } from './shared/prices/price-doc';
import { TITLE_SEP, titleParts } from './core/page-title';
// ---- end H-832 ----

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
  friends: 'Friends', // H-832 (FRND-001)
  tournaments: 'Tournaments',
  changelog: "What's new",
  privacy: 'Privacy notice',
  styleguide: 'Component preview',
};

interface NavItem {
  path: string;
  label: string;
  /** Redesign B: every sidebar item has an icon (outlined, never swapped for a filled glyph: WISH-002). */
  icon: IconName;
  /** H-832 (FRND-003): the item carries the Friends attention badge. */
  badge?: boolean;
}

/** SYNC-191 (f): the width of the phone bar's soft edge, in px (app.scss `--tab-fade`). */
const TAB_FADE = 20;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Icon, AccountMenu, ThemeToggle, MatTooltip, AttentionBadge, TradeBannerView],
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
    this.watchTabs();
    // H-1189: the router's anchor scrolling ignores scroll-padding-top; keep a fragment target below the sticky header.
    inject(ViewportScroller).setOffset([0, 64]);
    scrollTopOnNewPage(); // H-1055
    // SPEC-015 (H-721): the one-time copies migration (COPY-090) and the load repair (COPY-065) run on every page.
    // Loaded after the first frame, so the copies engine stays out of the initial bundle.
    const router = inject(Router);
    const injector = inject(Injector);
    let destroyed = false;
    inject(DestroyRef).onDestroy(() => (destroyed = true));
    // H-1255 #23 (SCAN-004, SCAN-063): a tab keeps no scan list of an account that is not signed in here, and drops
    // them when another tab signs out. Loaded after the first frame (the scan list code stays out of the initial bundle).
    afterNextRender(() => {
      void import('./shared/scan/scan-list-guard')
        .then((m) => {
          if (!destroyed) injector.get(DestroyRef).onDestroy(m.guardScanLists());
        })
        .catch(() => undefined);
      // SPEC-006 DECK-166 (H-1829): the same for the kept draft of a new deck.
      void import('./shared/deck-editor/kept-draft-guard')
        .then((m) => {
          if (!destroyed) injector.get(DestroyRef).onDestroy(m.guardKeptDrafts());
        })
        .catch(() => undefined);
      void import('./core/copies/copies.service')
        .then((m) => {
          if (!destroyed) injector.get(m.Copies).watch();
        })
        .catch(() => undefined);
    });
    router.events
      .pipe(
        filter((e) => e instanceof NavigationStart),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.cold.set(false));
    // The fade may not run at all (reduced motion, Home), so `animationend` is not enough: clear it a moment after the
    // first page has rendered, once the fade (--dur-med, 220 ms) is over.
    router.events
      .pipe(
        first((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => setTimeout(() => this.cold.set(false), 400));
  }

  /**
   * The sidebar's items and the phone bottom bar's tabs (SYNC-191 (a)); on phones the account tab follows them, from the
   * deferred account menu through `accountTab`. There is no Import page (SYNC-159): each import opens from its own page.
   */
  protected readonly nav: NavItem[] = [
    { path: '/decks', label: 'Decks', icon: 'playing_cards' },
    { path: '/collection', label: 'Collection', icon: 'stacks' },
    { path: '/wishlist', label: 'Wishlist', icon: 'bookmark' },
    // SPEC-018 FRND-002: after Wishlist, in the sidebar and in the phone bar (H-1893).
    // H-1183 (SYNC-150 g): Tournaments is not in the nav; /tournaments still works by URL.
    { path: '/friends', label: 'Friends', icon: 'group', badge: true },
  ];

  // ---- H-832 friends (SPEC-018 FRND-003): the badge count, set by the deferred friends side; 0 = no badge. ----
  protected readonly friendsBadge = inject(FriendsBadge);
  /** HOME-005 / PRICE-090 (H-1513): Home's footer carries TCGplayer's notice unless prices are off for this user. */
  protected readonly prices = inject(PriceNotice);
  protected readonly tcgNotice = TCGPLAYER_NOTICE;
  /** FRND-002 (a): the rail tooltip ("Friends, 3 waiting" while the badge shows; OWN-170 B6, a plain-text comma). */
  protected navTooltip(item: NavItem): string {
    const n = item.badge ? this.friendsBadge.count() : 0;
    return n >= 1 ? `${item.label}, ${n} waiting` : item.label;
  }
  // ---- end H-832 ----

  protected readonly accountTab = inject(AccountTab);

  /** The header shows its bottom border once the page has scrolled under it. */
  protected readonly scrolled = signal(false);

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /** SYNC-191 (b): the phone bar's first four tabs, the part that scrolls sideways when they don't fit. */
  private readonly tabList = viewChild.required<ElementRef<HTMLElement>>('tabList');
  /** SYNC-191 (f): there are tabs out of view on the left / on the right. */
  protected readonly tabsBefore = signal(false);
  protected readonly tabsAfter = signal(false);

  /**
   * Redesign B round 6 (RB-01, default, proposed): the user's own choice, kept per device ('expanded' or
   * 'collapsed'); null until they choose, so the width decides.
   */
  private readonly choice = signal(readChoice());

  /** 40rem to 80rem: with no stored choice the sidebar starts as the icon rail (1024 is too narrow for 240px). */
  private readonly narrow = signal(false);

  /** The sidebar shows icons only: the stored choice wins at every width, else the width decides. */
  protected readonly railed = computed(() => {
    const choice = this.choice();
    return choice ? choice === 'collapsed' : this.narrow();
  });

  private readonly url = signal(globalThis.location ? globalThis.location.pathname + globalThis.location.search : '/');
  /** SYNC-104 (e) / AC 116, 118: the full Riot paragraphs show on Home only (query and fragment ignored). */
  protected readonly onHome = computed(() => this.url().split(/[?#]/)[0] === '/');
  private readonly docTitle = signal('');

  /** Redesign B: Home › section › page; the page's own name comes from the document title (deck names included). */
  protected readonly crumbs = computed<Crumb[]>(() => {
    const segments = this.url().split(/[?#]/)[0].split('/').filter(Boolean);
    const home: Crumb = { label: 'Home', path: '/' };
    if (!segments.length) return [home];
    const section = SECTIONS[segments[0]];
    if (!section) return [home];
    const crumbs = [home, { label: section, path: '/' + segments[0] }];
    // H-860 FRND-001: a friend's pages read "Home › Friends › {name} › Collection" (or the deck's name); the title is
    // "{name} | {page} | Rift Builder" (B1 `pageTitle`), so its parts are the trail (the uid never shows).
    if (segments[0] === 'friends' && segments.length > 2 && segments[1] !== 'trades') {
      const parts = titleParts(this.docTitle());
      if (parts.length >= 2) {
        crumbs.push({ label: parts[0], path: `/friends/${segments[1]}/collection` });
        crumbs.push({ label: parts.slice(1).join(TITLE_SEP), path: this.url() });
        return crumbs;
      }
    }
    // H-834 (brief H-830 §3): the trade screens read "Home › Friends › Trades › New trade" (or "Trade with Ana").
    if (segments[0] === 'friends' && segments[1] === 'trades' && segments.length > 2) {
      crumbs.push({ label: 'Trades', path: '/friends/trades' });
    }
    if (segments.length > 1) {
      // H-1451 (Copy Review EDIT-C11): the editor's last crumb is just "Edit"; the deck's name is already on the page.
      const page = segments[2] === 'edit' ? 'Edit' : titleParts(this.docTitle()).join(TITLE_SEP);
      if (page && page !== section) crumbs.push({ label: page, path: this.url() });
    }
    return crumbs;
  });

  private readonly appRef = inject(ApplicationRef);

  protected toggleSidebar(): void {
    const next: SidebarChoice = this.railed() ? 'expanded' : 'collapsed';
    try {
      localStorage.setItem(SIDEBAR_KEY, next);
    } catch {
      // storage unavailable: the choice lasts for this page only
    }
    void startScopedTransition(() => {
      this.choice.set(next);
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
    // Redesign B round 6 (RP-01): where the on-screen keyboard overlays the page instead of resizing it (iOS; Android
    // resizes, index.html `interactive-widget`), --kb-inset is the height it covers, so bottom sheets sit above it.
    const vv = globalThis.visualViewport;
    if (doc && vv) {
      const root = doc.documentElement;
      const update = () => {
        const inset = Math.max(0, Math.round(globalThis.innerHeight - vv.height - vv.offsetTop));
        root.style.setProperty('--kb-inset', `${inset}px`);
      };
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      destroyRef.onDestroy(() => {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      });
    }
    const mq = globalThis.matchMedia?.('(min-width: 40.0625rem) and (max-width: 79.99rem)');
    if (mq) {
      this.narrow.set(mq.matches);
      const onChange = (ev: MediaQueryListEvent) => this.narrow.set(ev.matches);
      mq.addEventListener?.('change', onChange);
      destroyRef.onDestroy(() => mq.removeEventListener?.('change', onChange));
    }
  }

  /** SYNC-191 (e): the open page's tab is in view after every navigation and when the bar or its text changes size. */
  private watchTabs(): void {
    const injector = inject(Injector);
    const destroyRef = inject(DestroyRef);
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      // After the render: `routerLinkActive` marks the new tab a moment after NavigationEnd.
      .subscribe(() => afterNextRender(() => this.showActiveTab(), { injector }));
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const list = this.tabList().nativeElement;
      const sizes = new ResizeObserver(() => this.showActiveTab());
      for (const el of [list, ...Array.from(list.children)]) sizes.observe(el);
      destroyRef.onDestroy(() => sizes.disconnect());
    });
  }

  private showActiveTab(): void {
    this.showTab(this.tabList().nativeElement.querySelector('a.active'));
  }

  /** Keyboard focus only: scrolling under a mouse press or a tap could move the tab away before the click. */
  protected onTabFocus(event: FocusEvent): void {
    const tab = event.target as HTMLElement;
    if (tab.matches(':focus-visible')) this.showTab(tab);
  }

  /**
   * Scrolls only the tab list, at once (never smoothly), until `tab` is clear of the soft edges. Not `scrollIntoView`:
   * that could also scroll the page behind the bar.
   */
  private showTab(tab: Element | null): void {
    const list = this.tabList().nativeElement;
    if (tab) {
      const view = list.getBoundingClientRect();
      const box = tab.getBoundingClientRect();
      const before = box.left - TAB_FADE - view.left;
      const after = box.right + TAB_FADE - view.right;
      if (before < 0) list.scrollLeft += before;
      else if (after > 0) list.scrollLeft += after;
    }
    this.updateTabEdges();
  }

  protected updateTabEdges(): void {
    const { scrollLeft, clientWidth, scrollWidth } = this.tabList().nativeElement;
    this.tabsBefore.set(scrollLeft > 1);
    this.tabsAfter.set(scrollLeft + clientWidth < scrollWidth - 1);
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

type SidebarChoice = 'expanded' | 'collapsed';

function readChoice(): SidebarChoice | null {
  try {
    const v = globalThis.localStorage?.getItem(SIDEBAR_KEY);
    return v === 'expanded' || v === 'collapsed' ? v : null;
  } catch {
    return null;
  }
}
