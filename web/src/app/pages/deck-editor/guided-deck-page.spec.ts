/**
 * The guided New deck on the page (H-1829): SPEC-006 P2 DECK-151 to DECK-168 (ACs 71 to 83) and SPEC-014 SEARCH-074
 * (AC 28), end to end over real tracked stores with the shipped card, ban and format data. The rules themselves are in
 * `shared/deck-editor/guided-deck.spec.ts`; browser Back, real reloads, widths and layout in `e2e/guided-deck-h1829.e2e.ts`.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { routes } from '../../app.routes';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { displayName } from '../../core/cards/display-names';
import type { UserDeck } from '../../core/decks';
import { makeInput } from '../../core/decks/engine-fixtures';
import { NEW_DECK_ID } from '../../core/import/deck-import';
import type { BanListFile, FormatsFile, LegalityData } from '../../core/legality/types';
import { AppStores } from '../../core/storage/app-stores';
import { type BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { REAL } from '../../shared/cards/testing/stand-in-fixtures';
import { newDraft, zoneCount } from '../../shared/deck-editor/editor-draft';
import { GuideQueries } from '../../shared/deck-editor/guide-host';
import { fitsZone, guideAdd, guideRules, setChampion, setLegend } from '../../shared/deck-editor/guided-deck';
import { trackRouteTransition } from '../../shared/route-transition';
import { keptDraftKey } from '../../shared/deck-editor/kept-draft';
import { searchBarIn } from '../../shared/search/testing/no-match';
import { emptySyncLog } from '../../shared/sync/sync-log';
import { DEVICE_STORAGE, RAW_DECK_RECORD } from '../deck-detail/deck-detail';
import { EDITOR_DEBOUNCE_MS, GUIDE_SAY_MS } from './deck-editor';

const DATA: LegalityData = { bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile };
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const G = guideRules(DATA, REAL, today())!;
const R = G.rules;
const card = (k: string) => REAL.cards[k];
const shown = (k: string) => displayName(card(k));
const AHRI = 'ninetailed fox';
const ALLURING = 'ahri alluring';
const fitting = (zone: 'legend' | 'champion' | 'main' | 'battlefields', legend: string | null = AHRI) =>
  Object.keys(REAL.cards)
    .filter((k) => fitsZone(G, k, zone, legend))
    .sort((a, b) => shown(a).localeCompare(shown(b)));
const PLAIN = fitting('main').filter((k) => !card(k).isSignature && !card(k).isChampionUnit);
const FIELDS = fitting('battlefields');
const BODY_ORDER = fitting('legend', null).find((k) => [...card(k).domains!].sort().join('+') === 'body+order')!;

const ID = '0b7c0000-0000-4000-8000-0000000000a1';
const UID = 'u1';
const KEY = keptDraftKey(UID);

/** A New deck as saved, built with the guide's own functions. */
function saved(build: (d: UserDeck) => UserDeck, over: Partial<UserDeck> = {}): UserDeck {
  const at = '2026-12-20T10:00:00.000Z';
  const base = setLegend(G, newDraft(REAL.catalogVersion), card(AHRI), REAL).deck;
  return { ...build(base), id: ID, name: 'Fox', createdAt: at, updatedAt: at, ...over };
}
const champion = (d: UserDeck) => setChampion(G, d, card(ALLURING));
function fill(d: UserDeck, zone: 'main' | 'battlefields', leave = 0): UserDeck {
  let out = d;
  for (const k of zone === 'main' ? PLAIN : FIELDS) for (let n = guideAdd(G, out, card(k), zone); n; n = guideAdd(G, out, card(k), zone)) out = n;
  for (let i = 0; i < leave; i++) {
    const last = out[zone][out[zone].length - 1];
    out = { ...out, [zone]: last.qty > 1 ? [...out[zone].slice(0, -1), { ...last, qty: last.qty - 1 }] : out[zone].slice(0, -1) };
  }
  return out;
}
const finished = (d: UserDeck) => fill(fill(champion(d), 'main'), 'battlefields');

type Width = 'desktop' | 'tablet' | 'phone';
interface Setup {
  decks?: UserDeck[];
  owned?: Record<string, number>;
  width?: Width;
  legality?: () => LegalityData | null;
  catalog?: () => boolean;
  unreadable?: boolean;
}
let stores: BrowserStores;

async function setup(url: string, s: Setup = {}) {
  TestBed.resetTestingModule();
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: UID, sessionExpected: true });
  for (const d of s.decks ?? []) await stores.raw.decks.put(d);
  if (s.unreadable) backend.set(STORAGE_KEYS.collection, '{broken');
  else await stores.raw.collection.save(makeInput(REAL, { owned: Object.fromEntries(Object.entries(s.owned ?? {}).map(([k, n]) => [card(k).name, n])) }).collection);
  const load = async (): Promise<CatalogResult> => ((s.catalog?.() ?? true) ? { status: 'ok', catalog: REAL } : { status: 'error' });
  const width = s.width ?? 'desktop';
  const matches = (q: string) => (width === 'desktop' ? q.includes('min-width') : width === 'phone' ? q.includes('max-width') : false);
  let n = 0;
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideOpenGate(),
      provideTestStores(stores),
      { provide: CardData, useValue: { sourceChanged: new Subject<void>(), loadCatalog: load, reload: load, loadBans: async () => null, loadLegalityData: async () => (s.legality ? s.legality() : DATA) } },
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches } },
      { provide: EDITOR_DEBOUNCE_MS, useValue: 0 },
      { provide: GUIDE_SAY_MS, useValue: 0 },
      { provide: DEVICE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
      { provide: RAW_DECK_RECORD, useValue: (id: string) => backend.get(`${STORAGE_KEYS.deckPrefix}${id}`) },
      { provide: NEW_DECK_ID, useValue: () => `0b7c0000-0000-4000-8000-0000000000d${++n}` },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return harness;
}
type H = RouterTestingHarness;

