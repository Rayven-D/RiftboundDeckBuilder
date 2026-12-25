/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Component } from '@angular/core';
import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { SYNC_ADAPTERS } from './core/sync/sync.service';
import { FakeAuth, FakeFirestore, FakeRemote } from './shared/sync/testing/fakes';
import { STORAGE_KEYS } from './core/storage/local-stores';
import { emptySyncLog } from './shared/sync/sync-log';
import { FriendsBadge } from './core/friends/friends-badge';

/**
 * H-486: the App renders the deferred account control, whose SyncService starts the sync engine. The Angular
 * unit-test builder runs spec files without isolation (one shared jsdom per worker), so a sync log with
 * `sessionExpected: true` left in localStorage by another spec file (written by an engine after that file's
 * clean-up) made the engine load the REAL Firebase adapters here, and `initializeAuth` failed in jsdom with
 * unhandled rejections, depending on which files shared the worker. These specs start from empty storage and
 * never load Firebase.
 */
let fakeAdapterLoads = 0;
const NO_FIREBASE = {
  provide: SYNC_ADAPTERS,
  useValue: async () => {
    fakeAdapterLoads++;
    return { auth: new FakeAuth(), remote: new FakeRemote(new FakeFirestore()) };
  },
};
beforeEach(() => {
  localStorage.clear();
  fakeAdapterLoads = 0;
});

