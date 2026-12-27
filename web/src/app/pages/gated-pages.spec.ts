/**
 * SPEC-010 SYNC-009 / SYNC-086 at page level: the sign-in gate on Decks, deck detail and Collection (no Import page since
 * v0.14, SYNC-159), and
 * Tournaments' deck controls. Account-only since v0.12 (SYNC-001, SYNC-007): there is no build without the gate.
 */
import { TEST_DATA_ENABLED } from '../core/test-data/test-data-flag';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from '../app';
import { routes } from '../app.routes';
import { AppStores } from '../core/storage/app-stores';
import { STORAGE_KEYS } from '../core/storage/local-stores';
import { SignInGate } from '../core/sync/sign-in-gate';
import { GuestTestData } from '../core/test-data/guest-test-data';
import { GATE_TEXT } from '../core/sync/sign-in-panel';
import { SYNC_ADAPTERS, SyncService } from '../core/sync/sync.service';
import { PASSWORD_TEXT, SIGN_IN_INTRO } from '../core/sync/sync-dialogs';
import { emptySyncLog } from '../shared/sync/sync-log';
import type { StoredSyncLog } from '../shared/sync/sync-types';
import { FakeAuth, FakeFirestore, FakeRemote } from '../shared/sync/testing/fakes';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const buttons = (el: Element) => Array.from(el.querySelectorAll('button')).map(text);
const SYNCED: StoredSyncLog = { ...emptySyncLog(), uid: 'uA', sessionExpected: true, lastFullSyncAt: 1, lastSyncAt: 1, cursors: { state: 1, decks: 1 } };
/**
 * A gated page's content: an empty state, the Decks count line, or dev's Collection page (H-086), which loads its
 * data asynchronously. Since H-114 the sign-in panel is itself an `app-empty-state`, so matches inside the panel
 * don't count as page content.
 */
const CONTENT = 'app-empty-state, .count-line, app-collection-page';
const content = (el: Element) =>
  Array.from(el.querySelectorAll(CONTENT)).find((e) => !e.closest('app-sign-in-panel')) ?? null;
const GATED: string[] = ['/collection', '/decks', '/decks/0b7c0000-0000-4000-8000-000000000001'];
/** The page title each gated URL keeps above its panel (RJ decision 14). */
const GATED_HEADERS: [string, string][] = [
  ['/collection', 'Collection'],
  ['/decks', 'Decks'],
  ['/decks/0b7c0000-0000-4000-8000-000000000001', 'Deck detail'],
];

/** Stale data left by the old no-account build (SYNC-048, AC 48): a collection, a deck, and the stamps it wrote. */
function storeLegacyData(): void {
  localStorage.setItem(
    STORAGE_KEYS.collection,
    JSON.stringify({ schemaVersion: 1, updatedAt: '2026-11-20T00:00:00.000Z', catalogVersion: 'x', cards: { 'hextech ray': { quantity: 3, byPrinting: {} } } }),
  );
  localStorage.setItem(`${STORAGE_KEYS.deckPrefix}legacy`, JSON.stringify({ schemaVersion: 1, id: 'legacy', name: 'Legacy Deck' }));
  localStorage.setItem(
    STORAGE_KEYS.syncLog,
    JSON.stringify({ ...emptySyncLog(), cards: { 'hextech ray': { t: 1, deleted: false, h: 'x' } } }),
  );
}

/**
 * Waits until dev's Collection page has left its loading phase: ready (count line), empty, or one of its banners
 * (these tests don't stub the card catalog, so it usually ends at "Card data couldn't load").
 */
async function pageSettled(harness: RouterTestingHarness, el: HTMLElement): Promise<void> {
  await vi.waitFor(() => {
    harness.fixture.detectChanges();
    expect(el.querySelector('app-collection-page #count-line, app-collection-page [role="alert"], app-collection-page app-empty-state')).not.toBeNull();
  });
  harness.fixture.detectChanges();
}

