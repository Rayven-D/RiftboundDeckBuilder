import { MatSnackBar } from '@angular/material/snack-bar';
/**
 * Deck detail `/decks/:id` end to end over real tracked stores and a fixed catalog (SPEC-005 OWN-010, OWN-011,
 * OWN-050…053, OWN-110…119; ACs 7, 8, 17, 27…31, 33; SPEC-006 DECK-081…085, ACs 27…29; SPEC-008 SHARE-025, AC 22).
 */
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { Location } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { lock, makeDeck, makeInput } from '../../core/decks/engine-fixtures';
import type { CollectionCatalogView, NameLock, TournamentDeckSource, UserDeck } from '../../core/decks';
import type { LegalityData } from '../../core/legality/types';
import { FORMAT_CATALOG, FORMAT_DATA, FORMAT_DECK, deckOf, formatInput } from '../../shared/deck-detail/format-fixtures';
import { CollectionImport } from '../../core/import/collection-import';
import type { OwnDeckOutcome } from '../../shared/import/own-deck';
import { NEW_DECK_ID } from '../../core/import/deck-import';
import { AppStores } from '../../core/storage/app-stores';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { DETAIL_ALL_OWNED, DETAIL_CATALOG, DETAIL_DECK_ID, DETAIL_OWNED, detailDeck } from '../../shared/deck-detail/detail-fixtures';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, ionDeck, ionEntry, ionFolders, lockedDecks } from '../../shared/deck-detail/copies-fixtures';
import type { StoredCollection } from '../../shared/storage/records';
import { DECK_CARD_DIALOG_KIND } from '../../shared/deck-detail/deck-card-dialog';
import { trackRouteTransition } from '../../shared/route-transition';
import { DECK_VIEW_KEY } from '../../shared/deck-detail/detail-view';
import { DESC_COUNT_FROM } from '../../shared/deck-detail/deck-dialogs';
import { initialHistory, keptVersions, withNewVersion } from '../../shared/deck-history/deck-history';
import { cssRules, targets } from '../../shared/testing/css-rules';
import { DEVICE_STORAGE, RAW_DECK_RECORD } from './deck-detail';
import { COPIES_UNREADABLE } from '../../core/copies/copies.service';
import { Wishlist } from '../../core/wishlist/wishlist.service';
import { statsFixtureCatalog, statsFixtureDeck } from '../../core/decks/deck-stats-fixtures';

type Width = 'desktop' | 'tablet' | 'phone';
interface Setup {
  decks?: UserDeck[];
  owned?: Record<string, number> | null;
  locks?: string[];
  /** H-665: individual name locks, added to the deck locks. */
  nameLocks?: NameLock[];
  width?: Width;
  corruptCollection?: boolean;
  catalogError?: boolean;
  device?: Record<string, string>;
  raw?: Record<string, string>;
  /** H-720: the catalog the page loads (default DETAIL_CATALOG). */
  catalog?: CollectionCatalogView;
  /** H-720: SPEC-002 data (ban list and formats); default: not loaded. */
  legality?: LegalityData;
}

const TOURNAMENT: TournamentDeckSource = {
  kind: 'tournament',
  eventId: 'rc-eu',
  eventName: 'Riftbound Regional Championship: Europe',
  eventStartDate: '2026-11-06',
  eventEndDate: '2026-11-08',
  region: 'eu',
  decklistId: 'd1',
  publishedRank: 1,
  placingLabel: '1st',
  pilot: 'ASC Evansrhim',
  sourceUrl: 'https://example.test/decklist/1',
  addedAt: '2026-11-24T10:00:00.000Z',
};

let backend: MemoryBackend;
let stores: BrowserStores;
let device: Record<string, string>;
let clipboard: string[];

function breakpoints(width: Width) {
  // desktop ≥ 64rem: only the min-width query matches; tablet: none; phone: the max-width query.
  const matches = (q: string) => (width === 'desktop' ? q.includes('min-width') : width === 'phone' ? q.includes('max-width') : false);
  return { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches };
}

async function setup(url: string, s: Setup = {}) {
  backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  for (const d of s.decks ?? [detailDeck()]) await stores.raw.decks.put(d);
  const catalog = s.catalog ?? DETAIL_CATALOG;
  if (s.owned !== null) await stores.raw.collection.save(makeInput(catalog, { owned: s.owned ?? DETAIL_OWNED }).collection);
  if (s.locks || s.nameLocks)
    await stores.raw.locks.putRaw({ schemaVersion: 2, updatedAt: '', locks: [...(s.locks ?? []).flatMap((id) => lock(id)), ...(s.nameLocks ?? [])] });
  if (s.corruptCollection) backend.set(STORAGE_KEYS.collection, '{not json');
  for (const [k, v] of Object.entries(s.raw ?? {})) backend.set(k, v);
  device = { ...(s.device ?? {}) };
  clipboard = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (t: string) => void clipboard.push(t) },
  });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(), // H-679
    loadCatalog: async (): Promise<CatalogResult> => (s.catalogError ? { status: 'error' } : { status: 'ok', catalog }),
    // H-1104: the import commit's own read.
    loadSnapshotCatalog: (async () => (s.catalogError ? { status: 'error' } : { status: 'ok', catalog })) as unknown as CardData['loadSnapshotCatalog'],
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    loadBans: async () => s.legality?.bans ?? null,
    loadLegalityData: async () => s.legality ?? null,
  };
  let n = 0;
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideOpenGate(),
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: BreakpointObserver, useValue: breakpoints(s.width ?? 'desktop') },
      { provide: DEVICE_STORAGE, useValue: { getItem: (k: string) => device[k] ?? null, setItem: (k: string, v: string) => (device[k] = v) } },
      { provide: RAW_DECK_RECORD, useValue: (id: string) => backend.get(`${STORAGE_KEYS.deckPrefix}${id}`) },
      { provide: NEW_DECK_ID, useValue: () => `0b7c0000-0000-4000-8000-0000000000b${++n}` },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return harness;
}

async function settle(harness: RouterTestingHarness, rounds = 6): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const URL_ = `/decks/${DETAIL_DECK_ID}`;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const q = (h: RouterTestingHarness, sel: string) => root(h).querySelector<HTMLElement>(sel);
const qa = (h: RouterTestingHarness, sel: string) => Array.from(root(h).querySelectorAll<HTMLElement>(sel));
const tile = (h: RouterTestingHarness, id: string) => q(h, `[data-card="${id}"]`)!;
const snack = () => text(document.querySelector('mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')) || null;
const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
const dialogEl = () => document.querySelector('mat-dialog-container');
const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]'));
const menuItem = (label: string) => menuItems().find((b) => text(b) === label)!;

/** H-669: on desktop the Copy missing list split button is on the Missing tab's heading row. */
async function openMissing(h: RouterTestingHarness): Promise<void> {
  q(h, '#deck-tab-missing')!.click();
  await settle(h);
}

async function openMore(h: RouterTestingHarness): Promise<void> {
  q(h, 'button[aria-label="More actions"]')!.click();
  await settle(h);
}