describe('H-486 App specs never load the real Firebase adapters', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes), NO_FIREBASE] }).compileComponents();
  });

  it('H-486 a leaked sync log with sessionExpected starts the engine on the stub adapters, not on Firebase', async () => {
    localStorage.setItem(STORAGE_KEYS.syncLog, JSON.stringify({ ...emptySyncLog(), uid: 'uA', sessionExpected: true }));
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    for (let i = 0; i < 5 && fakeAdapterLoads === 0; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await fixture.whenStable();
    }
    expect(fakeAdapterLoads).toBe(1);
  });
});

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), NO_FIREBASE],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the text wordmark and main navigation (WISH-001; SPEC-018 FRND-002 (a) / AC 7: Decks, Collection, Wishlist, Friends; H-1183: no Tournaments)', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.wordmark')?.textContent).toContain('Rift Builder');
    const links = Array.from(el.querySelectorAll('.site-nav a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/decks', '/collection', '/wishlist', '/friends']);
    expect(Array.from(el.querySelectorAll('.site-nav a')).map((a) => a.textContent?.trim())).toEqual([
      'Decks',
      'Collection',
      'Wishlist',
      'Friends',
    ]);
    // Redesign B (2026-12-04): every sidebar item has an icon (WISH-002's bookmark is still the Wishlist one).
    expect(el.querySelectorAll('.site-nav a app-icon')).toHaveLength(4);
    expect(el.querySelector('.site-nav a[href="/tournaments"]')).toBeNull();
    expect(el.querySelector('.site-nav a[href="/wishlist"] app-icon')).not.toBeNull();
  });

  it('WISH-002 (0.1.15) / SYNC-150 (h) no nav item swaps to a filled icon: the sidebar and the tab bar draw the same glyphs when Wishlist is active as when it is not', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const glyphs = () =>
      Array.from(el.querySelectorAll('.site-nav a app-icon path, nav.tab-bar a app-icon path')).map((p) => p.getAttribute('d'));
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/decks');
    await fixture.whenStable();
    const idle = glyphs();
    expect(idle.length).toBeGreaterThanOrEqual(8);
    await router.navigateByUrl('/wishlist');
    await fixture.whenStable();
    expect(el.querySelector('.site-nav a[href="/wishlist"]')!.getAttribute('aria-current')).toBe('page');
    expect(el.querySelector('nav.tab-bar a[href="/wishlist"]')!.getAttribute('aria-current')).toBe('page');
    expect(glyphs()).toEqual(idle);
    await router.navigateByUrl('/collection');
    await fixture.whenStable();
    expect(glyphs()).toEqual(idle);
  });

  it('FRND-003 / AC 7 the sidebar Friends item carries the red badge and the name "Friends, 3 waiting for you"; none at 0', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const friends = () => el.querySelector<HTMLAnchorElement>('.site-nav a[href="/friends"]')!;
    expect(friends().querySelector('.attention-badge')).toBeNull();
    expect(friends().textContent?.trim()).toBe('Friends');
    const badge = TestBed.inject(FriendsBadge);
    badge.active.set(true);
    badge.requests.set(2);
    badge.trades.set(1);
    await fixture.whenStable();
    expect(friends().querySelector('.attention-badge')?.textContent?.trim()).toBe('3');
    expect(friends().querySelector('.nav-label')?.firstChild?.textContent).toBe('Friends');
    // In flow, right after the label (.sr-zero), so Chrome reads no space before the comma (H-1219).
    expect(friends().querySelector('.nav-label > .visually-hidden.sr-zero')?.textContent).toBe(', 3 waiting for you');
    badge.requests.set(11);
    await fixture.whenStable();
    expect(friends().querySelector('.attention-badge')?.textContent?.trim()).toBe('9+');
    badge.active.set(false);
    await fixture.whenStable();
    expect(friends().querySelector('.attention-badge')).toBeNull();
  });

  it('SYNC-191 (h) / FRND-003 / AC 7 the phone Friends tab carries the red badge on its icon and the name "Friends, 3 waiting for you"; no other tab has one, none at 0', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const bar = (fixture.nativeElement as HTMLElement).querySelector('nav.tab-bar')!;
    const friends = bar.querySelector('a[href="/friends"]')!;
    expect(bar.querySelector('.attention-badge')).toBeNull();
    expect(friends.textContent?.trim()).toBe('Friends');
    const badge = TestBed.inject(FriendsBadge);
    badge.active.set(true);
    badge.requests.set(2);
    badge.trades.set(1);
    await fixture.whenStable();
    expect(bar.querySelectorAll('.attention-badge')).toHaveLength(1);
    expect(friends.querySelector('.tab-icon .attention-badge')?.textContent?.trim()).toBe('3');
    expect(friends.querySelector('.tab-badge > app-attention-badge')?.getAttribute('aria-hidden')).toBe('true');
    expect(friends.querySelector('.tab-label')?.textContent?.trim()).toBe('Friends, 3 waiting for you');
    expect(friends.querySelector('.tab-label > .visually-hidden.sr-zero')?.textContent).toBe(', 3 waiting for you');
    badge.active.set(false);
    await fixture.whenStable();
    expect(bar.querySelector('.attention-badge')).toBeNull();
    expect(friends.textContent?.trim()).toBe('Friends');
  });

  it('SYNC-150 / AC 71 the header has no Import button: the account control (deferred) is the only item after the tabs', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const header = (fixture.nativeElement as HTMLElement).querySelector('header .header-row')!;
    expect(header.querySelector('.import-action')).toBeNull();
    expect(Array.from(header.querySelectorAll('a')).map((a) => a.getAttribute('href'))).not.toContain('/import');
    expect(header.textContent).not.toMatch(/\bImport\b/);
  });

  it('SYNC-158 (a) / AC 79 / AC 82 one theme toggle "Dark theme" per layout, after the account control, rendered at once (not deferred)', async () => {
    const fixture = TestBed.createComponent(App);
    const el = fixture.nativeElement as HTMLElement;
    const header = el.querySelector('header .header-row')!;
    // before any change detection or defer block has run, the toggles are already in the template's first render
    fixture.detectChanges();
    // Redesign B round 4 (RJ 2026-12-04): the phone header holds one toggle (after the breadcrumbs, which phones
    // hide), and from 40rem the toggle is at the foot of the sidebar; CSS displays only one of the two at any width.
    expect(header.querySelectorAll('button[aria-label="Dark theme"]')).toHaveLength(1);
    const actions = header.querySelector('.header-actions')!;
    expect(actions.previousElementSibling?.matches('nav.breadcrumbs')).toBe(true);
    expect(actions.children).toHaveLength(1);
    expect(actions.firstElementChild?.tagName.toLowerCase()).toBe('app-theme-toggle');
    const footer = el.querySelector('.sidebar-footer')!;
    expect(footer.querySelectorAll('button[aria-label="Dark theme"]')).toHaveLength(1);
    await fixture.whenStable();
    // Round 5 (RJ 2026-12-04: "switch the rows"): the deferred account control comes first, then the toggle and
    // Collapse (DOM and Tab order: nav, account, toggle, Collapse)
    const toggle = footer.querySelector('app-theme-toggle')!;
    const account = footer.querySelector('app-account-menu')!;
    expect(account).not.toBeNull();
    expect(account.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.nextElementSibling?.matches('button.sidebar-toggle')).toBe(true);
  });

  it('SYNC-158 (d) / SYNC-104 (e) / AC 69 / AC 79 the footer holds no Theme control (v0.17.0)', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    expect(footer.querySelector('app-theme-switch, app-theme-toggle, [role="radiogroup"], button')).toBeNull();
    expect(footer.textContent).not.toMatch(/Theme|System/);
    expect(footer.querySelector('.legal')).not.toBeNull();
  });

  it("SPEC-012 LOG-010 / LOG-012 / AC 2 the footer has a real What's new link to /changelog in the footer links row, same tab", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    const links = Array.from(footer.querySelectorAll<HTMLAnchorElement>('.footer-row a'));
    const link = links.find((a) => a.textContent?.trim() === "What's new")!;
    expect(link.getAttribute('href')).toBe('/changelog');
    expect(link.getAttribute('target')).toBeNull();
    link.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/changelog');
  });

  it("SYNC-104 (e, g) / AC 69 the footer has a real Privacy notice link to /privacy, first in the links row, on the unchanged Riot legal line's row, same tab", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    const links = Array.from(footer.querySelectorAll<HTMLAnchorElement>('.footer-links a'));
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Privacy notice', "What's new", 'Assets']);
    const link = links[0];
    expect(link.getAttribute('href')).toBe('/privacy');
    expect(link.getAttribute('target')).toBeNull();
    expect(link.tabIndex).toBe(0);
    // v0.17.0 / Brief H-247 F1: the links share the legal line's row, after it in the DOM (reading order legal → links)
    const row = link.closest('.footer-row')!;
    expect(row.querySelector(':scope > .legal-block + nav.footer-links')).not.toBeNull();
    expect(footer.querySelector('.legal')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `Rift Builder was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.`,
    );
    expect(link.getAttribute('aria-current')).toBeNull();
    link.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/privacy');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('SYNC-104 (e) / AC 117 the footer Assets link goes to /styleguide in the same tab, after Privacy notice and What is new', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('footer .footer-links a'),
    );
    const assets = links[2];
    expect(assets.textContent?.trim()).toBe('Assets');
    expect(assets.getAttribute('href')).toBe('/styleguide');
    expect(assets.getAttribute('target')).toBeNull();
    expect(assets.tabIndex).toBe(0);
  });

  it("SPEC-012 LOG-070 / H-222 the footer What's new link has aria-current=\"page\" on /changelog only", async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const link = () =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.footer-links a')).find(
        (a) => a.textContent?.trim() === "What's new",
      )!;
    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(link().getAttribute('aria-current')).toBeNull();
    await router.navigateByUrl('/changelog');
    await fixture.whenStable();
    expect(link().getAttribute('aria-current')).toBe('page');
    await router.navigateByUrl('/decks');
    await fixture.whenStable();
    expect(link().getAttribute('aria-current')).toBeNull();
  });

  it("SPEC-012 LOG-012 What's new is not in the main tabs or the phone tab bar", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    for (const nav of ['.site-nav', 'nav.tab-bar']) {
      expect(el.querySelector(nav)?.textContent).not.toContain("What's new");
      expect(el.querySelector(`${nav} a[href="/changelog"]`)).toBeNull();
    }
  });

  it('SYNC-104 (e) / LOG-010 / Brief H-247 F1 the footer is one row: legal notice, then the links nav, nothing else', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer.site-footer')!;
    expect(Array.from(footer.children).map((c) => c.className)).toEqual(['footer-row']);
    const row = footer.querySelector('.footer-row')!;
    expect(Array.from(row.children).map((c) => c.tagName.toLowerCase() + '.' + c.className)).toEqual([
      'div.legal-block',
      'nav.footer-links',
    ]);
    // the rendered legal wording is byte-identical to before H-247 (Riot's required notice; Angular collapses the
    // template's line break and indent to one space, so the surrounding spaces are part of the rendered text)
    // HOME-005 v0.2.2 (H-1513): Riot's two paragraphs, then TCGplayer's notice (no price document read yet).
    expect(row.querySelector('.legal-block')!.children).toHaveLength(3);
    expect(row.querySelector('.legal')!.textContent).toBe(
      ` Rift Builder was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project. `,
    );
  });

  it('SYNC-104 (e) / AC 116 / H-1176 the footer shows Riot General Policies line under the Legal Jibber Jabber line, verbatim, in the same style', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const lines = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('footer .legal'));
    expect(lines).toHaveLength(3); // HOME-005 v0.2.2 (H-1513): TCGplayer's notice is the third line
    expect(lines[0].textContent).toContain('"Legal Jibber Jabber"');
    expect(lines[1].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `Rift Builder isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`,
    );
    expect(lines[0].parentElement).toBe(lines[1].parentElement);
    expect(lines[2].textContent?.trim()).toBe('This product uses TCGplayer data but is not endorsed or certified by TCGplayer.');
  });

  it('SYNC-104 (e) / AC 118 / AC 116 Home shows both full paragraphs and no short line; every other page only the short link to /privacy#who-we-are', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const footer = () => (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    await router.navigateByUrl('/?x=1#top');
    await fixture.whenStable();
    expect(footer().querySelectorAll('.legal')).toHaveLength(3); // HOME-005 v0.2.2: + TCGplayer's notice
    expect(footer().querySelector('.legal-short')).toBeNull();
    for (const path of ['/decks', '/collection', '/wishlist', '/friends', '/tournaments', '/changelog', '/styleguide', '/privacy']) {
      await router.navigateByUrl(path);
      await fixture.whenStable();
      const lines = Array.from(footer().querySelectorAll('.legal'));
      expect(lines, path).toHaveLength(1);
      expect(lines[0].textContent?.trim(), path).toBe('Not endorsed by Riot Games.');
      expect(lines[0].tagName).toBe('A');
      expect(lines[0].getAttribute('href'), path).toBe('/privacy#who-we-are');
      expect(footer().textContent).not.toContain('Legal Jibber Jabber');
      expect(footer().textContent).not.toContain('trademarks or registered trademarks');
      expect(footer().textContent, path).not.toContain('TCGplayer'); // PRICE-090: only Home's footer carries it
      expect(Array.from(footer().querySelectorAll('.footer-links a')).map((a) => a.textContent?.trim())).toEqual([
        'Privacy notice',
        "What's new",
        'Assets',
      ]);
    }
    await router.navigateByUrl('/');
    await fixture.whenStable();
    // Collection and the Wishlist read the price document; the stub adapters have none, so this browser's last read
    // is "no document" (PRICE-101: prices off) and Home's footer drops TCGplayer's notice (HOME-005 v0.2.2).
    expect(footer().querySelectorAll('.legal')).toHaveLength(2);
    expect(footer().textContent).not.toContain('TCGplayer');
  });

  it('should show the Legal Jibber Jabber notice in the footer', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const footer =
      (fixture.nativeElement as HTMLElement).querySelector('footer')?.textContent ?? '';
    expect(footer).toContain(`created under Riot Games' "Legal Jibber Jabber" policy`);
    expect(footer).toContain('Riot Games does not endorse or sponsor this project.');
  });
});

