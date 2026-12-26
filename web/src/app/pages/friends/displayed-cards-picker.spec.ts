/** SPEC-018 FRND-078 to FRND-083 (H-1892): the ⋮ of the Friends page and the Your Displayed Cards picker, over the real stores and engines. */
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardData } from '../../core/cards/card-data';
import type { CollectionCatalogView, StoredCollection } from '../../core/decks';
import { makeDeck } from '../../core/decks/engine-fixtures';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, type FakeSync } from '../../core/friends/testing/fake-friends';
import { FakeProfileCardsRemote } from '../../core/friends/testing/fake-profile-cards';
import { AppStores } from '../../core/storage/app-stores';
import { createBrowserStores, type BrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { FakeTradesRemote, withTrades } from '../../core/trades/testing/fake-trades';
import { AppDialog } from '../../shared/app-dialog';
import { resetDialogHistory } from '../../shared/dialog-history';
import { FakeObserver, fakeFocusVisible } from '../../shared/endless-list/testing/fake-near-end';
import type { ProfileCard } from '../../shared/friends/profile-cards';
import { emptyFilters } from '../../shared/search/card-search';
import { catalogOf, fixtureCard, ownAll, type FixtureCard } from '../../shared/search/search-fixtures';
import { pressNoMatch, searchBarIn } from '../../shared/search/testing/no-match';
import { RemoteError } from '../../shared/sync/sync-types';
import { FriendsGate } from './friends-gate';

const T0 = '2026-12-25T10:00:00.000Z';
const DECK = '11111111-1111-4111-8111-111111111111';
// Invented test values (SEARCH-007).
const ARC = fixtureCard('Ion Arc', { domains: ['fury'] }, [
  { set: 'OGN', number: '012' },
  { set: 'OGN', number: '013' },
]);
const GUST = fixtureCard('Gust', { domains: ['calm'] }, [{ set: 'OGN', number: '020' }]);
const FIELD = fixtureCard('Rift Field', { category: 'battlefield', type: 'Battlefield' }, [{ set: 'OGN', number: '030' }]);
const VEX = fixtureCard('Vex', { domains: ['order'] }, [{ set: 'OGN', number: '040' }]);
const RIPTIDE = fixtureCard('Riptide', {}, [{ set: 'OGN', number: '050' }]);
const LUX = fixtureCard('Lux', { category: 'legend', type: 'Legend' }, [{ set: 'OGN', number: '060' }]);
const CATALOG = catalogOf([ARC, GUST, FIELD, VEX, RIPTIDE, LUX]);
/** AC 44: Ion Arc (2 of one printing, 1 of another), Gust, a Battlefield, Vex, and Riptide with no printing only. */
const OWNED = ownAll([
  { card: ARC, copies: [2, 1] },
  { card: GUST, copies: [1] },
  { card: FIELD, copies: [1] },
  { card: VEX, copies: [1] },
  { card: RIPTIDE, copies: [], unassigned: 3 },
]);
const pick = (c: FixtureCard, printing = 0): ProfileCard => ({ cardKey: c.card.cardKey, printingId: c.printings[printing].printingId });
const deck = (copies: Record<string, Record<string, number>> = {}) => ({
  ...makeDeck(DECK, 'Deck', {}),
  legend: { cardKey: LUX.card.cardKey, name: 'Lux', qty: 1 },
  copies,
});
const hidden = (over: { cards?: string[]; decks?: string[] }) => {
  const map = (ids: string[] = []) => Object.fromEntries(ids.map((id) => [id, { h: true, t: 1 }]));
  return { schemaVersion: 1 as const, updatedAt: T0, hiddenDecks: map(over.decks), hiddenFolders: {}, hiddenCards: map(over.cards) };
};

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const picker = () => document.querySelector<HTMLElement>('app-displayed-cards-picker');
const q = <T extends HTMLElement = HTMLElement>(sel: string) => picker()!.querySelector<T>(sel);
const all = (sel: string) => Array.from(picker()?.querySelectorAll<HTMLElement>(sel) ?? []);
const tile = (name: string) => all('app-collection-tile button.tile').find((b) => b.getAttribute('aria-label')!.startsWith(`Select ${name}`))!;
const tileNames = () => all('app-collection-tile button.tile').map((b) => b.getAttribute('aria-label'));
/** The three places: the filled ones by name, an empty one by its number. */
/** The three places' names, or their number when empty; [] while the saved cards load (placeholders). */
const places = () => all('ul.places > .place').map((li) => li.querySelector('button')?.getAttribute('aria-label') ?? text(li));
const place = (n: number) => q(`[data-place="${n - 1}"]`)!;
const hint = () => text(q('.hint'));
const save = () => q<HTMLButtonElement>('.save')!;
const said = () => text(q('.pick-status'));
const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]'));