describe('Deck detail (H-254)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  describe('header (OWN-010, OWN-101)', () => {
    it('OWN-010 / SPEC-005 AC 28: back link, name, description, source line, legality with Rule check, summary, Copy missing list, Edit cards (H-711, OWN-122) and More', async () => {
      const deck = { ...detailDeck(), notes: 'Budget list, swap the sideboard later.' };
      const h = await setup(URL_, { decks: [deck] });
      expect(q(h, 'app-back-link a.back-link')!.getAttribute('href')).toBe('/decks');
      expect(text(q(h, 'h1'))).toBe('Kennen Tempo');
      expect(text(q(h, '.description-text'))).toBe('Budget list, swap the sideboard later.');
      expect(text(q(h, '.source'))).toBe('Imported');
      expect(text(q(h, '.legality'))).toBe('Not fully checked');
      expect(text(q(h, '.meta-line button'))).toBe('Rule check');
      expect(text(q(h, '.cards'))).toBe('2 of 8 cards fully available');
      // H-669: Copy missing list is in the Missing panel now, not in the header.
      expect(q(h, 'header.deck-header .copy-main, header.deck-header .split-main')).toBeNull();
      await openMissing(h);
      expect(text(q(h, '.tabpanel .missing-head .copy-main'))).toBe('Copy missing list');
      await openMore(h);
      expect(menuItems().map(text)).toEqual(['Copy deck list', 'Download .txt', 'Duplicate', 'Rename', 'Hide from friends', 'Version history', 'Delete']);
      // DECK-080 active again (v0.19); OWN-156 (H-788): Edit cards is on the ownership row.
      expect(text(q(h, '.ownership-row button.edit-cards'))).toBe('Edit cards');
      expect(document.title).toBe('Kennen Tempo | Rift Builder');
    });

    it('OWN-010 (f) / OWN-101 (d) / AC 33, H-1422 DECK-C3: "12 of 23 copies available" with no percentage chip; the meter shows the share', async () => {
      const h = await setup(URL_);
      const copies = q(h, '.copies')!;
      expect(text(copies)).toBe('12 of 23 copies available');
      expect(copies.querySelector('app-meta-chip')).toBeNull();
      expect(text(copies)).not.toMatch(/%|percent/);
      expect(q(h, '.meter-fill')).not.toBeNull();
      expect(text(q(h, '.cards'))).not.toMatch(/%|percent/);
    });

    it('OWN-010 (c) / AC 28: an empty description shows nothing (no placeholder)', async () => {
      const h = await setup(URL_);
      expect(q(h, '.description')).toBeNull();
    });

    it('OWN-010 (d) / OWN-104: a tournament deck shows the source line, the player and a plain Source link', async () => {
      const h = await setup(URL_, { decks: [{ ...detailDeck(), source: TOURNAMENT }] });
      // OWN-003 / OWN-156 (b): separate items, no "·". H-1422 E2: the source title only, no dates line.
      expect(text(q(h, '.source'))).toBe('1st, Riftbound Regional Championship: Europe');
      expect(q(h, '.source .source-dates')).toBeNull();
      expect(text(q(h, '.meta-line .pilot'))).toBe('ASC Evansrhim');
      expect(text(q(h, '.meta-line'))).not.toContain('·');
      expect(q(h, '.meta-line .sep')).toBeNull();
      const link = q(h, '.source-link')!;
      expect(link.getAttribute('href')).toBe('https://example.test/decklist/1');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer nofollow');
    });

    it('OWN-010 (f) / AC 33: a locked complete deck reads "23 of 23 copies locked in" with the "100%" chip', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies locked in');
      expect(text(q(h, '#zone-runes'))).toBe('Runes, 12 cards, 12 locked in');
    });

    it('OWN-101 (c) / AC 33: an empty deck reads "No cards to count" with no " · " and no percentage', async () => {
      const h = await setup(URL_, { decks: [makeDeck(DETAIL_DECK_ID, 'Empty', {})] });
      expect(text(q(h, '.copies'))).toBe('No cards to count');
      expect(q(h, '.cards')).toBeNull();
      expect(qa(h, '.empty-zone').map(text)).toEqual(Array(6).fill('Empty')); // H-1422 E8b
      expect(text(q(h, '.tabpanel'))).not.toContain('This deck has no cards.');
    });

    it('OWN-062 / OWN-101 (c) / AC 33: ownership unavailable → banner, no percentage, tiles full colour without labels', async () => {
      const h = await setup(URL_, { corruptCollection: true });
      expect(text(q(h, '.banner[role="alert"]'))).toBe('Collection unreadable.'); // H-1422 E7
      expect(text(q(h, '.copies'))).toBe('Ownership unavailable');
      // No completion percentage anywhere (the Deck stats' domain percentages, H-730, are not ownership figures).
      const page = root(h).cloneNode(true) as HTMLElement;
      page.querySelector('app-deck-stats-compact')?.remove();
      expect(page.textContent).not.toMatch(/%/);
      expect(qa(h, 'app-ownership-chip')).toHaveLength(0);
      expect(text(q(h, '#zone-main'))).toBe('Main Deck, 6 cards');
      expect(q(h, '.split-main')).toBeNull(); // OWN-116: Copy missing list hidden
    });

    it('OWN-063: card data not loaded → banner with Try again; stored names shown', async () => {
      const h = await setup(URL_, { catalogError: true });
      expect(text(q(h, '.banner[role="alert"] p'))).toBe('Card data not loaded');
      expect(q(h, '.copies')!.textContent).not.toMatch(/%/);
    });

    it('OWN-015: ban data not loaded → one page notice; no ban label on the tiles; "Ban status unknown" in the Card tab', async () => {
      const h = await setup(URL_);
      expect(text(q(h, '.notice span'))).toBe('Ban list unavailable.'); // H-1422 D6
      expect(q(h, '.grid app-status-label')).toBeNull();
      expect(text(q(h, '.tabpanel app-status-label'))).toBe('Ban status unknown');
    });

    it('AC 33 / OWN-119 (d): an import in another tab raises A to 23 → "23 of 23 copies available" with the "100%" chip without reload', async () => {
      const h = await setup(URL_);
      await stores.raw.collection.save(makeInput(DETAIL_CATALOG, { owned: DETAIL_ALL_OWNED }).collection);
      dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.collection }));
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies available');
    });
  });

  describe('sections, panel and views (OWN-011, OWN-110…115)', () => {
    it('OWN-011 / AC 8 / AC 17: six sections in Riot order with their counts', async () => {
      const h = await setup(URL_);
      expect(qa(h, '.zone-title').map(text)).toEqual([
        'Legend, 1 card, 1 available',
        'Chosen Champion, 1 card, 0 available',
        'Main Deck, 6 cards, 4 available',
        'Battlefields, 1 card, 0 available',
        'Runes, 12 cards, 6 available',
        'Sideboard, 2 cards, 1 available',
      ]);
      expect(text(q(h, '[data-card="runes:chaos rune"]'))).toContain('6 of 9 available');
      expect(tile(h, 'runes:chaos rune').getAttribute('aria-label')).toBe('Chaos Rune, Runes, 6 of 9 available, ban status unknown');
    });

    it('OWN-110: a section bar with six in-page links; the first is the current location', async () => {
      const h = await setup(URL_);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const links = qa(h, '.section-nav a');
      expect(q(h, 'nav.section-nav')!.getAttribute('aria-label')).toBe('Deck sections');
      expect(links.map(text)).toEqual(['Legend', 'Champion', 'Main 6', 'Battlefields 1', 'Runes 12', 'Sideboard 2']);
      expect(links[0].getAttribute('aria-current')).toBe('location');
      links[2].click();
      await settle(h);
      expect(links[2].getAttribute('aria-current')).toBe('location');
      expect(document.activeElement?.id).toBe('zone-main');
      scrollTo.mockRestore();
    });

    it('OWN-110 / H-390: a jump scrolls only the page, lands the heading under the bars, and keeps its target current while in flight and after', async () => {
      const h = await setup(URL_);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const linkScroll = vi.fn();
      const links = qa(h, '.section-nav a');
      links.forEach((a) => (a.scrollIntoView = linkScroll));
      const runes = q(h, '#zone-runes')!;
      const rect = (top: number) => ({ top, bottom: top + 30, left: 0, right: 0, width: 0, height: 30, x: 0, y: top, toJSON: () => ({}) });
      vi.spyOn(runes, 'getBoundingClientRect').mockReturnValue(rect(900) as DOMRect);
      vi.spyOn(q(h, '#zone-sideboard')!, 'getBoundingClientRect').mockReturnValue(rect(1500) as DOMRect);
      const current = () => links.filter((a) => a.getAttribute('aria-current') === 'location').map(text);

      links[4].click();
      await settle(h, 2);
      // jsdom: no site header (64 px fallback), the bar measures 0; landing gap 12 → 900 − 64 − 12.
      expect(scrollTo).toHaveBeenCalledWith({ top: 824, behavior: 'auto' });
      expect(current()).toEqual(['Runes 12']);
      expect(document.activeElement).toBe(runes);

      // In flight: scroll events (Legend…Battlefields sit at 0, so Battlefields would be current) leave the target alone,
      // and the page is never scrolled through a nav link.
      dispatchEvent(new Event('scroll'));
      await settle(h, 2);
      expect(current()).toEqual(['Runes 12']);
      expect(linkScroll).not.toHaveBeenCalled();

      // Ended (scrollend): pinned while the page stays where the jump left it.
      dispatchEvent(new Event('scrollend'));
      dispatchEvent(new Event('scroll'));
      await settle(h, 2);
      expect(current()).toEqual(['Runes 12']);

      // The user scrolls on: the normal test takes over (the last heading at or above the landing line).
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });
      dispatchEvent(new Event('scroll'));
      await settle(h, 2);
      expect(current()).toEqual(['Battlefields 1']); // Runes (900) and Sideboard (1500) are below the line
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      scrollTo.mockRestore();
    });

    it('OWN-110 / H-791: a stray scrollend before arrival does not end the jump; scrolling away from the target, or stopping short of it, does', async () => {
      const h = await setup(URL_);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const height = vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(window.innerHeight + 2000);
      const rect = (top: number) => ({ top, bottom: top + 30, left: 0, right: 0, width: 0, height: 30, x: 0, y: top, toJSON: () => ({}) });
      vi.spyOn(q(h, '#zone-sideboard')!, 'getBoundingClientRect').mockImplementation(() => rect(1500 - window.scrollY) as DOMRect);
      const links = qa(h, '.section-nav a');
      const current = () => links.filter((a) => a.getAttribute('aria-current') === 'location').map(text);
      const at = async (y: number, ...events: string[]) => {
        Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
        for (const e of events) dispatchEvent(new Event(e));
        await settle(h, 2);
      };

      // The end of an earlier scroll, then this jump's frames (target 1500 − 64 − 12 = 1424).
      links[5].click();
      await at(0, 'scrollend');
      await at(2, 'scroll');
      await at(700, 'scroll');
      expect(current()).toEqual(['Sideboard 2']);
      // The user scrolls back up while it is in flight: the normal test takes over at once.
      await at(500, 'scroll');
      expect(current()).toEqual(['Runes 12']);

      // Stopped short of the target: back to the normal test after the quiet moment.
      await at(0, 'scroll');
      links[5].click();
      await at(600, 'scroll', 'scrollend');
      expect(current()).toEqual(['Sideboard 2']);
      await new Promise((r) => setTimeout(r, 200));
      await settle(h, 2);
      expect(current()).toEqual(['Runes 12']);

      // Arrived: pinned until the user scrolls.
      links[5].click();
      await at(1424, 'scroll', 'scrollend', 'scroll');
      expect(current()).toEqual(['Sideboard 2']);
      await at(1300, 'scroll');
      expect(current()).toEqual(['Runes 12']);
      await at(0);
      height.mockRestore();
      scrollTo.mockRestore();
    });

    it('OWN-110 (f) / H-1218: the quiet moment is decided in the next frame; a scroll event in that frame keeps the jump, none ends it', async () => {
      const h = await setup(URL_);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const height = vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(window.innerHeight + 2000);
      const rect = (top: number) => ({ top, bottom: top + 30, left: 0, right: 0, width: 0, height: 30, x: 0, y: top, toJSON: () => ({}) });
      vi.spyOn(q(h, '#zone-sideboard')!, 'getBoundingClientRect').mockImplementation(() => rect(1500 - window.scrollY) as DOMRect);
      // Frames run only when the test says so.
      const frames = new Map<number, FrameRequestCallback>();
      let next = 0;
      const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => (frames.set(++next, cb), next));
      const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => void frames.delete(id));
      const runFrame = () => {
        const due = [...frames.values()];
        frames.clear();
        due.forEach((cb) => cb(performance.now()));
      };
      const links = qa(h, '.section-nav a');
      const current = () => links.filter((a) => a.getAttribute('aria-current') === 'location').map(text);
      const at = async (y: number, ...events: string[]) => {
        Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
        for (const e of events) dispatchEvent(new Event(e));
        await settle(h, 2);
      };

      links[5].click();
      await at(300, 'scroll');
      // A long task: 150 ms pass with no scroll event, but the page is still moving; its scroll event comes in the next frame.
      await new Promise((r) => setTimeout(r, 200));
      expect(current()).toEqual(['Sideboard 2']);
      await at(700, 'scroll');
      runFrame();
      await settle(h, 2);
      expect(current()).toEqual(['Sideboard 2']);
      // Arrived (target 1424): pinned.
      await at(1424, 'scroll', 'scrollend');
      runFrame();
      expect(current()).toEqual(['Sideboard 2']);

      // Stopped short for real: 150 ms and the next frame with no scroll event end the jump.
      await at(0, 'scroll');
      links[5].click();
      await at(600, 'scroll');
      await new Promise((r) => setTimeout(r, 200));
      expect(current()).toEqual(['Sideboard 2']);
      runFrame();
      await settle(h, 2);
      expect(current()).toEqual(['Runes 12']);
      await at(0);
      raf.mockRestore();
      caf.mockRestore();
      height.mockRestore();
      scrollTo.mockRestore();
    });

    it('OWN-110: without scrollend the jump ends after a quiet moment', async () => {
      const h = await setup(URL_);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      // H-1714: the quiet moment ends in the frame after its 150 ms (H-1218). On a loaded machine that frame came after this
      // test's 200 ms, so the scroll below landed while the jump was still on; the frame now runs when the test says so.
      const frames = new Map<number, FrameRequestCallback>();
      let next = 0;
      const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => (frames.set(++next, cb), next));
      const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => void frames.delete(id));
      const links = qa(h, '.section-nav a');
      links[1].click();
      await new Promise((r) => setTimeout(r, 200));
      const due = [...frames.values()];
      frames.clear();
      due.forEach((cb) => cb(performance.now()));
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
      dispatchEvent(new Event('scroll'));
      await settle(h, 2);
      expect(links.filter((a) => a.getAttribute('aria-current') === 'location').map(text)).toEqual(['Sideboard 2']);
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      raf.mockRestore();
      caf.mockRestore();
      scrollTo.mockRestore();
    });

    it('OWN-111 / AC 27: on desktop the panel opens on the Card tab with the Legend selected; a press selects another card; Missing shows counts without %', async () => {
      const h = await setup(URL_);
      const panel = q(h, 'aside.panel')!;
      expect(qa(h, '[role="tab"]').map(text)).toEqual(['Card', 'Missing']);
      expect(q(h, '#deck-tab-card')!.getAttribute('aria-selected')).toBe('true');
      expect(text(panel.querySelector('h2'))).toBe('Kennen, Heart of the Tempest');
      expect(tile(h, 'legend:kennen heart of the tempest').getAttribute('aria-current')).toBe('true');
      expect(text(panel)).toContain('This deck');
      expect(text(panel)).not.toMatch(/%|percent/);

      tile(h, 'main:lightning rush').click();
      await settle(h);
      expect(text(panel.querySelector('h2'))).toBe('Lightning Rush');
      expect(tile(h, 'legend:kennen heart of the tempest').getAttribute('aria-current')).toBeNull();
      expect(tile(h, 'main:lightning rush').getAttribute('aria-current')).toBe('true');
      expect(tile(h, 'main:lightning rush').getAttribute('aria-haspopup')).toBeNull();

      q(h, '#deck-tab-missing')!.click();
      await settle(h);
      const missing = text(q(h, '.tabpanel'));
      // H-1422 E5 / Decks finding 5: the counts are in the header only; the Missing tab starts at its list.
      expect(missing).not.toContain('12 of 23 copies available');
      expect(missing).not.toContain('2 of 8 cards fully available');
      expect(missing).toContain('Missing, 11 copies');
      expect(missing).toContain('Copy missing list');
      expect(missing).not.toMatch(/%|percent/);

      tile(h, 'main:fizz trickster').click();
      await settle(h);
      expect(q(h, '#deck-tab-card')!.getAttribute('aria-selected')).toBe('true');
      expect(text(q(h, '.tabpanel h2'))).toBe('Fizz, Trickster');
    });

    it('OWN-111 (c): the tab list moves with the arrow keys', async () => {
      const h = await setup(URL_);
      q(h, '[role="tab"][aria-selected="true"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await settle(h);
      expect(q(h, '#deck-tab-missing')!.getAttribute('aria-selected')).toBe('true');
      q(h, '[role="tab"][aria-selected="true"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      await settle(h);
      expect(q(h, '#deck-tab-card')!.getAttribute('aria-selected')).toBe('true');
    });

    it('OWN-111 (b) / AC 27: with an empty Legend section the Chosen Champion is selected', async () => {
      const h = await setup(URL_, { decks: [{ ...detailDeck(), legend: null }] });
      expect(text(q(h, '.tabpanel h2'))).toBe('Kennen, Storm of Shuriken');
    });

    it('OWN-111 (b): a selected card that leaves the deck (another tab) is replaced by the first card with a polite status', async () => {
      const h = await setup(URL_);
      tile(h, 'main:lightning rush').click();
      await settle(h);
      const deck = detailDeck();
      await stores.raw.decks.put({ ...deck, main: deck.main.filter((c) => c.cardKey !== 'lightning rush') });
      dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}` }));
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(text(q(h, '.tabpanel h2'))).toBe('Kennen, Heart of the Tempest');
      expect(text(q(h, 'p[role="status"].visually-hidden'))).toBe('Card removed.'); // H-1422 E8b
    });

    it('OWN-038: each section grid is one Tab stop with arrow-key roving', async () => {
      const h = await setup(URL_);
      const main = qa(h, '#section-main [data-card]');
      expect(main.map((b) => b.tabIndex)).toEqual([0, -1, -1]);
      main[0].focus();
      main[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await settle(h);
      expect(document.activeElement).toBe(qa(h, '#section-main [data-card]')[1]);
      expect(qa(h, '#section-main [data-card]').map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
    });

    it('OWN-115 / OWN-040 / H-663: the tile face has ×N from 2, the count chip and the deck-total line for a split card; no shared line', async () => {
      const other = detailDeck('0b7c0000-0000-4000-8000-0000000000a2', 'Jinx Aggro');
      const h = await setup(URL_, { decks: [detailDeck(), other] });
      const lr = tile(h, 'main:lightning rush');
      expect(text(lr.querySelector('.badge'))).toBe('×3');
      expect(text(tile(h, 'main:fizz trickster').querySelector('.badge'))).toBe('');
      expect(text(lr.querySelector('app-ownership-chip'))).toBe('1 of 3 available');
      const emp = tile(h, 'sideboard:the empyrean');
      expect(text(emp.querySelector('app-ownership-chip'))).toBe('0 of 1 available');
      expect(text(emp.querySelector('.split'))).toBe('2 of 3 in this deck');
      expect(lr.querySelector('.shared')).toBeNull();
      expect(text(lr)).not.toContain('other deck');
    });

    it('OWN-158 (a), (b) / SPEC-005 AC 82 (R-03): every tile has the compact overlays (shown at 40rem and below): the state chip with the short count, hidden from assistive technology; the full face and the accessible name are unchanged', async () => {
      const h = await setup(URL_, { width: 'phone' });
      const lr = tile(h, 'main:lightning rush');
      const chip = lr.querySelector('app-ownership-chip.compact-chip')!;
      expect(text(chip)).toBe('1 of 3');
      expect(chip.classList).toContain('chip--partial');
      expect(chip.getAttribute('aria-hidden')).toBe('true');
      expect(text(lr.querySelector('.labels app-ownership-chip'))).toBe('1 of 3 available');
      expect(lr.querySelector('.name')!.classList).toContain('full');
      expect(lr.getAttribute('aria-label')).toMatch(/^Lightning Rush, Main Deck, 1 of 3 available/);
      expect(lr.querySelector('.compact-ban')).toBeNull();
    });

    it('H-663 / SPEC-005 AC 40 (idea B): with other decks (one locked) using the cards, no tile or row shows other-deck information in Card or List view, nor in its name; the dialog still does, and its link reads "Jinx Aggro, needs 3, locked, holds 3"', async () => {
      const deck2Id = '0b7c0000-0000-4000-8000-0000000000a2';
      const h = await setup(URL_, { decks: [detailDeck(), detailDeck(deck2Id, 'Jinx Aggro')], owned: { ...DETAIL_OWNED, 'Lightning Rush': 3 }, locks: [deck2Id], width: 'phone' });
      const noOther = (els: HTMLElement[]) => {
        expect(els.length).toBeGreaterThan(0);
        for (const el of els) {
          expect(text(el)).not.toMatch(/other deck|Also in|locked/i);
          expect(el.getAttribute('aria-label') ?? '').not.toMatch(/other deck|also in|locked/i);
        }
      };
      noOther(qa(h, 'app-deck-card-tile [data-card]'));
      const view = qa(h, '.view-toggle button');
      view[1].click();
      await settle(h);
      expect(qa(h, 'app-deck-card-tile')).toHaveLength(0);
      noOther(qa(h, 'app-deck-card-row [data-card]'));
      // This deck's own counts stay on the row.
      expect(text(tile(h, 'main:lightning rush').querySelector('app-ownership-chip'))).toMatch(/^\d of 3 available$/);
      // The card dialog keeps "Other decks using this card" with Jinx Aggro and its lock, and the breakdown.
      tile(h, 'main:lightning rush').click();
      await settle(h);
      const d = text(dialogEl());
      expect(d).toContain('Other decks using this card');
      expect(d).toContain('Jinx Aggro');
      expect(d).toContain('Jinx Aggro, needs 3, locked, holds 3'); // AC 40: the accessible name, no dot
      expect(d).not.toContain('·');
      const link = dialogEl()!.querySelector('.use-line')!.closest('a')!;
      expect(text(link.querySelector('.use-line'))).toBe('Needs 3Locked, holds 3'); // the visible muted line and the chip
      expect(link.querySelector('.use-line')!.getAttribute('aria-hidden')).toBe('true');
      expect(d).toContain('Locked elsewhere 3'); // H-1422 K3
    });

    it('OWN-114 / AC 30: List view rows "3× Lightning Rush" with the label; "1×" shown; Fizz in Main and Sideboard; remembered on this device', async () => {
      const h = await setup(URL_);
      const toggle = qa(h, '.view-toggle button');
      expect(toggle.map((b) => [text(b), b.getAttribute('aria-pressed')])).toEqual([
        ['Card view', 'true'],
        ['List view', 'false'],
      ]);
      toggle[1].click();
      await settle(h);
      expect(qa(h, 'app-deck-card-tile')).toHaveLength(0);
      const row = tile(h, 'main:lightning rush');
      expect(text(row.querySelector('.title'))).toBe('3× Lightning Rush');
      expect(text(row.querySelector('app-ownership-chip'))).toBe('1 of 3 available');
      expect(text(tile(h, 'main:fizz trickster').querySelector('.title'))).toBe('1× Fizz, Trickster');
      expect(q(h, '[data-card="sideboard:fizz trickster"]')).not.toBeNull();
      expect(device[DECK_VIEW_KEY]).toBe('list');
      row.click();
      await settle(h);
      expect(text(q(h, '.tabpanel h2'))).toBe('Lightning Rush');
    });

    it('OWN-114 / AC 30: List view stays on after a reload on this device', async () => {
      const h = await setup(URL_, { device: { [DECK_VIEW_KEY]: 'list' } });
      expect(qa(h, 'app-deck-card-row').length).toBe(10);
      expect(q(h, '.view-toggle button[aria-pressed="true"]')!.textContent).toContain('List view');
    });

    it('OWN-111 (d) / OWN-113 / OWN-161 / AC 29: below 64rem no panel; the missing block sits under the header, collapsed; a press opens the dialog and Escape returns focus', async () => {
      for (const width of ['phone', 'tablet'] as const) {
        const h = await setup(URL_, { width });
        expect(q(h, 'aside.panel')).toBeNull();
        expect(text(q(h, '.missing-flow'))).toContain('Missing, 11 copies');
        // OWN-161: the block is collapsed; inside it the OWN-050 summary (e), still no percentage.
        expect(q(h, '.missing-flow .block')!.hidden).toBe(true);
        expect(q(h, '.missing-flow')!.textContent).not.toMatch(/%/);
        const lr = tile(h, 'main:lightning rush');
        expect(lr.getAttribute('aria-haspopup')).toBe('dialog');
        lr.click();
        await settle(h);
        expect(text(dialogEl()?.querySelector('h2'))).toBe('Lightning Rush');
        expect(text(dialogEl())).toContain('Available 1'); // H-1422 K3
        expect(text(dialogEl())).not.toMatch(/%|percent/);
        dialogEl()!.querySelector('app-deck-card-dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle(h);
        expect(dialogEl()).toBeNull();
        expect(document.activeElement).toBe(tile(h, 'main:lightning rush'));
        TestBed.resetTestingModule();
        document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
      }
    });

    it('OWN-161 / OWN-051 / AC 86: below 64rem the Missing block is collapsed behind Show; opened it has the summary and every line (no 10-line collapse), and the state is not kept', async () => {
      const eleven = makeDeck(DETAIL_DECK_ID, 'Eleven', { main: Array.from({ length: 11 }, (_, i) => [`Gone Card ${i + 1}`, 1] as [string, number]) });
      for (const width of ['phone', 'tablet'] as const) {
        const h = await setup(URL_, { width, decks: [eleven] });
        const flow = q(h, '.missing-flow')!;
        const toggle = flow.querySelector<HTMLButtonElement>('button[data-test="missing-toggle"]')!;
        const block = () => flow.querySelector<HTMLElement>(`#${toggle.getAttribute('aria-controls')}`)!;
        const shown = () => (toggle.firstChild as Text).data.trim();
        expect(text(flow.querySelector('h2'))).toBe('Missing, 11 copies');
        expect(shown()).toBe('Show');
        expect([toggle.type, toggle.getAttribute('aria-label'), toggle.getAttribute('aria-expanded')]).toEqual(['button', 'Show missing cards, 11 copies', 'false']);
        expect(block().hidden).toBe(true);
        expect(block().querySelector('.copy-main')).not.toBeNull();
        toggle.focus();
        toggle.click();
        await settle(h);
        expect([shown(), toggle.getAttribute('aria-label'), toggle.getAttribute('aria-expanded')]).toEqual(['Hide', 'Hide missing cards', 'true']);
        expect(document.activeElement).toBe(toggle);
        expect(block().hidden).toBe(false);
        expect(block().querySelectorAll('li')).toHaveLength(11);
        // H-1422 E5: the counts are in the header only; the opened block starts at its list.
        expect(text(block())).not.toContain('0 of 11 copies available');
        expect(text(block())).not.toContain('cards fully available');
        expect(Array.from(flow.querySelectorAll('button')).some((b) => /Show all|Show fewer/.test(text(b)))).toBe(false);
        toggle.click();
        await settle(h);
        expect(block().hidden).toBe(true);
        toggle.click();
        await settle(h);
        TestBed.resetTestingModule();
        // Opened again (a new visit): collapsed.
        const again = await setup(URL_, { width, decks: [eleven] });
        expect(q(again, '[data-test="missing-toggle"]')!.getAttribute('aria-expanded')).toBe('false');
        TestBed.resetTestingModule();
      }
    });

    it('OWN-161 (b), (g) / AC 86: "1 copy"; no disclosure on desktop, when nothing is missing or ownership is unavailable', async () => {
      const full = await setup(URL_, { width: 'phone', owned: DETAIL_ALL_OWNED });
      expect(q(full, '[data-test="missing-toggle"]')).toBeNull();
      expect(text(q(full, '.missing-flow .all'))).toContain('All cards available');
      TestBed.resetTestingModule();
      const one = makeDeck(DETAIL_DECK_ID, 'One', { main: [['Gone Card', 1]] });
      let h = await setup(URL_, { width: 'phone', decks: [one] });
      expect(text(q(h, '.missing-flow h2'))).toBe('Missing, 1 copy');
      expect(q(h, '[data-test="missing-toggle"]')!.getAttribute('aria-label')).toBe('Show missing cards, 1 copy');
      TestBed.resetTestingModule();
      h = await setup(URL_, { decks: [one] });
      await openMissing(h);
      expect(q(h, '[data-test="missing-toggle"]')).toBeNull();
      expect(text(q(h, '.tabpanel'))).not.toContain('0 of 1 copy available'); // H-1422 E5
      expect(text(q(h, '.ownership-row .copies'))).toBe('0 of 1 copy available');
      TestBed.resetTestingModule();
      h = await setup(URL_, { width: 'phone', corruptCollection: true });
      expect(q(h, '[data-test="missing-toggle"]')).toBeNull();
      expect(text(q(h, '.ownership-row .copies'))).toBe('Ownership unavailable');
    });

    it('OWN-156 / SPEC-005 AC 80 / H-662 / H-668 / H-669: compact header: title row (name, format, lock, More), one meta line, the ownership row (meter, copies, cards, Edit cards); H-1422 DECK-C13: no Deck stats card when no stat can show', async () => {
      const h = await setup(URL_);
      const header = q(h, 'header.deck-header')!;
      const info = header.querySelector('.header-body > .header-info')!;
      // The detail fixture's cards carry no energy, might or domains: the stats card is hidden and the header is one column.
      expect(header.querySelector('app-deck-stats-compact')).toBeNull();
      expect(header.querySelector('.header-body')!.classList).toContain('header-body--solo');
      // (a) the title row: name and format label, then the lock toggle and More (RJ: "Keep ⋮ on the name row").
      const titleRow = info.querySelector(':scope > .title-row')!;
      expect(titleRow.firstElementChild!.matches('.deck-title')).toBe(true);
      expect(titleRow.querySelector('.deck-title > h1.deck-name + .deck-format')).not.toBeNull();
      expect(titleRow.querySelector('.deck-title + app-lock-actions.variant-icon + button.more')).not.toBeNull();
      expect(titleRow.querySelector('button.edit-cards')).toBeNull();
      // (b) one muted line: source, legality, Rule check, Test draw, in that order.
      const meta = info.querySelector(':scope > .meta-line')!;
      expect(Array.from(meta.querySelectorAll('.source, .legality, button')).map((e) => e.className.split(' ')[0] || text(e))).toEqual([
        'source',
        'legality',
        'text-button',
        'text-button', // SPEC-023 DRAW-010: Test draw
      ]);
      expect(meta.previousElementSibling).toBe(titleRow);
      // (d) the ownership row: meter, copies and cards lines, Edit cards at the right (desktop).
      const row = info.querySelector(':scope > .ownership-row')!;
      expect(row.querySelector(':scope > .meter[aria-hidden="true"] > .meter-fill')).not.toBeNull();
      expect(row.querySelector(':scope > .summary > .copies')).not.toBeNull();
      expect(row.querySelector(':scope > .summary > .cards')).not.toBeNull();
      expect(row.lastElementChild!.matches('button.edit-cards:not(.edit-cards--wide)')).toBe(true);
      // Focus order (DOM order): back → lock toggle → More → Rule check → Test draw → Edit cards → the Deck stats card's Expand.
      const controls = Array.from(header.querySelectorAll<HTMLElement>('a, button')).map((b) => b.getAttribute('aria-label') ?? text(b));
      expect(controls).toEqual(['Back to Decks', 'Lock deck', 'More actions', 'Rule check', 'Test draw', 'Edit cards']);
      // The ban-list and other notices stay below the header.
      expect(header.nextElementSibling!.classList).toContain('notices');

      // From 40rem two columns: the deck info and an 18 to 22rem stats card.
      const body = cssRules((s) => targets(s, 'header-body')).filter((r) => r.media === '(min-width: 40rem)');
      expect(body[0].style.getPropertyValue('grid-template-columns')).toBe('minmax(0px, 1fr) minmax(18rem, 22rem)');
      // H-668: the title row never wraps (the buttons keep their place); More is pinned to the right edge.
      const titleCss = cssRules((s) => s.trim() === '.title-row').filter((r) => r.media === null)[0].style;
      expect([titleCss.getPropertyValue('flex-wrap'), titleCss.getPropertyValue('align-items')]).toEqual(['nowrap', 'flex-start']);
      const more = cssRules((s) => s.trim() === '.title-row > .more')[0].style;
      expect([more.getPropertyValue('flex-grow'), more.getPropertyValue('flex-shrink'), more.getPropertyValue('margin-inline-start')]).toEqual(['0', '0', 'auto']);
      // The meter: 8rem x 6 px.
      const meterCss = cssRules((s) => s.trim() === '.meter')[0].style;
      expect([meterCss.getPropertyValue('width'), meterCss.getPropertyValue('height')]).toEqual(['8rem', '6px']);
    });

    it('OWN-156 (d) / SPEC-005 AC 80: the meter fills A / R from the left (12 of 23 → about 52 %); no meter while ownership is unavailable', async () => {
      let h = await setup(URL_);
      const fill = q(h, '.ownership-row .meter-fill')!;
      expect(parseFloat(fill.style.width)).toBeCloseTo((12 / 23) * 100, 3);
      TestBed.resetTestingModule();
      h = await setup(URL_, { corruptCollection: true });
      expect(q(h, '.ownership-row .meter')).toBeNull();
      expect(text(q(h, '.ownership-row .copies'))).toBe('Ownership unavailable');
    });

    it('H-668 phone: More actions is on the title row and no actions row is left (Copy missing list stays under the Missing list); targets 44 px', async () => {
      const h = await setup(URL_, { width: 'phone' });
      const header = q(h, 'header.deck-header')!;
      expect(header.querySelector('.header-top > .actions')).toBeNull();
      expect(header.querySelector('.title-row > button.more[aria-label="More actions"]')).not.toBeNull();
      // OWN-156 (d): on phones Edit cards is a full-width button at the end of the ownership row.
      expect(header.querySelector('.ownership-row > button.edit-cards.edit-cards--wide')).not.toBeNull();
      const controls = Array.from(header.querySelectorAll<HTMLElement>('.title-row button')).map((b) => b.getAttribute('aria-label'));
      expect(controls).toEqual(['Lock deck', 'More actions']);
      expect(q(h, 'app-deck-missing .copy-main')).not.toBeNull();
      // At least 44 px at every width (not only phones / touch).
      const size = cssRules((s) => s.trim() === '.more');
      expect(size.map((r) => [r.media, r.style.getPropertyValue('width'), r.style.getPropertyValue('height')])).toEqual([[null, '44px', '44px']]);
      await openMore(h);
      expect(menuItems().map(text)).toEqual(['Copy deck list', 'Download .txt', 'Duplicate', 'Rename', 'Hide from friends', 'Version history', 'Delete']);
    });

    describe('H-668 long names: two lines, then an ellipsis; a clamped name can be expanded', () => {
      const names = {
        short: 'Kennen Tempo',
        twoLines: 'Kennen Tempo with the Storm Package and Extra Battlefields',
        veryLong: 'Kennen Tempo with the Storm Package, Extra Battlefields, a Full Rune Pool and a Sideboard for Every Matchup You Will Meet',
        oneWord: 'K'.repeat(60),
      };
      let overflowing = false;
      let observers: (() => void)[] = [];
      beforeEach(() => {
        observers = [];
        vi.stubGlobal(
          'ResizeObserver',
          class {
            constructor(private readonly cb: () => void) {}
            observe() {
              observers.push(this.cb);
            }
            disconnect() {
              observers = [];
            }
          },
        );
        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
          return this.classList.contains('deck-name-text') && overflowing ? 120 : 40;
        });
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 40);
      });
      afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
      });
      const nameEl = (h: RouterTestingHarness) => q(h, 'h1.deck-name .deck-name-text')!;

      for (const [kind, name] of Object.entries(names)) {
        it(`H-668 ${kind} name: the clamp class, the full name in the heading text and its title`, async () => {
          overflowing = kind === 'veryLong' || kind === 'oneWord';
          const h = await setup(URL_, { decks: [{ ...detailDeck(), name }], width: 'phone' });
          const h1 = q(h, 'h1.deck-name')!;
          expect(text(h1)).toBe(name);
          expect(h1.getAttribute('title')).toBe(name);
          expect(nameEl(h).classList).toContain('clamped');
          expect(nameEl(h).getAttribute('tabindex')).toBe(overflowing ? '0' : null);
          expect(nameEl(h).getAttribute('aria-expanded')).toBe(overflowing ? 'false' : null);
        });
      }

      it('H-668 the clamp CSS: two lines (-webkit-line-clamp: 2), overflow hidden; the name breaks anywhere', async () => {
        await setup(URL_);
        const clamp = cssRules((s) => s.includes('.deck-name-text.clamped'))[0].style;
        expect(clamp.getPropertyValue('-webkit-line-clamp') || clamp.getPropertyValue('line-clamp')).toBe('2');
        expect(clamp.getPropertyValue('overflow')).toBe('hidden');
        expect(cssRules((s) => s.trim() === '.deck-name')[0].style.getPropertyValue('overflow-wrap')).toBe('anywhere');
      });

      it('H-668 a clamped name: a tap shows it in full (aria-expanded, no clamp); blur clamps it again; Enter expands, Escape collapses', async () => {
        overflowing = true;
        const h = await setup(URL_, { decks: [{ ...detailDeck(), name: names.veryLong }], width: 'phone' });
        const el = nameEl(h);
        el.focus();
        el.click();
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBe('true');
        expect(el.classList).not.toContain('clamped');
        el.dispatchEvent(new FocusEvent('blur'));
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBe('false');
        expect(el.classList).toContain('clamped');
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBe('true');
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBe('false');
        el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBe('true');
      });

      it('H-668 a name that fits two lines is not interactive: no tabindex, no role, no expanded state; a tap does nothing', async () => {
        overflowing = false;
        const h = await setup(URL_, { decks: [{ ...detailDeck(), name: names.twoLines }], width: 'phone' });
        const el = nameEl(h);
        expect(el.getAttribute('tabindex')).toBeNull();
        expect(el.getAttribute('role')).toBeNull();
        el.click();
        await settle(h);
        expect(el.getAttribute('aria-expanded')).toBeNull();
        expect(el.classList).toContain('clamped');
      });
    });

    it('H-461 (A13): both halves of Copy missing list are 44px tall on phones / touch (and, since H-729, at every width beside Add to wishlist)', async () => {
      const phone = await setup(URL_, { width: 'phone' });
      expect(q(phone, '.split-main')).toBeNull(); // the phone shows the copy button under the Missing list
      expect(q(phone, 'app-deck-missing .copy-main')).not.toBeNull();
      // H-669: one copy control (app-deck-missing) at every width. H-729 (OWN-152, Brief H-708 §5): it is the same size
      // as Add to wishlist, 44px high, with no media condition.
      const height = (cls: string, prop: string) =>
        cssRules((s) => targets(s, cls))
          .filter((r) => r.media === null)
          .map((r) => r.style.getPropertyValue(prop).trim())
          .find((v) => v !== '');
      expect(height('copy-main', '--mat-button-outlined-container-height')).toBe('44px');
      expect(height('wishlist-add', '--mat-button-outlined-container-height')).toBe('44px');
      expect(height('copy-more', 'height')).toBe('44px');
    });

    it('OWN-113: the dialog follows the deck and closes with "This card is no longer in this deck." when its card leaves', async () => {
      const h = await setup(URL_, { width: 'phone' });
      tile(h, 'main:lightning rush').click();
      await settle(h);
      const deck = detailDeck();
      await stores.raw.decks.put({ ...deck, main: deck.main.filter((c) => c.cardKey !== 'lightning rush') });
      dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}` }));
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(dialogEl()).toBeNull();
      expect(snack()).toBe('Card removed.'); // H-1422 E8b
    });

    it('OWN-061: an unknown card is a placeholder flagged "Card no longer in the card data", 0 available, in the missing list', async () => {
      const deck = makeDeck(DETAIL_DECK_ID, 'U', { main: [['Gone Card', 2]] });
      const h = await setup(URL_, { decks: [deck] });
      const t = tile(h, 'main:gone card');
      expect(text(t.querySelector('.type'))).toBe('Card no longer in the card data');
      expect(text(t.querySelector('app-ownership-chip'))).toBe('0 of 2 available');
      expect(text(q(h, '.tabpanel'))).toContain('Card no longer in the card data');
    });
  });

  describe('actions (OWN-052, OWN-053, OWN-118; DECK-082…085)', () => {
    it('OWN-052 / OWN-053 / AC 7 / H-669: Copy missing list (desktop: on the Missing heading row) writes the DECK-085 text; "Copy as one list" the merged list; "Missing list copied"', async () => {
      const h = await setup(URL_);
      await openMissing(h);
      q(h, '.tabpanel .copy-main')!.click();
      await settle(h);
      expect(clipboard[0]).toContain('Rune Pool:\n3 Chaos Rune\n3 Order Rune');
      expect(snack()).toBe('Missing list copied');
      q(h, '.tabpanel .copy-more')!.click();
      await settle(h);
      menuItem('Copy as one list').click();
      await settle(h);
      expect(clipboard[1].split('\n')).toEqual(['1 Kennen, Storm of Shuriken', '2 Lightning Rush', '1 Zaun Warrens', '3 Chaos Rune', '3 Order Rune', '1 The Empyrean']);
    });

    it('OWN-116: Copy missing list is hidden when nothing is missing', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      await openMissing(h);
      expect(q(h, '.copy-main')).toBeNull(); // H-669: the same rule in the Missing panel ("All cards available")
      q(h, '#deck-tab-missing')!.click();
      await settle(h);
      expect(text(q(h, '.tabpanel'))).toContain('All cards available');
    });

    it('DECK-085: More → Copy deck list puts the Riot-style list on the clipboard', async () => {
      const h = await setup(URL_);
      await openMore(h);
      menuItem('Copy deck list').click();
      await settle(h);
      expect(clipboard[0].startsWith('Legend:\n1 Kennen, Heart of the Tempest\n\nChampion:')).toBe(true);
      expect(snack()).toBe('Deck list copied');
    });

    it('OWN-118 / SPEC-005 AC 31 / SPEC-006 AC 28 / SPEC-008 AC 22: Rename a locked tournament deck: name and description change, lock and source stay, updatedAt newer, "Deck renamed."', async () => {
      const deck = { ...detailDeck(), source: TOURNAMENT, name: 'Kennen: ASC Evansrhim (1st, Riftbound Regional Championship: Europe)' };
      const h = await setup(URL_, { decks: [deck], owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      await openMore(h);
      menuItem('Rename').click();
      await settle(h);
      const d = dialogEl()!;
      // H-1422 Decks finding 13 / E11: titled "Deck details"; no "Decks from Tournaments keep their source." hint.
      expect(text(d.querySelector('h2'))).toBe('Deck details');
      expect(text(d)).not.toContain('Decks from Tournaments keep their source.');
      const name = d.querySelector<HTMLInputElement>('input')!;
      name.value = '';
      name.dispatchEvent(new Event('input'));
      Array.from(d.querySelectorAll('button')).find((b) => text(b) === 'Save')!.click();
      await settle(h);
      expect(text(d.querySelector('#rename-name-error'))).toBe('Give the deck a name.');
      expect((await stores.decks.get(DETAIL_DECK_ID))!.name).toBe(deck.name);

      name.value = 'Kennen budget';
      name.dispatchEvent(new Event('input'));
      const desc = d.querySelector('textarea')!;
      desc.value = 'Budget list';
      desc.dispatchEvent(new Event('input'));
      Array.from(d.querySelectorAll('button')).find((b) => text(b) === 'Save')!.click();
      await settle(h, 10);
      const stored = (await stores.decks.get(DETAIL_DECK_ID))!;
      expect(stored).toMatchObject({ name: 'Kennen budget', notes: 'Budget list', schemaVersion: 1 });
      expect(JSON.stringify(stored.source)).toBe(JSON.stringify(TOURNAMENT));
      expect(stored.updatedAt > deck.updatedAt).toBe(true);
      expect((await stores.locks.load())!.locks).toEqual([{ deckId: DETAIL_DECK_ID, lockedAt: '2026-11-23T10:00:00Z' }]);
      expect(text(q(h, 'h1'))).toBe('Kennen budget');
      expect(text(q(h, '.description-text'))).toBe('Budget list');
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies locked in');
      expect(snack()).toBe('Deck renamed.');
    });

    it('H-1422 DECK-C15: the Description counter shows only near the limit (from 3,600 of 4,000) and is the field\'s description only then', async () => {
      const h = await setup(URL_);
      await openMore(h);
      menuItem('Rename').click();
      await settle(h);
      const d = dialogEl()!;
      const desc = d.querySelector('textarea')!;
      expect(d.querySelector('#rename-desc-hint')).toBeNull();
      expect(desc.hasAttribute('aria-describedby')).toBe(false);
      desc.value = 'x'.repeat(3599);
      desc.dispatchEvent(new Event('input'));
      await settle(h);
      expect(d.querySelector('#rename-desc-hint')).toBeNull();
      desc.value = 'x'.repeat(3600);
      desc.dispatchEvent(new Event('input'));
      await settle(h);
      expect(text(d.querySelector('#rename-desc-hint'))).toBe('3,600 of 4,000 characters');
      expect(desc.getAttribute('aria-describedby')).toBe('rename-desc-hint');
      expect(DESC_COUNT_FROM).toBe(0.9);
    });

    it('OWN-119 (c) / OWN-064 / AC 31: a read-only deck (schemaVersion 2) shows the banner and ownership; Rename, Duplicate and Delete are disabled; Copy and Export work', async () => {
      const deck = detailDeck();
      const raw = { [`${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}`]: JSON.stringify({ ...deck, schemaVersion: 2 }) };
      const h = await setup(URL_, { decks: [], raw });
      expect(text(q(h, '.banner--info p'))).toBe('Saved by a newer version. View only.'); // H-1422 E6
      // E6: said once; the Edit cards reason under the button is screen-reader only.
      expect(q(h, '#edit-cards-reason')!.classList).toContain('visually-hidden');
      expect(text(q(h, '.copies'))).toBe('12 of 23 copies available');
      await openMore(h);
      expect(menuItems().map((b) => [text(b), b.disabled])).toEqual([
        ['Copy deck list', false],
        ['Download .txt', false],
        ['Duplicate', true],
        ['Rename', true],
        ['Hide from friends', false], // H-833 FRND-044: hiding is not an edit of the deck
        ['Version history', undefined], // OWN-127 / DECK-139: a link, open on a read-only deck too
        ['Delete', true],
      ]);
      await openMissing(h);
      expect(q(h, '.tabpanel .copy-main')).not.toBeNull();
    });

    it('DECK-084 / SPEC-006 AC 29: Duplicate stays on the page and offers Open; the copy is unlocked', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      await openMore(h);
      menuItem('Duplicate').click();
      await settle(h, 10);
      expect(TestBed.inject(Router).url).toBe(URL_);
      // H-722 (COPY-038, OWN-146): the copy takes its own free copies; the notice keeps Open and adds Undo (COPY-035 (a)).
      expect(snack()).toMatch(/^Deck duplicated\. \d+ moved in\.$/);
      const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('mat-snack-bar-container button'));
      expect(buttons.map((b) => text(b))).toEqual(['Open', 'Undo']);
      const copy = (await stores.decks.list()).find((d) => d.name === 'Kennen Tempo (copy)')!;
      expect(copy.duplicatedFrom).toBe(DETAIL_DECK_ID);
      expect([...new Set((await stores.locks.load())!.locks.map((l) => l.deckId))]).toEqual([DETAIL_DECK_ID]);
      buttons[0].click();
      await settle(h);
      expect(TestBed.inject(Router).url).toBe(`/decks/${copy.id}`);
      expect(text(q(h, 'h1'))).toBe('Kennen Tempo (copy)');
    });

    it('H-680 / SYNC-162 (c) the Deck deleted notice shows only Undo (no OK); a swipe on a phone closes it and the deck stays deleted', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === 'Delete')!.click();
      await settle(h, 10);
      const buttons = Array.from(document.querySelectorAll('mat-snack-bar-container button')).map((b) => text(b));
      expect(buttons).toEqual(['Undo']);
      const el = document.querySelector<HTMLElement>('app-notice')!;
      vi.spyOn(document.querySelector('mat-snack-bar-container')!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
      const ev = (type: string, x: number) => new PointerEvent(type, { bubbles: true, clientX: x, pointerId: 3, pointerType: 'touch' });
      // SYNC-162 (c) v0.29 (H-972): the swipe is phones only, so the viewport is a phone from here.
      vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width: 40rem') }) as MediaQueryList);
      try {
        el.dispatchEvent(ev('pointerdown', 10));
        el.dispatchEvent(ev('pointermove', 60));
        el.dispatchEvent(ev('pointermove', 200));
        el.dispatchEvent(ev('pointerup', 200));
        await vi.waitFor(() => expect(document.querySelector('app-notice')).toBeNull());
      } finally {
        vi.unstubAllGlobals();
      }
      await settle(h, 10);
      expect(await stores.decks.get(DETAIL_DECK_ID)).toBeNull();
    });

    it('H-680 the Missing list copied notice (no action) shows OK, which closes it', async () => {
      const h = await setup(URL_);
      await openMissing(h);
      q(h, '.tabpanel .copy-main')!.click();
      await settle(h);
      expect(snack()).toBe('Missing list copied');
      expect(Array.from(document.querySelectorAll('mat-snack-bar-container button')).map((b) => text(b))).toEqual(['OK']);
      snackAction()!.click();
      await vi.waitFor(() => expect(document.querySelector('app-notice')).toBeNull());
    });

    it('DECK-082 / DECK-083 / SHARE-024 / SPEC-006 AC 29: Delete asks without "can\'t be undone", removes the deck, goes to Decks; AC 87 (H-665 gap 8): its name locks stay stored (ignored while the deck is gone) and Undo restores it with them, identical', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      const before = (await stores.locks.load())!.locks;
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      const d = dialogEl()!;
      expect(text(d.querySelector('h2'))).toBe("Delete 'Kennen Tempo'?");
      expect(text(d)).toContain('Its locked cards will count toward your other decks again.');
      expect(text(d)).not.toMatch(/can't be undone/);
      Array.from(d.querySelectorAll('button')).find((b) => text(b) === 'Delete')!.click();
      await settle(h, 10);
      expect(TestBed.inject(Router).url).toBe('/decks');
      expect(await stores.decks.get(DETAIL_DECK_ID)).toBeNull();
      expect((await stores.locks.load())!.locks).toEqual(before);
      expect(snack()).toBe('Deck deleted.');
      expect(text(snackAction())).toBe('Undo');
      snackAction()!.click();
      await settle(h, 10);
      expect((await stores.decks.get(DETAIL_DECK_ID))!.name).toBe('Kennen Tempo');
      expect((await stores.locks.load())!.locks).toEqual(before);
    });

    it('SPEC-005 OWN-127 AC 52 (H-712): More lists Version history on a locked deck too, and it opens /decks/:id/history', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      await openMore(h);
      const item = menuItem('Version history');
      expect(item).toBeTruthy();
      expect(item.getAttribute('aria-disabled')).not.toBe('true');
      item.click();
      await settle(h, 10);
      expect(TestBed.inject(Router).url).toBe(`/decks/${DETAIL_DECK_ID}/history`);
      expect(text(q(h, 'h1'))).toBe('Version history');
    });

    it('SPEC-006 DECK-138 AC 56 (H-712): a deck with 4 versions is deleted and Undo brings its 4 versions back', async () => {
      let deck: UserDeck = { ...detailDeck(), history: initialHistory('imported', '2026-11-22T10:00:00.000Z') };
      for (let i = 1; i <= 3; i++) {
        const next = { ...deck, main: deck.main.slice(0, deck.main.length - 1) };
        deck = { ...next, history: withNewVersion(deck, next, { savedAt: `2026-11-22T1${i}:00:00.000Z`, kind: 'edit' }) };
      }
      expect(keptVersions(deck)).toEqual([4, 3, 2, 1]);
      const h = await setup(URL_, { decks: [deck] });
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === 'Delete')!.click();
      await settle(h, 10);
      expect(await stores.decks.get(DETAIL_DECK_ID)).toBeNull(); // the history left with the deck
      snackAction()!.click();
      await settle(h, 10);
      const back = (await stores.decks.get(DETAIL_DECK_ID))!;
      expect(keptVersions(back)).toEqual([4, 3, 2, 1]);
      expect(back.history).toEqual(deck.history);
    });

    it('OWN-117 / OWN-151: Rule check opens "Rule check: Standard" listing what was not checked (no rules data loaded)', async () => {
      const h = await setup(URL_);
      q(h, '.meta-line button')!.click();
      await settle(h);
      expect(text(dialogEl()?.querySelector('h2'))).toBe('Rule check: Standard');
      expect(text(dialogEl())).toContain('Ban list unavailable.'); // H-1422 D6
    });

    it('SPEC-023 DRAW-010 / DRAW-005 / AC 7: Test draw opens the dialog with 4 cards and leaves the stored deck as it was', async () => {
      const h = await setup(URL_);
      const before = await stores.decks.get(DETAIL_DECK_ID);
      const btn = qa(h, '.meta-line button').find((b) => text(b) === 'Test draw')!;
      expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
      btn.click();
      await vi.waitFor(() => expect(dialogEl()?.querySelectorAll('button.card')).toHaveLength(4));
      expect(text(dialogEl()?.querySelector('h2'))).toBe('Test draw');
      expect(await stores.decks.get(DETAIL_DECK_ID)).toEqual(before);
    });

    it.each<[string, () => Setup]>([
      ['locked', () => ({ owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] })],
      ['read-only', () => ({ decks: [], raw: { [`${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}`]: JSON.stringify({ ...detailDeck(), schemaVersion: 2 }) } })],
    ])('SPEC-023 DRAW-010: Test draw works on a %s deck', async (_kind, given) => {
      const h = await setup(URL_, given());
      qa(h, '.meta-line button').find((b) => text(b) === 'Test draw')!.click();
      await vi.waitFor(() => expect(dialogEl()?.querySelectorAll('button.card')).toHaveLength(4));
    });
  });

  describe('states (OWN-119)', () => {
    it('OWN-119 (b) / D3, H-1422 E8: an unknown id shows "Deck not found", no sentence, and the back link as the one way back', async () => {
      const h = await setup('/decks/0b7c0000-0000-4000-8000-0000000000ff');
      expect(text(q(h, 'app-empty-state h1'))).toBe('Deck not found');
      expect(q(h, 'app-empty-state p')).toBeNull();
      expect(q(h, 'app-empty-state a, app-empty-state button')).toBeNull();
      expect(q(h, 'header app-back-link a')!.getAttribute('href')).toBe('/decks');
    });

    it('OWN-119 (b) / D17: the open deck deleted in another tab → not found with a polite status', async () => {
      const h = await setup(URL_);
      backend.remove(`${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}`);
      dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}` }));
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(text(q(h, 'app-empty-state h1'))).toBe('Deck not found');
      expect(text(q(h, 'p[role="status"].visually-hidden'))).toBe('This deck is no longer in your decks.');
    });
  });

  describe('lock in and unlock (SPEC-008 SHARE-020…029, SHARE-033, SHARE-041; SPEC-005 OWN-116; H-060 pieces)', () => {
    // H-662: Lock in / Unlock is the icon-only toggle after the deck name.
    const lockButton = (h: RouterTestingHarness) => root(h).querySelector<HTMLButtonElement>('.title-row app-lock-actions button.lock-toggle')!;
    const label = (b: HTMLButtonElement) => b.getAttribute('aria-label');
    const headerText = (h: RouterTestingHarness) => text(q(h, 'header.deck-header'));
    const confirmLock = async (h: RouterTestingHarness) => {
      dialogEl()!.querySelector<HTMLButtonElement>('button.confirm')!.click();
      await settle(h, 10);
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
    };

    it('H-662 / OWN-010: a locked deck shows a closed-lock icon toggle after the name ("Unlock deck", pressed, tooltip); no badge, no lock date, no Unlock button', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      const btn = lockButton(h);
      expect(btn.tagName).toBe('BUTTON');
      expect(label(btn)).toBe('Unlock deck');
      expect(btn.getAttribute('aria-pressed')).toBe('true');
      expect(btn.getAttribute('aria-disabled')).toBeNull();
      expect(btn.classList).toContain('lock-toggle--locked');
      expect(btn.classList).toContain('mat-mdc-tooltip-trigger');
      expect(text(btn)).toBe(''); // icon only
      expect(q(h, 'header.deck-header app-lock-badge')).toBeNull();
      expect(headerText(h)).not.toContain('Locked in on');
      expect(qa(h, 'header.deck-header button').filter((b) => /^(Unlock|Lock in)$/.test(text(b)))).toEqual([]);
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies locked in');
    });

    it('H-665 / OWN-121 (e) / SHARE-083 v0.6: stored locks on names that are not fully owned do not hold: the deck is partly locked, "Lock deck", no badge, never "cards short"', async () => {
      const h = await setup(URL_, { locks: [DETAIL_DECK_ID] });
      expect(q(h, 'header.deck-header app-lock-badge')).toBeNull();
      expect(headerText(h)).not.toContain('Locked in on');
      expect(text(q(h, '.copies'))).toBe('12 of 23 copies available');
      expect(label(lockButton(h))).toBe('Lock deck');
      expect(lockButton(h).getAttribute('aria-pressed')).toBe('false');
    });

    it('H-662: an unlocked deck shows the open-lock toggle "Lock deck", not pressed, 44 x 44', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, width: 'phone' });
      const btn = lockButton(h);
      expect(label(btn)).toBe('Lock deck');
      expect(btn.getAttribute('aria-pressed')).toBe('false');
      expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
      expect(btn.classList).not.toContain('lock-toggle--locked');
      const size = cssRules((s) => s.trim().endsWith('.lock-toggle') && !s.includes('--locked'))[0].style;
      expect([size.getPropertyValue('width'), size.getPropertyValue('height')]).toEqual(['44px', '44px']);
    });

    it('SPEC-008 AC 23 / SHARE-021 / SHARE-029 (a): Lock in confirms, then the badge shows, the copies read "locked in" and the snack says "Kennen Tempo is locked in." (same tab, no storage event)', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      expect(label(lockButton(h))).toBe('Lock deck');
      lockButton(h).click();
      await settle(h);
      expect(text(dialogEl()?.querySelector('h2'))).toBe("Lock in 'Kennen Tempo'?");
      await confirmLock(h);
      expect([...new Set((await stores.locks.load())!.locks.map((l) => l.deckId))]).toEqual([DETAIL_DECK_ID]);
      expect(snack()).toBe('Kennen Tempo is locked in.');
      expect(text(snackAction())).toBe('OK'); // H-680: no Undo, so only OK
      expect(lockButton(h).getAttribute('aria-pressed')).toBe('true');
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies locked in');
      expect(text(q(h, '#zone-main'))).toBe('Main Deck, 6 cards, 6 locked in');
      expect(label(lockButton(h))).toBe('Unlock deck');
    });

    it('SPEC-008 AC 23 / SHARE-023 / SHARE-029 (b): Unlock goes at once, the snack has no Undo, the badge goes and the copies read "available"', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      lockButton(h).click();
      await settle(h, 10);
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(dialogEl()).toBeNull();
      expect((await stores.locks.load())!.locks).toEqual([]);
      expect(snack()).toBe('Kennen Tempo unlocked.'); // COPY-053 (H-722), H-1422 D16
      expect(text(snackAction())).toBe('OK'); // H-680: no Undo, so only OK
      expect(lockButton(h).getAttribute('aria-pressed')).toBe('false');
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies available');
      expect(label(lockButton(h))).toBe('Lock deck');
      expect(document.activeElement).toBe(lockButton(h)); // focus stays on the toggle
    });

    it('H-670 / SHARE-020 / OWN-116, H-1422 DECK-C4 / DECK-C5 / Decks finding 1: an incomplete deck: the toggle is operable with no hidden "cards short" description; pressing it shows "Can\'t lock. Missing 11 copies.", the Missing panel\'s number', async () => {
      const h = await setup(URL_);
      const btn = lockButton(h);
      expect(btn.getAttribute('aria-disabled')).toBeNull();
      expect(btn.getAttribute('aria-pressed')).toBe('false');
      expect(q(h, 'app-lock-actions .reason')).toBeNull(); // RJ: "Remove it to save space"
      // DECK-C4: the accessible description is gone (it said "6 cards short", a second number).
      expect(btn.hasAttribute('aria-describedby')).toBe(false);
      expect(text(q(h, 'app-lock-actions'))).not.toContain('short');
      // One number: the Missing panel's copies.
      await openMissing(h);
      expect(text(q(h, '.tabpanel'))).toContain('Missing, 11 copies');
      btn.click();
      await settle(h);
      expect(dialogEl()).toBeNull();
      expect(snack()).toBe("Can't lock. Missing 11 copies.");
      expect(await stores.locks.load()).toBeNull();
      expect(btn.getAttribute('aria-pressed')).toBe('false');
    });

    it('H-670 singular, H-1422 DECK-C5: a deck missing one copy reads "Can\'t lock. Missing 1 copy."', async () => {
      const h = await setup(URL_, { owned: { ...DETAIL_ALL_OWNED, 'Order Rune': 2 } });
      lockButton(h).click();
      await settle(h);
      expect(snack()).toBe("Can't lock. Missing 1 copy.");
      expect(await stores.locks.load()).toBeNull();
    });

    it('AC 36 / SHARE-096 (a) second example: 0 of the 3-copy card and 1 of the 2-copy card owned gives "Can\'t lock. Missing 4 copies." (copies, not names)', async () => {
      // Stand-ins for the spec's Hextech Ray x3 (0 owned) and Gust x2 (1 owned): two names short, x = 3 + 1 = 4.
      const deck = makeDeck(DETAIL_DECK_ID, 'Kennen Tempo', { main: [['Lightning Rush', 3], ['Fizz, Trickster', 2]] });
      const h = await setup(URL_, { decks: [deck], owned: { 'Fizz, Trickster': 1 } });
      lockButton(h).click();
      await settle(h);
      expect(dialogEl()).toBeNull();
      expect(snack()).toBe("Can't lock. Missing 4 copies.");
      expect(await stores.locks.load()).toBeNull();
    });

    it("SPEC-008 AC 23 / SHARE-063: a failed lock save shows \"Couldn't save the lock. Try again.\" and nothing changes", async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      vi.spyOn(stores.locks, 'save').mockRejectedValue(new Error('quota'));
      lockButton(h).click();
      await settle(h);
      await confirmLock(h);
      expect(snack()).toBe("Couldn't save the lock. Try again.");
      expect(await stores.locks.load()).toBeNull();
      expect(text(q(h, '.copies'))).toBe('23 of 23 copies available');
      expect(label(lockButton(h))).toBe('Lock deck');
    });

    it('DECK-091 / SHARE-020 / H-675 AC 40 / OWN AC 46: a read-only deck cannot be locked (operable toggle, reason as description, notice on press)', async () => {
      const raw = { [`${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}`]: JSON.stringify({ ...detailDeck(), schemaVersion: 2 }) };
      const h = await setup(URL_, { decks: [], raw, owned: DETAIL_ALL_OWNED });
      expect(lockButton(h).getAttribute('aria-disabled')).toBe('true'); // SHARE-097 (c): aria-disabled and focusable, the press shows the notice
      // H-670: the reason is not shown under the title any more; it stays the toggle's description.
      expect(text(document.getElementById(lockButton(h).getAttribute('aria-describedby')!))).toBe('This deck is read-only');
      lockButton(h).click();
      await settle(h);
      expect(snack()).toBe("Can't lock. This deck is read-only.");
      expect(await stores.locks.load()).toBeNull();
    });

    it('SPEC-008 AC 22 / SHARE-025 / SPEC-005 AC 40: renaming locked Deck 1 keeps its lock, lockedAt and holds; Deck 2 still reads "0 of 3 available" and its other-deck row names "Kennen budget, needs 3, locked, holds 3"', async () => {
      const deck2Id = '0b7c0000-0000-4000-8000-0000000000a2';
      const h = await setup(URL_, { decks: [detailDeck(), detailDeck(deck2Id, 'Jinx Aggro')], owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      await openMore(h);
      menuItem('Rename').click();
      await settle(h);
      const name = dialogEl()!.querySelector<HTMLInputElement>('input')!;
      name.value = 'Kennen budget';
      name.dispatchEvent(new Event('input'));
      const desc = dialogEl()!.querySelector('textarea')!;
      desc.value = 'Budget list';
      desc.dispatchEvent(new Event('input'));
      Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === 'Save')!.click();
      await settle(h, 10);
      expect((await stores.locks.load())!.locks).toEqual([{ deckId: DETAIL_DECK_ID, lockedAt: '2026-11-23T10:00:00Z' }]);
      expect(lockButton(h).getAttribute('aria-pressed')).toBe('true');
      expect(headerText(h)).not.toContain('Locked in on');

      await h.navigateByUrl(`/decks/${deck2Id}`);
      await settle(h, 10);
      expect(text(q(h, 'h1'))).toBe('Jinx Aggro');
      expect(text(tile(h, 'main:lightning rush').querySelector('app-ownership-chip'))).toBe('0 of 3 available');
      tile(h, 'main:lightning rush').click();
      await settle(h);
      expect(text(q(h, '.tabpanel'))).toContain('Kennen budget, needs 3, locked, holds 3');
    });

    it('SHARE-024 / AC 87: deleting a locked deck writes no lock change (the locks leave with the deck tombstone after the Undo window) and the page leaves for /decks', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
      const save = vi.spyOn(stores.locks, 'save');
      const before = (await stores.locks.load())!.locks;
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === 'Delete')!.click();
      await settle(h, 10);
      expect(save).not.toHaveBeenCalled();
      expect((await stores.locks.load())!.locks).toEqual(before);
      expect(TestBed.inject(Router).url).toBe('/decks');
      expect(root(h).querySelector('app-deck-detail')).toBeNull();
    });
  });

  describe('Decks Review fixes (H-462, H-464, H-466, H-467, H-468)', () => {
    const moreButton = (h: RouterTestingHarness) => q(h, 'button[aria-label="More actions"]')!;
    const dialogButton = (label: string) => Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === label)!;
    const STACKS_PATH = 'M480-410 41-645';

    it('H-462 (1): after Rename → Cancel and Rename → Save, focus is back on the More actions button', async () => {
      const h = await setup(URL_);
      await openMore(h);
      menuItem('Rename').click();
      await settle(h);
      dialogButton('Cancel').click();
      await settle(h, 10);
      expect(document.activeElement).toBe(moreButton(h));

      await openMore(h);
      menuItem('Rename').click();
      await settle(h);
      const name = dialogEl()!.querySelector<HTMLInputElement>('input')!;
      name.value = 'Kennen budget';
      name.dispatchEvent(new Event('input'));
      dialogButton('Save').click();
      await settle(h, 10);
      expect(text(q(h, 'h1'))).toBe('Kennen budget');
      expect(document.activeElement).toBe(moreButton(h));
    });

    it('H-462 (1): after Delete → Cancel focus is back on More actions', async () => {
      const h = await setup(URL_);
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      dialogButton('Cancel').click();
      await settle(h, 10);
      expect(document.activeElement).toBe(moreButton(h));
    });

    it('H-462 (2) / (3): Delete → focus on the first deck tile link on /decks; Undo → focus on the restored deck\'s tile', async () => {
      const other = detailDeck('0b7c0000-0000-4000-8000-0000000000a2', 'Jinx Aggro');
      const h = await setup(URL_, { decks: [detailDeck(), other] });
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      dialogButton('Delete').click();
      await settle(h, 10);
      expect(TestBed.inject(Router).url).toBe('/decks');
      const first = q(h, 'a.deck-tile')!;
      expect(first.getAttribute('href')).toBe(`/decks/${other.id}`);
      expect(document.activeElement).toBe(first);

      snackAction()!.click();
      await settle(h, 10);
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(qa(h, 'a.deck-tile')).toHaveLength(2);
      expect((document.activeElement as HTMLElement).getAttribute('href')).toBe(URL_);
    });

    it('H-462 (2): deleting the last deck puts focus on the empty state\'s Import deck', async () => {
      const h = await setup(URL_);
      await openMore(h);
      menuItem('Delete').click();
      await settle(h);
      dialogButton('Delete').click();
      await settle(h, 10);
      expect(text(document.activeElement)).toBe('Import deck');
      expect(document.activeElement!.closest('app-empty-state')).not.toBeNull();
    });

    it('H-464: the section bar is opaque (no translucent mix, no blur) and sits on the content edges; the back link is only as wide as its content', async () => {
      const h = await setup(URL_);
      const bar = cssRules((s) => targets(s, 'deck-bar')).filter((r) => r.media === null);
      expect(bar.map((r) => r.style.getPropertyValue('background').trim())).toContain('var(--color-bg)');
      expect(bar.some((r) => /color-mix|transparent/.test(r.style.getPropertyValue('background')))).toBe(false);
      expect(bar.some((r) => r.style.getPropertyValue('backdrop-filter'))).toBe(false);
      expect(bar.some((r) => /content-gutter/.test(r.style.getPropertyValue('margin') + r.style.getPropertyValue('padding')))).toBe(false);
      // H-788 (R-05): the back link is the shared app-back-link, a flex host as wide as its icon and text.
      const back = q(h, 'app-back-link')!;
      expect(back.style.getPropertyValue('display')).toBe('flex');
      expect(back.querySelector('a.back-link')).not.toBeNull();
    });

    it('H-466 (1): a deck with one card reads "1 of 1 card fully available" in the header (H-1422 E5: not repeated in the Missing tab)', async () => {
      const one = makeDeck(DETAIL_DECK_ID, 'One card', { main: [['Lightning Rush', 1]] });
      const h = await setup(URL_, { decks: [one], owned: { 'Lightning Rush': 1 } });
      expect(text(q(h, '.deck-header .cards'))).toBe('1 of 1 card fully available');
      q(h, '#deck-tab-missing')!.click();
      await settle(h);
      expect(q(h, '.tabpanel .cards')).toBeNull();
    });

    it('SPEC-005 AC 38 / OWN-050 / H-521: a deck whose required total is 1 reads "1 of 1 copy available" in the header, "1 of 1 copy locked in" when locked (H-1422: no chip, not repeated in the Missing tab)', async () => {
      const one = makeDeck(DETAIL_DECK_ID, 'One card', { main: [['Lightning Rush', 1]] });
      let h = await setup(URL_, { decks: [one], owned: { 'Lightning Rush': 1 } });
      expect(text(q(h, '.deck-header .copies'))).toBe('1 of 1 copy available');
      q(h, '#deck-tab-missing')!.click();
      await settle(h);
      expect(q(h, '.tabpanel .copies')).toBeNull();
      TestBed.resetTestingModule();
      h = await setup(URL_, { decks: [one], owned: { 'Lightning Rush': 1 }, locks: [DETAIL_DECK_ID] });
      expect(text(q(h, '.deck-header .copies'))).toBe('1 of 1 copy locked in');
    });

    it('H-466 (2): with nothing missing the Missing tab shows a plain "Missing" heading and "All cards available", no "0 copies"', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      q(h, '#deck-tab-missing')!.click();
      await settle(h);
      expect(text(q(h, '.tabpanel .missing-title'))).toBe('Missing');
      expect(text(q(h, '.tabpanel .all'))).toBe('All cards available');
      expect(text(q(h, '.tabpanel'))).not.toMatch(/0 copies/);
    });

    it('H-466 (3) / OWN-011 v0.42: an empty section heading reads "Legend" with the chip "0 cards" and no "0 available" chip', async () => {
      const h = await setup(URL_, { decks: [{ ...detailDeck(), legend: null }] });
      expect(text(q(h, '#zone-legend'))).toBe('Legend, 0 cards');
      expect(text(q(h, '#zone-champion'))).toBe('Chosen Champion, 1 card, 0 available');
    });

    it('H-467 (1): the not-found state uses the populated header\'s back link (.back with arrow_back icon, 44px on phones), no placeholder eyebrow', async () => {
      const h = await setup('/decks/0b7c0000-0000-4000-8000-0000000000ff');
      // H-788 (R-05): the shared back link (44 px hit area at every width, styles.scss .back-link).
      const back = q(h, 'header.deck-header > app-back-link > a.back-link')!;
      expect(back.getAttribute('href')).toBe('/decks');
      expect(text(back)).toBe('Decks');
      expect(back.getAttribute('aria-label')).toBe('Back to Decks');
      expect(back.querySelector('app-icon')).not.toBeNull();
      expect(q(h, '.page-eyebrow')).toBeNull();
      expect(q(h, 'header.deck-header h1')).toBeNull(); // H-482: the empty state carries the only H1
    });

    it('H-467 (2) / H-662 / H-668: More (now on the title row) is 44px on every width, like the title-row lock toggle', async () => {
      await setup(URL_);
      // H-662: Lock in / Unlock left the actions row, so no 40px in-row button rule remains.
      expect(cssRules((s) => s.includes('in-row'))).toHaveLength(0);
      const toggle = cssRules((s) => s.trim() === '.lock-toggle').filter((r) => !r.media?.includes('forced-colors'));
      expect(toggle.map((r) => r.media)).toEqual([null]);
      expect(toggle[0].style.getPropertyValue('height')).toBe('44px');
      // H-668: More is 44px at every width (it shares the row with the 44px toggle; H-669 removed the header chevron).
      const more = cssRules((s) => targets(s, 'more'));
      expect(more.map((r) => [r.media, r.style.getPropertyValue('height')])).toEqual([[null, '44px']]);
    });

    it('H-468 (4) / (5): More menu icons sit in the menu item\'s icon slot (centred with the text); Duplicate has its own icon, not stacks', async () => {
      const h = await setup(URL_);
      await openMore(h);
      for (const item of menuItems()) {
        const icon = item.querySelector('app-icon')!;
        expect(icon.hasAttribute('matmenuitemicon')).toBe(true);
        expect(icon.closest('.mat-mdc-menu-item-text')).toBeNull();
      }
      const d = menuItem('Duplicate').querySelector('path')!.getAttribute('d')!;
      expect(d.startsWith(STACKS_PATH)).toBe(false);
      const others = menuItems().filter((b) => text(b) !== 'Duplicate').map((b) => b.querySelector('path')!.getAttribute('d'));
      expect(others).not.toContain(d);
    });

    it('H-468 (10): at 64rem and wider, selecting a card announces "Showing <card name>" in the polite status', async () => {
      const h = await setup(URL_);
      const status = q(h, 'p[role="status"].visually-hidden')!;
      expect(status.getAttribute('aria-live')).toBe('polite');
      tile(h, 'main:lightning rush').click();
      await settle(h);
      expect(text(status)).toBe('Showing Lightning Rush');
      tile(h, 'main:fizz trickster').click();
      await settle(h);
      expect(text(status)).toBe('Showing Fizz, Trickster');
    });

    it('H-482 / OWN-110 / SPEC-005 AC 34: the section bar reads "Legend" and "Champion" when full; "Legend 0" / "Champion 0" (still muted) when empty', async () => {
      const bar = (h: RouterTestingHarness) => qa(h, '.section-nav a').map(text);
      const full = await setup(URL_);
      expect(bar(full)).toEqual(['Legend', 'Champion', 'Main 6', 'Battlefields 1', 'Runes 12', 'Sideboard 2']);
      TestBed.resetTestingModule();

      const h = await setup(URL_, { decks: [{ ...detailDeck(), legend: null, champion: null, battlefields: [] }] });
      expect(bar(h)).toEqual(['Legend 0', 'Champion 0', 'Main 6', 'Battlefields 0', 'Runes 12', 'Sideboard 2']);
      expect(qa(h, '.section-nav a.empty').map(text)).toEqual(['Legend 0', 'Champion 0', 'Battlefields 0']);

      // AC 34: the slot's card added in another tab → "Legend 0" becomes "Legend" without a reload.
      await stores.raw.decks.put({ ...detailDeck(), champion: null, battlefields: [], updatedAt: '2026-11-26T12:00:00.000Z' });
      dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}` }));
      await new Promise((r) => setTimeout(r, 50));
      await settle(h);
      expect(bar(h).slice(0, 2)).toEqual(['Legend', 'Champion 0']);
    });

    it('H-482 / OWN-119 (b) / SPEC-005 AC 35, H-1422 E8: not found has one H1 "Deck not found", no "Deck detail" text, no message, and one way back (the back link)', async () => {
      const h = await setup('/decks/does-not-exist');
      const h1s = qa(h, 'h1');
      expect(h1s.map(text)).toEqual(['Deck not found']);
      expect(text(root(h))).not.toContain('Deck detail');
      expect(q(h, 'app-empty-state p')).toBeNull();
      expect(Array.from(root(h).querySelectorAll('a')).filter((a) => a.getAttribute('href') === '/decks')).toHaveLength(1);
      expect(Array.from(root(h).querySelectorAll('a, button')).map(text)).not.toContain('Back to Decks');
      // Open question 19: the document title stays as built.
      expect(document.title).toBe('Deck detail | Rift Builder');
    });

    it('H-520 / H-670: no visible Lock in reason line under the title (RJ "Remove it to save space")', async () => {
      const h = await setup(URL_);
      expect(cssRules((s) => s.includes('variant-icon') && s.includes('.reason'))).toEqual([]);
      expect(q(h, '.title-row .reason')).toBeNull();
    });

    it('H-669 desktop: Copy missing list is on the Missing heading row ("Missing" with the "11 copies" chip), right-aligned, after the heading in focus order; tablet keeps it under the list', async () => {
      const h = await setup(URL_);
      await openMissing(h);
      const head = q(h, '.tabpanel app-deck-missing .missing-head')!;
      expect(text(head.querySelector('h2'))).toBe('Missing, 11 copies');
      const order = Array.from(head.children).map((c) => c.tagName.toLowerCase() + '.' + c.className.split(' ')[0]);
      expect(order).toEqual(['h2.missing-title', 'div.actions']);
      expect(Array.from(head.querySelectorAll('button')).map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Copy missing list', 'More copy options', 'Add missing cards to wishlist']);
      const st = cssRules((s) => s.includes('.missing-head') && !s.includes('.missing-title') && !s.includes('.own'))[0].style;
      expect([st.getPropertyValue('display'), st.getPropertyValue('justify-content')]).toEqual(['flex', 'space-between']);
      expect(qa(h, '.tabpanel .copy-main')).toHaveLength(1);
      TestBed.resetTestingModule();
      const t = await setup(URL_, { width: 'tablet' });
      expect(q(t, 'header.deck-header .copy-main')).toBeNull();
      expect(q(t, '.missing-flow app-deck-missing .missing-head')).toBeNull();
      expect(q(t, '.missing-flow app-deck-missing .copy .copy-main')).not.toBeNull();
    });

    it('H-468 (10): below 64rem a press opens the dialog and sets no "Showing" status', async () => {
      const h = await setup(URL_, { width: 'tablet' });
      tile(h, 'main:lightning rush').click();
      await settle(h);
      expect(dialogEl()).not.toBeNull();
      expect(text(q(h, 'p[role="status"].visually-hidden'))).toBe('');
    });
  });

  // H-721: the H-665 card-name lock tests (SPEC-008 SHARE-080…094, OWN-121) are gone with the per-name locks
  // (SPEC-015 COPY-050, SPEC-005 OWN-144: locks are per deck only).
  describe('formats (H-720: SPEC-005 OWN-149…151, ACs 65 to 67; SPEC-002 LEGAL-F08)', () => {
    const at = (iso: string) => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(`${iso}T12:00:00`));
    };
    afterEach(() => vi.useRealTimers());
    /** A fresh page on `deck` (a second call in one test starts a new test module: the "after" state of AC 65, 67). */
    const open = (deck: UserDeck) => {
      TestBed.resetTestingModule();
      return setup(`/decks/${deck.id}`, { decks: [deck], catalog: FORMAT_CATALOG, legality: FORMAT_DATA, owned: {} });
    };
    const banOn = (h: RouterTestingHarness, cardKey: string) => text(tile(h, `main:${cardKey}`).querySelector('app-status-label')) || null;

    it('OWN-158 (b) / SPEC-005 AC 82: the compact phone tile carries the short ban label ("Banned") and the short count over the art; the name ends ", banned" (H-1422 C33: no date)', async () => {
      at('2026-11-28');
      const h = await open(FORMAT_DECK);
      const t = tile(h, 'main:fight or flight');
      expect(text(t.querySelector('.compact-ban'))).toBe('Banned');
      expect(t.querySelector('.compact-ban')!.getAttribute('aria-hidden')).toBe('true');
      expect(t.getAttribute('aria-label')).toMatch(/, banned$/);
    });

    it('SPEC-005 AC 76 (OWN-155 (a), (c)): a Standard deck shows label "Standard", the Standard verdict, Rule check, Standard Banned chip and no 2v2 text or chip', async () => {
      at('2026-11-28');
      const h = await open(FORMAT_DECK);
      expect(text(q(h, '.deck-format'))).toBe('Format: Standard');
      expect(text(q(h, '.legality'))).toBe('Not legal in Standard');
      expect(qa(h, '.meta-line .format-chip')).toHaveLength(0);
      expect(text(root(h))).not.toContain('2v2');
      expect(Array.from(qa(h, '.meta-line button')).map(text)).toEqual(['Rule check', 'Test draw']);
      expect(banOn(h, 'fight or flight')).toBe('Banned');
    });

    it('SPEC-005 AC 77 (OWN-155 (a), (c)): a 2v2 deck shows label "2v2" and no verdict, Rule check, chip or ban chip, at any date', async () => {
      const deck = deckOf(formatInput([{ name: 'Stealthy Pursuer', qty: 3 }]), { format: '2v2' });
      for (const day of ['2026-11-28', '2026-11-20']) {
        at(day);
        const h = await open(deck);
        expect(text(q(h, '.deck-format'))).toBe('Format: 2v2');
        expect(q(h, '.legality')).toBeNull();
        expect(qa(h, '.meta-line button').map(text)).toEqual(['Test draw']); // SPEC-023 DRAW-010: every format
        expect(qa(h, '.format-chip')).toHaveLength(0);
        expect(qa(h, 'app-deck-card-tile app-status-label')).toHaveLength(0);
        expect(banOn(h, 'stealthy pursuer')).toBeNull();
        expect(text(root(h))).not.toContain("The ban list couldn't load");
      }
      // Fight or Flight: legal in 2v2 on the first day, banned on the second; neither shows.
      for (const day of ['2026-11-28', '2026-12-26']) {
        at(day);
        const h = await open({ ...FORMAT_DECK, format: '2v2' });
        expect(banOn(h, 'fight or flight')).toBeNull();
      }
    });
  });

  describe('Add to wishlist (H-729, OWN-152, WISH-050…056)', () => {
    const JINX_ID = '0b7c0000-0000-4000-8000-0000000000c1';
    const twoRush = (id: string, name: string) => makeDeck(id, name, { main: [['Lightning Rush', 2]] });
    const addButton = (h: RouterTestingHarness) => q(h, '[data-test="add-to-wishlist"]');
    const wishes = async () => ((await stores.wishlist.load())?.entries ?? []).map((e) => [e.cardKey, e.want, e.anyPrinting]);
    const press = async (h: RouterTestingHarness) => {
      addButton(h)!.click();
      await settle(h);
    };

    it('SPEC-005 AC 68 / OWN-152 (b), (c), (e) / WISH-050…054: one press adds, a second adds nothing, a second deck sums to Want 4; the deck is unchanged', async () => {
      const decks = [twoRush(JINX_ID, 'Jinx Aggro'), twoRush(DETAIL_DECK_ID, 'Kennen Tempo')];
      const h = await setup(`/decks/${JINX_ID}`, { decks, owned: {} });
      await openMissing(h);
      const deckBefore = backend.get(`${STORAGE_KEYS.deckPrefix}${JINX_ID}`);
      const foldersBefore = backend.get(STORAGE_KEYS.folders);
      const button = addButton(h)!;
      expect(text(button)).toBe('Add to wishlist');
      expect(button.getAttribute('aria-label')).toBe('Add missing cards to wishlist');
      expect(button.getAttribute('aria-disabled')).not.toBe('true');
      // OWN-152 (a): on the Missing heading row, after Copy missing list.
      expect(button.closest('.missing-head')).not.toBeNull();
      expect(button.previousElementSibling?.querySelector('.copy-main')).not.toBeNull();
      await press(h);
      expect(dialogEl()).toBeNull(); // WISH-050: no dialog
      expect(snack()).toBe('Added 1 card.');
      expect(text(snackAction())).toBe('Undo');
      expect(await wishes()).toEqual([['lightning rush', 2, true]]);
      await press(h);
      expect(snack()).toBe('Already on your wishlist.');
      expect(await wishes()).toEqual([['lightning rush', 2, true]]);
      expect(backend.get(`${STORAGE_KEYS.deckPrefix}${JINX_ID}`)).toBe(deckBefore);
      expect(backend.get(STORAGE_KEYS.folders)).toBe(foldersBefore);
      await h.navigateByUrl(URL_);
      await settle(h);
      await openMissing(h);
      await press(h);
      expect(await wishes()).toEqual([['lightning rush', 4, true]]);
    });

    it('SPEC-016 AC 6 / WISH-051 / WISH-054 (a), (c): a free copy is left out and said so; Undo takes back what the press added', async () => {
      const h = await setup(URL_, { decks: [twoRush(DETAIL_DECK_ID, 'Kennen Tempo')], owned: { 'Lightning Rush': 1 } });
      await openMissing(h);
      await press(h);
      expect(snack()).toBe(
        "Added 1 card. 1 missing copy wasn't added because you already have it free.",
      );
      expect(await wishes()).toEqual([['lightning rush', 1, true]]);
      snackAction()!.click();
      await settle(h);
      expect(await wishes()).toEqual([]);
    });

    it('OWN-152 / WISH-054 (a) / H-1050 (b): Undo in the "Added …" notice puts focus back on Add to wishlist, not <body>', async () => {
      const h = await setup(URL_, { decks: [twoRush(DETAIL_DECK_ID, 'Kennen Tempo')], owned: {} });
      await openMissing(h);
      addButton(h)!.focus();
      await press(h);
      expect(text(snackAction())).toBe('Undo');
      snackAction()!.focus();
      snackAction()!.click();
      await settle(h);
      expect(await wishes()).toEqual([]);
      expect(document.activeElement).toBe(addButton(h));
    });

    it('SPEC-005 AC 69 / OWN-152 (d) / WISH-055: a complete deck has no button', async () => {
      const h = await setup(URL_, { owned: DETAIL_ALL_OWNED });
      await openMissing(h);
      expect(addButton(h)).toBeNull();
    });

    it('SPEC-005 AC 69 / OWN-152 (d) / WISH-055: a read-only deck missing 1 card shows the button and it works', async () => {
      const newer = { ...makeDeck(DETAIL_DECK_ID, 'Kennen Tempo', { main: [['Lightning Rush', 1]] }), schemaVersion: 2 };
      const key = `${STORAGE_KEYS.deckPrefix}${DETAIL_DECK_ID}`;
      const record = JSON.stringify(newer);
      const h = await setup(URL_, { decks: [], owned: {}, raw: { [key]: record } });
      expect(q(h, '#edit-cards-reason')).not.toBeNull(); // read-only
      await openMissing(h);
      await press(h);
      expect(snack()).toBe('Added 1 card.');
      expect(await wishes()).toEqual([['lightning rush', 1, true]]);
      expect(backend.get(key)).toBe(record);
    });

    it('H-758 / WISH-052 / WISH-043: a read-only deck keeps what it added through another deck, the stepper, a Printing change and an import', async () => {
      const RO_ID = '0b7c0000-0000-4000-8000-0000000000c2';
      const newer = { ...makeDeck(RO_ID, 'Newer Deck', { main: [['Lightning Rush', 1]] }), schemaVersion: 2 };
      const h = await setup(`/decks/${RO_ID}`, {
        decks: [twoRush(DETAIL_DECK_ID, 'Kennen Tempo')],
        owned: {},
        raw: { [`${STORAGE_KEYS.deckPrefix}${RO_ID}`]: JSON.stringify(newer) },
      });
      const visit = async (url: string) => {
        await h.navigateByUrl(url);
        await settle(h);
        await openMissing(h);
        await press(h);
      };
      await openMissing(h);
      await press(h);
      await visit(URL_);
      expect(await wishes()).toEqual([['lightning rush', 3, true]]);
      await visit(`/decks/${RO_ID}`);
      expect(snack()).toBe('Already on your wishlist.');
      expect(await wishes()).toEqual([['lightning rush', 3, true]]);

      const wishlist = TestBed.inject(Wishlist);
      const entry = async () => (await stores.wishlist.load())!.entries[0];
      const { id } = await entry();
      await wishlist.setWant(id, 4);
      expect((await entry()).fromDecks[RO_ID]).toBe(1);
      const printingId = DETAIL_CATALOG.cards['lightning rush'].defaultPrintingId;
      await wishlist.setPrinting(id, printingId);
      expect((await entry()).fromDecks[RO_ID]).toBe(1);
      await wishlist.setPrinting(id, 'any');
      const before = await stores.collection.load();
      const after = makeInput(DETAIL_CATALOG, { owned: { 'Lightning Rush': 1 } }).collection;
      await wishlist.applyImport(stores, before, after, null, await stores.decks.list(), DETAIL_CATALOG);
      expect((await entry()).want).toBe(3);
      expect((await entry()).fromDecks[RO_ID]).toBe(1);
    });

    it('SPEC-005 AC 69 / WISH-055 / WISH-083: an unreadable wishlist keeps the button focusable; a press says why and writes nothing', async () => {
      const record = JSON.stringify({ schemaVersion: 2, updatedAt: '', entries: [] });
      const h = await setup(URL_, { raw: { [STORAGE_KEYS.wishlist]: record } });
      await openMissing(h);
      expect(addButton(h)!.getAttribute('aria-disabled')).toBe('true');
      expect(addButton(h)!.hasAttribute('disabled')).toBe(false);
      await press(h);
      expect(snack()).toBe('Wishlist unreadable.');
      expect(backend.get(STORAGE_KEYS.wishlist)).toBe(record);
    });

    it('WISH-055: unreadable folders give the COPY-026 reason and write nothing', async () => {
      const h = await setup(URL_, { raw: { [STORAGE_KEYS.folders]: '{not json' } });
      await openMissing(h);
      expect(addButton(h)!.getAttribute('aria-disabled')).toBe('true');
      await press(h);
      expect(snack()).toBe(COPIES_UNREADABLE);
      expect(backend.get(STORAGE_KEYS.wishlist) ?? null).toBeNull();
    });

    it('OWN-152 (a) / OWN-161: below 64rem the button sits under the missing list, after Copy missing list, inside the disclosure', async () => {
      const h = await setup(URL_, { width: 'phone' });
      expect(q(h, '.missing-flow [data-test="add-to-wishlist"]')!.closest('.block')!.hasAttribute('hidden')).toBe(true);
      const button = q(h, '.missing-flow [data-test="add-to-wishlist"]')!;
      expect(button.closest('.missing-head')).toBeNull();
      expect(button.previousElementSibling?.querySelector('.copy-main')).not.toBeNull();
    });
  });
});

describe('Deck detail: Deck stats (H-730, SPEC-005 OWN-129…138, ACs 54, 58; header card RJ 2026-12-01)', () => {
  const STATS_URL = '/decks/deck-stats-fixture';
  const statsSetup = (s: Setup = {}) => setup(STATS_URL, { decks: [statsFixtureDeck()], catalog: statsFixtureCatalog(), owned: {}, ...s });
  const card = (h: RouterTestingHarness) => q(h, 'app-deck-stats-compact')!;
  const expand = async (h: RouterTestingHarness) => {
    card(h).querySelector<HTMLButtonElement>('.expand')!.click();
    await settle(h);
    return dialogEl()!.querySelector<HTMLElement>('app-deck-stats')!;
  };

  for (const width of ['desktop', 'tablet', 'phone'] as const) {
    it(`RJ 2026-12-01: a compact Deck stats card in the header; Expand opens the full stats in a dialog (${width})`, async () => {
      const h = await statsSetup({ width });
      expect(q(h, '.header-body app-deck-stats-compact')).not.toBeNull();
      expect(q(h, 'app-deck-stats')).toBeNull(); // no full section on the page any more
      expect(text(card(h).querySelector('h2'))).toBe('Deck stats');
      expect(text(card(h).querySelector('.line'))).toBe('13 cards, Average might 2.2');
      expect(card(h).querySelectorAll('.bars .col').length).toBe(9);
      const full = await expand(h);
      expect(text(dialogEl()!.querySelector('h2'))).toBe('Deck stats');
      expect(full.querySelectorAll('.chart .col').length).toBe(9);
      expect(text(full.querySelector('.might-value'))).toBe('2.2');
      expect(text(full.querySelector('.list-head'))).toBe('13 cards');
      expect(full.querySelector('.disclosure')).toBeNull();
    });
  }

  it('the card sits in the header, after the deck info and before the section bar', async () => {
    const h = await statsSetup();
    const info = q(h, '.header-info')!;
    const bar = q(h, '.deck-bar')!;
    expect(info.compareDocumentPosition(card(h)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card(h).compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(q(h, '.panel app-deck-stats-compact')).toBeNull();
  });

  it('OWN-129 / AC 58 the stats still show while ownership is unavailable', async () => {
    const h = await statsSetup({ corruptCollection: true });
    expect(text(card(h).querySelector('.line'))).toBe('13 cards, Average might 2.2');
  });

  it('OWN-137 (b), H-1422 DECK-C13: card data not loaded hides the Deck stats card (no stat can show); the header is one column', async () => {
    const h = await statsSetup({ catalogError: true });
    expect(q(h, 'app-deck-stats-compact')).toBeNull();
    expect(q(h, '.header-body')!.classList).toContain('header-body--solo');
  });

  it('OWN-138 (b) recomputes on store changes', async () => {
    const h = await statsSetup();
    const d = statsFixtureDeck();
    await stores.raw.decks.put({ ...d, main: d.main.filter((e) => e.cardKey !== 'st-g') });
    dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_KEYS.deckPrefix}${d.id}` }));
    await new Promise((r) => setTimeout(r, 50));
    await settle(h);
    // G (2 copies at energy 0) is gone: no 0 bar, 11 counted.
    expect(card(h).querySelectorAll('.bars .col').length).toBe(8);
    expect(text(card(h).querySelector('.line'))).toMatch(/^11 cards, Average might \d\.\d$/);
    const full = await expand(h);
    expect(full.querySelectorAll('.chart .col').length).toBe(8);
    expect(text(full.querySelector('.list-head'))).toBe('11 cards');
  });
});

