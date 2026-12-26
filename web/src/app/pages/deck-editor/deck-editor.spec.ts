/**
 * The deck editor end to end over real tracked stores and a fixed catalog (H-711): SPEC-006 section P (DECK-110…128,
 * ACs 43–51) and SPEC-005 OWN-122…125 (ACs 49, 50).
 */
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { lock, makeCatalog, makeDeck, makeInput, nameLock } from '../../core/decks/engine-fixtures';
import type { NameLock, TournamentDeckSource, UserDeck } from '../../core/decks';
import { NEW_DECK_ID } from '../../core/import/deck-import';
import type { BanListFile, FormatsFile } from '../../core/legality/types';
import { AppStores } from '../../core/storage/app-stores';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { DEVICE_STORAGE, RAW_DECK_RECORD } from '../deck-detail/deck-detail';
import { EDITOR_DEBOUNCE_MS } from './deck-editor';
import { statsFixtureCatalog, statsFixtureDeck } from '../../core/decks/deck-stats-fixtures';
import type { CollectionCatalogView } from '../../core/decks';
import { NOT_FILTERS, noMatchState, pressNoMatch, searchBarIn } from '../../shared/search/testing/no-match';
import { withStandIns } from '../../shared/cards/stand-ins';
import { FURY, REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';

type Width = 'desktop' | 'tablet' | 'phone';

const CATALOG = makeCatalog([
  { name: 'Kennen, Heart of the Tempest', category: 'legend' },
  { name: 'Ahri, Nine-Tailed Fox', category: 'legend' },
  { name: 'Zaun Warrens', category: 'battlefield' },
  { name: 'Calm Rune', category: 'rune' },
  { name: 'Kennen, Storm of Shuriken', category: 'unit' },
  { name: 'Mystery Card', category: 'unknown' },
  'Lightning Rush',
  'Gust',
  { name: 'Poro Token', category: 'token' },
]);
Object.assign(CATALOG.cards['kennen storm of shuriken'], { isChampionUnit: true, isSignature: false });

const ID = '0b7c0000-0000-4000-8000-0000000000c1';
const OTHER = '0b7c0000-0000-4000-8000-0000000000c2';
const kennen1 = (over: Partial<UserDeck> = {}): UserDeck => ({
  ...makeDeck(ID, 'Kennen Tempo', { legend: [['Kennen, Heart of the Tempest', 1]], main: [['Lightning Rush', 3]] }),
  ...over,
});
const TOURNAMENT: TournamentDeckSource = {
  kind: 'tournament',
  eventId: '2026-11-rc-europe',
  eventName: 'Riftbound Regional Championship: Europe',
  eventStartDate: '2026-11-06',
  eventEndDate: '2026-11-08',
  region: 'eu',
  decklistId: '2026-11-rc-europe-1',
  publishedRank: 1,
  placingLabel: '1st',
  pilot: 'ASC Evansrhim',
  sourceUrl: 'https://example.test/decklist/1',
  addedAt: '2026-11-24T10:00:00.000Z',
};

interface Setup {
  decks?: UserDeck[];
  owned?: Record<string, number>;
  locks?: NameLock[];
  width?: Width;
  /** H-730: the catalog the editor loads (default CATALOG). */
  catalog?: CollectionCatalogView;
}

let backend: MemoryBackend;
let stores: BrowserStores;
/** H-1776: another catalog arrives while the editor is open (the stand-in list was read). */
let arrive: (catalog: CollectionCatalogView) => void;

function breakpoints(width: Width) {
  const matches = (q: string) => (width === 'desktop' ? q.includes('min-width') : width === 'phone' ? q.includes('max-width') : false);
  return { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches };
}

async function setup(url: string, s: Setup = {}) {
  backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  for (const d of s.decks ?? [kennen1()]) await stores.raw.decks.put(d);
  let catalog = s.catalog ?? CATALOG;
  const sourceChanged = new Subject<void>();
  arrive = (next) => {
    catalog = next;
    sourceChanged.next();
  };
  await stores.raw.collection.save(makeInput(catalog, { owned: s.owned ?? {} }).collection);
  if (s.locks) await stores.raw.locks.putRaw({ schemaVersion: 2, updatedAt: '', locks: s.locks });
  const cardData: Partial<CardData> = {
    sourceChanged,
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    loadBans: async () => null,
    loadLegalityData: async () => ({ bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile }),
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
      { provide: EDITOR_DEBOUNCE_MS, useValue: 0 },
      { provide: DEVICE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
      { provide: RAW_DECK_RECORD, useValue: (id: string) => backend.get(`${STORAGE_KEYS.deckPrefix}${id}`) },
      { provide: NEW_DECK_ID, useValue: () => `0b7c0000-0000-4000-8000-0000000000d${++n}` },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back (H-1834)
  await settle(harness);
  return harness;
}

async function settle(harness: RouterTestingHarness, rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** Like settle, but without whenStable: a navigation waiting on the leave guard keeps the app unstable. */
async function tick(harness: RouterTestingHarness, rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const AHRI = Object.values(CATALOG.cards).find((c) => c.name.startsWith('Ahri'))!.cardKey;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const q = (h: RouterTestingHarness, sel: string) => root(h).querySelector<HTMLElement>(sel);
const qa = (h: RouterTestingHarness, sel: string) => Array.from(root(h).querySelectorAll<HTMLElement>(sel));
const url = () => TestBed.inject(Router).url;
const snack = () => text(document.querySelector('mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')) || null;
const dialogTitle = () => text(document.querySelector('mat-dialog-container h2'));
const dialogButton = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((b) => text(b) === label)!;
const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).map(text);
const result = (h: RouterTestingHarness, key: string) => q(h, `[data-result="${key}"]`)!;
const row = (h: RouterTestingHarness, zone: string, key: string) => q(h, `[data-row="${zone}|${key}"]`)!;
const rowNames = (h: RouterTestingHarness, zone: string) => qa(h, `[data-row^="${zone}|"] .name`).map(text);
const stored = async (id = ID) => (await stores.raw.decks.get(id))!;
const EDIT = `/decks/${ID}/edit`;

async function add(h: RouterTestingHarness, key: string): Promise<void> {
  result(h, key).querySelector<HTMLButtonElement>('button.add')!.click();
  await settle(h);
}

async function closeOverlays(): Promise<void> {
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
}

describe('Deck editor (H-711, SPEC-006 section P)', () => {
  afterEach(() => closeOverlays());

  it('SPEC-006 AC 43 (DECK-110, 111, 112, 116, 119, 121): edit an imported deck, add Gust, lower Lightning Rush, Save', async () => {
    const other = { ...makeDeck(OTHER, 'Other deck', { main: [['Gust', 1]] }), updatedAt: '2026-11-25T10:00:00Z' };
    const h = await setup(EDIT, { decks: [kennen1(), other] });
    const before = await stored();
    expect(q(h, '.unsaved')).toBeNull();
    await add(h, 'gust');
    row(h, 'main', 'lightning rush').querySelector<HTMLButtonElement>('button[aria-label="Remove one Lightning Rush"]')!.click();
    await settle(h);
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush', 'Gust']);
    expect(text(q(h, '.unsaved'))).toBe('Unsaved');
    expect(await stored()).toEqual(before); // DECK-111: nothing written before Save
    q(h, 'button.save')!.click();
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    expect(snack()).toBe('Deck saved.');
    const after = await stored();
    expect(after.main.map((e) => [e.name, e.qty])).toEqual([['Lightning Rush', 2], ['Gust', 1]]);
    expect(after.updatedAt > before.updatedAt).toBe(true);
    const list = (await stores.raw.decks.list()).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    expect(list[0].id).toBe(ID);
  });

  it('SPEC-006 AC 43 / DECK-119: Save with no change closes onto Deck detail with no write and no notice', async () => {
    const h = await setup(EDIT);
    const before = backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`);
    q(h, 'button.save')!.click();
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    expect(snack()).toBeNull();
    expect(backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`)).toBe(before);
  });

  it('PRICE-145, CARD-080, DECK-111 (H-1776): the stand-in list arrives while a deck is edited: the search finds SFD-R01; the unsaved cards, the search text and the focus stay, nothing is written', async () => {
    const h = await setup(EDIT, { decks: [makeDeck(ID, 'Runes', { runes: [['Fury Rune', 1]] })], catalog: REAL });
    const before = await stored();
    row(h, 'runes', FURY).querySelector<HTMLButtonElement>('button[aria-label="Add one Fury Rune"]')!.click();
    const bar = searchBarIn(q(h, 'app-editor-search')!);
    bar.text.set('SFD-R01');
    await settle(h);
    expect(q(h, `[data-result="${FURY}"]`)).toBeNull();
    const field = q(h, 'app-editor-search input[type="search"]')!;
    field.focus();
    const line = row(h, 'runes', FURY);
    arrive(withStandIns(REAL, listDoc()).view);
    await settle(h);
    expect(q(h, `[data-result="${FURY}"]`)).not.toBeNull();
    expect(bar.text()).toBe('SFD-R01');
    expect(document.activeElement).toBe(field);
    expect(row(h, 'runes', FURY)).toBe(line);
    expect(text(line.querySelector('.qty'))).toBe('2');
    expect(text(q(h, '.unsaved'))).toBe('Unsaved');
    expect(await stored()).toEqual(before);
  });

  it('SPEC-006 AC 44 (DECK-112, 117): a 4th copy is ×4, the verdict reads "Not legal in Standard", Save works with no extra step', async () => {
    const h = await setup(EDIT);
    await add(h, 'lightning rush');
    expect(text(row(h, 'main', 'lightning rush').querySelector('.qty'))).toBe('4');
    expect(text(q(h, '.verdict [role="status"]'))).toBe('Not legal in Standard');
    const problems = q(h, 'button[aria-controls="editor-problems"]')!;
    problems.click();
    await settle(h);
    expect(qa(h, '#editor-problems li').map(text).some((t) => t.includes('Lightning Rush'))).toBe(true);
    q(h, 'button.save')!.click();
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    expect((await stored()).main[0].qty).toBe(4);
  });

  it('SPEC-006 AC 45 (DECK-113, 114, 115): default zones, Move menus, Move 1 into Chosen Champion, a second Legend replaces the first', async () => {
    const h = await setup(EDIT);
    for (const k of ['zaun warrens', 'calm rune', 'kennen storm of shuriken', 'kennen storm of shuriken', 'mystery card']) await add(h, k);
    expect(rowNames(h, 'battlefields')).toEqual(['Zaun Warrens']);
    expect(rowNames(h, 'runes')).toEqual(['Calm Rune']);
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush', 'Kennen, Storm of Shuriken', 'Mystery Card']);
    expect(rowNames(h, 'champion')).toEqual([]);
    expect(q(h, '#zone-champion')!.parentElement!.querySelector('.empty-zone')).toBeNull(); // H-1422 EDIT-C1

    row(h, 'battlefields', 'zaun warrens').querySelector<HTMLButtonElement>('button.more')!.click();
    await settle(h);
    expect(menuItems()).toEqual(['Card details', 'Remove from deck']);
    await closeOverlays();

    row(h, 'main', 'kennen storm of shuriken').querySelector<HTMLButtonElement>('button.more')!.click();
    await settle(h);
    expect(menuItems()).toEqual([
      'Move to Chosen Champion',
      'Move to Sideboard',
      'Move 1 to Chosen Champion',
      'Move 1 to Sideboard',
      'Card details',
      'Remove from deck',
    ]);
    Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find((b) => text(b) === 'Move 1 to Chosen Champion')!.click();
    await settle(h);
    expect(rowNames(h, 'champion')).toEqual(['Kennen, Storm of Shuriken']);
    expect(text(row(h, 'main', 'kennen storm of shuriken').querySelector('.qty'))).toBe('1');
    await closeOverlays();

    row(h, 'main', 'mystery card').querySelector<HTMLButtonElement>('button.more')!.click();
    await settle(h);
    expect(menuItems().filter((t) => t.startsWith('Move to'))).toEqual([
      'Move to Legend',
      'Move to Chosen Champion',
      'Move to Battlefields',
      'Move to Runes',
      'Move to Sideboard',
    ]);
    await closeOverlays();

    await add(h, AHRI);
    expect(rowNames(h, 'legend')).toEqual(['Ahri, Nine-Tailed Fox']);
    expect(qa(h, '[data-row*="kennen heart of the tempest"]')).toEqual([]);
    await new Promise((r) => setTimeout(r, 0));
    await settle(h);
    expect(text(root(h).querySelector('p[role="status"]'))).toBe('Ahri, Nine-Tailed Fox is now the Legend.');
  });

  it('DECK-116: the last copy goes: focus is on the card button of the next row, else the row before, else the zone heading', async () => {
    const main: [string, number][] = [['Lightning Rush', 1], ['Gust', 1], ['Kennen, Storm of Shuriken', 1], ['Mystery Card', 2]];
    const h = await setup(EDIT, { decks: [makeDeck(ID, 'Focus', { legend: [['Kennen, Heart of the Tempest', 1]], main })] });
    const button = (key: string, sel: string) => row(h, 'main', key).querySelector<HTMLButtonElement>(sel)!;
    const bin = async (key: string) => {
      button(key, '.step').focus();
      button(key, '.step').click();
      await settle(h);
    };
    const removeInMenu = async (of: HTMLButtonElement) => {
      of.focus();
      of.click();
      await settle(h);
      Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find((b) => text(b) === 'Remove from deck')!.click();
      await settle(h);
    };
    await bin('gust');
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush', 'Kennen, Storm of Shuriken', 'Mystery Card']);
    expect(document.activeElement).toBe(button('kennen storm of shuriken', '.open'));
    await removeInMenu(button('kennen storm of shuriken', '.more'));
    expect(document.activeElement).toBe(button('mystery card', '.open'));
    await removeInMenu(button('mystery card', '.more')); // the last row
    expect(document.activeElement).toBe(button('lightning rush', '.open'));
    await bin('lightning rush'); // the only row
    expect([rowNames(h, 'main'), document.activeElement]).toEqual([[], q(h, '#zone-main')]);
    await removeInMenu(row(h, 'legend', 'kennen heart of the tempest').querySelector<HTMLButtonElement>('.more')!);
    expect(document.activeElement).toBe(q(h, '#zone-legend'));
  });

  it('DECK-116: a second press after the bin removes nothing: the focus is not on another bin', async () => {
    const h = await setup(EDIT, { decks: [makeDeck(ID, 'Focus', { main: [['Lightning Rush', 1], ['Gust', 1], ['Mystery Card', 1]] })] });
    const bin = row(h, 'main', 'lightning rush').querySelector<HTMLButtonElement>('.step')!;
    bin.focus();
    bin.click();
    await settle(h);
    expect(rowNames(h, 'main')).toEqual(['Gust', 'Mystery Card']);
    const next = document.activeElement as HTMLElement;
    expect(next.getAttribute('aria-label')).toBe('Card details: Gust');
    next.click();
    await settle(h);
    expect(rowNames(h, 'main')).toEqual(['Gust', 'Mystery Card']);
  });

  it('DECK-116: − with copies left keeps the row and the focus', async () => {
    const h = await setup(EDIT);
    const minus = row(h, 'main', 'lightning rush').querySelector<HTMLButtonElement>('.step')!;
    minus.focus();
    minus.click();
    await settle(h);
    expect([text(row(h, 'main', 'lightning rush').querySelector('.qty')), document.activeElement]).toEqual(['2', minus]);
  });

  it('SPEC-006 AC 46 (DECK-120): the leave warning on a tab tap; Keep editing stays; Discard changes leaves, nothing written', async () => {
    const h = await setup(EDIT);
    const before = backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`);
    await add(h, 'gust');
    const router = TestBed.inject(Router);
    const nav = router.navigateByUrl('/collection');
    await tick(h);
    expect(dialogTitle()).toBe('Discard changes?');
    // Keep editing is first and focused by default
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).map(text);
    expect(buttons).toEqual(['Keep editing', 'Discard changes']);
    dialogButton('Keep editing').click();
    await tick(h);
    expect(await nav).toBe(false);
    expect(url()).toBe(EDIT);
    const nav2 = router.navigateByUrl('/collection');
    await tick(h);
    dialogButton('Discard changes').click();
    await tick(h);
    expect(await nav2).toBe(true);
    await settle(h);
    expect(url()).toBe('/collection');
    expect(backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`)).toBe(before);
  });

  it('SPEC-006 AC 46 (DECK-120): no change → leaving asks nothing; a change → the browser prompt on beforeunload; Discard asks too', async () => {
    const h = await setup(EDIT);
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await add(h, 'gust');
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    q(h, 'button.discard')!.click();
    await tick(h);
    expect(dialogTitle()).toBe('Discard changes?');
    dialogButton('Discard changes').click();
    await tick(h);
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    await closeOverlays();
    // no change: straight back
    await h.navigateByUrl(EDIT);
    await settle(h);
    q(h, 'button.discard')!.click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(url()).toBe(`/decks/${ID}`);
  });

  it('SPEC-006 AC 47 (DECK-123): a locked deck: Edit cards shows the notice and stays; /edit goes to Deck detail with the notice', async () => {
    const deck = kennen1();
    const h = await setup(`/decks/${ID}`, { decks: [deck], owned: { 'Kennen, Heart of the Tempest': 1, 'Lightning Rush': 3 }, locks: lock(deck) });
    const edit = q(h, 'button.edit-cards')!;
    expect(edit.getAttribute('aria-disabled')).toBeNull();
    edit.click();
    await settle(h);
    expect(snack()).toBe('Deck is locked.');
    expect(url()).toBe(`/decks/${ID}`);
    await closeOverlays();
    await h.navigateByUrl(EDIT);
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    expect(snack()).toBe('Deck is locked.');
  });

  it('SPEC-006 AC 47 (DECK-123): locked on another device while the draft is open → Save is refused and the draft stays', async () => {
    const deck = kennen1();
    const h = await setup(EDIT, { decks: [deck], owned: { 'Kennen, Heart of the Tempest': 1, 'Lightning Rush': 3 } });
    await add(h, 'gust');
    await stores.raw.locks.putRaw({ schemaVersion: 2, updatedAt: '', locks: lock(deck) });
    q(h, 'button.save')!.click();
    await settle(h);
    expect(snack()).toBe("Can't save card changes. This deck is locked.");
    expect(url()).toBe(EDIT);
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush', 'Gust']);
    expect((await stored()).main.map((e) => e.name)).toEqual(['Lightning Rush']);
  });

  it('SPEC-006 AC 48 (DECK-122) / SPEC-005 AC 50 (OWN-124): a tournament copy saved with a card change gets cardsEditedAt and the Edited chip; source unchanged', async () => {
    const deck = kennen1({ source: TOURNAMENT, sourceFormat: 'tournament' });
    const imported = makeDeck(OTHER, 'Imported deck', { main: [['Lightning Rush', 1]] });
    const h = await setup(EDIT, { decks: [deck, imported] });
    await add(h, 'gust');
    q(h, 'button.save')!.click();
    await settle(h);
    const after = await stored();
    expect(typeof after.cardsEditedAt).toBe('string');
    expect(JSON.stringify(after.source)).toBe(JSON.stringify(TOURNAMENT));
    // Deck detail header: the chip right after the source line (OWN-156 (b): on the one meta line)
    const chip = q(h, '.meta-line .edited-chip')!;
    expect(text(chip.querySelector('span[aria-hidden="true"]'))).toBe('Edited');
    expect(text(chip.querySelector('.visually-hidden'))).toBe('Edited after adding from the tournament');
    // the deck tile on Decks; an imported deck edited the same way shows no chip
    await h.navigateByUrl(`/decks/${OTHER}/edit`);
    await settle(h);
    await add(h, 'gust');
    q(h, 'button.save')!.click();
    await settle(h);
    expect(q(h, '.source .edited-chip')).toBeNull();
    await h.navigateByUrl('/decks');
    await settle(h);
    const chips = qa(h, 'app-deck-tile .edited-chip');
    expect(chips).toHaveLength(1);
    expect(text(chips[0].closest('app-deck-tile')!.querySelector('.name-text'))).toBe('Kennen Tempo');
  });

  it('SPEC-006 AC 49 (DECK-124) / SPEC-005 AC 81 (OWN-157): New deck from the Add deck menu, name follows the Legend until typed, Save creates a manual deck', async () => {
    const h = await setup('/decks');
    q(h, '.head button.add-deck')!.click();
    await settle(h);
    const item = Array.from(document.querySelectorAll<HTMLElement>('.add-deck-menu [mat-menu-item]')).find((i) => text(i) === 'New deck')!;
    item.click();
    await settle(h);
    expect(url()).toBe('/decks/new');
    expect(text(q(h, 'h1'))).toBe('New deck');
    // H-1829 (DECK-151, DECK-153): New deck opens the guide; the rest of this test is the full editor, one press away.
    expect(q(h, 'app-guide')).not.toBeNull();
    q(h, 'button.deck-options')!.click();
    await settle(h);
    [...document.querySelectorAll<HTMLElement>('[mat-menu-item]')].find((b) => text(b) === 'Full editor')!.click();
    await settle(h);
    expect(url()).toBe('/decks/new?editor=full');
    expect(text(q(h, 'h1'))).toBe('New deck');
    // H-1422 EDIT-C1 / EDIT-C2: no "No cards yet" zone messages and no "Start with a Legend or any card." card.
    for (const z of ['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard']) {
      expect(q(h, `#zone-${z}`)!.parentElement!.querySelector('.empty-zone')).toBeNull();
    }
    expect(text(root(h))).not.toContain('No cards yet');
    expect(text(root(h))).not.toContain('Start with a Legend or any card.');
    // Editor finding 3: an empty new deck shows no verdict and no Problems toggle until a card is added.
    expect(q(h, '.verdict')).toBeNull();
    expect(q(h, 'button[aria-controls="editor-problems"]')).toBeNull();
    // I1 / Editor finding 4: Save stays aria-disabled with an empty deck, with no "Add at least one card to save." line.
    const save = q(h, 'button.save')!;
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(save.hasAttribute('aria-describedby')).toBe(false);
    expect(text(root(h))).not.toContain('Add at least one card to save.');
    await add(h, 'kennen heart of the tempest');
    expect(q(h, '.verdict')).not.toBeNull();
    expect(text(q(h, 'h1'))).toBe('Kennen, Heart of the Tempest');
    q(h, 'button[aria-label="Rename deck"]')!.click();
    await settle(h);
    const field = q(h, '#deck-name-field') as HTMLInputElement;
    field.value = 'Storm test';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h);
    expect(text(q(h, 'h1'))).toBe('Storm test');
    await add(h, 'lightning rush');
    await add(h, AHRI);
    expect(text(q(h, 'h1'))).toBe('Storm test');
    expect(q(h, 'button.save')!.getAttribute('aria-disabled')).toBeNull();
    q(h, 'button.save')!.click();
    await settle(h, 16);
    const id = '0b7c0000-0000-4000-8000-0000000000d1';
    expect(url()).toBe(`/decks/${id}`);
    expect(snack()).toBe('Deck saved.');
    expect(await stored(id)).toMatchObject({ name: 'Storm test', sourceFormat: 'manual', source: { kind: 'user', text: null, url: null }, format: 'standard', notes: '' });
    // H-1422 Editor finding 9: a deck built in the editor has no "Imported" source line (detail and tile).
    expect(q(h, '.meta-line .source')).toBeNull();
    expect(text(q(h, '.meta-line'))).not.toContain('Imported');
    await h.navigateByUrl('/decks');
    await settle(h);
    const tile = qa(h, 'app-deck-tile').find((t) => text(t.querySelector('.name-text')) === 'Storm test')!;
    expect(tile.querySelector('.source')).toBeNull();
    expect(text(tile)).not.toContain('Imported');
  });

  it('SPEC-006 AC 49 (DECK-120, DECK-124): Discard on a New deck returns to Decks and writes nothing', async () => {
    const h = await setup('/decks/new?editor=full');
    await add(h, 'gust');
    q(h, 'button.discard')!.click();
    await tick(h);
    dialogButton('Discard changes').click();
    await tick(h);
    await settle(h);
    expect(url()).toBe('/decks');
    expect((await stores.raw.decks.list()).map((d) => d.id)).toEqual([ID]);
  });

  it('SPEC-005 AC 49 (OWN-123): the empty Decks state shows New deck next to Import deck', async () => {
    const h = await setup('/decks', { decks: [] });
    const actions = qa(h, 'app-empty-state .button').map(text);
    expect(actions).toContain('Import deck');
    expect(actions).toContain('New deck');
  });

  it('SPEC-005 AC 49 (OWN-122) / OWN-156 (d): Edit cards on Deck detail opens /decks/<id>/edit (desktop at the right of the ownership row; phone full width)', async () => {
    const h = await setup(`/decks/${ID}`);
    expect(q(h, '.title-row button.edit-cards')).toBeNull();
    expect(q(h, '.ownership-row > button.edit-cards:last-child')).not.toBeNull();
    q(h, 'button.edit-cards')!.click();
    await settle(h);
    expect(url()).toBe(EDIT);
    await closeOverlays();
    TestBed.resetTestingModule();
    const p = await setup(`/decks/${ID}`, { width: 'phone' });
    expect(q(p, '.title-row button.edit-cards')).toBeNull();
    expect(q(p, 'button.edit-cards--wide')).not.toBeNull();
  });

  it('SPEC-006 AC 50 (DECK-125) / SPEC-005 AC 50 (OWN-125): full-colour results with "Own 3" with the chips "2 in deck" and "2 free" and "Not owned"; Gust darkened on Deck detail after Save', async () => {
    const deck = kennen1({ main: [{ cardKey: 'lightning rush', name: 'Lightning Rush', qty: 2 }] });
    const other = makeDeck(OTHER, 'Other', { main: [['Lightning Rush', 1]] });
    const h = await setup(EDIT, {
      decks: [deck, other],
      owned: { 'Lightning Rush': 3, 'Kennen, Heart of the Tempest': 1 },
      locks: [nameLock(OTHER, 'lightning rush')],
    });
    const lr = result(h, 'lightning rush');
    expect(text(lr.querySelector('.own'))).toMatch(/^Own 3/);
    expect(Array.from(lr.querySelectorAll('.own app-meta-chip')).map(text)).toEqual(['2 in deck', '2 free']);
    expect(text(lr.querySelector('.badge'))).toBe('×2');
    expect(lr.querySelector('app-card-art .art')!.className).toContain('art--full');
    const gust = result(h, 'gust');
    expect(text(gust.querySelector('.own'))).toBe('Not owned');
    expect(gust.querySelector('app-card-art .art')!.className).toContain('art--full');
    expect(gust.querySelector('.badge')).toBeNull();
    expect(gust.querySelector('button.add')!.getAttribute('aria-label')).toBe('Add Gust to Main Deck');
    expect(qa(h, '[data-result="poro token"]')).toEqual([]); // tokens are not in the results (SEARCH-037)
    await add(h, 'gust');
    q(h, 'button.save')!.click();
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    const tile = q(h, '[data-card="main:gust"]')!;
    expect(tile.querySelector('app-card-art .art')!.className).toContain('art--none');
  });

  it('SPEC-006 AC 51 / SPEC-005 AC 78 (DECK-118, OWN-155 (e)): the format selector switches to 2v2 with no verdict, chip or Rule check, Save stores 2v2 with no cardsEditedAt; Standard brings the verdict back', async () => {
    const h = await setup(EDIT);
    expect(text(q(h, '.format-select'))).toBe('Standard');
    expect(qa(h, '.format-chip')).toHaveLength(0);
    expect(q(h, '.verdict')).not.toBeNull();
    q(h, '.format-select .mat-mdc-select-trigger')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find((o) => text(o) === '2v2')!.click();
    await settle(h);
    expect(qa(h, '.format-chip')).toHaveLength(0);
    expect(q(h, '.verdict')).toBeNull();
    expect(q(h, '.format-select')).not.toBeNull();
    expect(text(q(h, '.unsaved'))).toBe('Unsaved');
    q(h, 'button.save')!.click();
    await settle(h);
    const after = await stored();
    expect(after.format).toBe('2v2');
    expect(after.cardsEditedAt).toBeUndefined();
  });

  it('DECK-110: an unknown deck id shows the not-found page; a read-only (newer) deck goes to Deck detail', async () => {
    const h = await setup('/decks/0b7c0000-0000-4000-8000-0000000000ff/edit');
    expect(text(q(h, 'h1'))).toBe('Deck not found'); // H-1422 E8
    expect(q(h, 'app-empty-state a, app-empty-state button')).toBeNull();
    await closeOverlays();
    TestBed.resetTestingModule();
    const newer = { ...kennen1(), schemaVersion: 2 } as unknown as UserDeck;
    const r = await setup(EDIT, { decks: [] });
    backend.set(`${STORAGE_KEYS.deckPrefix}${ID}`, JSON.stringify(newer));
    await r.navigateByUrl('/decks');
    await settle(r);
    await r.navigateByUrl(EDIT);
    await settle(r);
    expect(url()).toBe(`/decks/${ID}`);
  });

  it('DECK-126: the draft is listed by zone in Riot order with each zone count; rows carry a name and the copies', async () => {
    const h = await setup(EDIT);
    const headings = qa(h, 'h2.zone-heading').map(text);
    // H-720 (DECK-117): targets only from the format data; Main Deck counts the Chosen Champion (LEGAL-003).
    expect(headings).toEqual(['Legend, 1', 'Chosen Champion, 0', 'Main Deck, 3 / 40', 'Battlefields, 0 / 3', 'Runes, 0 / 12', 'Sideboard, 0 / 10']);
    expect(rowNames(h, 'legend')).toEqual(['Kennen, Heart of the Tempest']);
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush']);
    expect(text(row(h, 'main', 'lightning rush').querySelector('.qty'))).toBe('3');
    expect(qa(h, '.zone')).toHaveLength(headings.length); // every zone shows
  });

  it('DECK-127: Save is a deck save into the store with one SYNC-126 major action, and the draft is never written before it', async () => {
    const h = await setup(EDIT);
    const major = vi.spyOn(TestBed.inject(AppStores), 'majorAction');
    const before = backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`);
    await add(h, 'gust');
    expect(backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`)).toBe(before);
    expect(major).not.toHaveBeenCalled();
    q(h, 'button.save')!.click();
    await settle(h);
    expect(major).toHaveBeenCalledTimes(1);
    expect((await stored()).main.map((e) => e.name)).toContain('Gust');
  });

  it('DECK-128: Duplicate copies the stored deck (not a draft) and the editor opens the copy', async () => {
    const h = await setup(`/decks/${ID}`);
    q(h, 'button[aria-label="More actions"]')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find((b) => text(b) === 'Duplicate')!.click();
    await settle(h, 10);
    const copy = (await stores.raw.decks.list()).find((d) => d.duplicatedFrom === ID)!;
    expect(copy.main.map((e) => [e.name, e.qty])).toEqual([['Lightning Rush', 3]]);
    await h.navigateByUrl(`/decks/${copy.id}/edit`);
    await settle(h);
    expect(url()).toBe(`/decks/${copy.id}/edit`);
    expect(rowNames(h, 'main')).toEqual(['Lightning Rush']);
  });
});