async function settle(h: H, rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}
/** Without whenStable: a navigation waiting on the leave guard keeps the app unstable. */
async function tick(h: H, rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const root = (h: H) => h.routeNativeElement as HTMLElement;
const q = (h: H, sel: string) => root(h).querySelector<HTMLElement>(sel);
const qa = (h: H, sel: string) => Array.from(root(h).querySelectorAll<HTMLElement>(sel));
const url = () => TestBed.inject(Router).url;
const snack = () => text(document.querySelector('mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')) || null;
const dialog = () => document.querySelector<HTMLElement>('mat-dialog-container');
const dialogButton = (label: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((b) => text(b) === label)!;
const heading = (h: H) => text(q(h, '#guide-heading'));
const step = (h: H, id: string) => q(h, `button[data-step="${id}"]`)!;
const current = (h: H) => qa(h, 'button[aria-current="step"]').map((b) => b.dataset['step']);
const tiles = (h: H) => qa(h, '[data-result]').map((t) => t.dataset['result']!);
const tile = (h: H, k: string) => q(h, `[data-result="${k}"]`)!;
const plus = (h: H, k: string) => tile(h, k).querySelector<HTMLElement>('.plus')!;
const minus = (h: H, k: string) => tile(h, k).querySelector<HTMLElement>('.minus');
const row = (h: H, zone: string, k: string) => q(h, `[data-row="${zone}|${k}"]`);
const lines = (h: H) => qa(h, 'app-guide .line').map(text);
const reason = (b: HTMLElement) => (b.getAttribute('aria-describedby') ? text(document.getElementById(b.getAttribute('aria-describedby')!)) : null);
const polite = (h: H) => text(q(h, 'p[role="status"]'));
const scope = (h: H, label: string) => qa(h, '.switch button').find((b) => text(b) === label)!;
const bar = (h: H) => searchBarIn(q(h, 'app-guide')!);
const groupIds = (h: H) => bar(h).groups().map((g) => g.id as string);
const kept = () => sessionStorage.getItem(KEY);
const EDIT = `/decks/${ID}/edit`;

async function click(h: H, el: HTMLElement | null | undefined): Promise<void> {
  expect(el, 'the control to press').toBeTruthy();
  el!.click();
  await settle(h);
}
const next = (h: H) => click(h, q(h, '.bar .forward'));

describe('The guided New deck (SPEC-006 P2, H-1829)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    sessionStorage.clear();
  });

  it('DECK-151 DECK-154 DECK-155 AC 71 /decks/new opens at Legend: "New deck", no Back, no format, steps 2 to 6 and Next off; Next says "Choose a Legend first."', async () => {
    const h = await setup('/decks/new');
    expect(url()).toBe('/decks/new');
    expect(text(q(h, 'h1'))).toBe('New deck');
    expect(document.title).toContain('New deck');
    expect(heading(h)).toMatch(/^Legend/);
    expect(q(h, 'nav[aria-label="Steps"] ol')).not.toBeNull();
    expect(qa(h, '.step-name').map(text)).toEqual(['Legend', 'Champion', 'Main Deck', 'Battlefields', 'Sideboard', 'Review']);
    expect(current(h)).toEqual(['legend']);
    expect(qa(h, 'button[data-step]').map((b) => b.getAttribute('aria-disabled'))).toEqual([null, 'true', 'true', 'true', 'true', 'true']);
    expect(q(h, '.bar .back')).toBeNull();
    expect(q(h, '.format-select')).toBeNull();
    expect(q(h, '.verdict')).toBeNull();
    expect(q(h, 'button.save')).toBeNull();
    const forward = q(h, '.bar .forward')!;
    expect([text(forward), forward.getAttribute('aria-disabled'), forward.classList.contains('button--outlined')]).toEqual(['Next', 'true', true]);
    await click(h, forward);
    expect(snack()).toBe('Choose a Legend first.');
    await click(h, step(h, 'main'));
    expect(current(h)).toEqual(['legend']);
    expect(text(document.body)).not.toContain('Guided deck');
    // Every tile is a Legend, with "Choose <name>".
    expect(tiles(h).every((k) => card(k).category === 'legend')).toBe(true);
    expect(plus(h, AHRI).getAttribute('aria-label')).toBe('Choose Ahri, Nine-Tailed Fox');
  });

  it('DECK-153 (a) DECK-155 (c) AC 71 an address with a later step and no Legend opens at Legend, and choosing one jumps nowhere', async () => {
    const h = await setup('/decks/new?step=main');
    expect([url(), current(h)]).toEqual(['/decks/new?step=legend', ['legend']]);
    await click(h, plus(h, AHRI));
    expect([url(), current(h)]).toEqual(['/decks/new?step=legend', ['legend']]);
  });

  it('DECK-165 (c) AC 81 Back finds the step the guide opened on, also when nothing was changed on it', async () => {
    const h = await setup(EDIT, { decks: [saved(champion)] });
    expect(current(h)).toEqual(['main']);
    TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
    await next(h);
    expect(url()).toBe(`${EDIT}?step=battlefields`);
    expect(document.title).toContain('Edit Fox'); // a step change keeps the title
    TestBed.inject(Location).back();
    await settle(h);
    expect([url(), current(h)]).toEqual([`${EDIT}?step=main`, ['main']]);
  });

  it('DECK-157 DECK-162 AC 78 choosing a Legend: "Chosen", 6 + 6 runes in the deck list and in the line, no jump, Save appears, the name follows', async () => {
    const h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    expect(url()).toBe('/decks/new?step=legend');
    expect(current(h)).toEqual(['legend']);
    expect(text(q(h, 'h1'))).toBe('Ahri, Nine-Tailed Fox');
    expect(document.title).toContain('Ahri, Nine-Tailed Fox'); // DECK-151
    expect([text(plus(h, AHRI)), plus(h, AHRI).getAttribute('aria-disabled')]).toEqual(['Chosen', 'true']);
    expect(text(tile(h, AHRI).querySelector('.in-deck'))).toBe('Chosen');
    expect(lines(h)).toContain('Runes added: 6 Calm, 6 Mind');
    expect(text(row(h, 'runes', 'calm rune')!.querySelector('.qty'))).toBe('6');
    expect(polite(h)).toBe('Ahri, Nine-Tailed Fox is now the Legend.');
    expect(q(h, '.actions button.save')).not.toBeNull();
    expect(text(q(h, '.unsaved'))).toBe('Unsaved');
    expect(q(h, '.bar .forward')!.classList.contains('button--outlined')).toBe(false);
    expect(step(h, 'legend').getAttribute('aria-label')).toBe('Step 1, Legend, complete');
    expect(step(h, 'main').getAttribute('aria-label')).toBe(`Step 3, Main Deck, 0 of ${R.mainDeckSize}`);
    expect(row(h, 'legend', AHRI)).not.toBeNull();
    // DECK-163: the Legend's row has no Remove from deck.
    await click(h, row(h, 'legend', AHRI)!.querySelector<HTMLElement>('.more'));
    expect(Array.from(document.querySelectorAll('.mat-mdc-menu-panel [mat-menu-item]')).map(text)).toEqual(['Card details']);
  });

  it('DECK-156 DECK-157 DECK-160 AC 73 SEARCH-074 AC 28 the champion step: only her champion units, own ones first, no search, filters or switch', async () => {
    const champs = fitting('champion');
    const own = champs[champs.length - 1];
    const h = await setup('/decks/new', { owned: { [own]: 2 } });
    await click(h, plus(h, AHRI));
    await next(h);
    expect(url()).toBe('/decks/new?step=champion');
    expect(document.activeElement).toBe(q(h, '#guide-heading'));
    expect(tiles(h)).toEqual([own, ...champs.filter((k) => k !== own)]);
    expect(q(h, 'app-card-search')).toBeNull();
    expect(q(h, '.switch')).toBeNull();
    expect(lines(h)).toContain('Runes added: 6 Calm, 6 Mind');
    await click(h, plus(h, ALLURING));
    expect(polite(h)).toBe('Ahri, Alluring is now your Chosen Champion.');
    expect(row(h, 'champion', ALLURING)).not.toBeNull();
    expect(step(h, 'main').getAttribute('aria-label')).toBe(`Step 3, Main Deck, 1 of ${R.mainDeckSize}`);
    // DECK-163: another champion, no question; the first one leaves the deck.
    const other = champs.find((k) => k !== ALLURING)!;
    await click(h, plus(h, other));
    expect(dialog()).toBeNull();
    expect([row(h, 'champion', other) !== null, row(h, 'champion', ALLURING), row(h, 'main', ALLURING)]).toEqual([true, null, null]);
  });

  it('DECK-158 DECK-159 AC 75 DECK-168 Main Deck: Add becomes − and + with focus on +, "Max" with its sentence, back to Add at 0', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    expect(lines(h)).toContain('1 spot is kept for your Chosen Champion.');
    expect([text(plus(h, a)), plus(h, a).getAttribute('aria-label')]).toEqual([expect.stringContaining('Add'), `Add ${shown(a)} to Main Deck`]);
    plus(h, a).focus();
    await click(h, plus(h, a));
    expect(document.activeElement).toBe(plus(h, a));
    expect([minus(h, a)!.getAttribute('aria-label'), plus(h, a).getAttribute('aria-label')]).toEqual([`Remove one ${shown(a)}`, `Add one ${shown(a)}`]);
    expect(polite(h)).toBe(`Main Deck, 1 of ${R.mainDeckSize}. 1 missing.`);
    for (let i = 1; i < R.copyLimit!; i++) await click(h, plus(h, a));
    expect([text(plus(h, a)), plus(h, a).getAttribute('aria-disabled'), reason(plus(h, a))]).toEqual(['Max', 'true', '3 copies is the limit.']);
    await click(h, plus(h, a));
    expect(snack()).toBe('3 copies is the limit.');
    expect(text(tile(h, a).querySelector('app-count-badge'))).toBe('×3');
    // The same limit on + in the deck list.
    const inList = row(h, 'main', a)!.querySelector<HTMLElement>('.guide-step')!;
    expect([text(inList), inList.getAttribute('aria-disabled'), reason(inList)]).toEqual(['Max', 'true', '3 copies is the limit.']);
    await click(h, inList);
    expect(text(row(h, 'main', a)!.querySelector('.qty'))).toBe('3');
    for (let i = 0; i < R.copyLimit!; i++) await click(h, minus(h, a));
    expect([minus(h, a), text(plus(h, a))]).toEqual([null, expect.stringContaining('Add')]);
    expect(document.activeElement).toBe(plus(h, a));
    expect(row(h, 'main', a)).toBeNull();
  });

  it('DECK-159 AC 75 a full Main Deck reads "Full" on tiles and in Card details, and "Move to" lists only moves that fit', async () => {
    const deck = saved((d) => fill(champion(d), 'main'));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck] });
    expect(q(h, '#guide-heading app-meta-chip .t')!.textContent).toBe(`${R.mainDeckSize} / ${R.mainDeckSize}`);
    const free = tiles(h).find((k) => !deck.main.some((e) => e.cardKey === k) && PLAIN.includes(k))!;
    expect([text(plus(h, free)), reason(plus(h, free))]).toEqual(['Full', 'Main Deck is full. Remove a card to add another.']);
    await click(h, plus(h, free));
    expect(snack()).toBe('Main Deck is full. Remove a card to add another.');
    await click(h, tile(h, free).querySelector<HTMLElement>('button.body'));
    const add = dialogButton('Add to Main Deck');
    expect([add.getAttribute('aria-disabled'), reason(add)]).toEqual(['true', 'Main Deck is full. Remove a card to add another.']);
    add.click();
    await settle(h);
    expect(zoneCount(deck, 'main')).toBe(R.mainDeckSize - 1);
    expect(row(h, 'main', free)).toBeNull();
    // The Sideboard still has room, also from the details.
    dialogButton('Add to Sideboard').click();
    await settle(h);
    expect(row(h, 'sideboard', free)).not.toBeNull();
    document.querySelector<HTMLElement>('mat-dialog-container .close-button')!.click();
    await settle(h);
    await click(h, row(h, 'sideboard', free)!.querySelector<HTMLElement>('.more'));
    expect(Array.from(document.querySelectorAll('.mat-mdc-menu-panel [mat-menu-item]')).map(text)).toEqual(['Card details', 'Remove from deck']);
  });

  it('DECK-154 DECK-158 (b) DECK-159 AC 75 battlefields: Add and Remove, "Full" at the format’s number', async () => {
    const h = await setup(`${EDIT}?step=battlefields`, { decks: [saved((d) => d)] });
    for (const k of FIELDS.slice(0, R.battlefieldCount)) await click(h, plus(h, k));
    expect([text(plus(h, FIELDS[0])), plus(h, FIELDS[0]).getAttribute('aria-label')]).toEqual(['Remove', `Remove ${shown(FIELDS[0])}`]);
    expect(step(h, 'battlefields').getAttribute('aria-label')).toBe('Step 4, Battlefields, complete');
    const fourth = FIELDS[R.battlefieldCount];
    expect(text(plus(h, fourth))).toBe('Full');
    await click(h, plus(h, fourth));
    expect(snack()).toBe('You have 3 battlefields. Remove one to add another.');
    await click(h, plus(h, FIELDS[0]));
    expect([row(h, 'battlefields', FIELDS[0]), text(plus(h, fourth))]).toEqual([null, expect.stringContaining('Add')]);
  });

  it('DECK-154 DECK-155 (a) DECK-158 (c) Sideboard: "Optional", Next always filled, its count is its own and "n in deck" the whole deck’s', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=sideboard`, { decks: [saved((d) => guideAdd(G, d, card(a), 'main')!)], owned: { [a]: 3 } });
    expect(heading(h)).toContain('Optional');
    expect(q(h, '.bar .forward')!.classList.contains('button--outlined')).toBe(false);
    expect(text(tile(h, a).querySelector('app-count-badge'))).toBe('');
    await click(h, plus(h, a));
    expect(text(tile(h, a).querySelector('app-count-badge'))).toBe('×1');
    expect(text(tile(h, a).querySelector('.own'))).toContain('2 in deck');
  });

  it('DECK-160 SEARCH-074 AC 76 AC 28 starts on My cards with Show all cards last; the choice holds for the next steps; no Owned or Ban status filter', async () => {
    const [a, b] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 1, [b]: 2, [FIELDS[0]]: 1 } });
    expect(scope(h, 'My cards').getAttribute('aria-pressed')).toBe('true');
    expect(tiles(h).sort()).toEqual([a, b].sort());
    expect(groupIds(h)).toEqual(expect.arrayContaining(['domain', 'cat', 'set']));
    expect(groupIds(h)).not.toContain('owned');
    expect(groupIds(h)).not.toContain('ban');
    expect(bar(h).groups().every((g) => g.options.length > 1)).toBe(true);
    await click(h, q(h, 'app-editor-search .more'));
    expect(scope(h, 'All cards').getAttribute('aria-pressed')).toBe('true');
    expect(tiles(h).length).toBeGreaterThan(2);
    expect(document.activeElement).toBe(scope(h, 'All cards')); // the pressed button is gone
    await click(h, step(h, 'battlefields'));
    expect(scope(h, 'All cards').getAttribute('aria-pressed')).toBe('true');
    expect(groupIds(h)).toEqual(['set']);
    await click(h, step(h, 'legend'));
    expect(groupIds(h)).toEqual(['domain', 'set']);
    await click(h, step(h, 'battlefields'));
    await click(h, scope(h, 'My cards'));
    expect(tiles(h)).toEqual([FIELDS[0]]);
  });

  it('DECK-160 (b) AC 76 an account with no cards: every step opens on All cards with its own line', async () => {
    const h = await setup('/decks/new');
    expect(lines(h)).toContain("You don't own any legends yet.");
    await click(h, plus(h, AHRI));
    for (const [s, line] of [
      ['main', "You don't own any cards for this step yet."],
      ['battlefields', "You don't own any battlefields yet."],
      ['sideboard', "You don't own any cards for this step yet."],
    ]) {
      await click(h, step(h, s));
      expect(lines(h), s).toContain(line);
      expect(scope(h, 'All cards').getAttribute('aria-pressed'), s).toBe('true');
      expect(tiles(h).length, s).toBeGreaterThan(0);
    }
  });

  it('DECK-161 AC 77 DECK-160 (f) the second copy of a card owned once adds "1 missing", also as the phone line, the tile’s name and the polite line; − takes it away', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 1 }, width: 'phone' });
    const phoneLine = () => text(tile(h, a).querySelector('.own-phone'));
    expect(phoneLine()).toBe('Own 1');
    await click(h, plus(h, a));
    expect(phoneLine()).toBe('Own 1');
    await click(h, plus(h, a));
    expect(phoneLine()).toBe('1 missing');
    expect(tile(h, a).querySelector('button.body')!.getAttribute('aria-label')).toBe(`${shown(a)}, Own 1, 2 in deck, 1 missing, in deck`);
    expect(polite(h)).toBe(`Main Deck, 2 of ${R.mainDeckSize}. 1 missing.`);
    await click(h, minus(h, a));
    expect(phoneLine()).toBe('Own 1');
    expect(polite(h)).toBe(`Main Deck, 1 of ${R.mainDeckSize}.`);
  });

  it('DECK-164 DECK-162 AC 77 AC 78 AC 80 Review: name, "Legal in Standard", Edit per zone, linked runes, Missing; Save is in the bottom bar and writes a manual deck', async () => {
    // One battlefield short, so the deck opens in the guide.
    const deck = saved((d) => fill(finished(d), 'battlefields'));
    const last = deck.battlefields[deck.battlefields.length - 1].cardKey;
    const h = await setup(EDIT, { decks: [{ ...deck, battlefields: deck.battlefields.slice(0, -1) }] });
    expect(current(h)).toEqual(['battlefields']);
    await click(h, plus(h, last));
    // DECK-152 (e): finishing it doesn't leave the guide.
    await click(h, step(h, 'review'));
    expect(text(q(h, '.verdict'))).toBe('Legal in Standard');
    expect(q(h, '#guide-deck-name')).toBeNull(); // a saved deck is renamed on Deck detail
    expect(q(h, '.actions button.save')).toBeNull();
    expect(qa(h, '.parts .text-button').map((b) => b.getAttribute('aria-label'))).toEqual(['Edit Legend', 'Edit Chosen Champion', 'Edit Main Deck', 'Edit Battlefields', 'Edit Sideboard']);
    const total = 1 + R.mainDeckSize + R.battlefieldCount + R.runeDeckSize;
    expect(text(q(h, '.missing'))).toContain(`${total} copies`);
    const rune = (k: string) => q(h, `[data-rune="${k}"]`)!;
    await click(h, rune('calm rune').querySelector<HTMLElement>('button[aria-label^="Add one"]'));
    expect(['calm rune', 'mind rune'].map((k) => text(rune(k).querySelector('.qty')))).toEqual(['7', '5']);
    await click(h, qa(h, '.parts .text-button')[3]);
    expect(url()).toBe(`${EDIT}?step=battlefields`);
    await click(h, step(h, 'review'));
    await click(h, q(h, '.bar .save'));
    expect(url()).toBe(`/decks/${ID}`);
    expect(snack()).toBe('Deck saved.');
    const now = (await stores.raw.decks.get(ID))!;
    expect(now.runes.map((e) => e.qty).sort()).toEqual([5, 7]);
    expect(now.sourceFormat).toBe('manual');
  });

  it('DECK-164 DECK-165 AC 81 a new deck: the typed name, nothing missing hides Missing, problems show only on Review, an unfinished deck saves with no question', async () => {
    const h = await setup('/decks/new', { owned: { [AHRI]: 1, 'calm rune': 6, 'mind rune': 6 } });
    await click(h, plus(h, AHRI));
    await click(h, step(h, 'review'));
    expect(q(h, '.verdict')!.textContent).toContain('Not legal in Standard');
    expect(qa(h, '.problems li').length).toBeGreaterThan(0);
    expect(q(h, '.missing')).toBeNull();
    const name = q(h, '#guide-deck-name') as HTMLInputElement;
    expect([name.value, name.getAttribute('maxlength')]).toEqual(['Ahri, Nine-Tailed Fox', '80']);
    name.value = 'Fox fire';
    name.dispatchEvent(new Event('change'));
    await settle(h);
    expect(text(q(h, 'h1'))).toBe('Fox fire');
    name.value = '';
    name.dispatchEvent(new Event('change'));
    await settle(h);
    expect(name.value).toBe('Ahri, Nine-Tailed Fox');
    name.value = 'Fox fire';
    name.dispatchEvent(new Event('change'));
    await settle(h);
    await click(h, q(h, '.bar .save'));
    expect(dialog()).toBeNull();
    const [deck] = await stores.raw.decks.list();
    expect(deck).toMatchObject({ name: 'Fox fire', sourceFormat: 'manual', format: 'standard' });
    expect(kept()).toBeNull(); // DECK-166 (c)
  });

  it('DECK-163 AC 79 SEARCH-074 (d) AC 28 a new Legend asks with the number of copies; Cancel changes nothing; Change Legend removes them; the Legend step’s own search stays', async () => {
    const deck = saved((d) => fill(champion(d), 'main'));
    const out = setLegend(G, deck, card(BODY_ORDER), REAL);
    const n = out.cards + 1;
    const h = await setup(`${EDIT}?step=legend`, { decks: [deck] });
    await click(h, plus(h, BODY_ORDER));
    expect(text(dialog()!.querySelector('h2'))).toBe(`Change Legend to ${shown(BODY_ORDER)}?`);
    expect(text(dialog()!.querySelector('.confirm-body'))).toBe(`${n} cards don't fit and will be removed.`);
    dialogButton('Cancel').click();
    await settle(h);
    expect(row(h, 'legend', AHRI)).not.toBeNull();
    expect(qa(h, '[data-row^="main|"]')).toHaveLength(deck.main.length);
    bar(h).text.set(shown(BODY_ORDER));
    await settle(h);
    expect(tiles(h)).toEqual([BODY_ORDER]);
    await click(h, plus(h, BODY_ORDER));
    dialogButton('Change Legend').click();
    await settle(h);
    expect(qa(h, '[data-row^="main|"]')).toHaveLength(out.deck.main.length);
    expect(qa(h, '[data-row^="runes|"]').map((r) => r.dataset['row']).sort()).toEqual(['runes|body rune', 'runes|order rune']);
    expect(bar(h).text()).toBe(shown(BODY_ORDER));
    expect(tiles(h)).toEqual([BODY_ORDER]);
  });

  it('DECK-165 (e) SEARCH-074 (d) a new Legend clears the other steps’ search; Start over clears all', () => {
    const queries = new GuideQueries();
    queries.steps.legend.text.set('a');
    queries.steps.main.text.set('b');
    queries.clear();
    expect([queries.steps.legend.text(), queries.steps.main.text()]).toEqual(['a', '']);
    queries.reset();
    expect(queries.steps.legend.text()).toBe('');
  });

  it('DECK-163 AC 79 with only a champion and runes to lose there is no question, only "Choose a new Chosen Champion."', async () => {
    const h = await setup(`${EDIT}?step=legend`, { decks: [saved(champion)] });
    await click(h, plus(h, BODY_ORDER));
    expect(dialog()).toBeNull();
    expect(snack()).toBe('Choose a new Chosen Champion.');
    expect(qa(h, '[data-row^="champion|"]')).toEqual([]);
  });

  it('DECK-152 AC 72 which one opens: the guide at the first unfinished step, or the full editor', async () => {
    const at = async (deck: UserDeck) => {
      const h = await setup(EDIT, { decks: [deck] });
      return q(h, 'app-guide') ? current(h)[0] : 'full editor';
    };
    expect(await at(saved((d) => d))).toBe('champion'); // also a friend's copy with no champion
    expect(await at(saved((d) => fill(champion(d), 'main', 5)))).toBe('main');
    expect(await at(saved((d) => fill(champion(d), 'main')))).toBe('battlefields');
    const short = saved(finished);
    expect(await at({ ...short, runes: [{ ...short.runes[0], qty: 3 }, short.runes[1]] })).toBe('review');
    expect(await at(saved(finished))).toBe('full editor');
    expect(await at(saved((d) => d, { sourceFormat: 'riot-text' }))).toBe('full editor');
    expect(await at(saved((d) => d, { format: '2v2' }))).toBe('full editor');
    expect(await at(saved((d) => d, { legend: null }))).toBe('full editor');
    expect(await at(saved((d) => ({ ...d, main: [{ cardKey: PLAIN[0], name: card(PLAIN[0]).name, qty: 4 }] })))).toBe('full editor');
  });

  it('DECK-153 (a) an unknown step, or one that needs a Legend, gives the default step; ?step= is ignored for a deck the guide can’t open', async () => {
    expect(current(await setup('/decks/new?step=main'))).toEqual(['legend']);
    expect(current(await setup('/decks/new?step=runes'))).toEqual(['legend']);
    expect(current(await setup(`${EDIT}?step=nope`, { decks: [saved((d) => d)] }))).toEqual(['champion']);
    expect(current(await setup(`${EDIT}?step=sideboard`, { decks: [saved((d) => d)] }))).toEqual(['sideboard']);
    expect(q(await setup(`${EDIT}?step=main`, { decks: [saved(finished)] }), 'app-guide')).toBeNull();
  });

  it('DECK-153 (b), (c), (d) AC 81 Full editor and Back to steps keep every change and the step; Back to steps goes while the draft has something the guide doesn’t allow', async () => {
    const h = await setup(EDIT, { decks: [saved((d) => fill(champion(d), 'main'))] });
    await click(h, plus(h, FIELDS[0]));
    const button = () => q(h, 'button.switch-editor');
    expect(text(button())).toBe('Full editor');
    await click(h, button());
    expect(url()).toBe(`${EDIT}?editor=full`);
    expect(q(h, 'app-guide')).toBeNull();
    expect(row(h, 'battlefields', FIELDS[0])).not.toBeNull();
    expect([text(button()), document.activeElement === button()]).toEqual(['Back to steps', true]);
    // A 41st card.
    await click(h, qa(h, '[data-row^="main|"] button[aria-label^="Add one"]')[0]);
    expect(button()).toBeNull();
    await click(h, qa(h, '[data-row^="main|"] button[aria-label^="Remove one"]')[0]);
    await click(h, button());
    expect(url()).toBe(`${EDIT}?step=battlefields`);
    expect(row(h, 'battlefields', FIELDS[0])).not.toBeNull();
  });

  it('DECK-153 (d) the address of a step with a draft the guide doesn’t allow shows the full editor; a deck that can’t open in the guide has no Back to steps', async () => {
    const full = await setup(`${EDIT}?editor=full`, { decks: [saved(finished)] });
    expect([q(full, 'app-guide'), q(full, 'button.switch-editor')]).toEqual([null, null]);
    const h = await setup('/decks/new?editor=full');
    expect(text(q(h, 'button.switch-editor'))).toBe('Back to steps');
    await click(h, tile(h, PLAIN[0]).querySelector<HTMLElement>('button.add')); // a card without a Legend
    expect(q(h, 'button.switch-editor')).toBeNull();
    await h.navigateByUrl('/decks/new?step=main');
    await settle(h);
    expect(q(h, 'app-guide')).toBeNull();
    expect(url()).toBe('/decks/new?editor=full');
    expect(row(h, 'main', PLAIN[0])).not.toBeNull();
  });

  it('DECK-155 (f) a dialog asked for while a step change still runs opens after it, and only the first press counts', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    const [a, b] = PLAIN;
    for (const k of [a, b]) tile(h, k).querySelector<HTMLElement>('button.body')!.click();
    await tick(h);
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(0);
    finish();
    await tick(h);
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    expect(text(dialog())).toContain(shown(a));
  });

  it('DECK-163 a card taken out while Change Legend waits is not counted any more', async () => {
    const deck = saved((d) => fill(d, 'main'));
    const kept = new Set(setLegend(G, deck, card(BODY_ORDER), REAL).deck.main.map((e) => e.cardKey));
    const gone = deck.main.find((e) => !kept.has(e.cardKey))!;
    const h = await setup(`${EDIT}?step=legend`, { decks: [deck] });
    const asked = () => Number(/\d+/.exec(text(dialog()!.querySelector('.confirm-body')))![0]);
    await click(h, plus(h, BODY_ORDER));
    const n = asked();
    dialogButton('Cancel').click();
    await settle(h);
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    plus(h, BODY_ORDER).click();
    await tick(h);
    expect(dialog()).toBeNull();
    [...row(h, 'main', gone.cardKey)!.querySelectorAll('button')].find((x) => /^Remove /.test(x.getAttribute('aria-label') ?? ''))!.click();
    await tick(h);
    finish();
    await tick(h);
    expect(asked()).toBe(n - 1);
  });

  it('DECK-165 (b) two leaves while a step change still runs ask once', async () => {
    const h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/decks');
    await tick(h);
    void router.navigateByUrl('/collection');
    await tick(h);
    expect(dialog()).toBeNull();
    finish();
    await tick(h);
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    dialogButton('Keep editing').click();
    await settle(h);
    expect(url()).toBe('/decks/new?step=legend');
  });

  it('DECK-120 a change taken back while a leave waits for a step change: no question, the page is left', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => fill(d, 'main', 1))] });
    const k = saved((d) => fill(d, 'main', 1)).main[0].cardKey;
    const press = (label: RegExp) => [...row(h, 'main', k)!.querySelectorAll('button')].find((x) => label.test(x.getAttribute('aria-label') ?? ''))!.click();
    press(/^Remove /);
    await tick(h);
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    void TestBed.inject(Router).navigateByUrl('/decks');
    await tick(h);
    press(/^Add one /);
    await tick(h);
    finish();
    await tick(h);
    await settle(h);
    expect(dialog()).toBeNull();
    expect(url()).toBe('/decks');
  });

  it('DECK-094 DECK-155 (f) Save on a page left while it waits for a step change opens no question', async () => {
    const deck = saved((d) => fill(d, 'main', 1));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck] });
    [...row(h, 'main', deck.main[0].cardKey)!.querySelectorAll('button')].find((x) => /^Remove /.test(x.getAttribute('aria-label') ?? ''))!.click();
    await tick(h);
    await stores.raw.decks.put({ ...deck, updatedAt: '2026-12-21T10:00:00.000Z' }); // changed in another tab
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    q(h, 'button.save')!.click();
    await tick(h);
    expect(dialog()).toBeNull();
    h.fixture.destroy();
    finish();
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
    expect(dialog()).toBeNull();
  });

  it('DECK-165 AC 81 a step change never asks; Discard asks, goes to Decks and leaves nothing in session storage', async () => {
    const h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    for (const s of ['champion', 'main', 'legend']) await click(h, step(h, s));
    expect(dialog()).toBeNull();
    expect(kept()).not.toBeNull();
    q(h, 'button.discard')!.click();
    await tick(h);
    expect(text(dialog()!.querySelector('h2'))).toBe('Discard changes?');
    dialogButton('Keep editing').click();
    await tick(h);
    await settle(h);
    expect([kept() !== null, q(h, 'app-guide') !== null]).toEqual([true, true]);
    q(h, 'button.discard')!.click();
    await tick(h);
    dialogButton('Discard changes').click();
    await tick(h);
    await settle(h);
    expect([url(), kept()]).toEqual(['/decks', null]);
    expect(await stores.raw.decks.list()).toEqual([]);
  });

  it('DECK-165 (e) each step keeps its own search text while the guide is open, also through the full editor', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    bar(h).text.set(shown(PLAIN[0]));
    await settle(h);
    await click(h, step(h, 'battlefields'));
    expect(bar(h).text()).toBe('');
    await click(h, q(h, 'button.switch-editor'));
    await click(h, q(h, 'button.switch-editor'));
    await click(h, step(h, 'main'));
    expect(bar(h).text()).toBe(shown(PLAIN[0]));
  });

  it('DECK-166 AC 82 a reload brings the cards, the typed name and the step back with "Earlier deck kept."; the line goes with the first change', async () => {
    let h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    await click(h, step(h, 'main'));
    await click(h, plus(h, PLAIN[0]));
    await click(h, q(h, 'button[aria-label="Rename deck"]'));
    const field = q(h, '#deck-name-field') as HTMLInputElement;
    field.value = 'Storm';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h);
    expect(kept()).toContain('Storm');
    h = await setup(url()); // a new app with the same session storage
    expect([text(q(h, 'h1')), current(h)]).toEqual(['Storm', ['main']]);
    expect(row(h, 'main', PLAIN[0])).not.toBeNull();
    expect(text(q(h, 'app-guide .line'))).toBe('Earlier deck kept. Start over');
    await click(h, plus(h, PLAIN[1]));
    expect(lines(h).join()).not.toContain('Earlier deck kept.');
  });

  it('DECK-166 (b) AC 82 with no step in the address a kept draft opens at its first unfinished step; the line goes with the first step; Start over asks, then an empty deck at Legend', async () => {
    let h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    h = await setup('/decks/new');
    expect(current(h)).toEqual(['champion']);
    expect(lines(h).join()).toContain('Earlier deck kept.');
    await click(h, step(h, 'main'));
    expect(lines(h).join()).not.toContain('Earlier deck kept.');
    h = await setup('/decks/new?step=main');
    await click(h, qa(h, 'app-guide .line button').find((b) => text(b) === 'Start over'));
    expect(text(dialog()!.querySelector('h2'))).toBe('Discard changes?');
    dialogButton('Discard changes').click();
    await settle(h);
    expect([url(), text(q(h, 'h1')), current(h), kept()]).toEqual(['/decks/new?step=legend', 'New deck', ['legend'], null]);
    expect(qa(h, '[data-row]')).toEqual([]);
  });

  it('DECK-166 (a), (e), (f) the full editor keeps a new deck too; a saved deck’s changes are not kept', async () => {
    let h = await setup('/decks/new?editor=full');
    await click(h, tile(h, PLAIN[0]).querySelector<HTMLElement>('button.add'));
    h = await setup('/decks/new?editor=full');
    expect(row(h, 'main', PLAIN[0])).not.toBeNull();
    expect(text(q(h, '.kept'))).toBe('Earlier deck kept. Start over');
    sessionStorage.clear();
    h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    await click(h, plus(h, PLAIN[0]));
    expect(kept()).toBeNull();
  });

  it('DECK-166 (c) AC 82 SYNC-091 a new deck still on screen after another tab switched account or signed out is kept for nobody', async () => {
    const h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    const log = TestBed.inject(AppStores).account.log;
    for (const uid of ['u2', null]) {
      sessionStorage.clear(); // what the app-wide guard does (kept-draft-guard)
      await log.save({ ...emptySyncLog(), uid, sessionExpected: uid !== null });
      await click(h, step(h, 'main'));
      await click(h, plus(h, PLAIN[uid ? 0 : 1]));
      expect(row(h, 'main', PLAIN[uid ? 0 : 1])).not.toBeNull();
      expect(Object.keys(sessionStorage)).toEqual([]);
    }
  });

  it('DECK-166 a broken kept value is ignored: an empty new deck, no line', async () => {
    sessionStorage.setItem(KEY, '{"v":1,"zones":');
    const h = await setup('/decks/new');
    expect([text(q(h, 'h1')), current(h), lines(h).join().includes('Earlier deck kept.')]).toEqual(['New deck', ['legend'], false]);
  });

  it('DECK-167 AC 83 rules or ban data not loaded: "Rules couldn\'t be checked." with Try again and Full editor; Try again brings the step', async () => {
    let on = false;
    const h = await setup(EDIT, { decks: [saved((d) => d)], legality: () => (on ? DATA : null) });
    expect(text(q(h, '.banner p'))).toBe("Rules couldn't be checked.");
    expect(qa(h, '.banner button').map(text)).toEqual(['Try again', 'Full editor']);
    expect(tiles(h)).toEqual([]);
    expect(qa(h, 'button[data-step]').every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
    on = true;
    await click(h, qa(h, '.banner button')[0]);
    expect([q(h, '.banner'), current(h)]).toEqual([null, ['champion']]);
  });

  it('DECK-167 a finished deck let in before the rules came goes to the full editor once they are there', async () => {
    let on = false;
    const h = await setup(EDIT, { decks: [saved(finished)], legality: () => (on ? DATA : null) });
    expect(q(h, 'app-guide .banner')).not.toBeNull();
    on = true;
    await click(h, qa(h, '.banner button')[0]);
    expect(q(h, 'app-guide')).toBeNull();
  });

  it('DECK-167 card data not loaded: "Card data not loaded." with Try again, steps off, the kept draft stays and comes back', async () => {
    let h = await setup('/decks/new');
    await click(h, plus(h, AHRI));
    const before = kept();
    let on = false;
    h = await setup('/decks/new?step=legend', { catalog: () => on });
    expect(text(q(h, '.banner p'))).toBe('Card data not loaded.');
    expect(qa(h, '.banner button').map(text)).toEqual(['Try again']);
    expect(kept()).toBe(before);
    on = true;
    await click(h, qa(h, '.banner button')[0]);
    expect([q(h, '.banner'), text(q(h, 'h1'))]).toEqual([null, 'Ahri, Nine-Tailed Fox']);
  });

  it('DECK-167 AC 83 an unreadable collection: all cards, no switch, no ownership text, no missing', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], unreadable: true });
    expect(q(h, '.switch')).toBeNull();
    expect(tiles(h).length).toBeGreaterThan(2);
    await click(h, plus(h, PLAIN[0]));
    expect(text(tile(h, PLAIN[0]).querySelector('.own'))).toBe('');
    expect(tile(h, PLAIN[0]).querySelector('.own-phone')).toBeNull();
    expect(text(q(h, 'app-guide'))).not.toContain('Not owned');
    await click(h, step(h, 'review'));
    expect(q(h, '.missing')).toBeNull();
  });

  it('DECK-155 (g) DECK-159 on a phone the deck opens from the bottom bar with all six zones, and its + stops at the same limit', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => ({ ...d, main: [{ cardKey: a, name: card(a).name, qty: 3 }] }))], width: 'phone' });
    expect(q(h, 'aside')).toBeNull();
    const deck = q(h, '.bar .deck')!;
    expect(text(deck)).toContain('Deck');
    await click(h, deck);
    expect(Array.from(dialog()!.querySelectorAll('.zone')).map((z) => z.getAttribute('aria-label'))).toEqual(['Legend', 'Chosen Champion', 'Main Deck', 'Battlefields', 'Runes', 'Sideboard']);
    const add = dialog()!.querySelector<HTMLElement>(`[data-row="main|${a}"] .guide-step`)!;
    expect([add.getAttribute('aria-disabled'), reason(add)]).toEqual(['true', '3 copies is the limit.']);
  });
});