/** H-699: the window's history entry of a deck card dialog left through a link; the router reads it after a Back. */
function leaveReopenRecord(kind: string, id: string): void {
  history.replaceState({ riftDialog: 'd-reopen', riftDialogReopen: { kind, id, token: 'd-reopen' } }, '');
}

describe('Deck detail: the card dialog reopened by Back (H-1505, H-699)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('H-1505 / OWN-113 phone: it waits for the running route view transition, then opens once', async () => {
    let finish: () => void = () => undefined;
    try {
      const h = await setup(URL_, { width: 'phone' });
      const id = q(h, '[data-card]')!.dataset['card']!;
      TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
      await h.navigateByUrl('/changelog');
      leaveReopenRecord(DECK_CARD_DIALOG_KIND, id);
      trackRouteTransition(new Promise<void>((r) => (finish = r)));
      TestBed.inject(Location).back();
      await vi.waitFor(async () => {
        await settle(h);
        expect(TestBed.inject(Router).url).toBe(URL_);
        expect(q(h, '[data-card]')).not.toBeNull(); // the page has its data again
      });
      await new Promise((r) => setTimeout(r, 300)); // the scroll restore before the dialog is over
      await settle(h);
      expect(document.querySelector('mat-dialog-container')).toBeNull(); // not while the transition runs
      finish();
      await vi.waitFor(async () => {
        await settle(h);
        expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
      });
    } finally {
      finish();
      history.replaceState(null, '');
    }
  });
});

