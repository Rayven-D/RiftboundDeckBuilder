/**
 * SPEC-018 FRND-073 (H-1886) with FRND-052, FRND-053, FRND-059, FRND-069 to FRND-071, AC 37: a friend's deck page on the
 * shared deck body. The friend's view comes from the real `buildFriendView`, so hidden cards are gone as on the server.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { buildFriendView, type FriendView, type FriendViewInput } from '@shared/friend-view';
import { CardData } from '../../core/cards/card-data';
import { FriendViews } from '../../core/friends/friend-view.service';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, type FakeSync } from '../../core/friends/testing/fake-friends';
import { createBrowserStores, type BrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import type { CollectionCatalogView } from '../../core/decks/types';
import { generateLargeSample } from '../../shared/collection/sample-data';
import { DEVICE_STORAGE } from '../../shared/deck-detail/deck-body';
import { friendViewToStores } from '../../shared/friends/friend-view';
import { watchPresses } from '../../shared/second-press';
import { FriendDeck } from './friend-deck';

const sample = generateLargeSample(30);
const [kA, kB, kC, kD] = Object.keys(sample.catalog.cards);
const printing = (k: string) => sample.catalog.cards[k].defaultPrintingId;
const nameOf = (k: string) => sample.catalog.cards[k].name;
const card = (k: string, qty: number) => ({ cardKey: k, name: nameOf(k), qty });
const DECK = '11111111-1111-4111-8111-111111111111';
const ASOF = '2026-12-05T14:32:00.000Z';

/** Zoë's deck: Legend B (held), Main A ×3 (2 held) and D ×2 (hidden), Sideboard C ×1 (not held). */
function zoe(edit?: (input: FriendViewInput) => void): FriendView {
  const input: FriendViewInput = {
    uid: 'uB',
    username: 'Zoë',
    collection: {
      cards: {
        [kA]: { quantity: 2, byPrinting: { [printing(kA)]: 2 } },
        [kB]: { quantity: 1, byPrinting: { [printing(kB)]: 1 } },
        [kD]: { quantity: 1, byPrinting: {} },
      },
    },
    folders: { folders: [], placements: {} },
    decks: [
      {
        id: DECK,
        name: 'Open Deck',
        format: 'standard',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
        legend: card(kB, 1),
        champion: null,
        main: [card(kA, 3), card(kD, 2)],
        sideboard: [card(kC, 1)],
        runes: [],
        battlefields: [],
        copies: { [kA]: { [printing(kA)]: 2 }, [kB]: { [printing(kB)]: 1 }, [kD]: { u: 1 } },
      },
    ],
    locks: { locks: [] },
    wishlist: { entries: [] },
    sharing: { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [kD]: { h: true, t: 1 } } },
  };
  edit?.(input);
  return buildFriendView(input, ASOF);
}
const nothingHidden = (i: FriendViewInput) => void (i.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} });

@Component({
  imports: [FriendDeck],
  template: `
    <app-friend-deck [view]="view()" [stores]="stores()" [catalog]="catalog()" uid="uB" [name]="name()" deckId="${DECK}">
      <p class="test-banner">Banner</p>
    </app-friend-deck>
  `,
})
class Host {
  readonly view = signal<FriendView | null>(null);
  readonly stores = computed(() => {
    const v = this.view();
    return v ? friendViewToStores(v) : null;
  });
  readonly catalog = signal<CollectionCatalogView | null>(sample.catalog);
  readonly name = signal<string | null>('Zoë');
}

type Width = 'desktop' | 'phone';
let sync: FakeSync;
let stores: BrowserStores;
let notices: string[];
let clipboard: string[];
let f: ComponentFixture<Host>;

