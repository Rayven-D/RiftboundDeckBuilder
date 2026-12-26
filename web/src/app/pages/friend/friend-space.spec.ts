/**
 * H-860 SPEC-018 FRND-001, FRND-025, FRND-050…059, FRND-067…070 (ACs 15, 18, 21, 24 in the page): a friend's space on
 * the generated test catalog with the gate open and a fake `getFriendView`.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { signal, type Provider, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { buildFriendView, type FriendView, type FriendViewInput } from '@shared/friend-view';
import { routes } from '../../app.routes';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { signInLater } from '../../core/cards/testing/sign-in-later';
import { FriendViews } from '../../core/friends/friend-view.service';
import { StandInPrices } from '../../core/prices/stand-in-prices';
import { makeDeck } from '../../core/decks/engine-fixtures';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, type FakeSync } from '../../core/friends/testing/fake-friends';
import { FakeTradesRemote, withTrades } from '../../core/trades/testing/fake-trades';
import { DECK_SAVE_TEXT } from '../../core/import/deck-import';
import { DeckStoreError } from '../../core/storage/local-stores';
import { createBrowserStores, type BrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import type { CollectionCatalogView } from '../../core/decks/types';
import { withStandIns } from '../../shared/cards/stand-ins';
import { APHELIOS, FURY, JARVAN, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../../shared/cards/testing/stand-in-fixtures';
import { generateLargeSample } from '../../shared/collection/sample-data';
import type { StoredCollection, UserDeck } from '../../shared/storage/records';

const sample = generateLargeSample(30);
const keys = Object.keys(sample.catalog.cards);
const [kA, kB, kC, kD] = keys;
const pA = sample.catalog.cards[kA].defaultPrintingId;
const pB = sample.catalog.cards[kB].defaultPrintingId;
const pC = sample.catalog.cards[kC].defaultPrintingId;
const nameOf = (k: string) => sample.catalog.cards[k].name;
const DECK = '11111111-1111-4111-8111-111111111111';
const LOCKED = '22222222-2222-4222-8222-222222222222';
const ASOF = '2026-12-05T14:32:00.000Z';

/** Zoë: A ×3 (1 Card Inbox, 2 in "Open Deck"), B ×2 in the locked deck, C ×1 (Card Inbox); D hidden (listed ×2). */
function zoe(edit?: (input: FriendViewInput) => void): FriendView {
  const input: FriendViewInput = {
    uid: 'uB',
    username: 'Zoë',
    collection: {
      cards: {
        [kA]: { quantity: 3, byPrinting: { [pA]: 3 } },
        [kB]: { quantity: 2, byPrinting: { [pB]: 2 } },
        [kC]: { quantity: 1, byPrinting: { [pC]: 1 } },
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
        legend: null,
        champion: null,
        main: [
          { cardKey: kA, name: nameOf(kA), qty: 3 },
          { cardKey: kD, name: nameOf(kD), qty: 2 },
        ],
        sideboard: [],
        runes: [],
        battlefields: [],
        copies: { [kA]: { [pA]: 2 }, [kD]: { u: 1 } },
      },
      {
        id: LOCKED,
        name: 'Locked Deck',
        format: 'standard',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        legend: null,
        champion: null,
        main: [{ cardKey: kB, name: nameOf(kB), qty: 2 }],
        sideboard: [],
        runes: [],
        battlefields: [],
        copies: { [kB]: { [pB]: 2 } },
      },
    ],
    locks: { locks: [{ deckId: LOCKED }] },
    wishlist: {
      entries: [
        { id: 'w_aaaaaa', cardKey: kA, printingId: pA, anyPrinting: true, want: 2, createdAt: '2026-12-02T00:00:00.000Z' },
        { id: 'w_bbbbbb', cardKey: kC, printingId: pC, anyPrinting: true, want: 1, createdAt: '2026-12-01T00:00:00.000Z' },
      ],
    },
    sharing: { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [kD]: { h: true, t: 1 } } },
  };
  edit?.(input);
  return buildFriendView(input, ASOF);
}

let remote: FakeFriendsRemote;
let sync: FakeSync;
let stores: BrowserStores;
let notices: string[];
/** The sign-in gate (open from the sync log on a cold load; closed on sign-out). */
let gateOpen: WritableSignal<boolean>;
/** H-1776: another catalog arrives while the page is open (the stand-in list was read). */
let arrive: (catalog: CollectionCatalogView) => void;

/** `wide` (default true): 64rem and wider, where a friend's deck and wishlist use the side panel. */
async function setup(
  path: string,
  opts: { reply?: FakeFriendsRemote['viewReply']; mine?: boolean; uid?: string | null; held?: Promise<void>; catalog?: CollectionCatalogView; myCards?: StoredCollection['cards']; myLocked?: UserDeck; realCards?: Provider[]; wide?: boolean } = {},
): Promise<RouterTestingHarness> {
  remote = new FakeFriendsRemote();
  remote.viewReply = opts.reply ?? (() => ({ ok: true, view: zoe() }));
  if (opts.held) {
    // The getFriendView answer waits for `held`.
    const held = opts.held;
    const answer = remote.friendView.bind(remote);
    remote.friendView = async (u: string) => {
      const r = answer(u);
      await held;
      return r;
    };
  }
  remote.emitFriends([]);
  // H-834: the trade screen reads trades. `uid: null` is a cold load: the gate is open from the sync log, the session not restored yet.
  sync = withTrades(fakeSync(remote, { username: 'RJ Smith', uid: opts.uid === undefined ? 'uA' : opts.uid }), new FakeTradesRemote());
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  if (opts.mine || opts.myCards) {
    // The viewer owns 2 of A (any printing) and none of C, or the test's own cards.
    await stores.raw.collection.save({ schemaVersion: 1, updatedAt: ASOF, catalogVersion: '', cards: opts.myCards ?? { [kA]: { quantity: 2, byPrinting: { [pA]: 2 } } } });
  }
  if (opts.myLocked) {
    await stores.raw.decks.put(opts.myLocked);
    await stores.raw.locks.putRaw({ schemaVersion: 3, updatedAt: ASOF, locks: [{ deckId: opts.myLocked.id, lockedAt: ASOF }] });
  }
  notices = [];
  let catalog = opts.catalog ?? sample.catalog;
  const sourceChanged = new Subject<void>();
  arrive = (next) => {
    catalog = next;
    sourceChanged.next();
  };
  const cardData: Partial<CardData> = {
    sourceChanged,
    checkPrintings: () => undefined,
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    loadBans: async () => null,
    loadLegalityData: async () => null,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      ...provideFakeFriends(sync, (gateOpen = signal(true))),
      ...(opts.realCards ?? [{ provide: CardData, useValue: cardData }]),
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: opts.wide !== false && q.includes('min-width'), breakpoints: {} }), isMatched: () => false } },
    ],
  });
  vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
    notices.push(m);
    return { onAction: () => of(), afterDismissed: () => of(), dismiss: () => undefined } as never;
  });
  const h = await RouterTestingHarness.create(path);
  await settle(h);
  return h;
}