@Component({ template: '<h1>Stub page</h1>' })
class StubPage {}

describe('App phone tab bar', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), NO_FIREBASE],
    }).compileComponents();
  });

  it('SYNC-191 (a, b) / AC 71 / AC 81 / AC 140 / WISH-001 AC 1 the links are exactly Decks, Collection, Wishlist, Friends, each with an icon and a label; the account follows outside the scrolling list', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const bar = (fixture.nativeElement as HTMLElement).querySelector('nav.tab-bar')!;
    expect(bar.getAttribute('aria-label')).toBe('Main');
    const links = Array.from(bar.querySelectorAll('ul > li > a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/decks', '/collection', '/wishlist', '/friends']);
    expect(links.map((a) => a.querySelector('.tab-label')?.textContent?.trim())).toEqual([
      'Decks',
      'Collection',
      'Wishlist',
      'Friends',
    ]);
    for (const a of links) expect(a.querySelector('app-icon')).not.toBeNull();
    expect(bar.querySelectorAll('li')).toHaveLength(4);
    // SYNC-150 (g): last in the bar, a part of its own (filled by the deferred account menu)
    const account = bar.lastElementChild!;
    expect(account.classList).toContain('tab-account');
    expect(account.closest('ul')).toBeNull();
    expect(account.querySelector('a')).toBeNull();
  });

  it('SYNC-191 (b, c, d, j) / AC 81 four tabs to one account part, no tab narrower than its label; the account place is reserved before its code loads', () => {
    const scss = readFileSync(resolve(process.cwd(), 'src/app/app.scss'), 'utf8');
    expect(scss).toContain('grid-template-columns: minmax(0, 4fr) minmax(min-content, 1fr);');
    expect(scss).toContain('grid-template-columns: repeat(4, minmax(max-content, 1fr));');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), NO_FIREBASE],
      deferBlockBehavior: DeferBlockBehavior.Manual, // the deferred account menu hasn't loaded yet
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const col = (fixture.nativeElement as HTMLElement).querySelector('nav.tab-bar .tab-account')!;
    expect(col).not.toBeNull();
    expect(col.querySelector('button, a, [tabindex]')).toBeNull();
  });

  it('marks only the current page with aria-current="page"', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const bar = () => (fixture.nativeElement as HTMLElement).querySelector('nav.tab-bar')!;
    const current = () =>
      Array.from(bar().querySelectorAll('a'))
        .filter((a) => a.getAttribute('aria-current') === 'page')
        .map((a) => a.getAttribute('href'));

    await router.navigateByUrl('/collection');
    await fixture.whenStable();
    expect(current()).toEqual(['/collection']);

    // AC 117 / SYNC-164: /tournaments still opens by URL and marks no tab current
    await router.navigateByUrl('/tournaments');
    await fixture.whenStable();
    expect(current()).toEqual([]);

    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(current()).toEqual([]);
  });
});