describe('Deck detail: Hide from friends (SPEC-018 FRND-041, FRND-044…046; H-833)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('FRND-041 / FRND-046: More → Hide from friends hides the deck, shows the mark and "Hidden from friends." with Undo; Undo shows it again', async () => {
    const h = await setup(URL_);
    expect(q(h, 'app-hidden-badge')).toBeNull();
    await openMore(h);
    const item = menuItem('Hide from friends');
    expect(item.getAttribute('title')).toBe("Friends won't see this deck or the cards in it.");
    item.click();
    await settle(h, 10);
    expect((await stores.sharing.load())!.hiddenDecks[DETAIL_DECK_ID]).toMatchObject({ h: true });
    expect(text(q(h, 'app-hidden-badge'))).toBe('Hidden from friends');
    expect(snack()).toBe('Hidden from friends.');
    snackAction()!.click();
    await settle(h, 10);
    expect((await stores.sharing.load())!.hiddenDecks).toEqual({});
    expect(q(h, 'app-hidden-badge')).toBeNull();
    await openMore(h);
    expect(menuItem('Hide from friends')).toBeTruthy();
  });

  it('FRND-044: hide is not a lock: a locked deck stays locked, and Show to friends works on it', async () => {
    const h = await setup(URL_, { owned: DETAIL_ALL_OWNED, locks: [DETAIL_DECK_ID] });
    await openMore(h);
    menuItem('Hide from friends').click();
    await settle(h, 10);
    expect((await stores.locks.load())!.locks.map((l) => l.deckId)).toContain(DETAIL_DECK_ID);
    await openMore(h);
    const show = menuItem('Show to friends');
    expect(show.disabled).toBeFalsy();
    show.click();
    await settle(h, 10);
    expect(snack()).toBe('Shown to friends.');
    expect((await stores.sharing.load())!.hiddenDecks).toEqual({});
  });

  const hideFirst = async () =>
    stores.sharing.save({ schemaVersion: 1, updatedAt: '2026-12-05T10:00:00.000Z', hiddenDecks: { [DETAIL_DECK_ID]: { h: true, t: Date.now() - 1000 } }, hiddenFolders: {}, hiddenCards: {} });
  async function deleteDeck(h: RouterTestingHarness): Promise<void> {
    await openMore(h);
    menuItem('Delete').click();
    await settle(h);
    Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === 'Delete')!.click();
    await settle(h, 10);
  }

  it('FRND-045 (a) / SPEC-018 AC 13: deleting a hidden deck keeps hiddenDecks[id] during the Undo window and tombstones it only when the window ends', async () => {
    const h = await setup(URL_);
    await hideFirst();
    await deleteDeck(h);
    expect(await stores.decks.get(DETAIL_DECK_ID)).toBeNull();
    expect((await stores.sharing.load())!.hiddenDecks[DETAIL_DECK_ID]).toMatchObject({ h: true }); // window still open
    TestBed.inject(MatSnackBar).dismiss(); // the 10 s window ends without Undo
    await settle(h, 10);
    await vi.waitFor(async () => expect((await stores.sharing.load())!.hiddenDecks).toEqual({}));
    expect((await stores.log.load())!.sharing![`d:${DETAIL_DECK_ID}`]).toMatchObject({ deleted: true });
  });

  it('FRND-045 (a) / SPEC-018 AC 13: Undo of a hidden deck\'s delete brings it back still hidden', async () => {
    const h = await setup(URL_);
    await hideFirst();
    await deleteDeck(h);
    snackAction()!.click();
    await settle(h, 10);
    expect(await stores.decks.get(DETAIL_DECK_ID)).not.toBeNull();
    expect((await stores.sharing.load())!.hiddenDecks[DETAIL_DECK_ID]).toMatchObject({ h: true });
  });

  it('FRND-045 (d): Duplicate of a hidden deck starts hidden', async () => {
    const h = await setup(URL_);
    await openMore(h);
    menuItem('Hide from friends').click();
    await settle(h, 10);
    await openMore(h);
    menuItem('Duplicate').click();
    await settle(h, 10);
    const copy = (await stores.decks.list()).find((d) => d.name === 'Kennen Tempo (copy)')!;
    expect(Object.keys((await stores.sharing.load())!.hiddenDecks).sort()).toEqual([DETAIL_DECK_ID, copy.id].sort());
  });
});