describe('Deck editor: Deck stats (H-730, SPEC-006 DECK-145, AC 60)', () => {
  afterEach(() => closeOverlays());
  const STATS_EDIT = '/decks/deck-stats-fixture/edit';
  const statsSetup = (width: Width = 'desktop') => setup(STATS_EDIT, { decks: [statsFixtureDeck()], catalog: statsFixtureCatalog(), width });
  const stats = (h: RouterTestingHarness) => q(h, 'app-deck-stats')!;
  const open = async (h: RouterTestingHarness) => {
    q(h, 'app-deck-stats .disclosure')!.click();
    await settle(h);
  };

  it('DECK-145 desktop: a closed "Deck stats" disclosure at the top of the deck panel, under the legality block', async () => {
    const h = await statsSetup();
    const el = stats(h);
    expect(el.closest('.deck-panel')).not.toBeNull();
    const legality = q(h, '.deck-panel .legality-block')!;
    expect(legality.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(q(h, 'app-deck-stats .disclosure')!.getAttribute('aria-expanded')).toBe('false');
    expect(text(q(h, 'app-deck-stats .summary'))).toBe('13 cards, Average might 2.2');
    expect(q(h, 'app-deck-stats .chart')).toBeNull();
  });

  it('SPEC-023 DRAW-011 / AC 7: Test draw under Deck stats draws from the unsaved draft', async () => {
    const tiny = { ...statsFixtureDeck(), main: [{ cardKey: 'st-a', name: 'Fixture A', qty: 3 }] };
    const h = await setup(STATS_EDIT, { decks: [tiny], catalog: statsFixtureCatalog() });
    await add(h, 'st-gust'); // 3 stored + 1 unsaved = a hand
    const btn = q(h, 'app-deck-stats + button')!;
    expect(text(btn)).toBe('Test draw');
    btn.click();
    const names = () => Array.from(document.querySelectorAll('mat-dialog-container button.card')).map((c) => c.getAttribute('aria-label')).sort();
    await vi.waitFor(() => expect(names()).toEqual(['Fixture A, Energy 1', 'Fixture A, Energy 1', 'Fixture A, Energy 1', 'Gust, Energy 1']));
    expect(await stored('deck-stats-fixture')).toEqual(tiny);
  });

  it('DECK-145 tablet: in the Deck tab; phone: under the legality line, not in the Add cards sheet', async () => {
    const t = await statsSetup('tablet');
    expect(stats(t).closest('#panel-deck')).not.toBeNull();
    TestBed.resetTestingModule();
    const p = await statsSetup('phone');
    expect(stats(p).closest('.deck-panel')).not.toBeNull();
    expect(qa(p, 'app-deck-stats')).toHaveLength(1);
  });

  it('SPEC-006 AC 60 adding one Gust updates the stats from the draft; the stored deck is unchanged', async () => {
    const h = await statsSetup();
    const before = await stored('deck-stats-fixture');
    await open(h);
    await add(h, 'st-gust');
    const bar1 = q(h, 'app-deck-stats .col[data-key="1"]')!;
    expect(bar1.getAttribute('aria-label')).toBe('Energy 1: 4 cards');
    expect(text(root(h).querySelector('#' + bar1.getAttribute('aria-describedby')))).toBe('Fury: 4 of 4 (100%)');
    expect(text(q(h, 'app-deck-stats .dist-list li'))).toContain('6 cards');
    expect(text(q(h, 'app-deck-stats .might-value'))).toBe('2.0');
    expect(await stored('deck-stats-fixture')).toEqual(before);
    // No live-region announcement for the stats (DECK-145): nothing inside the section is a live region.
    expect(stats(h).querySelector('[aria-live], [role="status"]')).toBeNull();
  });

  it('SPEC-006 AC 60 a New deck with no card: "No Main Deck cards yet."', async () => {
    const h = await setup('/decks/new?editor=full', { decks: [], catalog: statsFixtureCatalog() });
    expect(text(q(h, 'app-deck-stats .summary'))).toBe('No Main Deck cards yet.');
    await open(h);
    expect(text(q(h, 'app-deck-stats .body'))).toBe('No Main Deck cards yet.');
    expect(q(h, 'app-deck-stats .chart')).toBeNull();
  });

  it('SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080): the deck editor search, `zzzz` with only Include rules text, Fits with no domain or Has all with no keyword shows "No cards match “zzzz”." with Clear search and no Clear all; the setting stays', async () => {
    const h = await setup(EDIT);
    const scope = q(h, 'app-editor-search')!;
    for (const c of NOT_FILTERS) {
      const bar = searchBarIn(scope);
      bar.filters.set(c.filters);
      bar.text.set('zzzz');
      await settle(h);
      expect(noMatchState(scope), c.name).toEqual({ heading: 'No cards match “zzzz”.', buttons: ['Clear search'] });
      pressNoMatch(scope, 'Clear search');
      await settle(h);
      expect(searchBarIn(scope).text(), c.name).toBe('');
      expect(searchBarIn(scope).filters(), c.name).toEqual(c.filters);
      expect(noMatchState(scope).buttons, c.name).toEqual([]);
    }
  });
});