/** jsdom has no layout: 4 tabs of 100 px in a 200 px wide list, so the list scrolls by up to 200 px. */
describe('SYNC-191 (e, f) / AC 142 the phone bar keeps the right tab in view', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(['decks', 'collection', 'wishlist', 'friends', 'friends/trades', 'friends/:uid/decks'].map((path) => ({ path, component: StubPage }))), NO_FIREBASE],
    }).compileComponents();
  });

  async function setup(tabWidth = 100) {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const list = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('nav.tab-bar ul')!;
    const tabs = Array.from(list.querySelectorAll<HTMLElement>('a'));
    const total = tabWidth * tabs.length;
    let left = 0;
    Object.defineProperties(list, {
      clientWidth: { value: 200 },
      scrollWidth: { value: Math.max(200, total) },
      scrollLeft: { get: () => left, set: (v: number) => (left = Math.min(Math.max(0, v), Math.max(0, total - 200))) },
    });
    list.getBoundingClientRect = () => ({ left: 0, right: 200 }) as DOMRect;
    tabs.forEach((tab, i) => (tab.getBoundingClientRect = () => ({ left: i * tabWidth - left, right: (i + 1) * tabWidth - left }) as DOMRect));
    const go = async (url: string) => {
      await TestBed.inject(Router).navigateByUrl(url);
      await fixture.whenStable();
    };
    /** The sides with a soft edge. */
    const edges = () => ['more-before', 'more-after'].filter((c) => list.classList.contains(c));
    return { fixture, list, tabs, go, edges };
  }

  it('SYNC-191 (e) opening a page scrolls its tab into view, clear of the soft edge; the soft edges follow', async () => {
    const { list, go, edges } = await setup();
    await go('/decks');
    expect(list.scrollLeft).toBe(0);
    expect(edges()).toEqual(['more-after']);
    await go('/collection');
    expect(list.scrollLeft).toBe(20);
    expect(edges()).toEqual(['more-before', 'more-after']);
    await go('/friends');
    expect(list.scrollLeft).toBe(200);
    expect(edges()).toEqual(['more-before']);
    await go('/decks');
    expect(list.scrollLeft).toBe(0);
  });

  it('SYNC-191 (g) / FRND-002 (b) / AC 7 / AC 142 on every page under /friends the Friends tab, and only it, has the active look and aria-current="page", and is in view', async () => {
    const { fixture, list, go } = await setup();
    const bar = (fixture.nativeElement as HTMLElement).querySelector('nav.tab-bar')!;
    for (const url of ['/friends', '/friends/trades', '/friends/uB/decks']) {
      await go('/decks');
      await go(url);
      const current = Array.from(bar.querySelectorAll('[aria-current="page"]'));
      expect(current.map((a) => a.getAttribute('href'))).toEqual(['/friends']);
      expect(current[0].classList).toContain('active');
      expect(list.scrollLeft).toBe(200);
    }
  });

  it('SYNC-191 (e) a tab with keyboard focus scrolls into view; a pressed one does not move', async () => {
    const { list, tabs, go } = await setup();
    await go('/decks');
    let keyboard = false;
    Object.defineProperty(tabs[2], 'matches', { value: () => keyboard }); // :focus-visible
    tabs[2].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(list.scrollLeft).toBe(0);
    keyboard = true;
    tabs[2].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(list.scrollLeft).toBe(120);
  });

  it('SYNC-191 (f) scrolling by hand updates the soft edges; there is none when all tabs fit', async () => {
    const { fixture, list, go, edges } = await setup();
    await go('/decks');
    list.scrollLeft = 200;
    list.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(edges()).toEqual(['more-before']);

    const fits = await setup(50);
    await fits.go('/friends');
    expect(fits.edges()).toEqual([]);
    expect(fits.list.scrollLeft).toBe(0);
  });
});

