/**
 * H-834 test harness for the trade pages: the gate open, a fake `SyncService` (friends + trades), the real
 * `TradesService`, `FriendsService` and `FriendViews`, a fake `getFriendView`, and the viewer's places given directly
 * (TradeCards is replaced, so the tests say exactly which copies are where; TradeCards itself has its own test).
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, signal, type Provider, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { CardData } from '../../../core/cards/card-data';
import type { PlacesView } from '../../../core/copies/types';
import type { CollectionCatalogView, Printing } from '../../../core/decks';
import { printingOf } from '../../../core/decks/printing-of';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, type FakeSync } from '../../../core/friends/testing/fake-friends';
import type { BrowserStores } from '../../../core/storage/browser-stores';
import { provideTestStores } from '../../../core/storage/testing/test-stores';
import { FakeTradesRemote, withTrades } from '../../../core/trades/testing/fake-trades';
import type { FriendView } from '../../../shared/friends/friend-view';
import { fixtureCard } from '../../../shared/search/search-fixtures';
import type { TakeOrderInfo } from '../../../shared/trades/trade-screen';
import { TradeCards } from '../trade-cards';
import { TradeDetailPage } from '../trade-detail';
import { TradeEditorPage } from '../trade-editor';

@Component({ selector: 'app-test-blank', template: '<h1>Trades tab</h1>' })
class Blank {}

export const TEST_ROUTES: Routes = [
  { path: 'friends/trades/new', component: TradeEditorPage, data: { tradeMode: 'new' }, canDeactivate: [(p: TradeEditorPage) => p.canLeave()] },
  { path: 'friends/trades/:tradeId/counter', component: TradeEditorPage, data: { tradeMode: 'counter' }, canDeactivate: [(p: TradeEditorPage) => p.canLeave()] },
  { path: 'friends/trades/:tradeId', component: TradeDetailPage },
  { path: '**', component: Blank },
];

/** A row of `PlacesView.byCard[k].rows`. */
export const placeRow = (place: PlacesView['byCard'][string]['rows'][number]['place'], copyKey: string, count: number) => ({
  place,
  copyKey,
  count,
  excluded: false,
  excludedByTagIds: [],
});

/** The viewer's copies, as the trade pages read them. */
export interface Mine {
  places: PlacesView;
  info: TakeOrderInfo;
}