describe('Sign-in gate on pages (SPEC-010 SYNC-009)', () => {
  let adapterLoads = 0;
  afterEach(() => {
    localStorage.clear();
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => (el.innerHTML = ''));
  });

  function setup(log: StoredSyncLog | null = null): void {
    adapterLoads = 0;
    if (log) localStorage.setItem(STORAGE_KEYS.syncLog, JSON.stringify(log));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        // SPEC-013 AC 32 (H-1183): the unit build uses the dev environment (flag on); these tests model production.
        { provide: TEST_DATA_ENABLED, useValue: false },
        {
          provide: SYNC_ADAPTERS,
          useValue: async () => {
            adapterLoads++;
            throw new Error('not loaded in these tests');
          },
        },
      ],
    });
  }

  let current: RouterTestingHarness | null = null;
  beforeEach(() => (current = null));

  /** Opens `url` (one harness per test; later calls navigate it). */
  async function open(url: string) {
    if (current) await current.navigateByUrl(url);
    else current = await RouterTestingHarness.create(url);
    const harness = current;
    await harness.fixture.whenStable();
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  describe('Wishlist (SPEC-016 WISH-003, AC 2)', () => {
    it('WISH-003 / AC 2 signed out: the heading "Wishlist", then the shared sign-in panel; the page is not created, no Firebase', async () => {
      setup();
      const { el } = await open('/wishlist');
      expect(TestBed.inject(Router).url).toBe('/wishlist');
      expect(text(el.querySelector('header.page-header h1'))).toBe('Wishlist');
      const panel = el.querySelector('app-sign-in-panel')!;
      expect(text(panel.querySelector('p'))).toBe(GATE_TEXT.signedOut);
      expect(el.querySelector('header.page-header')!.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(el.querySelector('app-wishlist-page')).toBeNull();
      // No search bar, no sidebar, no Add cards (Brief H-708 §2.3).
      expect(el.querySelector('app-card-search, aside')).toBeNull();
      expect(buttons(el)).toEqual(['Sign in']);
      expect(adapterLoads).toBe(0);
    });

    it('WISH-003 / AC 2 signed-out guest test data has no wishlist: the same panel shows', async () => {
      setup();
      expect(await TestBed.inject(GuestTestData).load('small')).toBe('ok');
      const { el, harness } = await open('/wishlist');
      harness.fixture.detectChanges();
      expect(TestBed.inject(SignInGate).content()).toBe(true); // Collection would show its content…
      expect(el.querySelector('app-sign-in-panel')).not.toBeNull(); // …the Wishlist doesn't
      expect(el.querySelector('app-wishlist-page')).toBeNull();
      expect(adapterLoads).toBe(0);
    });

    it('WISH-003 signed in (first sync done): the page itself', async () => {
      setup(SYNCED);
      const { el } = await open('/wishlist');
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      expect(el.querySelector('app-wishlist-page')).not.toBeNull();
    });
  });

  describe('every build (no sign-in flag, SYNC-001 / SYNC-007)', () => {
    it.each(GATED)('SYNC-009 / AC 46 / AC 26 signed out, %s keeps its URL and shows the signed-out line, no panel heading, and Sign in', async (url) => {
      setup();
      const { el } = await open(url);
      expect(TestBed.inject(Router).url).toBe(url);
      const panel = el.querySelector('app-sign-in-panel')!;
      // RJ decision 15, verbatim, no closing full stop
      expect(GATE_TEXT.signedOut).toBe('Sign in to track your collection and decks.'); // H-1420 S4
      expect(panel.querySelectorAll('p')).toHaveLength(1); // the only line
      expect(text(panel.querySelector('p'))).toBe(GATE_TEXT.signedOut);
      expect(panel.querySelector('p')!.getAttribute('role')).toBeNull();
      expect(panel.querySelector('h1, h2, h3, [role="heading"]')).toBeNull();
      const section = panel.querySelector('section')!;
      expect(section.hasAttribute('aria-label')).toBe(false);
      expect(section.hasAttribute('aria-labelledby')).toBe(false);
      expect(section.getAttribute('role')).toBeNull();
      // SPEC-013 AC 32 / TEST-080 (H-1183): production config has testDataEnabled false, so Sign in only, no Load test data.
      expect(buttons(el)).toEqual(['Sign in']);
      expect(content(el)).toBeNull();
      expect(adapterLoads).toBe(0); // no firebase chunk (SYNC-002)
    });

    it.each(GATED)('SYNC-086 / AC 27 / AC 57 a lost session on %s shows the one neutral lost-session line, no heading', async (url) => {
      setup({ ...SYNCED, sessionLostUid: 'uA' });
      const { el } = await open(url);
      const panel = el.querySelector('app-sign-in-panel')!;
      expect(GATE_TEXT.sessionLost).toBe('Signed out. Sign in again.'); // H-1420 S5
      expect(text(panel.querySelector('p'))).toBe(GATE_TEXT.sessionLost);
      expect(text(el)).not.toContain(GATE_TEXT.signedOut);
      expect(panel.querySelector('h2')).toBeNull();
      expect(buttons(el)).toEqual(['Sign in']);
      expect(content(el)).toBeNull();
    });

    it.each(GATED)('H-114 the %s panel is built from app-empty-state: deck mark and the action row', async (url) => {
      setup();
      const { el } = await open(url);
      const empty = el.querySelector('app-sign-in-panel app-empty-state')!;
      expect(empty).not.toBeNull();
      expect(empty.querySelector('app-deck-mark')).not.toBeNull();
      expect(text(empty.querySelector('.actions button'))).toBe('Sign in');
      expect(el.querySelector('app-sign-in-panel .gate')).toBeNull();
    });

    it.each(GATED_HEADERS)(
      'SYNC-009 / AC 46 signed out, %s keeps its page header "%s" above the sign-in panel',
      async (url, title) => {
        setup();
        const { el } = await open(url);
        const header = el.querySelector('header.page-header');
        const panel = el.querySelector('app-sign-in-panel');
        expect(text(header?.querySelector('h1'))).toBe(title);
        if (url.startsWith('/decks')) {
          // H-1422 D1 / E1: the Decks pages have no lede; Deck detail's back link is the signed-in one (finding 11),
          // phone width only (SHELL-C7: the breadcrumb links to Decks from 40rem; the e2e checks the widths).
          expect(header?.querySelector('.page-lede')).toBeNull();
          if (url !== '/decks') expect(header?.querySelector('app-back-link.phone-only a[href="/decks"]')).not.toBeNull();
        } else if (url === '/collection') {
          // H-1421 C1: the Collection header has no lede ("Every card you own." was removed).
          expect(header?.querySelector('.page-lede')).toBeNull();
        } else expect(text(header?.querySelector('.page-lede'))).not.toBe('');
        expect(panel).not.toBeNull();
        expect(header!.compareDocumentPosition(panel!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(header!.contains(panel)).toBe(false);
      },
    );

    it('SYNC-009 / AC 46 / AC 48 legacy local data is never shown while signed out', async () => {
      storeLegacyData();
      setup();
      for (const url of ['/collection', '/decks']) {
        const { el } = await open(url);
        expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
        expect(text(el)).not.toMatch(/hextech|Legacy Deck/i);
      }
      expect(TestBed.inject(SignInGate).state()).toBe('signed-out');
    });

    it('SYNC-086 / AC 27 a stored lost session shows the panel from the first frame and turns deck controls off', async () => {
      setup({ ...SYNCED, sessionLostUid: 'uA' });
      const { el } = await open('/collection');
      expect(text(el.querySelector('app-sign-in-panel p'))).toBe('Signed out. Sign in again.');
      expect(TestBed.inject(SignInGate).deckControls()).toBe(false); // AC 27: no Add to your decks
    });

    it('SYNC-009 / AC 47 a synced log opens the gate at the first frame (also offline: no Firebase needed)', async () => {
      setup(SYNCED);
      for (const url of ['/collection', '/decks']) {
        const { el } = await open(url);
        expect(el.querySelector('app-sign-in-panel')).toBeNull();
      }
      expect(adapterLoads).toBe(0);
      expect(TestBed.inject(SignInGate).deckControls()).toBe(true);
    });

    it.each(GATED)('SYNC-048 / AC 47 / AC 57 / H-115 first sync running on %s: status line, no heading, decorative bar, no aria-busy', async (url) => {
      setup({ ...emptySyncLog(), sessionExpected: true });
      const { el } = await open(url);
      const panel = el.querySelector('app-sign-in-panel')!;
      const line = panel.querySelector('p')!;
      expect(text(line)).toBe('Loading your account…'); // H-1420 S5
      expect(line.getAttribute('role')).toBe('status');
      expect(panel.querySelector('h2')).toBeNull();
      expect(panel.querySelector('[aria-busy]')).toBeNull();
      const bar = panel.querySelector('app-empty-state .actions .progress')!;
      expect(bar).not.toBeNull();
      expect(bar.getAttribute('aria-hidden')).toBe('true');
      expect(bar.getAttribute('role')).toBeNull();
      expect(panel.querySelector('app-deck-mark')).not.toBeNull();
      expect(buttons(el)).toEqual([]);
      expect(content(el)).toBeNull();
      expect(TestBed.inject(SignInGate).deckControls()).toBe(false);
    });

    it('SYNC-048 / AC 25 / AC 47 / AC 57 a failed first sync shows the failure line (alert, no heading) and Try again, which reruns the flow', async () => {
      setup({ ...emptySyncLog(), sessionExpected: true });
      const gate = TestBed.inject(SignInGate);
      let retries = 0;
      gate.connect({ signIn: () => undefined, retry: () => retries++ });
      gate.set('first-sync-failed');
      const { el, harness } = await open('/decks');
      const line = el.querySelector('app-sign-in-panel p')!;
      expect(text(line)).toBe("Couldn't load your account. Try again."); // H-1420 S5
      expect(line.getAttribute('role')).toBe('alert');
      expect(el.querySelector('app-sign-in-panel h2')).toBeNull();
      expect(el.querySelector('app-sign-in-panel app-deck-mark')).not.toBeNull();
      expect(el.querySelector('app-sign-in-panel .progress')).toBeNull();
      expect(buttons(el)).toEqual(['Try again']);
      el.querySelector('button')!.click();
      expect(retries).toBe(1);
      gate.set('open'); // the flow completed: content without a reload
      await harness.fixture.whenStable();
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      await vi.waitFor(async () => {
        await harness.fixture.whenStable();
        expect(content(el)).not.toBeNull(); // Decks reads its decks once the gate opens
      });
    });

    it('H-115 / Brief H-144 focus: Try again → running focuses the panel (not body); a second failure focuses Try again', async () => {
      setup({ ...emptySyncLog(), sessionExpected: true });
      const gate = TestBed.inject(SignInGate);
      gate.connect({ signIn: () => undefined, retry: () => gate.set('first-sync') });
      gate.set('first-sync-failed');
      const { el, harness } = await open('/decks');
      const retry = el.querySelector('app-sign-in-panel button') as HTMLButtonElement;
      retry.focus();
      retry.click();
      await harness.fixture.whenStable();
      const section = el.querySelector('app-sign-in-panel section')!;
      expect(text(section.querySelector('p'))).toBe(GATE_TEXT.firstSync);
      expect(section.getAttribute('tabindex')).toBe('-1');
      expect(document.activeElement).toBe(section);
      gate.set('first-sync-failed');
      await harness.fixture.whenStable();
      expect(document.activeElement).toBe(el.querySelector('app-sign-in-panel button'));
      expect(text(document.activeElement)).toBe('Try again');
    });

    it('H-115 / Brief H-144 focus: after Try again fails once, an automatic rerun (running → failed) does not move focus', async () => {
      setup({ ...emptySyncLog(), sessionExpected: true });
      const gate = TestBed.inject(SignInGate);
      gate.connect({ signIn: () => undefined, retry: () => gate.set('first-sync') });
      gate.set('first-sync-failed');
      const { el, harness } = await open('/decks');
      (el.querySelector('app-sign-in-panel button') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      gate.set('first-sync-failed'); // the user's retry failed: focus on Try again (previous test)
      await harness.fixture.whenStable();
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      try {
        outside.focus();
        gate.set('first-sync'); // SyncService reruns on its own (online / visible), no Try again
        await harness.fixture.whenStable();
        expect(document.activeElement).toBe(outside);
        gate.set('first-sync-failed');
        await harness.fixture.whenStable();
        expect(document.activeElement).toBe(outside);
      } finally {
        outside.remove();
      }
    });

    it('SYNC-003 the panel Sign in opens the Sign in dialog with the v0.8 text and loads no Firebase', async () => {
      setup();
      TestBed.inject(SyncService); // registers the gate actions, as the header's account menu does
      const { el, harness } = await open('/decks');
      el.querySelector('button')!.click();
      await harness.fixture.whenStable();
      const dialog = document.querySelector('mat-dialog-container')!;
      // v0.37 (SYNC-177 (a)): with `password` enabled (the default) the intro drops the email-link "New here?" sentence.
      expect(text(dialog)).toContain(PASSWORD_TEXT.intro);
      expect(text(dialog)).not.toContain(SIGN_IN_INTRO);
      // SYNC-003 v0.14 (H-178 decision 7): the last sentence tells a new user this also creates the account.
      expect(SIGN_IN_INTRO).toBe("We'll email you a sign-in link. New here? That creates your account."); // H-1420 S6
      expect(adapterLoads).toBe(0);
      // Close before teardown: since H-125 the dialog restores focus to the panel's Sign in, and doing that
      // after the test's injector is gone would start a ripple on a destroyed injector (NG0205).
      Array.from(dialog.querySelectorAll('button')).find((b) => text(b) === 'Close')!.click();
      await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
      expect(document.activeElement).toBe(el.querySelector('app-sign-in-panel button'));
    });

    it('SYNC-159 (c) / AC 80 /decks?import=1 keeps its URL while closed (sign-in panel, no dialog) and opens Import deck once the gate opens, then drops the parameter', async () => {
      setup();
      const { harness, el } = await open('/decks?import=1');
      expect(TestBed.inject(Router).url).toBe('/decks?import=1');
      expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
      expect(document.querySelector('mat-dialog-container')).toBeNull();
      TestBed.inject(SignInGate).set('open');
      await vi.waitFor(async () => {
        await harness.fixture.whenStable();
        expect(text(document.querySelector('mat-dialog-container'))).toContain('Import deck');
      });
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/decks'));
      expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    });

    it('SYNC-159 (c) / AC 80 /collection?add=1 signed out: the page header and the sign-in panel, no dialog, the parameter kept', async () => {
      setup();
      const { el } = await open('/collection?add=1');
      expect(TestBed.inject(Router).url).toBe('/collection?add=1');
      expect(text(el.querySelector('h1'))).toBe('Collection');
      expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
      expect(document.querySelector('mat-dialog-container')).toBeNull();
    });

    it('SYNC-009 / AC 46 Tournaments is public, and its deck controls are off while the gate is not open', async () => {
      setup();
      const { el } = await open('/tournaments');
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      expect(text(el.querySelector('h1'))).toBe('Tournaments');
      expect(text(el)).not.toMatch(/Add to your decks|In your decks|Add another copy/);
      const gate = TestBed.inject(SignInGate);
      for (const state of ['signed-out', 'session-lost', 'first-sync', 'first-sync-failed'] as const) {
        gate.set(state);
        expect(gate.deckControls()).toBe(false);
      }
      gate.set('open');
      expect(gate.deckControls()).toBe(true);
    });

    it('AC 31 / SPEC-007 COLL-074 withdrawn: Collection offers no delete-all-local action, signed in (desktop: no More menu)', async () => {
      storeLegacyData(); // a filled collection
      setup(SYNCED);
      const { harness, el } = await open('/collection');
      await pageSettled(harness, el);
      expect(text(el)).not.toMatch(/Delete all local|local collection data/i);
      // Desktop: Export CSV sits in the header; the More menu exists only on phones, for Export CSV alone.
      expect(el.querySelector('button[aria-label="More"]')).toBeNull();
      expect('offerDeleteLocalData' in TestBed.inject(SignInGate)).toBe(false);
      // No browser-only delete in the stores either: sign-out and account deletion are the only clears (SYNC-142).
      expect(Object.keys(TestBed.inject(AppStores).stores).sort()).toEqual(
        ['collection', 'decks', 'folders', 'foldersUnreadable', 'holdsTestCards', 'locks', 'log', 'printingCodes', 'queue', 'raw', 'relabel', 'sharing', 'tags', 'viewState', 'wishlist'],
      );
    });

    it('SYNC-009 / AC 46 / SYNC-150 / AC 71 the header tabs and Sign in stay visible while signed out; no Import button or tab', async () => {
      setup();
      TestBed.configureTestingModule({ imports: [App] });
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const hrefs = (selector: string) =>
        Array.from(el.querySelectorAll(selector)).map((a) => a.getAttribute('href'));
      expect(hrefs('.site-nav a')).toEqual(['/decks', '/collection', '/wishlist', '/friends']);
      // The phone tab bar has the same four, signed out too (SYNC-191 (a, g); no Import tab), then the account (SYNC-150 g).
      expect(hrefs('.tab-bar a')).toEqual(['/decks', '/collection', '/wishlist', '/friends']);
      expect(el.querySelector('header .import-action')).toBeNull();
      await vi.waitFor(() => {
        fixture.detectChanges();
        // v0.17.0: the theme toggle (icon only, named "Dark theme", SYNC-158), then Sign in. Redesign B round 4
        // (RJ 2026-12-04): from 40rem both sit at the foot of the sidebar; the phone header keeps only the toggle.
        expect(buttons(el.querySelector('header')!)).toEqual(['']);
        expect(el.querySelector('header button')!.getAttribute('aria-label')).toBe('Dark theme');
        expect(el.querySelector('.sidebar-footer app-theme-toggle button')!.getAttribute('aria-label')).toBe('Dark theme');
        expect(buttons(el.querySelector('.sidebar-account')!)).toEqual(['Sign in']);
        expect(buttons(el.querySelector('.tab-bar')!)).toEqual(['Sign in']);
      });
    });

    it('AC 45 / SYNC-001 a fresh browser with no session can import nothing: panels, no Tournaments Add, nothing stored', async () => {
      setup();
      for (const url of [...GATED, '/decks?import=1', '/collection?add=1']) {
        const { el } = await open(url);
        expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
        expect(el.querySelector('app-page-fab')).toBeNull();
        expect(document.querySelector('mat-dialog-container')).toBeNull(); // no import dialog opens
      }
      const { el } = await open('/tournaments');
      expect(text(el)).not.toMatch(/Add to your decks|In your decks|Add another copy/);
      expect(TestBed.inject(SignInGate).deckControls()).toBe(false);
      // Nothing was written to a local store and no sync log was created.
      expect(Object.keys({ ...localStorage }).filter((k) => k.startsWith('rift.'))).toEqual([]);
      expect(adapterLoads).toBe(0);
    });

    it('SPEC-012 LOG-001 / LOG-003 / AC 1 signed out with empty storage, /changelog shows its page, no panel, no Firebase, no storage key', async () => {
      setup();
      const cookies = document.cookie;
      const session = Object.keys({ ...sessionStorage });
      const { el } = await open('/changelog');
      expect(TestBed.inject(Router).url).toBe('/changelog');
      expect(text(el.querySelector('h1'))).toBe("What's new");
      expect(el.querySelector('ol.entries')).not.toBeNull();
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      expect(adapterLoads).toBe(0);
      expect(Object.keys({ ...localStorage })).toEqual([]);
      expect(Object.keys({ ...sessionStorage })).toEqual(session);
      expect(document.cookie).toBe(cookies);
    });

    it('SYNC-104 (a, h) / AC 65 / AC 70 signed out with empty storage, /privacy shows the notice, no panel, no Firebase, no storage key, no cookie', async () => {
      setup();
      const cookies = document.cookie;
      const session = Object.keys({ ...sessionStorage });
      const { el } = await open('/privacy');
      expect(TestBed.inject(Router).url).toBe('/privacy');
      expect(text(el.querySelector('h1'))).toBe('Privacy notice');
      expect(text(el)).toContain('Effective');
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      expect(adapterLoads).toBe(0);
      expect(Object.keys({ ...localStorage })).toEqual([]);
      expect(Object.keys({ ...sessionStorage })).toEqual(session);
      expect(document.cookie).toBe(cookies);
    });

    it('SYNC-104 (a) / AC 65 signed in and synced, or offline, /privacy shows the same text', async () => {
      setup(SYNCED);
      const { el } = await open('/privacy');
      const signedOut = text(el.querySelector('app-privacy-page'));
      expect(text(el.querySelector('h1'))).toBe('Privacy notice');
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
      const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      try {
        window.dispatchEvent(new Event('offline'));
        await open('/');
        const { el: offline } = await open('/privacy');
        expect(text(offline.querySelector('app-privacy-page'))).toBe(signedOut);
      } finally {
        onLine.mockRestore();
      }
    });

    it('SPEC-012 LOG-001 / AC 1 signed in and synced, /changelog shows the same page', async () => {
      setup(SYNCED);
      const { el } = await open('/changelog');
      expect(text(el.querySelector('h1'))).toBe("What's new");
      expect(el.querySelector('app-sign-in-panel')).toBeNull();
    });

    it('AC 35 / SYNC-007 / SYNC-002 the app shell shows Sign in to a signed-out visitor and loads no Firebase', async () => {
      setup();
      TestBed.configureTestingModule({ imports: [App] });
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(buttons(fixture.nativeElement as HTMLElement)).toContain('Sign in');
      });
      expect(adapterLoads).toBe(0);
    });
  });
});

describe('Gate opens after sign-in without a reload (SPEC-010 SYNC-009, AC 46 / AC 47, real SyncService)', () => {
  afterEach(() => localStorage.clear());

  it('AC 46 / AC 48 / AC 61 / AC 45 signed out → Sign in → first sync completes → Collection shows its content; stale data cleared, not uploaded; 40 imported cards land in the account', async () => {
    localStorage.clear();
    storeLegacyData();
    const db = new FakeFirestore();
    const auth = new FakeAuth();
    const remote = new FakeRemote(db);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
      ],
    });
    const harness = await RouterTestingHarness.create('/collection');
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
    const gate = TestBed.inject(SignInGate);
    const sync = TestBed.inject(SyncService);
    sync.start();
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(gate.state()).toBe('open'));
    await harness.fixture.whenStable();
    expect(el.querySelector('app-sign-in-panel')).toBeNull();
    expect(content(el)).not.toBeNull();
    expect(gate.deckControls()).toBe(true);
    // the first sign-in cleared the legacy data and uploaded nothing
    expect(localStorage.getItem(STORAGE_KEYS.collection)).toBeNull();
    expect([...db.docs.keys()]).toEqual(['users/uA']);

    // AC 45: signed in, an import of 40 cards is saved in the cache and in the account (one state/collection write).
    db.resetCounts();
    const cards: Record<string, { quantity: number; byPrinting: Record<string, number> }> = {};
    for (let i = 0; i < 40; i++) cards[`card ${i}`] = { quantity: 1, byPrinting: {} };
    const stores = TestBed.inject(AppStores).stores;
    await stores.collection.save({ schemaVersion: 1, updatedAt: new Date().toISOString(), catalogVersion: 'x', cards });
    await sync.syncNow();
    await vi.waitFor(() => expect(sync.pendingCount()).toBe(0));
    expect(Object.keys((await stores.collection.load())!.cards)).toHaveLength(40);
    expect(db.writeLog).toEqual([['users/uA/state/collection', 'set']]);
  });
  it('H-679 TEST-064 (c) / AC 23 guest test data loaded → Sign in: discarded before the first sync, nothing of it uploaded', async () => {
    localStorage.clear();
    const db = new FakeFirestore();
    const auth = new FakeAuth();
    const remote = new FakeRemote(db);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
      ],
    });
    const harness = await RouterTestingHarness.create('/collection');
    await harness.fixture.whenStable();
    const app = TestBed.inject(AppStores);
    const gate = TestBed.inject(SignInGate);
    const sync = TestBed.inject(SyncService);
    sync.start();
    expect(await TestBed.inject(GuestTestData).load('small')).toBe('ok');
    expect(app.guest()).toBe(true);
    expect(gate.content()).toBe(true);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('rift.'))).toEqual([]);
    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(gate.state()).toBe('open'));
    expect(app.guest()).toBe(false);
    expect(await app.stores.collection.load()).toBeNull();
    expect(await app.stores.decks.list()).toEqual([]);
    expect([...db.docs.keys()]).toEqual(['users/uA']);
  });
  it('H-681 a guest deletes a guest deck, signs in inside the 10 s Undo window: the Undo notice is gone and Undo writes nothing to the account or Firestore', async () => {
    localStorage.clear();
    const db = new FakeFirestore();
    const auth = new FakeAuth();
    const remote = new FakeRemote(db);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote }) },
      ],
    });
    const harness = await RouterTestingHarness.create('/decks');
    const app = TestBed.inject(AppStores);
    const gate = TestBed.inject(SignInGate);
    const sync = TestBed.inject(SyncService);
    sync.start();
    expect(await TestBed.inject(GuestTestData).load('small')).toBe('ok');
    const deckId = (await app.stores.decks.list())[0].id;
    // Hold the Deck deleted notice's ref, so its Undo can be fired after the sign-in whatever notice replaced it.
    const snackBar = TestBed.inject(MatSnackBar);
    const realOpen = snackBar.open.bind(snackBar);
    const action = new Subject<void>();
    const dismiss = vi.fn();
    vi.spyOn(snackBar, 'open').mockImplementation((message, act, config) => {
      const ref = realOpen(message, act, config);
      if (message !== 'Deck deleted.') return ref;
      ref.afterDismissed().subscribe(dismiss);
      return Object.assign(Object.create(ref), { onAction: () => action.asObservable() }) as typeof ref;
    });
    await harness.navigateByUrl(`/decks/${deckId}`);
    const el = harness.routeNativeElement as HTMLElement;
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(el.querySelector('h1.deck-name')).not.toBeNull();
    });
    // More → Delete → confirm.
    el.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await harness.fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((b) => text(b) === 'Delete')!.click();
    await harness.fixture.whenStable();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).not.toBeNull());
    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((b) => text(b) === 'Delete')!.click();
    await vi.waitFor(() => expect(text(document.querySelector('mat-snack-bar-container button'))).toBe('Undo'));
    const undo = document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!;

    await sync.signInWithGoogle();
    await vi.waitFor(() => expect(gate.state()).toBe('open'));
    // The Undo notice is gone (a later notice, e.g. You're signed in., may show in its place).
    await vi.waitFor(() => {
      expect(text(document.querySelector('mat-snack-bar-container'))).not.toContain('Deck deleted.');
      expect(Array.from(document.querySelectorAll('mat-snack-bar-container button')).map(text)).not.toContain('Undo');
    });
    expect(dismiss).toHaveBeenCalled();
    undo.click(); // a press that still reaches the old button does nothing
    action.next(); // nor does the notice's Undo action itself, fired after the sign-in
    await harness.fixture.whenStable();
    await new Promise((r) => setTimeout(r, 50));
    expect(app.guest()).toBe(false);
    expect(await app.account.decks.list()).toEqual([]);
    expect(await app.account.decks.get(deckId)).toBeNull();
    expect(Object.keys(localStorage).filter((k) => k.startsWith('rift.deck.'))).toEqual([]);
    await sync.syncNow();
    expect([...db.docs.keys()]).toEqual(['users/uA']);
  });

});