describe('Your Displayed Cards (SPEC-018 FRND-078 to FRND-083, H-1892)', () => {
  let cards: FakeProfileCardsRemote;
  let sync: FakeSync;
  let backend: MemoryBackend;
  let stores: BrowserStores;
  let fixture: ComponentFixture<FriendsGate>;
  let notices: string[];
  let catalog: CollectionCatalogView | null;
  let restoreFocus: () => void;

  beforeEach(() => {
    resetDialogHistory();
    cards = new FakeProfileCardsRemote();
    backend = new MemoryBackend();
    stores = createBrowserStores(backend, { now: () => 0, changed: () => undefined, readOnly: () => false });
    notices = [];
    catalog = CATALOG;
    restoreFocus = () => undefined;
  });
  afterEach(async () => {
    TestBed.inject(MatDialog).closeAll();
    await flush();
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    restoreFocus();
    vi.unstubAllGlobals();
  });

  async function flush() {
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r));
    }
    TestBed.tick();
  }
  async function until(done: () => boolean) {
    for (let i = 0; i < 100 && !done(); i++) {
      await flush();
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(done()).toBe(true);
  }

  async function page(opts: { username?: string | null; owned?: StoredCollection | null; online?: boolean } = {}) {
    if (opts.owned !== null) await stores.raw.collection.save(opts.owned ?? OWNED);
    sync = withTrades(fakeSync(new FakeFriendsRemote(), { username: opts.username, profileCards: cards }), new FakeTradesRemote());
    sync.online.set(opts.online ?? true);
    TestBed.configureTestingModule({
      imports: [FriendsGate],
      providers: [
        provideRouter([]),
        ...provideFakeFriends(sync),
        provideTestStores(stores),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
        {
          provide: CardData,
          useValue: {
            loadCatalog: async () => (catalog ? { status: 'ok', catalog } : { status: 'error' }),
            loadBans: async () => null,
            sourceChanged: new Subject<void>(),
          } satisfies Partial<CardData>,
        },
      ],
    });
    vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
      notices.push(m);
      return {} as never;
    });
    fixture = TestBed.createComponent(FriendsGate);
    document.body.appendChild(fixture.nativeElement);
    await flush();
  }
  const more = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.page-more');

  /** Waits for the picker's list and places (or what stands in their place); `picks: false` = the places may still load. */
  const opened = (picks = true) => until(() => !!picker() && !q('.skeletons') && !(picks && q('.places .skeleton-block')));
  /** Opens the picker from the menu. */
  async function open(opts: Parameters<typeof page>[0] & { picks?: boolean } = {}) {
    await page(opts);
    await press(more()!);
    await press(menuItems()[0]);
    await opened(opts.picks);
  }
  async function press(el: HTMLElement) {
    el.focus();
    el.click();
    await flush();
  }
  async function choose(placeNumber: number, item: string) {
    await press(place(placeNumber));
    await press(menuItems().find((b) => text(b) === item)!);
  }

  // ---------------------------------------------------------------- the way in

  it('FRND-078 (a), (c) / AC 43 ⋮ "More actions" comes after Add friend; its only entry "Your Displayed Cards" opens the picker; Close puts focus back on ⋮', async () => {
    await open();
    const actions = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.page-actions button'));
    expect(actions.map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Add friend', 'More actions']);
    expect(text(q('h2'))).toBe('Your Displayed Cards');
    expect(document.querySelector('mat-dialog-container')!.getAttribute('aria-labelledby')).toBe(q('h2')!.id);
    await press(q('.close-button')!);
    await until(() => !picker());
    expect(document.activeElement).toBe(more());
    await press(more()!);
    expect(menuItems().map(text)).toEqual(['Your Displayed Cards']);
  });

  it('FRND-078 (b) / AC 43 no username: no ⋮', async () => {
    await page({ username: null });
    expect(more()).toBeNull();
  });

  it('FRND-078 (d), FRND-082 (e) / AC 43 ⋮ is missing when the server refuses the read', async () => {
    cards.onRead = async () => {
      throw new RemoteError('permission-denied', 'no');
    };
    await page();
    expect(more()).toBeNull();
  });

  it('FRND-078 (d) / AC 43 a failed read, or being offline, keeps ⋮', async () => {
    cards.onRead = async () => {
      throw new RemoteError('unknown', 'no');
    };
    await page();
    expect(more()).not.toBeNull();
    sync.online.set(false);
    await flush();
    expect(more()).not.toBeNull();
  });

  // ---------------------------------------------------------------- picking

  it('FRND-079 (b) / AC 44 one tile per owned printing in Set & number order, with its count; no card without a printing', async () => {
    await open();
    expect(tileNames()).toEqual(['Select Ion Arc, OGN-012', 'Select Ion Arc, OGN-013', 'Select Gust, OGN-020', 'Select Rift Field, OGN-030', 'Select Vex, OGN-040']);
    expect(text(tile('Ion Arc, OGN-012').querySelector('app-count-badge'))).toBe('×2');
    expect(tile('Gust').getAttribute('role')).toBe('checkbox');
    expect(text(q('#displayed-cards-count'))).toBe('6 copies of 4 cards');
  });

  it('FRND-079 (c) Set & number, Name and Copies; the search narrows the list and the count line; Domain filters; no price', async () => {
    await open();
    expect(all('.filter-button').map((b) => b.dataset['group'])).toContain('domain');
    expect(q('.price-button')).toBeNull();
    const box = q<HTMLInputElement>('input[type="search"]')!;
    expect(document.activeElement).toBe(box);
    box.value = 'gus';
    box.dispatchEvent(new Event('input'));
    await until(() => tileNames().length === 1);
    expect(tileNames()).toEqual(['Select Gust, OGN-020']);
    expect(text(q('#displayed-cards-count'))).toBe('Showing 1 of 4 cards');
    box.value = 'zzz';
    box.dispatchEvent(new Event('input'));
    await until(() => tileNames().length === 0);
    expect(text(q('app-empty-state'))).toContain('No cards match “zzz”.');
  });

  it('FRND-079, SEARCH-083 (e) / AC 39 with focus on the last of the 60 tiles listed nothing is added and the arrows stay on it; Enter on Show more cards goes on to the next tile', async () => {
    const many = Array.from({ length: 70 }, (_, i) => fixtureCard(`Card ${i + 1}`, {}, [{ set: 'OGN', number: String(101 + i) }]));
    catalog = catalogOf(many);
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    restoreFocus = fakeFocusVisible(() => true);
    await open({ owned: ownAll(many.map((card) => ({ card, copies: [1] }))) });
    const tiles = () => all('app-collection-tile button.tile');
    const stops = () => tiles().filter((t) => t.tabIndex === 0);
    expect(tiles()).toHaveLength(60);
    const last = tiles()[59];
    expect(FakeObserver.live).toHaveLength(1);
    last.focus();
    await flush();
    expect(FakeObserver.live).toEqual([]); // the pause: nothing watches the end
    FakeObserver.report(true);
    await flush();
    expect(tiles()).toHaveLength(60);
    const key = async (name: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      await flush();
    };
    for (const name of ['ArrowRight', 'ArrowDown']) {
      await key(name);
      expect(document.activeElement, name).toBe(last);
      expect(stops(), name).toEqual([last]);
    }
    await key('ArrowLeft'); // the arrows do work here
    expect(document.activeElement).toBe(tiles()[58]);

    await press(q('.more')!);
    expect(tiles()).toHaveLength(70);
    expect(document.activeElement).toBe(tiles()[60]);
    expect(stops()).toEqual([tiles()[60]]);
  });

  it('FRND-079, SEARCH-083 (c) / AC 38 a sync that puts a card before the focused last tile keeps that tile listed, focused and the only Tab stop (H-2104)', async () => {
    const many = Array.from({ length: 70 }, (_, i) => fixtureCard(`Card ${i + 1}`, {}, [{ set: 'OGN', number: String(101 + i) }]));
    const owned = (cards: FixtureCard[]) => ownAll(cards.map((card) => ({ card, copies: [1] })));
    catalog = catalogOf(many);
    await open({ owned: owned(many.slice(1)) });
    const tiles = () => all('app-collection-tile button.tile');
    const stops = () => tiles().filter((t) => t.tabIndex === 0);
    expect(tiles()).toHaveLength(60);
    const last = tiles()[59];
    last.focus();
    await flush();
    expect(stops()).toEqual([last]);

    await stores.raw.collection.save(owned(many));
    TestBed.inject(AppStores).written.next();
    await until(() => tileNames()[0] === 'Select Card 1, OGN-101');
    expect(tiles()).toContain(last);
    expect(document.activeElement).toBe(last);
    expect(stops()).toEqual([last]);
  });

  it('FRND-080 (a), (c), FRND-081 (b), FRND-083 / AC 44 Gust, then Ion Arc: places 1 and 2; Save writes both in order, closes and says "Cards saved."', async () => {
    await open();
    expect(places()).toEqual(['1', '2', '3']);
    expect(save().getAttribute('aria-disabled')).toBe('true');
    await press(tile('Gust'));
    expect(said()).toBe('Added Gust.');
    expect(document.activeElement).toBe(tile('Gust'));
    expect(tile('Gust').getAttribute('aria-checked')).toBe('true');
    await press(tile('Ion Arc, OGN-012'));
    expect(places()).toEqual(['Card 1 of 3, Gust (OGN-020)', 'Card 2 of 3, Ion Arc (OGN-012)', '3']);
    expect(place(1).getAttribute('aria-haspopup')).toBe('menu');
    expect(q('.places')!.getAttribute('aria-label')).toBe('Your Displayed Cards');
    expect(hint()).toBe('');
    await press(save());
    await until(() => !picker());
    expect(cards.writes).toEqual([{ uid: 'uA', cards: [pick(GUST), pick(ARC)] }]);
    expect(notices).toEqual(['Cards saved.']);
    expect(document.activeElement).toBe(more());
  });

  it('FRND-079 (b), FRND-080 (b), (d) / AC 44 three picked, also two printings of one card and a Battlefield (turned): "Remove one to add another.", a fourth press changes nothing', async () => {
    await open();
    await press(tile('Ion Arc, OGN-012'));
    await press(tile('Ion Arc, OGN-013'));
    await press(tile('Rift Field'));
    expect(place(3).querySelector('app-card-thumb')!.classList).toContain('quarter');
    expect(hint()).toBe('Remove one to add another.');
    const vex = tile('Vex');
    expect(vex.getAttribute('aria-disabled')).toBe('true');
    expect(text(document.getElementById(vex.getAttribute('aria-describedby')!))).toBe('Remove one to add another.');
    expect(tile('Rift Field').getAttribute('aria-disabled')).toBeNull();
    const before = places();
    await press(vex);
    expect(places()).toEqual(before);
    expect(vex.getAttribute('aria-checked')).toBe('false');
    expect(said()).toBe('Added Rift Field.');
  });

  it('FRND-080 (c) / AC 47 a removed card leaves its place empty and the next pick stands there', async () => {
    cards.seed('uA', [pick(GUST), pick(ARC), pick(VEX)]);
    await open();
    await press(tile('Ion Arc, OGN-012'));
    expect(said()).toBe('Removed Ion Arc.');
    expect(places()).toEqual(['Card 1 of 3, Gust (OGN-020)', '2', 'Card 3 of 3, Vex (OGN-040)']);
    await press(tile('Rift Field'));
    expect(places()[1]).toBe('Card 2 of 3, Rift Field (OGN-030)');
  });

  it('FRND-080 (e), FRND-083 / AC 44, AC 47 Move right swaps with the neighbour, says so and keeps focus on the card; Move left and right are disabled at the ends', async () => {
    cards.seed('uA', [pick(GUST), pick(ARC), pick(VEX)]);
    await open();
    await press(place(1));
    expect(menuItems().map((b) => [text(b), b.getAttribute('aria-disabled') === 'true' || b.disabled])).toEqual([
      ['Move left', true],
      ['Move right', false],
      ['Remove', false],
    ]);
    await press(menuItems()[1]);
    expect(places()).toEqual(['Card 1 of 3, Ion Arc (OGN-012)', 'Card 2 of 3, Gust (OGN-020)', 'Card 3 of 3, Vex (OGN-040)']);
    expect(said()).toBe('Gust is now card 2.');
    expect(document.activeElement).toBe(place(2));
    await press(save());
    await until(() => !picker());
    expect(cards.writes[0].cards).toEqual([pick(ARC), pick(GUST), pick(VEX)]);
  });

  it('FRND-080 (e), FRND-083, FRND-081 (a) / AC 44, AC 47 Remove: focus on the next filled place, after the last one on the search box; saving none writes no cards', async () => {
    cards.seed('uA', [pick(GUST), pick(ARC)]);
    await open();
    await choose(1, 'Remove');
    expect(said()).toBe('Removed Gust.');
    expect(document.activeElement).toBe(place(2));
    await choose(2, 'Remove');
    expect(places()).toEqual(['1', '2', '3']);
    expect(document.activeElement).toBe(q('input[type="search"]'));
    await press(save());
    await until(() => !picker());
    expect(cards.writes).toEqual([{ uid: 'uA', cards: [] }]);
  });

  it('FRND-080 (b) nothing picked: "friends see your decks." with a Legend friends may see, else "your initial."', async () => {
    await stores.raw.decks.put(deck());
    await open();
    expect(hint()).toBe('No cards picked: friends see your decks.');
    await stores.raw.sharing.save(hidden({ decks: [DECK] }));
    TestBed.inject(AppStores).written.next();
    await until(() => hint() === 'No cards picked: friends see your initial.');
  });

  // ---------------------------------------------------------------- hidden and gone

  it('FRND-079 (d) / AC 45 a hidden card, and a printing only in a hidden deck: the mark, no check; pressing one picks nothing and the top line says why', async () => {
    await stores.raw.decks.put(deck({ [VEX.card.cardKey]: { [VEX.printings[0].printingId]: 1 } }));
    await stores.raw.sharing.save(hidden({ cards: [GUST.card.cardKey], decks: [DECK] }));
    await open();
    for (const name of ['Gust', 'Vex']) {
      const t = tile(name);
      expect(t.querySelector('.hidden-dot')).not.toBeNull();
      expect(t.querySelector('.check')).toBeNull();
      expect(t.getAttribute('aria-disabled')).toBe('true');
      expect(t.getAttribute('aria-label')).toMatch(/, hidden from friends$/);
      await press(t);
      expect(places()).toEqual(['1', '2', '3']);
      expect(hint()).toBe('Hidden from friends');
    }
    expect(said()).toBe('Hidden from friends');
    await press(tile('Rift Field'));
    expect(hint()).toBe('');
  });

  it('FRND-080 (f) / AC 45 a saved card friends can’t see keeps its place with the reason in its name and first in its menu; shown again it reads as before', async () => {
    cards.seed('uA', [pick(GUST), pick(LUX), pick(ARC)]);
    await stores.raw.sharing.save(hidden({ cards: [GUST.card.cardKey] }));
    await open();
    expect(places()).toEqual([
      'Card 1 of 3, Gust (OGN-020), Hidden from friends',
      'Card 2 of 3, Lux (OGN-060), Not in your collection',
      'Card 3 of 3, Ion Arc (OGN-012)',
    ]);
    expect(place(1).querySelector('.off-mark')).not.toBeNull();
    expect(place(3).querySelector('.off-mark')).toBeNull();
    await press(place(1));
    expect(text(document.querySelector('.mat-mdc-menu-panel .reason'))).toBe('Hidden from friends');
    await stores.raw.sharing.save(hidden({}));
    TestBed.inject(AppStores).written.next();
    await until(() => places()[0] === 'Card 1 of 3, Gust (OGN-020)');
  });

  // ---------------------------------------------------------------- closing and saving

  it('FRND-081 (c) / AC 44 Escape and Cancel close without asking and write nothing; the next time the saved cards are back', async () => {
    cards.seed('uA', [pick(GUST)]);
    await open();
    await press(tile('Vex'));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await until(() => !picker());
    await press(more()!);
    await press(menuItems()[0]);
    await opened();
    expect(places()).toEqual(['Card 1 of 3, Gust (OGN-020)', '2', '3']);
    await press(tile('Vex'));
    await press(q('.cancel')!);
    await until(() => !picker());
    expect(cards.writes).toEqual([]);
    expect(notices).toEqual([]);
  });

  for (const changes of [false, true]) {
    const which = changes ? 'with changes' : 'without changes';

    it(`FRND-081 (c) / AC 44 Back closes the picker without asking (${which}): the page stays, nothing is written`, async () => {
      await new Promise((r) => setTimeout(r, 60)); // an earlier test's history step has landed
      cards.seed('uA', [pick(GUST)]);
      await open();
      const url = location.href;
      if (changes) await press(tile('Vex'));
      history.back();
      await until(() => !picker());
      expect(document.querySelector('app-confirm-dialog')).toBeNull();
      expect(location.href).toBe(url);
      expect(document.activeElement).toBe(more());
      expect(cards.writes).toEqual([]);
      expect(notices).toEqual([]);
    });

    it(`FRND-081 (c) / AC 44 a press on the backdrop closes the picker without asking (${which}); nothing is written`, async () => {
      cards.seed('uA', [pick(GUST)]);
      await open();
      if (changes) await press(tile('Vex'));
      // Not the closed menu's see-through one, which goes a moment later.
      document.querySelector<HTMLElement>('.cdk-overlay-backdrop:not(.cdk-overlay-transparent-backdrop)')!.click();
      await until(() => !picker());
      expect(document.querySelector('app-confirm-dialog')).toBeNull();
      expect(cards.writes).toEqual([]);
      expect(notices).toEqual([]);
    });
  }

  it('FRND-079 (c) Collection\'s saved view settings are neither read nor written: it opens unfiltered by Set & number, and its own search and sort stay in the dialog', async () => {
    await stores.viewState.save({ schemaVersion: 2, updatedAt: T0, query: { tags: { ids: [], mode: 'any' }, text: 'gust', sort: 'copies' } });
    const stored = backend.get(STORAGE_KEYS.viewState);
    await open();
    expect(q<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(tileNames()).toHaveLength(5);
    expect(tileNames()[0]).toBe('Select Ion Arc, OGN-012');

    q('.sort-select .mat-mdc-select-trigger')!.click();
    await flush();
    const options = Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
    expect(options.map(text)).toEqual(['Set & number', 'Name', 'Copies']);
    options[1].click();
    await until(() => tileNames()[0] === 'Select Gust, OGN-020');
    const box = q<HTMLInputElement>('input[type="search"]')!;
    box.value = 'vex';
    box.dispatchEvent(new Event('input'));
    await until(() => tileNames().length === 1);
    await press(q('.cancel')!);
    await until(() => !picker());
    expect(backend.get(STORAGE_KEYS.viewState)).toBe(stored);
    // Nor does the dialog keep them for the next time.
    await press(more()!);
    await press(menuItems()[0]);
    await until(() => tileNames().length === 5);
    expect(tileNames()[0]).toBe('Select Ion Arc, OGN-012');
  });

  it('FRND-081 (b) while a save runs: "Saving…", aria-busy, nothing else works and a second press writes nothing', async () => {
    let done!: () => void;
    cards.onWrite = () => new Promise<void>((r) => (done = r));
    await open();
    await press(tile('Gust'));
    await press(save());
    expect(text(save())).toBe('Saving…');
    expect(save().getAttribute('aria-busy')).toBe('true');
    await press(save());
    await press(tile('Vex'));
    await press(q('.cancel')!);
    await press(q('.close-button')!);
    expect(picker()).not.toBeNull();
    expect(places()).toEqual(['Card 1 of 3, Gust (OGN-020)', '2', '3']);
    expect(cards.writes).toHaveLength(1);
    done();
    await until(() => !picker());
  });

  it('FRND-081 (d), FRND-082 (e) / AC 46 a failed or refused save keeps the dialog and the choices: "Couldn\'t save. Try again.", focus on Save; saving again works', async () => {
    cards.onWrite = async () => {
      throw new RemoteError('permission-denied', 'no');
    };
    await open();
    await press(tile('Gust'));
    await press(save());
    const error = q('.save-error')!;
    expect(text(error)).toBe("Couldn't save. Try again.");
    expect(error.getAttribute('role')).toBe('alert');
    expect(document.activeElement).toBe(save());
    expect(places()[0]).toBe('Card 1 of 3, Gust (OGN-020)');
    expect(more()).not.toBeNull();
    cards.onWrite = async () => undefined;
    await press(save());
    await until(() => !picker());
    expect(notices).toEqual(['Cards saved.']);
  });

  // ---------------------------------------------------------------- states

  it('FRND-082 (a) / AC 46 saved cards still loading: three placeholders; tiles and Save are aria-disabled', async () => {
    let done!: () => void;
    cards.seed('uA', [pick(GUST)]);
    cards.onRead = () => new Promise<void>((r) => (done = r));
    await open({ picks: false });
    expect(all('.top .skeleton-block')).toHaveLength(3);
    expect(tile('Vex').getAttribute('aria-disabled')).toBe('true');
    expect(save().getAttribute('aria-disabled')).toBe('true');
    await press(tile('Vex'));
    done();
    await until(() => places().length === 3);
    expect(places()).toEqual(['Card 1 of 3, Gust (OGN-020)', '2', '3']);
    expect(tile('Vex').getAttribute('aria-disabled')).toBeNull();
  });

  it('FRND-082 (b) / AC 46 load failed: the banner with Try again in the places’ stead; then the saved cards show and focus is on the first one', async () => {
    cards.seed('uA', [pick(GUST)]);
    cards.onRead = async () => {
      throw new RemoteError('unknown', 'no');
    };
    await open();
    const banner = q('.cards-failed')!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(text(banner.querySelector('p'))).toBe("Couldn't load your cards.");
    expect(q('.places')).toBeNull();
    expect(tile('Vex').getAttribute('aria-disabled')).toBe('true');
    expect(save().getAttribute('aria-disabled')).toBe('true');
    cards.onRead = async () => undefined;
    await press(q('.retry')!);
    await until(() => places().length === 3);
    expect(document.activeElement).toBe(place(1));
  });

  it('FRND-082 (c) / AC 46 offline with the cards known: arranging works, Save waits with "You\'re offline."; back online it saves the changes', async () => {
    cards.seed('uA', [pick(GUST)]);
    await open();
    sync.online.set(false);
    await flush();
    await press(tile('Vex'));
    expect(places()[1]).toBe('Card 2 of 3, Vex (OGN-040)');
    expect(text(q('.foot-offline[role="status"]'))).toBe("You're offline.");
    expect(save().getAttribute('aria-disabled')).toBe('true');
    await press(save());
    expect(cards.writes).toEqual([]);
    sync.online.set(true);
    await flush();
    expect(text(q('.foot-offline'))).toBe('');
    await press(save());
    await until(() => !picker());
    expect(cards.writes[0].cards).toEqual([pick(GUST), pick(VEX)]);
  });

  it('FRND-082 (d) / AC 46 offline with the cards unknown: "You\'re offline." and no button; they load once back online', async () => {
    cards.seed('uA', [pick(GUST)]);
    await open({ online: false });
    const banner = q('.cards-offline')!;
    expect(banner.getAttribute('role')).toBe('status');
    expect(text(banner)).toBe("You're offline.");
    expect(banner.querySelector('button')).toBeNull();
    sync.online.set(true);
    await until(() => places()[0] === 'Card 1 of 3, Gust (OGN-020)');
  });

  it('FRND-082 (f) / AC 46 an empty collection: "Your collection is empty", no search, no Save, only Close', async () => {
    await open({ owned: null });
    expect(text(q('app-empty-state h2'))).toBe('Your collection is empty');
    expect(q('input[type="search"], .save, .cancel, .places')).toBeNull();
    await press(q('.close-text')!);
    await until(() => !picker());
  });

  it('FRND-082 (f) / AC 46 an empty collection with saved cards left: the places and Save stay, so they can be removed', async () => {
    cards.seed('uA', [pick(GUST)]);
    await open({ owned: null });
    expect(text(q('app-empty-state h2'))).toBe('Your collection is empty');
    expect(places()[0]).toBe('Card 1 of 3, Gust (OGN-020), Not in your collection');
    await choose(1, 'Remove');
    expect(document.activeElement).toBe(save());
    await press(save());
    await until(() => !picker());
    expect(cards.writes).toEqual([{ uid: 'uA', cards: [] }]);
  });

  it('H-1892 a collection that can\'t be read: a banner, never "Your collection is empty"; no search, and the places stay', async () => {
    backend.set(STORAGE_KEYS.collection, '{"schemaVersion":1}');
    cards.seed('uA', [pick(GUST)]);
    await open({ owned: null });
    const banner = q('app-banner.message')!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(text(banner)).toBe("Your collection couldn't be read. Nothing was changed.");
    expect(q('app-empty-state')).toBeNull();
    expect(q('input[type="search"]')).toBeNull();
    expect(place(1)).not.toBeNull();
    expect(place(1).getAttribute('aria-label')).not.toContain('Not in your collection'); // not known
    expect(save().getAttribute('aria-disabled')).toBe('true');
    expect(backend.get(STORAGE_KEYS.collection)).toBe('{"schemaVersion":1}');
  });

  it('FRND-079 (b) (H-1892) only copies with no printing: "No cards with a printing", no search, only Close', async () => {
    await open({ owned: ownAll([{ card: RIPTIDE, copies: [], unassigned: 3 }]) });
    expect(text(q('app-empty-state h2'))).toBe('No cards with a printing');
    expect(q('input[type="search"], .save, .cancel, .places')).toBeNull();
    await press(q('.close-text')!);
    await until(() => !picker());
  });

  it('SEARCH-052 (a), SEARCH-068 (e) / H-2152: Clear all under "No cards match these filters." puts the focus in the search box; the text stays', async () => {
    await open();
    const bar = searchBarIn(picker()!);
    bar.filters.set({ ...emptyFilters(), cat: ['spell'] });
    bar.text.set('zzzz');
    await flush();
    const clear = picker()!.querySelector<HTMLButtonElement>('app-empty-state .clear-all')!;
    clear.focus();
    pressNoMatch(picker()!, 'Clear all');
    await flush();
    expect(bar.filters()).toEqual(emptyFilters());
    expect(document.activeElement).toBe(picker()!.querySelector('input[type="search"]'));
    expect(bar.text()).toBe('zzzz');
  });

  it('FRND-082 (g) / AC 46 the collection still loading: tile placeholders', async () => {
    await page();
    await press(more()!);
    menuItems()[0].click();
    TestBed.tick();
    expect(all('.skeletons .skeleton-block').length).toBeGreaterThan(0);
    await until(() => tileNames().length === 5);
  });

  it('FRND-082 (h) / AC 46 card data missing: its banner, no search', async () => {
    catalog = null;
    await open();
    const banner = q('app-banner.message')!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(text(banner)).toBe('Card data not loaded. Check your connection and reload the page.');
    expect(q('input[type="search"]')).toBeNull();
  });
});