/** H-1104 "I own this deck" on Deck detail: SPEC-005 OWN-174 to OWN-177, ACs 100 to 105, with SPEC-003 IMP-085 (g), (i). */
describe('I own this deck (H-1104)', () => {
  const GUST = 'gust';
  const ionCard = ION_CATALOG.cards[ION];
  const catalog: CollectionCatalogView = {
    ...ION_CATALOG,
    cards: { ...ION_CATALOG.cards, [GUST]: { ...ionCard, cardKey: GUST, name: 'Gust', printingIds: ['OGN-169'], defaultPrintingId: 'OGN-169' } },
    printings: { ...ION_CATALOG.printings, 'OGN-169': { ...ION_CATALOG.printings['OGN-012'], printingId: 'OGN-169', cardKey: GUST, publicCode: 'OGN-169' } },
  };
  const own = (ion: number, gust: number, catalogVersion = 'test'): StoredCollection => ({
    schemaVersion: 1,
    updatedAt: '2026-11-24T00:00:00.000Z',
    catalogVersion,
    cards: {
      [ION]: { quantity: ion, byPrinting: { 'OGN-012': ion } },
      ...(gust ? { [GUST]: { quantity: gust, byPrinting: { 'OGN-169': gust } } } : {}),
    },
  });
  const kennen = (over: Partial<UserDeck> = {}): UserDeck => ({
    ...ionDeck(KENNEN, 'Kennen Tempo', 3),
    main: [ionEntry(3), { cardKey: GUST, name: 'Gust', qty: 2 }],
    ...over,
  });
  /** Another deck that holds 3 Ion Arc (AC 102). */
  const jinx = ionDeck(JINX, 'Jinx Aggro', 3, { [ION]: { 'OGN-012': 3 } });
  const PATH = `/decks/${KENNEN}`;

  /** The example data: 1 Ion Arc free in Main binder, 2 Gust free in Card Inbox, 3 Ion Arc in Jinx Aggro. */
  async function open(s: Setup & { collection?: StoredCollection; binder?: number; closed?: boolean } = {}) {
    const binder = s.binder ?? 1;
    const h = await setup(PATH, {
      decks: [jinx, kennen()],
      catalog,
      owned: null,
      ...s,
      raw: {
        [STORAGE_KEYS.collection]: JSON.stringify(s.collection ?? own(4, 2)),
        [STORAGE_KEYS.folders]: JSON.stringify(ionFolders(binder ? { [MAIN_BINDER]: { [ION]: { 'OGN-012': binder } } } : {})),
        ...(s.raw ?? {}),
      },
    });
    if (!s.closed) {
      if (s.width && s.width !== 'desktop') q(h, '[data-test="missing-toggle"]')?.click();
      else q(h, '#deck-tab-missing')?.click();
      await settle(h);
    }
    return h;
  }
  const button = (h: RouterTestingHarness) => q(h, '[data-test="own-deck"]');
  const dlg = (sel: string) => dialogEl()?.querySelector<HTMLElement>(sel) ?? null;
  const press = async (h: RouterTestingHarness) => {
    button(h)!.focus();
    button(h)!.click();
    await settle(h);
  };
  const cards = async () => (await stores.collection.load())!.cards;

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('OWN-174 (a), (b) AC 100 (desktop): the first control of the Missing tab, under its heading, the only filled button; not in the menu', async () => {
    const h = await open();
    const area = q(h, '.tabpanel app-deck-missing')!;
    expect(text(button(h))).toBe('I own this deck');
    expect(area.querySelector('button')).toBe(button(h));
    expect(['missing-title', 'own', 'actions'].map((c, i) => area.querySelector('.missing-head')!.children[i].classList.contains(c))).toEqual([true, true, true]);
    expect(area.querySelector('.missing-head')!.children).toHaveLength(3);
    expect(area.querySelectorAll('.mat-mdc-unelevated-button')).toHaveLength(1);
    await openMore(h);
    expect(menuItems().map(text).some((t) => t.includes('own this deck'))).toBe(false);
  });

  it('OWN-174 (a) / OWN-161 AC 100 (phone): the first row of the opened block, hidden with it while collapsed', async () => {
    const h = await open({ width: 'phone', closed: true });
    const block = button(h)!.closest<HTMLElement>('.block')!;
    expect(block.hidden).toBe(true);
    q(h, '[data-test="missing-toggle"]')!.click();
    await settle(h);
    expect(block.hidden).toBe(false);
    expect(block.firstElementChild).toBe(button(h));
  });

  it('OWN-174 (c) AC 101: no button with nothing missing or enough free copies', async () => {
    const full = await open({ decks: [kennen({ copies: { [ION]: { 'OGN-012': 3 }, [GUST]: { 'OGN-169': 2 } } })], collection: own(3, 2), binder: 0 });
    expect(text(q(full, 'app-deck-missing'))).toContain('All cards available');
    expect(button(full)).toBeNull();
    TestBed.resetTestingModule();
    const free = await open({ decks: [kennen()], collection: own(3, 2), binder: 3 });
    expect(q(free, '[data-test="fill-free"]')).not.toBeNull();
    expect(button(free)).toBeNull();
  });

  it('OWN-174 (c) AC 101: no button on a locked deck', async () => {
    const h = await open({ raw: { [STORAGE_KEYS.locks]: JSON.stringify(lockedDecks(KENNEN)) } });
    expect(q(h, 'app-deck-missing')).not.toBeNull();
    expect(button(h)).toBeNull();
  });

  it('OWN-174 (c) AC 101: no button on a read-only deck', async () => {
    const h = await open({ decks: [jinx], raw: { [`${STORAGE_KEYS.deckPrefix}${KENNEN}`]: JSON.stringify({ ...kennen(), schemaVersion: 2 }) } });
    expect(text(q(h, 'h1'))).toBe('Kennen Tempo');
    expect(button(h)).toBeNull();
  });

  it('OWN-174 (c) AC 101: no button while the collection, the folders or the card data can not be read', async () => {
    const cases: Setup[] = [{ raw: { [STORAGE_KEYS.collection]: '{not json' } }, { raw: { [STORAGE_KEYS.folders]: '{not json' } }, { catalogError: true }];
    for (const s of cases) {
      TestBed.resetTestingModule();
      const h = await open(s);
      expect(text(q(h, 'h1'))).toBe('Kennen Tempo');
      expect(button(h)).toBeNull();
    }
  });

  it('OWN-174 (c) AC 101: no button for a guest', async () => {
    const h = await open();
    expect(button(h)).not.toBeNull();
    TestBed.inject(AppStores).enterGuest(stores);
    await settle(h);
    expect(q(h, 'app-deck-missing')).not.toBeNull();
    expect(button(h)).toBeNull();
  });

  it('OWN-174 (c) AC 101: no button when only a card outside the card data is missing', async () => {
    const h = await open({ decks: [kennen({ main: [{ cardKey: 'old card', name: 'Old Card', qty: 1 }] })] });
    expect(text(q(h, '.lines'))).toContain('Old Card');
    expect(button(h)).toBeNull();
  });

  it('OWN-175 AC 102: the review of the example data, Old Card left out', async () => {
    const h = await open({ decks: [jinx, kennen({ main: [ionEntry(3), { cardKey: GUST, name: 'Gust', qty: 2 }, { cardKey: 'old card', name: 'Old Card', qty: 1 }] })] });
    await press(h);
    expect(text(dlg('h2'))).toBe('I own this deck');
    expect(text(dlg('.lede'))).toBe('These go into your collection and this deck. 3 free copies go in too.');
    expect(Array.from(dialogEl()!.querySelectorAll('.name')).map(text)).toEqual(['Ion Arc, 2 copies']);
    expect(text(dlg('.note'))).toBe('3 in other decks');
    expect(text(dlg('.left-out'))).toBe('Not in the card data, so not added: Old Card.');
    expect(text(dlg('.own-deck-confirm'))).toBe('Add 2 copies');
    expect(document.activeElement).toBe(dlg('.own-deck-confirm'));
  });

  it('OWN-174 (b): every icon in the Missing area\'s buttons is in the button\'s icon slot, centred beside its text', async () => {
    const h = await open();
    for (const sel of ['.own', '.fill', '.copy-main', '.wishlist-add']) {
      const icon = q(h, `app-deck-missing ${sel} app-icon`);
      expect([sel, icon?.parentElement?.matches(sel)]).toEqual([sel, true]);
    }
  });

  it('OWN-176 (e) AC 103: Cancel and Escape write nothing, ask nothing and put focus back on the button', async () => {
    const h = await open();
    const before = await cards();
    await press(h);
    dlg('.own-deck-cancel')!.click();
    await settle(h);
    expect(dialogEl()).toBeNull();
    expect(document.activeElement).toBe(button(h));
    await press(h);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await settle(h);
    expect(dialogEl()).toBeNull();
    expect(document.activeElement).toBe(button(h));
    expect(await cards()).toEqual(before);
  });

  it('OWN-176 (a) AC 103 / IMP-085 (g): Add 2 copies writes them, shows the notice with Undo, completes the deck and focuses the Missing heading', async () => {
    const h = await open();
    await press(h);
    dlg('.own-deck-confirm')!.click();
    await vi.waitFor(async () => {
      await settle(h, 2);
      expect(dialogEl()).toBeNull();
      expect(document.activeElement).toBe(q(h, 'app-deck-missing .missing-title'));
    });
    expect((await cards())[ION]).toEqual({ quantity: 6, byPrinting: { 'OGN-012': 4 } });
    expect(snack()).toContain('Added 2 copies of 1 card.');
    expect(text(snackAction())).toBe('Undo');
    expect(text(q(h, 'app-deck-missing'))).toContain('All cards available');
    expect(button(h)).toBeNull();
    expect(q(h, 'app-deck-missing .missing-title')!.tabIndex).toBe(-1);
  });

  const missingTitle = (h: RouterTestingHarness) => q(h, 'app-deck-missing .missing-title');
  /** Presses the notice's Undo as a pointer or the keyboard does: it has the focus. */
  const undo = async (h: RouterTestingHarness) => {
    expect(text(snackAction())).toBe('Undo');
    snackAction()!.focus();
    snackAction()!.click();
    await settle(h, 12);
  };
  const addAll = async (h: RouterTestingHarness) => {
    await press(h);
    dlg('.own-deck-confirm')!.click();
    await vi.waitFor(async () => {
      await settle(h, 2);
      expect(document.activeElement).toBe(missingTitle(h));
    });
  };

  for (const width of ['desktop', 'phone'] as const) {
    it(`OWN-176 (e) / H-2140 (${width}): Undo of "I own this deck" puts focus on the Missing heading, not <body>`, async () => {
      const h = await open({ width });
      await addAll(h);
      await undo(h);
      expect((await cards())[ION].quantity).toBe(4);
      expect(button(h)).not.toBeNull();
      expect(document.activeElement).toBe(missingTitle(h));
    });

    it(`OWN-143 / H-2140 (${width}): Fill with free copies takes its button away and puts focus on the Missing heading; its Undo does too`, async () => {
      const h = await open({ width, decks: [kennen()], collection: own(3, 2), binder: 3 });
      const fill = q(h, '[data-test="fill-free"]')!;
      fill.focus();
      fill.click();
      await settle(h, 12);
      expect(fill.isConnected).toBe(false);
      expect(document.activeElement).toBe(missingTitle(h));
      await undo(h);
      expect(q(h, '[data-test="fill-free"]')).not.toBeNull();
      expect(document.activeElement).toBe(missingTitle(h));
    });
  }

  it('H-2140: with the Missing tab closed, Undo puts focus on the first section heading', async () => {
    const h = await open();
    await addAll(h);
    q(h, '#deck-tab-card')!.click();
    await settle(h);
    expect(missingTitle(h)).toBeNull();
    await undo(h);
    expect((await cards())[ION].quantity).toBe(4);
    expect(q(h, 'app-deck-body .zone-title')).not.toBeNull();
    expect(document.activeElement).toBe(q(h, 'app-deck-body .zone-title'));
  });

  it('H-2140: focus the user has moved while Undo runs stays there', async () => {
    const h = await open();
    await addAll(h);
    snackAction()!.focus();
    snackAction()!.click();
    const more = q(h, 'button.more')!;
    more.focus();
    await settle(h, 12);
    expect((await cards())[ION].quantity).toBe(4);
    expect(document.activeElement).toBe(more);
  });

  it('OWN-176 (b) AC 104: closed while the write runs, a failure shows as a notice', async () => {
    const h = await open();
    let fail: (e: Error) => void = () => undefined;
    vi.spyOn(TestBed.inject(CollectionImport), 'commitOwnDeck').mockReturnValue(new Promise((_, reject) => (fail = reject)));
    await press(h);
    dlg('.own-deck-confirm')!.click();
    await settle(h);
    expect(text(dlg('.own-deck-confirm'))).toBe('Saving…');
    TestBed.inject(MatDialog).closeAll();
    await settle(h);
    expect(dialogEl()).toBeNull();
    expect(snack()).toBeNull();
    fail(new Error('full'));
    await settle(h);
    expect(snack()).toBe("Couldn't save. Try again.");
    expect(document.activeElement).toBe(button(h));
  });

  const ends: OwnDeckOutcome[] = [{ status: 'changed', list: { cards: [], leftOut: [] } }, { status: 'refused', reason: 'locked' }];
  for (const out of ends) {
    it(`OWN-176 (b): closed while saving, and the save ends as ${out.status}: "Decks changed. Try again." shows as a notice`, async () => {
      const h = await open();
      let end!: (o: OwnDeckOutcome) => void;
      vi.spyOn(TestBed.inject(CollectionImport), 'commitOwnDeck').mockReturnValue(new Promise((r) => (end = r)));
      await press(h);
      dlg('.own-deck-confirm')!.click();
      await settle(h);
      TestBed.inject(MatDialog).closeAll();
      await settle(h);
      expect(snack()).toBeNull();
      end(out);
      await settle(h);
      expect(snack()).toBe('Decks changed. Try again.');
    });
  }

  it('OWN-176 (d) AC 104: a free copy that arrived meanwhile writes nothing and gives the tile 1', async () => {
    const h = await open();
    await press(h);
    await stores.raw.collection.save({ ...own(5, 2), updatedAt: '2026-11-25T00:00:00.000Z' });
    dlg('.own-deck-confirm')!.click();
    await settle(h, 12);
    expect(text(dlg('.name'))).toBe('Ion Arc, 1 copy');
    expect(text(dlg('.changed'))).toBe('Decks changed. Try again.');
    expect((await cards())[ION].quantity).toBe(5);
  });

  it('OWN-176 (d): locked elsewhere while the review is open, it closes and the page shows the current state', async () => {
    const h = await open();
    await press(h);
    await stores.raw.locks.putRaw(lockedDecks(KENNEN));
    dlg('.own-deck-confirm')!.click();
    await settle(h, 12);
    expect(dialogEl()).toBeNull();
    expect(button(h)).toBeNull();
    expect(document.activeElement).toBe(q(h, 'app-deck-missing .missing-title'));
  });

  it('OWN-174 (c) AC 101 / IMP-085 (i): over test data the press asks "Remove test data first."; Cancel keeps it, Remove test data opens the review', async () => {
    const h = await open({ decks: [kennen()], collection: own(1, 0, 'test-data-150'), binder: 0 });
    await press(h);
    expect(text(dialogEl())).toContain('Remove test data first.');
    const choice = (label: string) => Array.from(dialogEl()!.querySelectorAll('button')).find((b) => text(b) === label)!;
    choice('Cancel').click();
    await settle(h);
    expect(dialogEl()).toBeNull();
    expect(document.activeElement).toBe(button(h));
    expect(await stores.collection.load()).not.toBeNull();
    await press(h);
    choice('Remove test data').click();
    await settle(h, 12);
    expect(text(dlg('h2'))).toBe('I own this deck');
    expect(Array.from(dialogEl()!.querySelectorAll('.name')).map(text)).toEqual(['Ion Arc, 3 copies', 'Gust, 2 copies']);
    expect(text(dlg('.lede'))).toBe('These go into your collection and this deck.');
  });
});