/** Ari (uA): 5 Ion Arc OGN-012 (Card Inbox, Main binder, Trade binder, Jinx Aggro, locked Kennen Tempo); 1 Lone Card in Kennen only. */
export function ariMine(): Mine {
  return {
    places: {
      byCard: {
        'Ion Arc': {
          cardKey: 'Ion Arc',
          owned: 5,
          rows: [
            placeRow({ kind: 'none' }, 'OGN-012', 1),
            placeRow({ kind: 'folder', folderId: 'main0001' }, 'OGN-012', 1),
            placeRow({ kind: 'folder', folderId: 'trade001' }, 'OGN-012', 1),
            placeRow({ kind: 'deck', deckId: 'jinx' }, 'OGN-012', 1),
            placeRow({ kind: 'deck', deckId: 'kennen' }, 'OGN-012', 1),
          ],
        },
        'Lone Card': { cardKey: 'Lone Card', owned: 1, rows: [placeRow({ kind: 'deck', deckId: 'kennen' }, 'LON-001', 1)] },
      },
      byDeck: { jinx: { locked: false }, kennen: { locked: true } },
    } as unknown as PlacesView,
    info: {
      folders: {
        main0001: { name: 'Main binder', useForDecks: true, createdAt: '2026-12-01T00:00:00.000Z' },
        trade001: { name: 'Trade binder', useForDecks: false, createdAt: '2026-12-02T00:00:00.000Z' },
      },
      decks: {
        jinx: { name: 'Jinx Aggro', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-02T00:00:00.000Z', locked: false },
        kennen: { name: 'Kennen Tempo', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', locked: true },
      },
    },
  };
}

/** Bea (uB): 2 Lightning Rush OGN-030 in Card Inbox. */
export function beaMine(rush = 2): Mine {
  return {
    places: {
      byCard: rush ? { 'Lightning Rush': { cardKey: 'Lightning Rush', owned: rush, rows: [placeRow({ kind: 'none' }, 'OGN-030', rush)] } } : {},
      byDeck: {},
    } as unknown as PlacesView,
    info: { folders: {}, decks: {} },
  };
}

/** Bea as Ari sees her: Lightning Rush ×2; Storm Caller ×3 (2 in a locked deck). */
export function beaView(): FriendView {
  return {
    uid: 'uB',
    username: 'Bea',
    collection: { 'Lightning Rush': { 'OGN-030': 2 }, 'Storm Caller': { 'SGP-007': 3 } },
    folders: [],
    decks: [{ id: 'd1', name: 'Locked', format: 'standard', legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [], copies: { 'Storm Caller': { 'SGP-007': 2 } }, locked: true, hiddenCount: 0 }],
    wishlist: [],
    partial: false,
    asOf: '2026-12-05T00:00:00.000Z',
  } as unknown as FriendView;
}

/** Ari as Bea sees him: Ion Arc ×5, 1 in a locked deck (visibleAvailable 4). */
export function ariView(): FriendView {
  return {
    uid: 'uA',
    username: 'Ari',
    collection: { 'Ion Arc': { 'OGN-012': 5 } },
    folders: [],
    decks: [{ id: 'kennen', name: 'Kennen Tempo', format: 'standard', legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [], copies: { 'Ion Arc': { 'OGN-012': 1 } }, locked: true, hiddenCount: 0 }],
    wishlist: [],
    partial: false,
    asOf: '2026-12-05T00:00:00.000Z',
  } as unknown as FriendView;
}

const EMPTY_CATALOG: CollectionCatalogView = { catalogVersion: '', sets: [], cards: {}, printings: {} };

/**
 * H-864: card data for the harness's cards, so the pickers' Domain / Type / Set filters have values. Keyed as the
 * harness keys them (`cardKey` = the name, copy key = the printing id); every attribute is an invented test value
 * (SEARCH-007): Ion Arc Fury unit OGN, Lone Card Calm spell LON, Storm Caller Mind unit SGP, Lightning Rush Fury spell OGN.
 */
export function tradeCatalog(): CollectionCatalogView {
  const cards = [
    ['Ion Arc', 'OGN', '012', 'Fury', 'unit'],
    ['Lone Card', 'LON', '001', 'Calm', 'spell'],
    ['Storm Caller', 'SGP', '007', 'Mind', 'unit'],
    ['Lightning Rush', 'OGN', '030', 'Fury', 'spell'],
  ] as const;
  const out: CollectionCatalogView = {
    catalogVersion: 'fixture-trade-1',
    sets: [
      { code: 'OGN', name: 'Origins', setOrder: 1, releaseStatus: 'released', printingCount: 300 },
      { code: 'SGP', name: 'Sample Grounds', setOrder: 2, releaseStatus: 'released', printingCount: 100 },
      { code: 'LON', name: 'Lone Set', setOrder: 3, releaseStatus: 'released', printingCount: 10 },
    ],
    cards: {},
    printings: {},
  };
  for (const [name, set, number, domain, category] of cards) {
    const f = fixtureCard(name, { domains: [domain], category, type: category === 'unit' ? 'Unit' : 'Spell' }, [{ set, number }]);
    const id = `${set}-${number}`;
    const printing: Printing = { ...f.printings[0], printingId: id };
    // Keyed by the harness's key; the card keeps its real `cardKey` (the name key), which the name search reads (CARD-038).
    out.cards[name] = { ...f.card, printingIds: [id], defaultPrintingId: id };
    out.printings[id] = printing;
  }
  return out;
}

export interface TradeTest {
  h: RouterTestingHarness;
  sync: FakeSync & ReturnType<typeof withTrades>;
  friendsRemote: FakeFriendsRemote;
  trades: FakeTradesRemote;
  notices: { text: string; action?: string }[];
  log: string[];
  cards: { places: WritableSignal<PlacesView | null>; info: WritableSignal<TakeOrderInfo> };
}

/** Sets up and opens `url` as `me` (uA = Ari, uB = Bea). */
export async function openTrade(
  url: string,
  opts: {
    me?: 'uA' | 'uB';
    mine?: Mine;
    view?: FriendView;
    prepare?: (t: { trades: FakeTradesRemote; friendsRemote: FakeFriendsRemote; sync: FakeSync }) => void;
    /** H-865: a cold load: the gate is open from the sync log but the session (the uid) isn't restored yet. */
    coldLoad?: boolean;
    /** H-864: the card data (default: none, so the pickers show no filter groups). */
    catalog?: CollectionCatalogView;
    /** H-1776: the real TradeCards over these stores and this card data; `mine` and `catalog` are not used then. */
    real?: { stores: BrowserStores; cardData: Partial<CardData> | Provider[] };
  } = {},
): Promise<TradeTest> {
  const me = opts.me ?? 'uA';
  const friendsRemote = new FakeFriendsRemote();
  const view = opts.view ?? (me === 'uA' ? beaView() : ariView());
  friendsRemote.viewReply = () => ({ ok: true, view });
  const trades = new FakeTradesRemote();
  const log: string[] = [];
  const sync = withTrades(fakeSync(friendsRemote, { username: me === 'uA' ? 'Ari' : 'Bea', uid: opts.coldLoad ? null : me }), trades, log);
  opts.prepare?.({ trades, friendsRemote, sync });
  const mine = opts.mine ?? (me === 'uA' ? ariMine() : beaMine());
  const cards = { places: signal<PlacesView | null>(mine.places), info: signal(mine.info) };
  const fakeCards = {
    catalog: signal<CollectionCatalogView | null>(opts.catalog ?? EMPTY_CATALOG),
    catalogFailed: signal(false),
    mineLoaded: signal(true),
    places: cards.places,
    info: cards.info,
    readMine: async () => undefined,
    checkPrintings: () => undefined,
    name: (k: string) => k,
    printing: (c: string) => (c === 'u' ? 'Printing not specified' : c),
    label: (k: string, c: string) => `${k} (${c === 'u' ? 'no printing' : c})`,
    standIn: (k: string, c: string) => printingOf(opts.catalog ?? EMPTY_CATALOG, k, c)?.standIn === true,
    thumb: () => null,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(TEST_ROUTES),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ...provideFakeFriends(sync),
      ...(opts.real ? [provideTestStores(opts.real.stores), ...(Array.isArray(opts.real.cardData) ? opts.real.cardData : [{ provide: CardData, useValue: opts.real.cardData }])] : []),
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: q.includes('min-width'), breakpoints: {} }), isMatched: () => false } },
    ],
  });
  if (!opts.real) {
    TestBed.overrideComponent(TradeEditorPage, { set: { providers: [{ provide: TradeCards, useValue: fakeCards }] } });
    TestBed.overrideComponent(TradeDetailPage, { set: { providers: [{ provide: TradeCards, useValue: fakeCards }] } });
  }
  const notices: { text: string; action?: string }[] = [];
  // Not vi.spyOn: this file is part of the app's type check (only *.spec.ts is excluded).
  const bar = TestBed.inject(MatSnackBar);
  bar.open = ((text: string, action?: string) => {
    notices.push({ text, action });
    const actions = new Subject<void>();
    return { onAction: () => actions, afterDismissed: () => of(), dismiss: () => undefined };
  }) as unknown as typeof bar.open;
  const h = await RouterTestingHarness.create(url);
  await settle(h);
  return { h, sync, friendsRemote, trades, notices, log, cards };
}

export async function settle(h: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

export const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
export const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const overlay = () => document.querySelector('.cdk-overlay-container') as HTMLElement | null;
export const clearOverlay = () => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));

/** Clicks the first element matching `sel` (in the page, or the overlay) and settles. */
export async function click(t: TradeTest, sel: string, inOverlay = false): Promise<void> {
  const host = inOverlay ? overlay() : root(t.h);
  const e = host?.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`no ${sel}`);
  e.click();
  await settle(t.h);
}