async function setup(view: FriendView | null = zoe(), width: Width = 'desktop'): Promise<HTMLElement> {
  sync = fakeSync(new FakeFriendsRemote(), { username: 'RJ Smith', uid: 'uA' });
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  // The viewer's own 9 copies of A never show on this page.
  await stores.raw.collection.save({ schemaVersion: 1, updatedAt: ASOF, catalogVersion: '', cards: { [kA]: { quantity: 9, byPrinting: { [printing(kA)]: 9 } } } });
  notices = [];
  clipboard = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void clipboard.push(t) }, configurable: true });
  const matches = (q: string) => q.includes(width === 'desktop' ? 'min-width' : 'max-width');
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      ...provideFakeFriends(sync),
      { provide: DEVICE_STORAGE, useValue: null },
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches } },
    ],
  });
  // Add to my decks fills the new deck by this catalog, never by the real card data (slow to load, and without these cards).
  vi.spyOn(TestBed.inject(CardData), 'loadCatalog').mockResolvedValue({ status: 'ok', catalog: sample.catalog });
  vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
    notices.push(m);
    return { onAction: () => of(), afterDismissed: () => of(), dismiss: () => undefined } as never;
  });
  f = TestBed.createComponent(Host);
  f.componentInstance.view.set(view);
  await settle();
  return f.nativeElement as HTMLElement;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await f.whenStable();
    f.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const overlay = () => document.querySelector<HTMLElement>('.cdk-overlay-container');
const dialogEl = () => document.querySelector<HTMLElement>('mat-dialog-container');
const tiles = (e: HTMLElement) => Array.from(e.querySelectorAll<HTMLButtonElement>('app-deck-card-tile button'));
const labels = (e: HTMLElement) => tiles(e).map((t) => t.getAttribute('aria-label'));

async function openMenu(e: HTMLElement): Promise<HTMLButtonElement[]> {
  e.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
  await settle();
  return Array.from(overlay()!.querySelectorAll<HTMLButtonElement>('[mat-menu-item]'));
}

/** FRND-073 (e), FRND-058: nothing of your own page's actions or of the viewer's own cards. */
function expectReadOnly(root: HTMLElement): void {
  const all = Array.from(root.querySelectorAll('button, a')).map((b) => `${txt(b)} ${b.getAttribute('aria-label') ?? ''}`);
  for (const gone of [/Edit cards/, /Lock/, /Fill/, /Move here/, /Rename/, /Duplicate/, /Hide from/, /Version history/, /Download/, /Delete/, /Rule check/, /Test draw/, /Copy missing/, /wishlist/i, /Remove friend/]) {
    expect(all.filter((l) => gone.test(l)), String(gone)).toEqual([]);
  }
  for (const gone of ['Your printings', 'Other decks using this card', 'You own', 'This deck']) expect(root.textContent).not.toContain(gone);
  expect(root.querySelector('a[href^="/collection"], a[href^="/decks"]')).toBeNull();
}