describe('App skip link', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        NO_FIREBASE,
        provideRouter([
          { path: '', component: StubPage },
          { path: 'tournaments', component: StubPage },
        ]),
      ],
    }).compileComponents();
  });

  it('focuses main without navigating away from a non-root route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/tournaments');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const skip = el.querySelector<HTMLAnchorElement>('.skip-link')!;
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    skip.dispatchEvent(click);
    await fixture.whenStable();

    // jsdom never follows an anchor click, so the real guard against the old bug
    // (href="#main" resolving to "/#main" under <base href="/">) is that the click is cancelled.
    expect(click.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el.querySelector('main'));
  });
});

describe('SPEC-005 OWN-170 (a) breadcrumbs read the piped title (H-1212)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes), NO_FIREBASE] }).compileComponents();
  });

  it('OWN-170 (a): a deck page titled "Kennen Tempo | Rift Builder" reads "Home › Decks › Kennen Tempo"', async () => {
    const fixture = TestBed.createComponent(App);
    const el = fixture.nativeElement as HTMLElement;
    await TestBed.inject(Router).navigateByUrl('/decks/some-deck');
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await fixture.whenStable();
    }
    document.title = 'Kennen Tempo | Rift Builder';
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    const crumbs = Array.from(el.querySelectorAll('nav.breadcrumbs li')).map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(crumbs).toEqual(['Home', 'Decks', 'Kennen Tempo']);
    expect(el.querySelector('nav.breadcrumbs')!.textContent).not.toMatch(/[·|]/);
  });

  it('EDIT-C11 (H-1451): on /decks/:id/edit the last crumb reads "Edit", not "Edit <name>"', async () => {
    const fixture = TestBed.createComponent(App);
    const el = fixture.nativeElement as HTMLElement;
    await TestBed.inject(Router).navigateByUrl('/decks/some-deck/edit');
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await fixture.whenStable();
    }
    document.title = 'Edit Kennen Tempo | Rift Builder';
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    const crumbs = Array.from(el.querySelectorAll('nav.breadcrumbs li')).map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(crumbs).toEqual(['Home', 'Decks', 'Edit']);
  });
});