async function settle(h: RouterTestingHarness) {
  for (let i = 0; i < 5; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const viewCalls = () => remote.calls.filter((c) => c.name === 'friendView').length;
const overlay = () => document.querySelector('.cdk-overlay-container') as HTMLElement | null;

/** Opens the deck's More actions menu and returns its Add to my decks item. */
async function openAdd(h: RouterTestingHarness): Promise<HTMLButtonElement> {
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  (el(h).querySelector('.title-row button.more') as HTMLButtonElement).click();
  await settle(h);
  return Array.from(overlay()!.querySelectorAll('[mat-menu-item]'))[1] as HTMLButtonElement;
}

async function pressAdd(h: RouterTestingHarness): Promise<void> {
  (await openAdd(h)).click();
  await settle(h);
}

/** The confirmation dialog answers `answer` (Remove / Cancel). */
function confirmDialogs(answer: boolean): void {
  vi.spyOn(TestBed.inject(MatDialog), 'open').mockImplementation((() => ({ afterClosed: () => of(answer) })) as never);
}

/** FRND-058 / AC 15: none of the owner's edit controls. */
function expectReadOnly(root: HTMLElement): void {
  const labels = Array.from(root.querySelectorAll('button, a')).map((b) => `${txt(b)} ${b.getAttribute('aria-label') ?? ''}`.trim());
  for (const banned of ['Move', 'Remove from folder', 'Delete', 'Lock', 'Hide', 'Edit cards', 'Rename', 'Add to wishlist', 'Fill', 'Select', 'Import', 'Download', 'New folder']) {
    expect(labels.filter((l) => l.split(' ').includes(banned.split(' ')[0]) && l.includes(banned))).toEqual([]);
  }
}

describe('Friend space (SPEC-018, H-860)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  it('FRND-001 / FRND-025 / FRND-069 / F7 the collection: friend name as h1, the "Read-only" chip with Refresh (no "Friend", no "As of"), Trade, sub-nav; title by name', async () => {
    const h = await setup('/friends/uB/collection');
    const e = el(h);
    expect(txt(e.querySelector('h1'))).toContain('Zoë');
    expect(txt(e.querySelector('.read-only'))).toBe('Read-only');
    expect(e.querySelector('.friend-word')).toBeNull();
    expect(e.textContent).not.toMatch(/As of /);
    expect(e.querySelector('button.refresh')?.getAttribute('aria-label')).toBe("Refresh Zoë's cards");
    expect(e.querySelector('a.trade')?.getAttribute('href')).toBe('/friends/trades/new?with=uB');
    expect(Array.from(e.querySelectorAll('.tab-link')).map(txt)).toEqual(['Collection', 'Decks', 'Wishlist']);
    expect(e.querySelector('.tab-link[aria-current="page"]')?.textContent?.trim()).toBe('Collection');
    expect(TestBed.inject(Title).getTitle()).toBe('Zoë | Collection | Rift Builder');
    expect(e.textContent).not.toContain('uB ');
  });

  it('FRND-050 / FRND-054 / AC 15 tiles of visible cards with the deck band; the hidden card is nowhere; no edit control', async () => {
    const h = await setup('/friends/uB/collection');
    const e = el(h);
    expect(e.querySelectorAll('app-collection-tile')).toHaveLength(3);
    expect(e.textContent).not.toContain(nameOf(kD));
    expect(txt(e.querySelector('.count-line'))).toBe('6 copies of 3 cards'); // F9 (H-1423)
    expect(e.textContent).toContain('2 in Open Deck');
    expectReadOnly(e);
  });

  it('SEARCH-010 / SPEC-014 AC 18 (H-998): the friend collection search box reads "Search" (placeholder and label)', async () => {
    const h = await setup('/friends/uB/collection');
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(input.placeholder).toBe('Search');
    expect(input.getAttribute('aria-label')).toBe('Search');
  });

  it('SEARCH-015, SPEC-001 CARD-087 (d): a number search reads a tile’s own printing where its stored id is now another card’s', async () => {
    const { cards, printings } = sample.catalog;
    const own = `${pA}!${kA}`;
    const mine = printings[pA];
    const catalog = {
      ...sample.catalog,
      cards: { ...cards, [kA]: { ...cards[kA], defaultPrintingId: own, printingIds: cards[kA].printingIds.map((id) => (id === pA ? own : id)) } },
      printings: { ...printings, [own]: { ...mine, printingId: own }, [pA]: { ...mine, cardKey: kB, collectorNumber: '900' } },
    };
    const h = await setup('/friends/uB/collection', { catalog });
    const find = async (text: string) => {
      const box = el(h).querySelector<HTMLInputElement>('.search input')!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await new Promise((r) => setTimeout(r, 180)); // the bar's 150 ms
      await settle(h);
      return Array.from(el(h).querySelectorAll('app-collection-tile button')).map((b) => b.getAttribute('aria-label')!);
    };
    expect(await find(`${mine.setCode}-900`)).toEqual([]);
    const found = await find(`${mine.setCode}-${mine.collectorNumber}`);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(nameOf(kA));
  });

  it('SPEC-007 AC 115 / COLL-112 (H-1465): copies of a card your card data doesn’t have are in no place’s count, so the places add up to Master', async () => {
    const fresh = 'not in the catalog';
    const reply = () => ({
      ok: true as const,
      view: zoe((input) => {
        input.collection.cards[fresh] = { quantity: 6, byPrinting: { 'NEW-001': 6 } };
        input.folders = {
          folders: [{ id: 'f_main01', name: 'Main binder', icon: 'binder', createdAt: ASOF }],
          placements: { f_main01: { [fresh]: { 'NEW-001': 3 }, [kC]: { [pC]: 1 } } },
        };
        input.decks[0].main.push({ cardKey: fresh, name: 'New Card', qty: 2 });
        input.decks[0].copies![fresh] = { 'NEW-001': 2 };
      }),
    });
    const h = await setup('/friends/uB/collection', { reply });
    const rows = Array.from(el(h).querySelectorAll('app-place-row')).map((r) => [txt(r.querySelector('.row-name')), txt(r.querySelector('.row-count'))]);
    expect(rows).toEqual([['Master collection', '6'], ['Card Inbox', '1'], ['In decks', '4'], ['Main binder', '1']]);
  });

  it('H-902 the place rail links stay in the friend space; a click changes the address (a history entry), Master collection returns', async () => {
    const h = await setup('/friends/uB/collection');
    const links = Array.from(el(h).querySelectorAll('a.place-link')) as HTMLAnchorElement[];
    expect(links.length).toBeGreaterThan(1);
    for (const a of links) expect(a.getAttribute('href')!.startsWith('/friends/uB/collection')).toBe(true);
    const inbox = links.find((a) => a.getAttribute('href') === '/friends/uB/collection?in=none')!;
    expect(inbox).toBeTruthy();
    inbox.click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/friends/uB/collection?in=none');
    expect(txt(el(h).querySelector('.place-heading'))).toBe('Card Inbox');
    (links.find((a) => a.getAttribute('href') === '/friends/uB/collection') as HTMLAnchorElement).click();
    await settle(h);
    expect(TestBed.inject(Router).url).toBe('/friends/uB/collection');
    expect(txt(el(h).querySelector('.place-heading'))).toBe('Master collection');
  });

  it('H-919 / FRND-C7 a friend deck page has no Collection | Decks | Wishlist sub-nav and no "Friends" back link; the h1 and the title are the deck\'s, Trade and the "Zoë\'s decks" back link stay (FRND-073)', async () => {
    const h = await setup(`/friends/uB/decks/${DECK}`);
    const e = el(h);
    expect(e.querySelector('.tab-links, .friend-header, .friend-count')).toBeNull();
    expect(Array.from(e.querySelectorAll('app-back-link')).map(txt)).toEqual(["Zoë's decks"]);
    expect(Array.from(e.querySelectorAll('h1')).map(txt)).toEqual(['Open Deck']);
    expect(e.querySelector('a.trade')?.getAttribute('href')).toBe('/friends/trades/new?with=uB');
    expect(TestBed.inject(Title).getTitle()).toBe('Zoë | Open Deck | Rift Builder');
  });

  it('H-904 / F12 the wishlist details dialog Trade link is named "Trade: offer <card>" too (WCAG 2.5.3)', async () => {
    const h = await setup('/friends/uB/wishlist', { mine: true, wide: false });
    (el(h).querySelector('.wish-cell app-wishlist-tile button') as HTMLButtonElement).click();
    await settle(h);
    const link = overlay()!.querySelector('a[href*="/friends/trades/new"]')!;
    expect(txt(link)).toBe('Trade');
    expect(link.getAttribute('aria-label')).toBe(`Trade: offer ${nameOf(kA)}`);
    expect(txt(overlay()!.querySelector('.strong'))).toMatch(/^Wants \d+$/); // F12 (H-1423): "Wants n", no "Zoë wants"
  });

  it('FRND-054 / FRND-058 / F10 the card dialog is read-only: "Where they are", a locked row, no Move; Ask only for a sendable copy (the friend\'s name only in the title)', async () => {
    const h = await setup('/friends/uB/collection', { mine: true });
    const tileOf = (k: string) =>
      Array.from(el(h).querySelectorAll('app-collection-tile button')).find((b) => (b.getAttribute('aria-label') ?? '').startsWith(nameOf(k))) as HTMLButtonElement;
    tileOf(kA).click();
    await settle(h);
    let dlg = overlay()!;
    expect(dlg.textContent).toContain('Where they are');
    expect(dlg.textContent).not.toContain("Zoë's copies");
    expect(dlg.textContent).toContain('You own 2 of this card');
    expect(dlg.textContent).not.toContain('Decks that need this card');
    const ask = dlg.querySelector('a.ask') as HTMLAnchorElement;
    expect(ask.getAttribute('href')).toBe(`/friends/trades/new?with=uB&card=${encodeURIComponent(kA)}&ask=${encodeURIComponent(pA)}`);
    expect(txt(ask)).toBe('Ask for this card');
    expect(ask.getAttribute('aria-label')!.startsWith(`Ask for this card, ${nameOf(kA)} (`)).toBe(true); // F11 exact: "Ask for this card, <card> (<printing>)"
    expect(ask.getAttribute('aria-label')!.endsWith(')')).toBe(true);
    expect(ask.getAttribute('aria-label')).not.toContain('Zoë');
    expect(dlg.querySelector('a.deck-link')?.getAttribute('href')).toBe(`/friends/uB/decks/${DECK}`);
    expectReadOnly(dlg);
    (dlg.querySelector('.close-button') as HTMLButtonElement).click();
    await settle(h);
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    tileOf(kB).click();
    await settle(h);
    dlg = overlay()!;
    expect(dlg.textContent).toContain('All in locked decks.');
    expect(dlg.textContent).toContain('Locked');
    expect(dlg.textContent).toContain("You don't own this card");
    expect(dlg.querySelector('a.ask')).toBeNull();
  });

  it('FRND-068 / AC 18 Collection, Decks, a deck and Wishlist make one call; Refresh makes a second; nothing in browser storage', async () => {
    const h = await setup('/friends/uB/collection');
    for (const path of ['/friends/uB/decks', `/friends/uB/decks/${DECK}`, '/friends/uB/wishlist']) {
      await h.navigateByUrl(path);
      await settle(h);
      expect(txt(el(h).querySelector('h1'))).toContain(path.endsWith(DECK) ? 'Open Deck' : 'Zoë');
    }
    expect(viewCalls()).toBe(1);
    (el(h).querySelector('button.refresh') as HTMLButtonElement).click();
    await settle(h);
    expect(viewCalls()).toBe(2);
    const stored = [...Object.values(localStorage), ...Object.values(sessionStorage)].join('|');
    expect(stored).not.toContain('Open Deck');
  });

  it('FRND-068 a view older than 10 minutes is fetched again; sign-out clears it', async () => {
    const h = await setup('/friends/uB/collection');
    const views = TestBed.inject(FriendViews);
    const t0 = Date.now();
    views.now = () => t0 + 11 * 60 * 1000;
    await h.navigateByUrl('/friends/uB/decks');
    await settle(h);
    expect(viewCalls()).toBe(2);
    sync.uid.set(null);
    gateOpen.set(false);
    await settle(h);
    expect(views.state('uB')().view).toBeNull();
  });

  it('FRND-068 / H-865 cold load: the first getFriendView answer arrives, then the uid goes null → uid; the view stays and the page shows the cards of Zoë', async () => {
    const h = await setup('/friends/uB/collection', { uid: null });
    expect(viewCalls()).toBe(1);
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(3);
    sync.uid.set('uA'); // the session restores after the answer
    await settle(h);
    expect(TestBed.inject(FriendViews).state('uB')().view?.username).toBe('Zoë');
    expect(txt(el(h).querySelector('h1'))).toContain('Zoë');
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(3);
    expect(el(h).querySelector('.friend-skeleton')).toBeNull();
    expect(viewCalls()).toBe(1);
  });

  it('FRND-068 / H-865 cold load: the uid goes null → uid while the first getFriendView call is in flight; its answer is kept and shown', async () => {
    let release!: () => void;
    const h = await setup('/friends/uB/collection', { uid: null, held: new Promise<void>((r) => (release = r)) });
    const views = TestBed.inject(FriendViews);
    expect(views.state('uB')().loading).toBe(true);
    sync.uid.set('uA'); // the session restores while the call runs
    await settle(h);
    release();
    await settle(h);
    expect(views.state('uB')().view?.username).toBe('Zoë');
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(3);
    expect(viewCalls()).toBe(1);
  });

  it('FRND-068 an account switch (uid A → B) clears every view; the page opens the view again for the new account', async () => {
    const h = await setup('/friends/uB/collection');
    expect(viewCalls()).toBe(1);
    const views = TestBed.inject(FriendViews);
    const seen: (string | null)[] = [];
    remote.viewReply = () => {
      seen.push(sync.uid());
      return { ok: true, view: zoe() };
    };
    sync.uid.set('uC');
    await settle(h);
    expect(viewCalls()).toBe(2);
    expect(seen).toEqual(['uC']);
    expect(views.state('uB')().view?.username).toBe('Zoë');
  });

  it('FRND-068 an account switch (uid A → B) while a call is in flight: the answer for the old account is never stored under the new one', async () => {
    const h = await setup('/friends/uB/collection');
    const views = TestBed.inject(FriendViews);
    const holds: (() => void)[] = [];
    const answers = [{ ...zoe(), username: 'For A' }, { ...zoe(), username: 'For C' }];
    let n = 0;
    vi.spyOn(remote, 'friendView').mockImplementation(async () => {
      const answer = answers[n++];
      await new Promise<void>((r) => holds.push(r));
      return { ok: true, view: answer };
    });
    void views.open('uB', true); // A's Refresh, held
    await settle(h);
    sync.uid.set('uC'); // the switch clears; the page opens again for C (held)
    await settle(h);
    expect(holds).toHaveLength(2);
    holds[0](); // A's answer lands after the switch
    await settle(h);
    expect(views.state('uB')().view).toBeNull();
    holds[1]();
    await settle(h);
    expect(views.state('uB')().view?.username).toBe('For C');
    expect(txt(el(h).querySelector('h1'))).toContain('For C');
  });

  it('FRND-068 sign-out (uid → null) clears every view', async () => {
    const h = await setup('/friends/uB/collection');
    const views = TestBed.inject(FriendViews);
    expect(views.state('uB')().view).not.toBeNull();
    sync.uid.set(null);
    gateOpen.set(false);
    await settle(h);
    expect(viewCalls()).toBe(1);
    expect(views.state('uB')().view).toBeNull();
  });

  it('FRND-052 / FRND-053 decks: tiles link to the friend deck, the lock badge, "2 cards hidden", no source or Updated line', async () => {
    const h = await setup('/friends/uB/decks');
    const e = el(h);
    const tiles = Array.from(e.querySelectorAll('app-deck-tile'));
    expect(tiles.map((t) => txt(t.querySelector('.name-text')))).toEqual(['Open Deck', 'Locked Deck']);
    expect(tiles[0].querySelector('a')?.getAttribute('href')).toBe(`/friends/uB/decks/${DECK}`);
    expect(txt(tiles[0].querySelector('.hidden-cards'))).toBe('2 cards hidden');
    expect(tiles[1].querySelector('.hidden-cards')).toBeNull();
    // FRND-053 (b) / AC 11 (H-931): the legality line is replaced, never "Not legal in Standard today" or "Not fully checked".
    expect(txt(tiles[0].querySelector('.legality'))).toBe('Legality not shown: 2 cards hidden');
    expect(txt(tiles[0])).not.toMatch(/Not legal|Not fully checked/);
    expect(txt(tiles[1])).not.toContain('Legality not shown');
    expect(txt(tiles[1])).toContain('Locked');
    expect(e.querySelector('.updated')).toBeNull();
    expect(e.querySelector('.source')).toBeNull();
    expect(e.textContent).not.toContain(nameOf(kD));
  });

  it('FRND-C8 (H-1463, Copy Review D13 / D9): friend deck tiles read "N of M available" / "N of M locked in", never "copies" or "as of"', async () => {
    const h = await setup('/friends/uB/decks');
    const tiles = Array.from(el(h).querySelectorAll('app-deck-tile'));
    for (const t of tiles) {
      expect(txt(t.querySelector('.copies'))).toMatch(/^\d+ of \d+ (available|locked in)$/);
      expect(txt(t)).not.toContain(' as of ');
    }
    expect(txt(tiles[1].querySelector('.copies'))).toMatch(/ locked in$/);
  });

  it('FRND-070 (f) / DECK-092 Add to my decks at the 200-deck limit: the DECK_LIMIT message, nothing created, pressable again', async () => {
    const h = await setup(`/friends/uB/decks/${DECK}`);
    const create = vi.spyOn(stores.decks, 'create').mockRejectedValueOnce(new DeckStoreError('DECK_LIMIT'));
    await pressAdd(h);
    expect(notices).toEqual([DECK_SAVE_TEXT.limit]);
    expect(notices[0]).toBe('200-deck limit reached. Delete one to save.'); // H-1422 I9 (DECK_SAVE_TEXT)
    expect(await stores.decks.list()).toHaveLength(0);
    // Pressable again: not aria-disabled or busy, and a second press writes.
    const again = await openAdd(h);
    expect(again.getAttribute('aria-disabled')).toBeNull();
    expect(again.getAttribute('aria-busy')).toBeNull();
    again.click();
    await settle(h);
    expect(create).toHaveBeenCalledTimes(2);
    expect(await stores.decks.list()).toHaveLength(1);
  });

  it('FRND-070 (f) / DECK-093 Add to my decks when the write fails: "Couldn\'t save the deck. Nothing was saved. Try again.", nothing created, pressable again', async () => {
    const h = await setup(`/friends/uB/decks/${DECK}`);
    const create = vi.spyOn(stores.decks, 'create').mockRejectedValueOnce(new Error('write failed'));
    await pressAdd(h);
    expect(notices).toEqual(["Couldn't save the deck. Nothing was saved. Try again."]);
    expect(await stores.decks.list()).toHaveLength(0);
    const again = await openAdd(h);
    expect(again.getAttribute('aria-disabled')).toBeNull();
    again.click();
    await settle(h);
    expect(create).toHaveBeenCalledTimes(2);
    expect((await stores.decks.list()).map((d) => d.name)).toEqual(['Open Deck (from Zoë)']);
  });

  it('FRND-070 (d) Add to my decks can\'t be pressed twice: one write while saving, the item busy and aria-disabled', async () => {
    const h = await setup(`/friends/uB/decks/${DECK}`);
    const real = stores.decks.create.bind(stores.decks);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const create = vi.spyOn(stores.decks, 'create').mockImplementation(async (d) => {
      await gate;
      return real(d);
    });
    const add = await openAdd(h);
    add.click();
    add.click(); // a double press on the same item
    await settle(h);
    const busy = await openAdd(h);
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    busy.click(); // pressed again while the first write runs
    await settle(h);
    expect(create).toHaveBeenCalledTimes(1);
    release();
    await settle(h);
    expect(await stores.decks.list()).toHaveLength(1);
    expect(notices.filter((n) => n.startsWith('Added to your decks.'))).toHaveLength(1);
    const after = await openAdd(h);
    expect(after.getAttribute('aria-busy')).toBeNull();
    expect(after.getAttribute('aria-disabled')).toBeNull();
  });

  it('FRND-068 / FRND-023 removing the friend from the Friends list row drops the cached view; the next open calls getFriendView again', async () => {
    const h = await setup('/friends/uB/collection');
    expect(viewCalls()).toBe(1);
    confirmDialogs(true);
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await h.navigateByUrl('/friends');
    await settle(h);
    // The Friends page sits inside FriendsGate; its row action is FriendsPage.remove(row, index).
    const page = h.fixture.debugElement.query((d) => d.name === 'app-friends-page')?.componentInstance as {
      remove(f: unknown, i: number): Promise<void>;
    };
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    await settle(h);
    expect(remote.calls.filter((c) => c.name === 'remove')).toEqual([{ name: 'remove', arg: 'uB' }]);
    expect(TestBed.inject(FriendViews).state('uB')().view).toBeNull();
    expect(viewCalls()).toBe(1);
    await h.navigateByUrl('/friends/uB/collection');
    await settle(h);
    expect(viewCalls()).toBe(2);
  });

  it('FRND-068 / FRND-023 / FRND-025 removing the friend from the friend page (More actions, Remove friend) drops the cached view; the next open calls getFriendView again', async () => {
    const h = await setup('/friends/uB/decks');
    expect(viewCalls()).toBe(1);
    confirmDialogs(true);
    (el(h).querySelector('.page-actions button.more') as HTMLButtonElement).click();
    await settle(h);
    const item = Array.from(overlay()!.querySelectorAll('[mat-menu-item]')).find((b) => txt(b) === 'Remove friend') as HTMLButtonElement;
    item.click();
    await settle(h);
    expect(remote.calls.filter((c) => c.name === 'remove')).toEqual([{ name: 'remove', arg: 'uB' }]);
    expect(TestBed.inject(FriendViews).state('uB')().view).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/friends');
    expect(viewCalls()).toBe(1);
    await h.navigateByUrl('/friends/uB/decks');
    await settle(h);
    expect(viewCalls()).toBe(2);
  });

  it('H-939 FRND-023 / FRND-091 / F8 the friend’s edge goes (their removal or deletion) while the page is open: the cached view is dropped and the page shows FRND-067 (b) as its heading', async () => {
    const h = await setup('/friends/uB/collection');
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await settle(h);
    expect(el(h).querySelectorAll('app-collection-tile').length).toBeGreaterThan(0);
    expect(viewCalls()).toBe(1);
    remote.viewReply = () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' });
    remote.emitFriends([]); // Zoë removed me, or deleted the account
    await settle(h);
    expect(viewCalls()).toBe(2);
    const e = el(h);
    expect(txt(e.querySelector('h1'))).toBe("You're not friends.");
    expect(e.textContent).not.toContain('this player');
    expect(Array.from(e.querySelectorAll('a')).find((a) => txt(a) === 'Back to Friends')?.getAttribute('href')).toBe('/friends');
    expect(e.querySelector('app-collection-tile')).toBeNull();
    expect(e.textContent).not.toMatch(/As of /);
    // Opened again afterwards (another section, then the collection): still FRND-067 (b), never the cached cards.
    await h.navigateByUrl('/friends/uB/decks');
    await settle(h);
    expect(txt(el(h).querySelector('h1'))).toBe("You're not friends.");
    await h.navigateByUrl('/friends');
    await settle(h);
    await h.navigateByUrl('/friends/uB/collection');
    await settle(h);
    expect(txt(el(h).querySelector('h1'))).toBe("You're not friends.");
    expect(el(h).querySelector('app-collection-tile')).toBeNull();
  });

  it('FRND-055 / FRND-056 / AC 14 wishlist: Want N, "2 Owned by you" and Trade only where the viewer owns a sendable copy', async () => {
    const h = await setup('/friends/uB/wishlist', { mine: true });
    const cells = Array.from(el(h).querySelectorAll('.wish-cell'));
    expect(cells).toHaveLength(2);
    expect(txt(cells[0].querySelector('.owned-chip'))).toBe('2 Owned by you');
    const trade = cells[0].querySelector('a.trade');
    expect(trade?.getAttribute('href')).toBe(`/friends/trades/new?with=uB&card=${encodeURIComponent(kA)}&printing=${encodeURIComponent(pA)}&count=2`);
    expect(trade?.getAttribute('aria-label')).toBe(`Trade: offer ${nameOf(kA)}`);
    expect(cells[1].querySelector('.owned-chip')).toBeNull();
    expect(cells[1].querySelector('a.trade')).toBeNull();
    expect(el(h).querySelector('app-needed-for-chip')).toBeNull();
  });

  it('FRND-067 (b) / FRND-091 / F8 / finding 5 a stranger (never a friend, no name known): the h1 "You\'re not friends." alone and Back to Friends; no avatar, no "Friend" / "Read-only", no "this player", no "no longer"; breadcrumb title "Not a friend"', async () => {
    const h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' }) });
    const e = el(h);
    const h1s = Array.from(e.querySelectorAll('h1'));
    expect(h1s.map(txt)).toEqual(["You're not friends."]);
    expect(e.querySelector('.avatar')).toBeNull();
    expect(e.querySelector('.read-only')).toBeNull();
    expect(e.querySelector('.friend-line')).toBeNull();
    expect(txt(e.querySelector('app-empty-state h1'))).toBe("You're not friends."); // FRND-074 (a) (H-1887)
    expect(e.querySelector('app-empty-state p')).toBeNull(); // heading only: no second message
    expect(e.textContent).not.toContain('this player');
    expect(e.textContent).not.toContain('no longer');
    expect(e.textContent).not.toContain("can't see");
    expect(Array.from(e.querySelectorAll('a')).map(txt)).toEqual(['Friends', 'Back to Friends']);
    expect(Array.from(e.querySelectorAll('a')).find((a) => txt(a) === 'Back to Friends')?.getAttribute('href')).toBe('/friends');
    expect(e.querySelector('app-collection-tile')).toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('Not a friend | Rift Builder');
  });

  it('F8 / finding 5 a removed friend whose name is known: the h1 "You\'re not friends with Zoë."', async () => {
    const h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' }) });
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]); // the friends list still names them (their edge is going)
    await settle(h);
    expect(Array.from(el(h).querySelectorAll('h1')).map(txt)).toEqual(["You're not friends with Zoë."]);
    expect(el(h).textContent).not.toContain('no longer');
  });

  it('F8 / finding 5 signed out on a friend URL: no "this player" placeholder and no avatar (the h1 reads "Friends")', async () => {
    const h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'permission-denied', reason: 'not-friends' }) });
    sync.uid.set(null);
    gateOpen.set(false);
    await settle(h);
    expect(el(h).querySelector('h1 .avatar')).toBeNull();
    expect(el(h).textContent).not.toContain('this player');
  });

  it('FRND-067 (c), (d) / FRND-064 a failed call offers Try again; sharing-unreadable shows its own line', async () => {
    let h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'unavailable' }) });
    expect(txt(el(h).querySelector('.load-failed'))).toContain("Couldn't load."); // F8b (H-1423); no "this player"
    TestBed.resetTestingModule();
    h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'unavailable', reason: 'sharing-unreadable' }) });
    expect(el(h).textContent).toContain("This collection can't be shown right now.");
    expect(el(h).textContent).not.toContain('this player');
  });

  it('FRND-022 / FRND-069 / AC 35 (H-1890) offline: Refresh (button and menu item) and Remove friend are aria-disabled with "You\'re offline.", and pressing them does nothing; online again they work', async () => {
    const h = await setup('/friends/uB/collection');
    const button = () => el(h).querySelector<HTMLElement>('button.refresh')!;
    const items = () => Array.from(overlay()!.querySelectorAll<HTMLElement>('[mat-menu-item]')).filter((b) => /Refresh|Remove friend/.test(txt(b)));
    sync.online.set(false);
    await settle(h);
    expect(button().getAttribute('aria-disabled')).toBe('true');
    expect(button().getAttribute('title')).toBe("You're offline.");
    button().click();
    (el(h).querySelector('.page-actions button.more') as HTMLElement).click();
    await settle(h);
    expect(items()).toHaveLength(2);
    expect(items().map((b) => [b.getAttribute('aria-disabled'), b.getAttribute('title')])).toEqual([
      ['true', "You're offline."],
      ['true', "You're offline."],
    ]);
    for (const b of items()) b.click();
    await settle(h);
    expect(viewCalls()).toBe(1);
    expect(overlay()!.querySelector('app-confirm-dialog')).toBeNull();
    expect(remote.calls.filter((c) => c.name === 'remove')).toEqual([]);
    sync.online.set(true);
    await settle(h);
    expect(button().getAttribute('aria-disabled')).not.toBe('true');
    button().click();
    await settle(h);
    expect(viewCalls()).toBe(2);
  });

  it('FRND-074 (b) (H-1887) offline with the view on screen: the banner "You\'re offline." (role status) under the header, no chip', async () => {
    const h = await setup('/friends/uB/collection');
    sync.online.set(false);
    await settle(h);
    const banner = el(h).querySelector('app-banner.offline-line')!;
    expect(banner.getAttribute('role')).toBe('status');
    expect(txt(banner)).toBe("You're offline.");
    expect(banner.previousElementSibling?.classList).toContain('friend-header');
    expect(el(h).querySelector('.as-of')).toBeNull();
    expect(el(h).querySelectorAll('app-collection-tile').length).toBeGreaterThan(0);
  });

  it('FRND-074 (c) / AC 39 (H-1887) Try again after a failed first load: focus stays on it while it runs, then goes to the h1', async () => {
    const h = await setup('/friends/uB/collection', { reply: () => ({ ok: false, code: 'unavailable' }) });
    const button = el(h).querySelector<HTMLElement>('.load-failed button')!;
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    remote.friendView = async () => {
      await held;
      return { ok: true, view: zoe() };
    };
    button.focus();
    button.click();
    await settle(h);
    expect(document.activeElement).toBe(button);
    release();
    await settle(h);
    expect(el(h).querySelector('.load-failed')).toBeNull();
    expect(document.activeElement).toBe(el(h).querySelector('h1'));
  });

  it('FRND-074 (a) / AC 39 (H-1895) nothing shared: Collection, Decks and Wishlist show their words as the h2 of the framed block, and nothing else', async () => {
    const h = await setup('/friends/uB/collection', {
      reply: () => ({
        ok: true,
        view: zoe((i) => {
          i.collection = { cards: {} };
          i.decks = [];
          i.locks = { locks: [] };
          i.wishlist = { entries: [] };
        }),
      }),
    });
    for (const [page, words] of [
      ['collection', 'Nothing shared yet.'],
      ['decks', "Zoë hasn't shared any decks yet."],
      ['wishlist', 'Empty.'],
    ]) {
      await h.navigateByUrl(`/friends/uB/${page}`);
      await settle(h);
      const block = el(h).querySelector('app-empty-state')!;
      expect(txt(block.querySelector('h2')), page).toBe(words);
      expect(block.querySelector('section')!.getAttribute('aria-label'), page).toBe(words);
      expect(block.querySelector('p'), page).toBeNull();
    }
  });

  it('FRND-064 a partial view says so', async () => {
    const h = await setup('/friends/uB/collection', { reply: () => ({ ok: true, view: { ...zoe(), partial: true } }) });
    expect(txt(el(h).querySelector('.partial'))).toBe("Some of Zoë's data couldn't be shown.");
  });

  it('FRND-004 no username: the panel instead of the friend data, and no call', async () => {
    remote = new FakeFriendsRemote();
    const h = await setup('/friends/uB/collection');
    sync.username.set(null);
    await settle(h);
    expect(el(h).textContent).toContain('Choose a username so friends can find you.');
    expect(el(h).querySelector('app-collection-tile')).toBeNull();
  });

  it('FRND-001 /friends/:uid redirects to the collection; /friends/trades/new?with=uB opens the H-834 trade screen with Zoë', async () => {
    const h = await setup('/friends/uB');
    expect(TestBed.inject(Title).getTitle()).toBe('Zoë | Collection | Rift Builder');
    await h.navigateByUrl('/friends/trades/new?with=uB');
    await settle(h);
    expect(txt(el(h).querySelector('h1'))).toBe('Trade with Zoë');
  });

  // ---------------------------------------------------------------- FRND-071 (SPEC-018 0.3, H-1471): card details

  /** The open card dialog's title, the head's and the step bar's Previous / Next. */
  const dlgTitle = () => txt(overlay()!.querySelector('h2'));
  const headBtn = (name: string) => overlay()!.querySelector<HTMLButtonElement>(`.head-actions button[aria-label="${name}"]`)!;
  const barBtn = (name: string) => overlay()!.querySelector<HTMLButtonElement>(`.step-bar button[aria-label="${name}"]`)!;
  async function press(h: RouterTestingHarness, b: HTMLElement): Promise<void> {
    b.click();
    await settle(h);
  }
  async function key(h: RouterTestingHarness, k: string): Promise<void> {
    overlay()!.querySelector('.mat-mdc-dialog-container, mat-dialog-container')!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    await settle(h);
  }
  /** OWN-171: the details art is full colour: the full state, no dimmed copy shown, no dim class on its frame. */
  function expectFullArt(root: HTMLElement): void {
    const art = root.querySelector('app-card-art .art')!;
    expect(art.classList).toContain('art--full');
    expect(art.classList).not.toContain('art--partial');
    expect(art.classList).not.toContain('art--none');
    expect(root.querySelector('.art-frame--dim')).toBeNull();
  }

  it('FRND-071 AC 26: a friend collection tile opens the read-only details with Previous / Next over the tiles shown, full-colour art, no data-changing control', async () => {
    const h = await setup('/friends/uB/collection', { mine: true });
    const calls = viewCalls();
    const tiles = () => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button'));
    const names = tiles().map((b) => (b.getAttribute('aria-label') ?? '').split(',')[0]);
    expect(names).toHaveLength(3);
    await press(h, tiles()[1]);
    expect(dlgTitle()).toBe(names[1]);
    expectFullArt(overlay()!);
    expectReadOnly(overlay()!);
    expect(overlay()!.textContent).not.toContain('Hide from friends');
    expect(overlay()!.textContent).not.toContain('Decks that need this card');
    expect(overlay()!.querySelector('app-card-tags')).toBeNull();
    expect(overlay()!.querySelector('app-card-facts')).not.toBeNull();
    // Previous / Next in the page's order, the ends disabled, no wrap; the hidden card is never reached.
    await press(h, headBtn('Previous card'));
    expect(dlgTitle()).toBe(names[0]);
    expect(headBtn('Previous card').disabled).toBe(true);
    await key(h, ']');
    expect(dlgTitle()).toBe(names[1]);
    await press(h, headBtn('Next card'));
    expect(dlgTitle()).toBe(names[2]);
    expect(headBtn('Next card').disabled).toBe(true);
    expect(barBtn('Next card').disabled).toBe(true);
    expect(txt(barBtn('Previous card'))).toBe('Previous');
    expect(overlay()!.textContent).not.toContain(nameOf(kD));
    // Close returns focus to the tile of the card last shown.
    await press(h, overlay()!.querySelector<HTMLButtonElement>('.close-button')!);
    await new Promise((r) => setTimeout(r, 20));
    expect(document.activeElement).toBe(tiles()[2]);
    // FRND-071 (d): opening, stepping and closing made no call.
    expect(viewCalls()).toBe(calls);
  });

  it('FRND-071 AC 26: with a search that leaves one tile, both Previous card and Next card are disabled', async () => {
    const h = await setup('/friends/uB/collection', { mine: true });
    const search = el(h).querySelector<HTMLInputElement>('.search input')!;
    search.value = nameOf(kC);
    search.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 180)); // the bar's 150 ms
    await settle(h);
    const tiles = Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button'));
    expect(tiles).toHaveLength(1);
    await press(h, tiles[0]);
    expect(headBtn('Previous card').disabled).toBe(true);
    expect(headBtn('Next card').disabled).toBe(true);
  });

  it('FRND-071 (g) / SPEC-021 PRICE-060, PRICE-033, PRICE-067, PRICE-090 (H-1513): the details on all three pages (the dialog, and the side panel from 64rem) carry the shown printing\'s link chip with no marks; no total or other price on a friend\'s pages', async () => {
    // Invented prices; the friend's marks never reach the page, so the Normal price shows.
    const doc = { schemaVersion: 1, enabled: true, buildAt: '2026-12-14T20:06:31.000Z', p: Object.fromEntries([pA, pB, pC].map((id, i) => [id, { id: 900101 + i, n: 1.5, f: 9 }])) };
    localStorage.setItem('riftPrices.tcgplayer', JSON.stringify({ readAt: Date.now(), doc }));
    try {
      for (const [path, tile, panel] of [
        ['/friends/uB/collection', 'app-collection-tile button', null],
        [`/friends/uB/decks/${DECK}`, 'app-deck-card-tile button', '.tabpanel'],
        ['/friends/uB/wishlist', '.wish-cell app-wishlist-tile button', null],
        ['/friends/uB/wishlist', '.wish-cell app-wishlist-tile button', '.sidebar'],
      ] as const) {
        TestBed.resetTestingModule();
        document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
        const h = await setup(path, { mine: true, wide: panel !== null });
        // The panel shows the first card at once; without it the page has no price before a press.
        expect(el(h).querySelectorAll('app-card-price a'), path).toHaveLength(panel ? 1 : 0);
        expect(txt(el(h).querySelector('app-price-attribution')), path).toContain('Prices from TCGplayer, updated Dec 14, 2026');
        await press(h, el(h).querySelector<HTMLButtonElement>(tile)!);
        const links = (panel ? el(h).querySelector(panel)! : overlay()!).querySelectorAll<HTMLAnchorElement>('app-card-price a');
        expect(links, path).toHaveLength(1);
        expect(links[0].getAttribute('aria-label'), path).toMatch(/: \$1\.50 on TCGplayer, opens in a new tab$/);
      }
      TestBed.resetTestingModule();
      const list = await setup('/friends/uB/decks');
      expect(el(list).querySelector('app-price-attribution, app-price-chip')).toBeNull();
    } finally {
      localStorage.removeItem('riftPrices.tcgplayer');
    }
  });

  it('SPEC-007 COLL-143 (a) / AC 105 (H-1765): the details on a friend\'s collection, deck and wishlist have no Foil copies or Promo copies row, for printings on the promo list', async () => {
    const doc = { schemaVersion: 1, enabled: true, s: {}, was: {}, promo: [pA, pB, pC] };
    localStorage.setItem('riftPrices.standins', JSON.stringify({ readAt: Date.now(), doc }));
    try {
      for (const [path, tile, panel] of [
        ['/friends/uB/collection', 'app-collection-tile button', null],
        [`/friends/uB/decks/${DECK}`, 'app-deck-card-tile button', '.tabpanel'],
        ['/friends/uB/wishlist', '.wish-cell app-wishlist-tile button', '.sidebar'],
      ] as const) {
        TestBed.resetTestingModule();
        document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
        const h = await setup(path, { mine: true });
        await press(h, el(h).querySelector<HTMLButtonElement>(tile)!);
        const details = panel ? el(h).querySelector(panel)! : overlay()!;
        expect(txt(details.querySelector('h2')), path).not.toBe('');
        expect(details.querySelector('.mark-row'), path).toBeNull();
        expect(txt(details), path).not.toMatch(/Promo copies|Foil copies/);
      }
    } finally {
      localStorage.removeItem('riftPrices.standins');
    }
  });

  it('FRND-071 AC 27: the friend deck list keeps opening the deck (deck tiles are links, no card details)', async () => {
    const h = await setup('/friends/uB/decks');
    expect(el(h).querySelector('app-deck-card-tile')).toBeNull();
    expect(el(h).querySelector(`app-deck-tile a[href="/friends/uB/decks/${DECK}"]`)).not.toBeNull();
  });

  it('SPEC-001 CARD-088, FRND-056 (H-1764): a friend wants a stand-in and your copy is under the id Riot gave it later: "1 Owned by you", and never "All in locked decks"', async () => {
    const riotId = 'SFD-R01/221';
    const h = await setup('/friends/uB/wishlist', {
      catalog: withStandIns(catalogWith({ ...riotPrinting(riotId, FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view,
      myCards: { [FURY]: { quantity: 1, byPrinting: { [riotId]: 1 } } },
      reply: () => ({
        ok: true,
        view: zoe((i) => {
          i.wishlist = { entries: [{ id: 'w_cccccc', cardKey: FURY, printingId: R01, anyPrinting: false, want: 1, createdAt: '2026-12-02T00:00:00.000Z' }] };
        }),
      }),
    });
    const cell = el(h).querySelector('.wish-cell');
    expect(txt(cell?.querySelector('.owned-chip'))).toContain('1 Owned by you');
    expect(txt(cell)).not.toContain('All in locked decks');
  });

  // H-1811: a friend wants SFD-R01, a stand-in; Riot gave that printing the id SFD-R01/221 later.
  const RIOT_ID = 'SFD-R01/221';
  const TWO_IDS = withStandIns(catalogWith({ ...riotPrinting(RIOT_ID, FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view;
  const wants = (cardKey: string, printingId: string, want = 1) => () => ({
    ok: true as const,
    view: zoe((i) => {
      i.wishlist = { entries: [{ id: 'w_cccccc', cardKey, printingId, anyPrinting: false, want, createdAt: '2026-12-02T00:00:00.000Z' }] };
    }),
  });
  const cell = (h: RouterTestingHarness) => el(h).querySelector<HTMLElement>('.wish-cell')!;
  const query = (h: RouterTestingHarness) => Object.fromEntries(new URL(cell(h).querySelector('a.trade')!.getAttribute('href')!, 'http://test').searchParams);
  /** Follows the entry's Trade; the Sending lines as [printing and count available, copies on the trade]. */
  async function sendingAfterTrade(h: RouterTestingHarness): Promise<string[][]> {
    await h.navigateByUrl(cell(h).querySelector('a.trade')!.getAttribute('href')!);
    await settle(h);
    return Array.from(el(h).querySelectorAll('.column')[0].querySelectorAll('.line')).map((l) => [txt(l.querySelector('.meta')), txt(l.querySelector('output'))]);
  }

  it('CARD-088, FRND-056, TRADE-004 (b) (H-1811): your one unlocked copy is under SFD-R01/221: "1 Owned by you" and Trade, which opens with that copy', async () => {
    const h = await setup('/friends/uB/wishlist', { catalog: TWO_IDS, reply: wants(FURY, R01), myCards: { [FURY]: { quantity: 1, byPrinting: { [RIOT_ID]: 1 } } } });
    expect(txt(cell(h).querySelector('.owned-chip'))).toBe('1 Owned by you');
    expect(query(h)).toEqual({ with: 'uB', card: FURY, printing: RIOT_ID, count: '1' });
    expect(await sendingAfterTrade(h)).toEqual([[`${RIOT_ID}, 1 available`, '1']]);
  });

  it('CARD-088, TRADE-004 (b) (H-1811): your copies are under both ids: Trade counts both and opens with one of each, no other printing', async () => {
    const h = await setup('/friends/uB/wishlist', {
      catalog: TWO_IDS,
      reply: wants(FURY, R01, 3),
      myCards: { [FURY]: { quantity: 3, byPrinting: { [RUNE]: 1, [R01]: 1, [RIOT_ID]: 1 } } },
    });
    expect(txt(cell(h).querySelector('.owned-chip'))).toBe('2 Owned by you');
    expect(query(h)).toMatchObject({ printing: RIOT_ID, count: '2' });
    // Both ids read as Riot's printing, so both lines show its code.
    expect(await sendingAfterTrade(h)).toEqual([[`${RIOT_ID}, 1 available`, '1'], [`${RIOT_ID}, 1 available`, '1']]);
  });

  it('CARD-088, FRND-056 (H-1811): your only copy, under SFD-R01/221, is in a locked deck: "All in locked decks", no Trade', async () => {
    const h = await setup('/friends/uB/wishlist', {
      catalog: TWO_IDS,
      reply: wants(FURY, R01),
      myCards: { [FURY]: { quantity: 1, byPrinting: { [RIOT_ID]: 1 } } },
      myLocked: { ...makeDeck(DECK, 'My Deck', { runes: [['Fury Rune', 1]] }), copies: { [FURY]: { [RIOT_ID]: 1 } } },
    });
    expect(txt(cell(h).querySelector('.owned-chip'))).toBe('1 Owned by you');
    expect(txt(cell(h).querySelector('.all-locked'))).toBe('All in locked decks');
    expect(cell(h).querySelector('a.trade')).toBeNull();
  });

  it('FRND-056, TRADE-004 (b) (H-1812): the only copy you own is in a locked deck: "All in locked decks" and no Trade, on the page and in the details', async () => {
    const h = await setup('/friends/uB/wishlist', {
      wide: false,
      catalog: REAL,
      reply: wants(FURY, RUNE),
      myCards: { [FURY]: { quantity: 1, byPrinting: { [RUNE]: 1 } } },
      myLocked: { ...makeDeck(DECK, 'My Deck', { runes: [['Fury Rune', 1]] }), copies: { [FURY]: { [RUNE]: 1 } } },
    });
    expect(txt(cell(h).querySelector('.all-locked'))).toBe('All in locked decks');
    expect(cell(h).querySelector('a.trade')).toBeNull();
    await press(h, cell(h).querySelector<HTMLElement>('app-wishlist-tile button')!);
    expect(Array.from(overlay()!.querySelectorAll('.wish-info p')).map(txt)).toEqual(expect.arrayContaining(['1 Owned by you', expect.stringMatching(/All in locked decks$/)]));
    expect(overlay()!.querySelector('a.trade')).toBeNull();
  });

  it('FRND-071 (g), SPEC-001 CARD-087 (d) (H-1812): a wished stand-in whose id Riot gave to another card: the details show this card’s own price, not the other card’s', async () => {
    const id = 'RAD-179*/167';
    const join = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc());
    // Invented prices: Riot's RAD-179*/167 (Jarvan IV) $9.00; the stand-in's own (Aphelios) is $5.00 in the fixture list.
    const doc = { schemaVersion: 1, enabled: true, buildAt: '2026-12-14T20:06:31.000Z', p: { [id]: { id: 900201, n: 9, f: 9 } } };
    localStorage.setItem('riftPrices.tcgplayer', JSON.stringify({ readAt: Date.now(), doc }));
    try {
      const h = await setup('/friends/uB/wishlist', { catalog: join.view, reply: wants(APHELIOS, id), wide: false });
      TestBed.inject(StandInPrices).map.set(join.prices); // as the app's own catalog load does
      await press(h, cell(h).querySelector<HTMLElement>('app-wishlist-tile button')!);
      const link = overlay()!.querySelector('app-card-price a')!;
      expect(link.getAttribute('aria-label')).toContain('$5.00');
      expect(link.getAttribute('href')).toContain('900037');
    } finally {
      localStorage.removeItem('riftPrices.tcgplayer');
    }
  });

  describe('the stand-in list arrives while the page is open (H-1776)', () => {
    const LISTED = withStandIns(REAL, listDoc()).view;
    const RAD = 'RAD-R01';
    const reply = () => ({
      ok: true as const,
      view: zoe((i) => {
        i.collection.cards = { [FURY]: { quantity: 3, byPrinting: { [R01]: 2, [RAD]: 1 } } };
        i.decks = [];
        i.locks = { locks: [] };
        i.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} };
        i.wishlist = { entries: [{ id: 'w_cccccc', cardKey: FURY, printingId: R01, anyPrinting: false, want: 1, createdAt: '2026-12-02T00:00:00.000Z' }] };
      }),
    });

    it.each([
      ['Collection', '/friends/uB/collection', `app-collection-tile button[data-entry="p:${R01}"]`],
      ['Wishlist', '/friends/uB/wishlist', '.wish-cell app-wishlist-tile button.tile'],
    ])('CARD-086, PRICE-145: a friend’s %s: the tile and the open details become the stand-in’s; the details stay open, no new call', async (_what, path, tile) => {
      const h = await setup(path, { reply, catalog: REAL, wide: false });
      const button = el(h).querySelector<HTMLButtonElement>(tile)!;
      expect(button.querySelector('app-stand-in-chip')).toBeNull();
      await press(h, button);
      const heading = overlay()!.querySelector('h2');
      const held = document.activeElement;
      const calls = viewCalls();
      expect(overlay()!.querySelector('.stand-in-note')).toBeNull();
      arrive(LISTED);
      await settle(h);
      expect(overlay()!.querySelector('h2')).toBe(heading);
      expect(txt(overlay()!.querySelector('.stand-in-note'))).toBe('Stand-in picture. This printing may look different.');
      expect(document.activeElement).toBe(held);
      expect(txt(el(h).querySelector(`${tile} app-stand-in-chip`))).toBe('Stand-in');
      expect(viewCalls()).toBe(calls);
    });

    it('CARD-086, PRICE-145 (H-1826): a friend’s Collection opened signed out in a new browser, then signed in on that page: the stand-in comes without reopening', async () => {
      const later = signInLater();
      const h = await setup('/friends/uB/collection', { reply, realCards: later.providers });
      expect(later.reads()).toBe(0);
      later.signIn();
      await vi.waitFor(async () => {
        await settle(h);
        expect(txt(el(h).querySelector(`app-collection-tile button[data-entry="p:${R01}"] app-stand-in-chip`))).toBe('Stand-in');
      });
      expect(later.reads()).toBe(1);
    });

    it.each([R01, RAD])('PRICE-145: a friend’s Collection: the tiles take their new order, the search text and the focus on %s stay', async (id) => {
      const h = await setup('/friends/uB/collection', { reply, catalog: REAL });
      const search = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
      search.value = 'fury';
      search.dispatchEvent(new Event('input'));
      await new Promise((r) => setTimeout(r, 180)); // the bar's 150 ms
      await settle(h);
      const order = () => Array.from(el(h).querySelectorAll<HTMLElement>('app-collection-tile [data-entry]')).map((t) => t.dataset['entry']);
      expect(order()).toEqual([`p:${R01}`, `p:${RAD}`]); // not found yet: beside the default printing
      const tile = el(h).querySelector<HTMLElement>(`[data-entry="p:${id}"]`)!;
      tile.focus();
      arrive(LISTED);
      await settle(h);
      expect(order()).toEqual([`p:${RAD}`, `p:${R01}`]);
      expect(document.activeElement).toBe(tile);
      expect(search.value).toBe('fury');
    });
  });

  it('FRND-071 AC 28: a friend wishlist tile opens the read-only details: Wants n, the printing, Owned by you, Trade, Card facts; Previous / Next in page order; no stepper, select, Remove or Needed for', async () => {
    const h = await setup('/friends/uB/wishlist', { mine: true, wide: false });
    const calls = viewCalls();
    const tiles = () => Array.from(el(h).querySelectorAll<HTMLButtonElement>('.wish-cell app-wishlist-tile button'));
    await press(h, tiles()[0]);
    let dlg = overlay()!;
    expect(dlgTitle()).toBe(nameOf(kA));
    expectFullArt(dlg);
    expect(dlg.textContent).toContain('Wants 2');
    expect(dlg.textContent).toContain('Any printing');
    expect(dlg.textContent).toContain('2 Owned by you');
    expect(dlg.querySelector('a[href*="/friends/trades/new"]')?.getAttribute('aria-label')).toBe(`Trade: offer ${nameOf(kA)}`);
    expect(dlg.querySelector('app-card-facts')).not.toBeNull();
    expect(dlg.querySelector('app-wishlist-stepper, select')).toBeNull();
    expect(dlg.textContent).not.toContain('Needed for');
    expect(dlg.textContent).not.toContain('Remove');
    expect(dlg.textContent).not.toContain('Add to wishlist');
    expect(headBtn('Previous card').disabled).toBe(true);
    headBtn('Next card').focus();
    await press(h, headBtn('Next card'));
    expect(document.activeElement).toBe(headBtn('Previous card')); // H-2154: Next card is off at the last one
    dlg = overlay()!;
    expect(dlgTitle()).toBe(nameOf(kC));
    expect(dlg.textContent).toContain('Wants 1');
    // No copy of C: no "Owned by you" line and no Trade, as on the page.
    expect(dlg.textContent).not.toContain('Owned by you');
    expect(dlg.querySelector('a[href*="/friends/trades/new"]')).toBeNull();
    expect(headBtn('Next card').disabled).toBe(true);
    expect(txt(barBtn('Next card'))).toBe('Next');
    await key(h, '[');
    expect(dlgTitle()).toBe(nameOf(kA));
    await key(h, ']');
    await press(h, overlay()!.querySelector<HTMLButtonElement>('.close-button')!);
    await new Promise((r) => setTimeout(r, 20));
    expect(document.activeElement).toBe(tiles()[1]);
    expect(viewCalls()).toBe(calls);
  });

  it.each([
    ['on', true],
    ['off', false],
  ])('FRND-072, CARD-086 / AC 30 (the list %s): a friend’s SFD-R01: chip and name on the Collection and Wishlist tiles, the sentence in both details; nothing on the deck page', async (_what, enabled) => {
    const LABEL = 'Stand-in picture. This printing may look different.';
    const reply = () => ({
      ok: true as const,
      view: zoe((i) => {
        i.collection.cards = { [FURY]: { quantity: 2, byPrinting: { [R01]: 2 } } };
        i.decks = [{ ...i.decks[0], main: [], runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 3 }], copies: {} }];
        i.locks = { locks: [] };
        i.sharing = { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} };
        i.wishlist = { entries: [{ id: 'w_cccccc', cardKey: FURY, printingId: R01, anyPrinting: false, want: 1, createdAt: '2026-12-02T00:00:00.000Z' }] };
      }),
    });
    const catalog = withStandIns(REAL, listDoc({ enabled })).view;
    for (const [path, tile, name] of [
      ['/friends/uB/collection', 'app-collection-tile button.tile', 'Fury Rune, SFD-R01, stand-in picture, 2 copies'],
      ['/friends/uB/wishlist', '.wish-cell app-wishlist-tile button.tile', 'Fury Rune, SFD-R01, stand-in picture, want 1'],
    ] as const) {
      TestBed.resetTestingModule();
      document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
      const h = await setup(path, { reply, catalog, wide: false });
      const button = el(h).querySelector<HTMLButtonElement>(tile)!;
      expect(txt(button.querySelector('app-stand-in-chip')), path).toBe(enabled ? 'Stand-in' : '');
      if (enabled) expect(button.getAttribute('aria-label'), path).toBe(name);
      else expect(button.getAttribute('aria-label'), path).not.toContain('stand-in');
      await press(h, button);
      expect(dlgTitle(), path).toContain('Fury Rune');
      const note = overlay()!.querySelector('.stand-in-note');
      expect(txt(note), path).toBe(enabled ? LABEL : '');
      if (note) expect(note.previousElementSibling!.matches('app-card-art, .art-frame'), path).toBe(true); // directly under the picture
    }
    TestBed.resetTestingModule();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    const deck = await setup(`/friends/uB/decks/${DECK}`, { reply, catalog });
    const card = el(deck).querySelector<HTMLButtonElement>('app-deck-card-tile button')!;
    await press(deck, card);
    const panel = el(deck).querySelector('.tabpanel')!;
    expect(txt(panel.querySelector('h2'))).toContain('Fury Rune');
    expect(el(deck).querySelector('app-stand-in-chip, .stand-in-note')).toBeNull();
    expect(el(deck).textContent).not.toMatch(/stand-in/i);
  });

  // ---------------------------------------------------------------- FRND-025 (H-1885): the compact header

  it.each([
    ['collection', 'count-line', '6 copies of 3 cards'],
    ['decks', 'count-line', '2 decks'],
    ['wishlist', 'wish-count', '2 cards, 3 copies wanted'],
  ])('FRND-025 (b), (c) / AC 36: %s: one count line, in the header, the page\'s only status; then "Read-only" and the section links', async (section, id, text) => {
    const h = await setup(`/friends/uB/${section}`);
    const e = el(h);
    const counts = Array.from(e.querySelectorAll('.count-line'));
    expect(counts.map(txt)).toEqual([text]);
    expect(counts[0].id).toBe(id);
    expect(counts[0].closest('.friend-header')).not.toBeNull();
    expect(counts[0].getAttribute('aria-live')).toBe('polite');
    const line = e.querySelector('.friend-line')!;
    expect(Array.from(line.children).map((c) => c.tagName)).toEqual(['P', 'APP-TAB-LINKS']);
    expect(txt(line.querySelector('.read-only'))).toBe('Read-only');
    expect(line.querySelector('nav')!.getAttribute('aria-label')).toBe('Friend sections');
    expect(e.querySelector(`[aria-describedby="${id}"]`)).not.toBeNull();
  });

  it('FRND-025 (a), (e) / AC 36: back link, Refresh, Trade, More, section links, in that order; the actions are in the title row', async () => {
    const h = await setup('/friends/uB/collection');
    const header = el(h).querySelector('.friend-header')!;
    const stops = Array.from(header.querySelectorAll('a, button'));
    expect(stops.map((b) => b.getAttribute('aria-label') ?? txt(b))).toEqual(['Back to Friends', "Refresh Zoë's cards", 'Trade with Zoë', 'More for Zoë', 'Collection', 'Decks', 'Wishlist']);
    expect(stops.slice(1, 4).every((b) => b.closest('.page-title-row'))).toBe(true);
  });

  it.each([
    ['collection', '.rail-frame', 'app-card-search'],
    ['decks', '.deck-block', 'app-deck-toolbar'],
    ['wishlist', '.panel-frame', 'app-card-search'],
  ])('FRND-025 (d) / AC 36: while %s loads, the name from the friend edge and the section links show, with a placeholder count and the section\'s own layout', async (section, frame, bar) => {
    let release!: () => void;
    const h = await setup(`/friends/uB/${section}`, { held: new Promise<void>((r) => (release = r)) });
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await settle(h);
    const e = el(h);
    expect(txt(e.querySelector('.friend-name'))).toBe('Zoë');
    expect(e.querySelectorAll('.tab-link')).toHaveLength(3);
    expect(e.querySelector('.count-space')).not.toBeNull();
    expect(txt(e.querySelector('.count-line'))).toBe('');
    const skeleton = e.querySelector('.friend-skeleton')!;
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(skeleton.querySelector(frame)).not.toBeNull();
    expect(skeleton.querySelector(bar)).not.toBeNull();
    const [name, links] = [e.querySelector('h1'), e.querySelector('.tab-links')];
    release();
    await settle(h);
    expect(e.querySelector('.friend-skeleton, .count-space')).toBeNull();
    expect(txt(e.querySelector('.count-line'))).not.toBe('');
    expect(e.querySelector('h1')).toBe(name);
    expect(e.querySelector('.tab-links')).toBe(links);
  });

  it('FRND-025 (b), FRND-059: a refetch shows the spinning icon at the count and marks the section busy; the cards stay', async () => {
    const h = await setup('/friends/uB/collection');
    const e = el(h);
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    remote.friendView = async () => {
      await held;
      return { ok: true, view: zoe() };
    };
    expect(e.querySelector('.refreshing')).toBeNull();
    (e.querySelector('.page-actions button.more') as HTMLButtonElement).click();
    await settle(h);
    (overlay()!.querySelector('[mat-menu-item]') as HTMLButtonElement).click(); // Refresh, the only one on phones
    await settle(h);
    expect(e.querySelector('.friend-count .refreshing')).not.toBeNull();
    expect(e.querySelector('.friend-section')!.getAttribute('aria-busy')).toBe('true');
    expect(e.querySelectorAll('app-collection-tile')).toHaveLength(3);
    release();
    await settle(h);
    expect(e.querySelector('.refreshing')).toBeNull();
    expect(e.querySelector('.friend-section')!.getAttribute('aria-busy')).toBeNull();
  });

  // ---------------------------------------------------------------- FRND-071 (h) (H-1891): the Wishlist's side panel

  describe('the Wishlist side panel from 64rem (FRND-071 (h), H-1891)', () => {
    const tiles = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('.wish-cell app-wishlist-tile button.tile'));
    const panel = (h: RouterTestingHarness) => el(h).querySelector<HTMLElement>('aside.sidebar')!;
    const title = (h: RouterTestingHarness) => txt(panel(h).querySelector('h2'));
    const pointer = async (h: RouterTestingHarness, b: HTMLElement) => {
      b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      await settle(h);
    };
    const type = async (h: RouterTestingHarness, k: string) => {
      tiles(h)[0].dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
      await settle(h);
    };

    it('FRND-071 (h) / AC 38: the first entry is selected; a press selects and opens no dialog and no history entry; [ and ] step without wrapping', async () => {
      const h = await setup('/friends/uB/wishlist', { mine: true });
      const [calls, url] = [viewCalls(), TestBed.inject(Router).url];
      expect(title(h)).toBe(nameOf(kA));
      expect(tiles(h)[0].getAttribute('aria-current')).toBe('true');
      expect(panel(h).textContent).toContain('Wants 2');
      expect(panel(h).textContent).toContain('2 Owned by you');
      expectFullArt(panel(h));
      expectReadOnly(panel(h));
      expect(panel(h).querySelector('app-wishlist-stepper, select')).toBeNull();
      await pointer(h, tiles(h)[1]);
      expect(title(h)).toBe(nameOf(kC));
      expect(overlay()?.querySelector('mat-dialog-container') ?? null).toBeNull();
      await type(h, ']');
      expect(title(h)).toBe(nameOf(kC));
      await type(h, '[');
      expect(title(h)).toBe(nameOf(kA));
      expect(TestBed.inject(Router).url).toBe(url);
      expect(viewCalls()).toBe(calls);
    });

    it('FRND-071 (h) / AC 38: ✕ empties the panel and returns focus to the tile; ] starts again at the first', async () => {
      const h = await setup('/friends/uB/wishlist');
      await pointer(h, tiles(h)[1]);
      panel(h).querySelector<HTMLButtonElement>('.clear')!.click();
      await settle(h);
      expect(panel(h).getAttribute('aria-hidden')).toBe('true');
      expect(panel(h).querySelector('h2, button')).toBeNull();
      expect(document.activeElement).toBe(tiles(h)[1]);
      expect(tiles(h).map((t) => t.getAttribute('aria-current'))).not.toContain('true');
      await type(h, ']');
      expect(title(h)).toBe(nameOf(kA));
    });

    it('FRND-071 (h), WISH-032: Enter on a tile, and "Skip to card details", move focus to the panel\'s heading', async () => {
      const h = await setup('/friends/uB/wishlist');
      await press(h, tiles(h)[1]); // a click without a pointer: Enter or Space
      expect(title(h)).toBe(nameOf(kC));
      expect(document.activeElement).toBe(panel(h).querySelector('h2'));
      tiles(h)[1].focus();
      const skip = el(h).querySelector<HTMLButtonElement>('button.skip')!;
      expect(txt(skip)).toBe('Skip to card details');
      await press(h, skip);
      expect(document.activeElement).toBe(panel(h).querySelector('h2'));
    });

    it('FRND-071 (h) / AC 38: a filter that hides the selected entry selects the first shown; nothing shown: an empty panel', async () => {
      const h = await setup('/friends/uB/wishlist', { mine: true });
      await pointer(h, tiles(h)[1]);
      const filter = async (text: string) => {
        const box = el(h).querySelector<HTMLInputElement>('.search input')!;
        box.value = text;
        box.dispatchEvent(new Event('input'));
        await new Promise((r) => setTimeout(r, 180)); // the bar's 150 ms
        await settle(h);
      };
      await filter(nameOf(kA));
      expect(tiles(h)).toHaveLength(1);
      expect(title(h)).toBe(nameOf(kA));
      await filter('zzz');
      expect(panel(h).getAttribute('aria-hidden')).toBe('true');
      expect(txt(el(h).querySelector('#wish-count'))).toBe('No matches.');
    });

    it('FRND-071 (h) / AC 38: below 64rem there is no panel and a press opens the dialog', async () => {
      const h = await setup('/friends/uB/wishlist', { wide: false });
      expect(panel(h)).toBeNull();
      expect(el(h).querySelector('button.skip')).toBeNull();
      await press(h, tiles(h)[1]);
      expect(dlgTitle()).toBe(nameOf(kC));
    });
  });
});