describe("A friend's deck page (FRND-073, H-1886)", () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  it('FRND-073 (a) / AC 37: one back link "Zoë\'s decks", the deck name as the only h1, the Read-only chip, the friend\'s copies and cards lines with the meter', async () => {
    const e = await setup();
    expect(Array.from(e.querySelectorAll('app-back-link a')).map((a) => [txt(a), a.getAttribute('href')])).toEqual([["Zoë's decks", '/friends/uB/decks']]);
    expect(Array.from(e.querySelectorAll('h1')).map(txt)).toEqual(['Open Deck']);
    expect(txt(e.querySelector('.deck-format'))).toBe('Format: Standard');
    expect(txt(e.querySelector('.read-only'))).toBe('Read-only');
    expect(txt(e.querySelector('.copies'))).toBe('3 of 5 copies available');
    expect(txt(e.querySelector('.cards'))).toBe('1 of 3 cards fully available');
    expect(e.querySelector<HTMLElement>('.meter-fill')!.style.width).toBe('60%');
    expect(e.querySelector('app-lock-badge')).toBeNull();
    expectReadOnly(e);
  });

  it('FRND-052: a locked deck shows the lock badge and "locked in"', async () => {
    const e = await setup(
      zoe((i) => {
        i.decks[0].main = [card(kA, 2)];
        i.decks[0].sideboard = [];
        i.locks = { locks: [{ deckId: DECK }] };
      }),
    );
    expect(txt(e.querySelector('app-lock-badge'))).toContain('Locked');
    expect(txt(e.querySelector('.copies'))).toBe('3 of 3 copies locked in');
  });

  it('FRND-053: hidden cards show as "2 cards hidden" under the copies lines and as the legality line; their name, zone and count are nowhere else', async () => {
    const e = await setup();
    expect(txt(e.querySelector('.summary .hidden-cards'))).toBe('2 cards hidden');
    expect(txt(e.querySelector('.legality'))).toBe('Legality not shown: 2 cards hidden');
    expect(e.textContent).not.toMatch(/Not legal|Not fully checked|Legal in/);
    expect(e.innerHTML).not.toContain(nameOf(kD));
    expect(e.innerHTML).not.toContain(kD);
    expect(txt(e.querySelector('#zone-main'))).toBe('Main Deck, 3 cards, 2 available');
  });

  it('FRND-053: with nothing hidden there is no hidden line and the normal legality line shows', async () => {
    const e = await setup(zoe(nothingHidden));
    expect(e.querySelector('.hidden-cards')).toBeNull();
    expect(e.textContent).not.toContain('Legality not shown');
    expect(txt(e.querySelector('.legality'))).not.toBe('');
    expect(txt(e.querySelector('.copies'))).toBe('4 of 7 copies available');
  });

  it('FRND-073 (c), (g): the section bar links to this page, Card / List view, six sections with "Empty", the friend\'s own counts, one Tab stop per section', async () => {
    const e = await setup();
    expect(e.querySelector('.section-nav a[data-zone="main"]')!.getAttribute('href')).toBe(`/friends/uB/decks/${DECK}#zone-main`);
    expect(e.querySelectorAll('.sections > section.zone')).toHaveLength(6);
    expect(txt(e.querySelector('#section-runes .empty-zone'))).toBe('Empty');
    // The viewer owns 9 of A; the friend holds 2 of 3.
    expect(labels(e).find((l) => l!.startsWith(nameOf(kA)))).toContain('2 of 3 available');
    expect(labels(e).find((l) => l!.startsWith(nameOf(kC)))).toContain('0 of 1 available');
    expect(e.querySelectorAll('#section-main [data-card][tabindex="0"]')).toHaveLength(1);
    Array.from(e.querySelectorAll<HTMLButtonElement>('.view-toggle button'))[1].click();
    await settle();
    expect(e.querySelectorAll('app-deck-card-row')).toHaveLength(3);
    expect(tiles(e)).toHaveLength(0);
  });

  it('FRND-073 (d) / FRND-071 (c) / AC 37: from 64rem the panel shows the first card; a press selects and opens no dialog; the Card tab holds only the friend\'s held copies', async () => {
    const e = await setup();
    const panel = e.querySelector<HTMLElement>('.tabpanel')!;
    expect(txt(panel.querySelector('h2'))).toBe(nameOf(kB));
    tiles(e).find((t) => t.getAttribute('aria-label')!.startsWith(nameOf(kA)))!.click();
    await settle();
    expect(dialogEl()).toBeNull();
    expect(txt(panel.querySelector('h2'))).toBe(nameOf(kA));
    expect(txt(panel.querySelector('.lead'))).toContain('2 of 3 available');
    expect(panel.querySelector('app-card-art .art')!.classList).toContain('art--full'); // OWN-171
    expect(panel.querySelector('app-card-facts')).not.toBeNull();
    expect(txt(e.querySelector('[role="status"]'))).toBe(`Showing ${nameOf(kA)}`);
    expectReadOnly(e);
  });

  for (const width of ['desktop', 'phone'] as const)
    it(`FRND-071 (c) / H-2150 (${width}): the details of a locked deck's card say "locked in", as its tile does`, async () => {
      const e = await setup(
        zoe((i) => {
          i.decks[0].main = [card(kA, 2)];
          i.decks[0].sideboard = [];
          i.locks = { locks: [{ deckId: DECK }] };
        }),
        width,
      );
      const tile = tiles(e).find((t) => t.getAttribute('aria-label')!.startsWith(nameOf(kA)))!;
      expect(txt(tile.querySelector('.labels'))).toBe('2 of 2 locked in');
      tile.click();
      await settle();
      const details = width === 'desktop' ? e.querySelector('.tabpanel')! : dialogEl()!;
      expect(txt(details.querySelector('h2'))).toBe(nameOf(kA));
      expect(txt(details.querySelector('.lead app-meta-chip .t'))).toBe('2 of 2 locked in');
    });

  it('FRND-073 (d): the Missing tab lists what the friend still needs, with no copy, wishlist or fill action and no hidden card', async () => {
    const e = await setup();
    e.querySelector<HTMLButtonElement>('#deck-tab-missing')!.click();
    await settle();
    const panel = e.querySelector<HTMLElement>('.tabpanel')!;
    expect(Array.from(panel.querySelectorAll('.lines li')).map(txt)).toEqual([`1 ${nameOf(kA)}`, `1 ${nameOf(kC)}`]);
    expect(panel.querySelector('button')).toBeNull();
    expect(panel.textContent).not.toContain(nameOf(kD));
  });

  it('FRND-073 (d) / FRND-071 / AC 27, AC 37: below 64rem Missing is the Show row, a press opens the read-only details, Next steps in section order and Close returns to the card last shown', async () => {
    const e = await setup(zoe(), 'phone');
    expect(e.querySelector('.panel')).toBeNull();
    const toggle = e.querySelector<HTMLButtonElement>('.missing-flow [data-test="missing-toggle"]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(e.querySelectorAll('.missing-flow button')).toHaveLength(1);
    expect(e.querySelector('a.trade')!.classList).toContain('trade--wide');
    // The tile keeps its partial fill; the details art is full colour.
    expect(tiles(e)[1].querySelector('app-card-art .art')!.classList).toContain('art--partial');
    tiles(e)[0].click();
    await settle();
    const step = (name: string) => dialogEl()!.querySelector<HTMLButtonElement>(`.step-bar button[aria-label="${name}"]`)!;
    expect(txt(dialogEl()!.querySelector('h2'))).toBe(nameOf(kB));
    expectReadOnly(dialogEl()!);
    expect(step('Previous card').disabled).toBe(true);
    step('Next card').click();
    await settle();
    expect(dialogEl()!.querySelector('app-card-art .art')!.classList).toContain('art--full');
    step('Next card').click();
    await settle();
    expect(txt(dialogEl()!.querySelector('h2'))).toBe(nameOf(kC));
    expect(txt(dialogEl()!.querySelector('.lead'))).toContain('Sideboard');
    expect(step('Next card').disabled).toBe(true); // the hidden card is not a step
    step('Previous card').click();
    await settle();
    expect(txt(dialogEl()!.querySelector('h2'))).toBe(nameOf(kA));
    expect(txt(dialogEl()!.querySelector('.lead'))).toContain('2 of 3 available');
    dialogEl()!.querySelector<HTMLButtonElement>('.close-button')!.click();
    await vi.waitFor(async () => {
      await settle();
      expect(dialogEl()).toBeNull();
      expect(document.activeElement).toBe(tiles(e)[1]);
    });
  });

  it('OWN-113, FRND-071 (f) / H-2154: in the deck card details, a press that reaches the last or the first card moves the focus to the other button', async () => {
    const e = await setup(zoe(), 'phone');
    tiles(e)[0].click();
    await settle();
    const step = (name: string) => dialogEl()!.querySelector<HTMLButtonElement>(`.step-bar button[aria-label="${name}"]`)!;
    // The style sheet hides the bar at jsdom's width, and jsdom puts no focus on what is hidden.
    dialogEl()!.querySelector<HTMLElement>('.step-bar')!.style.display = 'flex';
    for (const [name, other] of [
      ['Next card', 'Previous card'],
      ['Previous card', 'Next card'],
    ]) {
      for (let i = 0; i < 2; i++) {
        step(name).focus();
        step(name).click();
        await settle();
      }
      expect(step(name).disabled).toBe(true);
      expect(document.activeElement).toBe(step(other));
    }
  });

  it('FRND-073 (b): Trade with Zoë on the ownership row; offline it has no link and says why', async () => {
    const e = await setup();
    const trade = () => e.querySelector<HTMLAnchorElement>('.ownership-row > a.trade')!;
    expect(txt(trade())).toBe('Trade with Zoë');
    expect(trade().getAttribute('href')).toBe('/friends/trades/new?with=uB');
    sync.online.set(false);
    await settle();
    expect(trade().getAttribute('href')).toBeNull();
    expect(trade().getAttribute('aria-disabled')).toBe('true');
    expect(trade().getAttribute('title')).toBe("You're offline.");
  });

  it('FRND-073 (b) / FRND-059 / FRND-069: one More menu: Copy deck list, Add to my decks, divider, Refresh; Refresh fetches the view again', async () => {
    const e = await setup();
    expect(e.querySelectorAll('button.more')).toHaveLength(1);
    const open = vi.spyOn(TestBed.inject(FriendViews), 'open').mockResolvedValue();
    const items = await openMenu(e);
    expect(items.map(txt)).toEqual(['Copy deck list', 'Add to my decks', 'Refresh']);
    expect(items[2].previousElementSibling!.tagName).toBe('MAT-DIVIDER');
    items[2].click();
    expect(open).toHaveBeenCalledExactlyOnceWith('uB', true);
  });

  it('FRND-059: Copy deck list copies the visible cards only and says how many are hidden', async () => {
    const e = await setup();
    const open = vi.spyOn(TestBed.inject(FriendViews), 'open').mockResolvedValue();
    (await openMenu(e))[0].click();
    await settle();
    expect(open).not.toHaveBeenCalled(); // from the view on screen
    expect(clipboard).toEqual([`Legend:\n1 ${nameOf(kB)}\n\nMain Deck:\n3 ${nameOf(kA)}\n\nSideboard:\n1 ${nameOf(kC)}`]);
    expect(notices).toEqual(["Deck list copied. 2 hidden cards aren't in it."]);
  });

  it('FRND-070: Add to my decks makes one deck of the viewer\'s own with the visible cards; with no copies to move the notice offers Open', async () => {
    const e = await setup();
    await stores.raw.collection.save({ schemaVersion: 1, updatedAt: ASOF, catalogVersion: '', cards: {} });
    (await openMenu(e))[1].click();
    await vi.waitFor(() => expect(notices).toHaveLength(1)); // the notice comes last, after the save and the fill
    const mine = await stores.decks.list();
    expect(mine.map((d) => [d.name, d.main.map((c) => c.cardKey)])).toEqual([['Open Deck (from Zoë)', [kA]]]);
    expect(mine[0]).toMatchObject({ source: { kind: 'user', text: 'Copied from Zoë', url: null }, sourceFormat: 'manual', notes: '' });
    expect(notices).toEqual(["Added to your decks. 2 hidden cards weren't copied."]);
    expect(vi.mocked(TestBed.inject(MatSnackBar).open).mock.calls[0][1]).toBe('Open');
  });

  it('FRND-070 / H-2151: Add to my decks pressed twice adds one deck and opens no trade, though "Trade with Zoë" lies under the menu; a press elsewhere works', async () => {
    const e = await setup();
    watchPresses(); // the app's dialogs start it (app.config.ts)
    await stores.raw.collection.save({ schemaVersion: 1, updatedAt: ASOF, catalogVersion: '', cards: {} });
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const press = (x: number) => new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: 300 });
    const add = (await openMenu(e))[1];
    const trade = e.querySelector<HTMLAnchorElement>('.ownership-row > a.trade')!;
    add.dispatchEvent(press(500));
    trade.dispatchEvent(press(500));
    expect(go).not.toHaveBeenCalled();
    trade.dispatchEvent(press(600));
    expect(go).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(notices).toHaveLength(1));
    expect(await stores.decks.list()).toHaveLength(1);
  });

  it('FRND-070 / COPY-035: the viewer\'s own copies move into the new deck; the notice says so, with Undo and Open', async () => {
    const e = await setup();
    const undo = new Subject<void>();
    const both = vi
      .spyOn(TestBed.inject(MatSnackBar), 'openFromComponent')
      .mockReturnValue({ onAction: () => undo, afterDismissed: () => of(), dismiss: () => undefined } as never);
    (await openMenu(e))[1].click();
    await vi.waitFor(() => expect(both).toHaveBeenCalledTimes(1));
    const held = async () => (await stores.decks.list()).map((d) => d.copies?.[kA]?.[printing(kA)] ?? 0);
    expect(await held()).toEqual([3]);
    const data = both.mock.calls[0][1]!.data as { message: string; action: string; extra: { label: string; run: () => void } };
    expect([data.message, data.action, data.extra.label]).toEqual(["Added to your decks. 2 hidden cards weren't copied. 3 copies moved in.", 'Undo', 'Open']);
    const go = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    data.extra.run();
    expect(go).toHaveBeenCalledExactlyOnceWith(['/decks', (await stores.decks.list())[0].id]);
    undo.next();
    await vi.waitFor(async () => expect(await held()).toEqual([0]));
    expect(notices).toEqual([]);
  });

  it('FRND-069 / FRND-070 (f): offline, Add to my decks and Refresh are aria-disabled with "You\'re offline." and do nothing', async () => {
    const e = await setup();
    const open = vi.spyOn(TestBed.inject(FriendViews), 'open').mockResolvedValue();
    sync.online.set(false);
    await settle();
    const [, add, refresh] = await openMenu(e);
    for (const item of [add, refresh]) {
      expect(item.getAttribute('aria-disabled')).toBe('true');
      expect(txt(document.getElementById(item.getAttribute('aria-describedby')!))).toBe("You're offline.");
    }
    add.click();
    refresh.click();
    await settle();
    expect(open).not.toHaveBeenCalled();
    expect(await stores.decks.list()).toHaveLength(0);
  });

  it('FRND-073 (f): while loading, the back link and placeholders; an unknown name reads "Decks"; the page\'s banners sit between header and body', async () => {
    const e = await setup(null);
    f.componentInstance.name.set(null);
    await settle();
    expect(txt(e.querySelector('app-back-link'))).toBe('Decks');
    expect(e.querySelector('[aria-busy="true"] app-deck-skeleton')).not.toBeNull();
    expect(e.querySelectorAll('h1')).toHaveLength(1);
    expect(e.querySelector('app-deck-body')).toBeNull();
    f.componentInstance.view.set(zoe());
    await settle();
    expect(e.querySelector('app-deck-skeleton')).toBeNull();
    const banner = e.querySelector('.test-banner')!;
    expect(banner.compareDocumentPosition(e.querySelector('.deck-header')!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(banner.compareDocumentPosition(e.querySelector('.deck-bar')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('FRND-073 (f) / AC 37: a Refresh that finds the deck hidden shows "No longer shared." as the h1 under the back link, with focus on it', async () => {
    const e = await setup();
    e.querySelector<HTMLButtonElement>('button.more')!.focus();
    f.componentInstance.view.set(zoe((i) => (i.sharing = { hiddenDecks: { [DECK]: { h: true, t: 1 } }, hiddenFolders: {}, hiddenCards: {} })));
    await settle();
    expect(Array.from(e.querySelectorAll('h1')).map(txt)).toEqual(['No longer shared.']);
    expect(txt(e.querySelector('app-back-link'))).toBe("Zoë's decks");
    expect(e.textContent).not.toContain('Open Deck');
    expect(e.querySelector('button.more, a.trade, app-deck-body')).toBeNull();
    expect(document.activeElement).toBe(e.querySelector('h1'));
  });
});
