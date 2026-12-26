/**
 * The guided New deck on the page (H-1829): SPEC-006 P2 DECK-151 to DECK-173 (ACs 71 to 93) and SPEC-014 SEARCH-074
 * (AC 28), end to end over real tracked stores with the shipped card, ban and format data. The rules themselves are in
 * `shared/deck-editor/guided-deck.spec.ts`; browser Back, real reloads, widths and layout in `e2e/guided-deck-h1829.e2e.ts`.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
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
import { AppDialog } from '../../shared/app-dialog';
import { REAL } from '../../shared/cards/testing/stand-in-fixtures';
import { newDraft, zoneCount } from '../../shared/deck-editor/editor-draft';
import { GuideQueries } from '../../shared/deck-editor/guide-host';
import { fitsZone, guideAdd, guideRules, setChampion, setLegend } from '../../shared/deck-editor/guided-deck';
import { resetDialogHistory } from '../../shared/dialog-history';
import { trackRouteTransition } from '../../shared/route-transition';
import { keptDraftKey, serializeKeptDraft } from '../../shared/deck-editor/kept-draft';
import { startRefusedBack } from '../../shared/testing/refused-back';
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
  /** H-1970: a refused browser Back keeps the history, as in the app. */
  refusedBack?: boolean;
  /** The app's dialogs, where Back closes the dialog (on the browser's own history; the router's is a fake here). */
  appDialog?: boolean;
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
      ...(s.appDialog ? [{ provide: MatDialog, useClass: AppDialog }] : []),
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches } },
      { provide: EDITOR_DEBOUNCE_MS, useValue: 0 },
      { provide: GUIDE_SAY_MS, useValue: 0 },
      { provide: DEVICE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
      { provide: RAW_DECK_RECORD, useValue: (id: string) => backend.get(`${STORAGE_KEYS.deckPrefix}${id}`) },
      { provide: NEW_DECK_ID, useValue: () => `0b7c0000-0000-4000-8000-0000000000d${++n}` },
    ],
  });
  if (s.refusedBack) startRefusedBack();
  const harness = await RouterTestingHarness.create(url);
  TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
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
/** The card itself: a press chooses it, adds a copy, or takes a battlefield out. */
const art = (h: H, k: string) => tile(h, k).querySelector<HTMLElement>('.card')!;
/** (i), or the count tag. */
const corner = (h: H, k: string) => tile(h, k).querySelector<HTMLElement>('.corner')!;
const count = (h: H, k: string) => text(tile(h, k).querySelector('app-count-badge'));
const facts = (h: H, k: string) => [...tile(h, k).querySelectorAll('.fact')].map(text);
const panel = (h: H) => q(h, '#guide-panel');
const inPanel = (h: H, sel: string) => panel(h)!.querySelector<HTMLElement>(sel)!;
const row = (h: H, zone: string, k: string) => q(h, `[data-row="${zone}|${k}"]`);
/** The panel under a row of the deck list (DECK-172). */
const rowPanel = (h: H, sel: string) => q(h, `app-guide-deck-list app-guide-panel ${sel}`)!;
const lines = (h: H) => qa(h, 'app-guide .line').map(text);
const reason = (b: HTMLElement) => (b.getAttribute('aria-describedby') ? text(document.getElementById(b.getAttribute('aria-describedby')!)) : null);
const polite = (h: H) => text(q(h, 'p[role="status"]'));
const mine = (h: H) => q(h, 'button.mine')!;
const mineOn = (h: H) => mine(h).getAttribute('aria-pressed') === 'true';
const menuItems = () => [...document.querySelectorAll<HTMLElement>('.mat-mdc-menu-panel [mat-menu-item]')];
const bar = (h: H) => searchBarIn(q(h, 'app-guide')!);
const groupIds = (h: H) => bar(h).groups().map((g) => g.id as string);
const kept = () => sessionStorage.getItem(KEY);
const EDIT = `/decks/${ID}/edit`;

async function click(h: H, el: HTMLElement | null | undefined): Promise<void> {
  expect(el, 'the control to press').toBeTruthy();
  el!.click();
  await settle(h);
}
/** The floating Next (DECK-173). */
const forward = (h: H) => q(h, 'button.page-fab');
const outlined = (h: H) => forward(h)!.classList.contains('outlined');
const next = (h: H) => click(h, forward(h));
/** An entry of Deck options (DECK-171), or of the menu that `button` opens. */
async function menu(h: H, label: string, button = q(h, 'button.deck-options')): Promise<void> {
  await click(h, button);
  await click(h, menuItems().find((b) => text(b) === label));
}
async function key(h: H, name: string, at: EventTarget = document.activeElement ?? document.body): Promise<KeyboardEvent> {
  const e = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  // Material and the CDK read keyCode, which jsdom leaves at 0.
  Object.defineProperty(e, 'keyCode', { value: { Escape: 27, Enter: 13 }[name] ?? 0 });
  at.dispatchEvent(e);
  await settle(h);
  return e;
}

describe('The guided New deck (SPEC-006 P2, H-1829)', () => {
  beforeEach(() => {
    resetDialogHistory(); // a dialog of an earlier test may still wait for its popstate
    sessionStorage.clear();
  });
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    sessionStorage.clear();
    resetDialogHistory();
  });

  it('DECK-151 DECK-154 DECK-155 DECK-171 DECK-173 AC 71 AC 84 /decks/new opens at Legend: only the name, the chain and the cards; steps 2 to 6 off, with "Choose a Legend first.", and no Next', async () => {
    const h = await setup('/decks/new');
    expect(url()).toBe('/decks/new');
    expect(text(q(h, 'h1'))).toBe('New deck');
    expect(document.title).toContain('New deck');
    expect(heading(h)).toBe('Legend, Choose a Legend');
    expect(q(h, 'nav[aria-label="Steps"] ol')).not.toBeNull();
    expect(qa(h, '.step-name').map(text)).toEqual(['Legend', 'Champion', 'Main Deck', 'Battlefields', 'Sideboard', 'Review']);
    expect(current(h)).toEqual(['legend']);
    expect(qa(h, 'button[data-step]').map((b) => b.getAttribute('aria-disabled'))).toEqual([null, 'true', 'true', 'true', 'true', 'true']);
    expect([reason(step(h, 'legend')), reason(step(h, 'main'))]).toEqual([null, 'Choose a Legend first.']);
    for (const gone of ['.back-link', '.format-select', '.verdict', 'button.save', 'button.discard', 'button[aria-label="Rename deck"]', 'button.open-deck']) expect(q(h, gone), gone).toBeNull();
    // DECK-173 (b): no Next, no Skip to Next and no room kept for them.
    expect([forward(h), q(h, 'button.skip'), document.documentElement.classList.contains('has-fab')]).toEqual([null, null, false]);
    await click(h, step(h, 'main'));
    expect(snack()).toBe('Choose a Legend first.');
    expect(current(h)).toEqual(['legend']);
    expect(text(document.body)).not.toContain('Guided deck');
    expect(text(document.body)).not.toMatch(/press/i); // no explaining sentences (RJ)
    // Every card is a Legend, with "Choose <name>"; its corner is always (i).
    expect(tiles(h).every((k) => card(k).category === 'legend')).toBe(true);
    expect([art(h, AHRI), corner(h, AHRI)].map((b) => b.getAttribute('aria-label'))).toEqual(['Choose Ahri, Nine-Tailed Fox', 'Card details: Ahri, Nine-Tailed Fox']);
  });

  it('DECK-153 (a) DECK-155 (c) AC 71 an address with a later step and no Legend opens at Legend, and choosing one jumps nowhere', async () => {
    const h = await setup('/decks/new?step=main');
    expect([url(), current(h)]).toEqual(['/decks/new?step=legend', ['legend']]);
    await click(h, art(h, AHRI));
    expect([url(), current(h)]).toEqual(['/decks/new?step=legend', ['legend']]);
  });

  it('DECK-165 (c) AC 81 Back finds the step the guide opened on, also when nothing was changed on it', async () => {
    const h = await setup(EDIT, { decks: [saved(champion)] });
    expect(current(h)).toEqual(['main']);
    await next(h);
    expect(url()).toBe(`${EDIT}?step=battlefields`);
    expect(document.title).toContain('Edit Fox'); // a step change keeps the title
    TestBed.inject(Location).back();
    await settle(h);
    expect([url(), current(h)]).toEqual([`${EDIT}?step=main`, ['main']]);
  });

  it('DECK-165 (c) AC 81 / H-1834 after Save the deck takes the place of all the steps: Back shows the page before the guide', async () => {
    const h = await setup('/decks');
    await h.navigateByUrl('/decks/new');
    await settle(h);
    await click(h, art(h, AHRI));
    for (const s of ['champion', 'main', 'review']) await click(h, step(h, s));
    expect(url()).toBe('/decks/new?step=review');
    q(h, 'app-guide-review .save')!.click();
    await settle(h, 16);
    const deck = `/decks/${(await stores.raw.decks.list())[0].id}`;
    expect([url(), snack()]).toEqual([deck, 'Deck saved.']);
    const location = TestBed.inject(Location);
    for (let i = 0; i < 2; i++) {
      location.forward(); // the deck again, never a step
      await settle(h);
      expect([url(), q(h, 'app-guide')]).toEqual([deck, null]);
    }
    location.back();
    location.back();
    await settle(h);
    expect(url()).toBe('/decks');
  });

  it('DECK-165 (c) AC 81 / H-1834 after Full editor, Back to steps and "Keep editing" Save still leaves all of it', async () => {
    const h = await setup('/decks', { decks: [saved((d) => d)] });
    await h.navigateByUrl(`${EDIT}?step=main`);
    await settle(h);
    await click(h, art(h, tiles(h)[0]));
    await menu(h, 'Full editor');
    await click(h, q(h, 'button.switch-editor'));
    void TestBed.inject(Router).navigateByUrl('/collection');
    await tick(h);
    dialogButton('Keep editing').click();
    await tick(h);
    await settle(h);
    expect(url()).toBe(`${EDIT}?step=main`);
    await menu(h, 'Save');
    await settle(h, 16);
    expect([url(), snack()]).toEqual([`/decks/${ID}`, 'Deck saved.']);
    TestBed.inject(Location).back();
    await settle(h);
    expect(url()).toBe('/decks');
  });

  it('DECK-165 (c) / SPEC-006 AC 90 (H-1970): "Keep editing" after a browser Back out of the guide, from its first step or over several, then Save: Back still shows the page before the guide', async () => {
    const h = await setup('/decks', { refusedBack: true });
    const location = TestBed.inject(Location);
    await h.navigateByUrl('/decks/new');
    await settle(h);
    await click(h, art(h, AHRI)); // names the step in the address, on the same entry
    const leaveAndStay = async (go: () => void) => {
      const at = url();
      go();
      await tick(h);
      dialogButton('Keep editing').click();
      await tick(h);
      await settle(h);
      expect([url(), location.path()]).toEqual([at, at]);
    };
    await leaveAndStay(() => location.back());
    for (const s of ['champion', 'main', 'review']) await click(h, step(h, s));
    await leaveAndStay(() => location.historyGo(-4)); // a long press on Back
    await leaveAndStay(() => void TestBed.inject(Router).navigateByUrl('/collection')); // the count of steps survives this too
    q(h, 'app-guide-review .save')!.click();
    await settle(h, 16);
    expect(snack()).toBe('Deck saved.');
    location.back();
    await settle(h);
    expect(url()).toBe('/decks');
  });

  it('DECK-165 (c) AC 81 / H-1834 Save pressed twice with nothing changed goes back over the steps only once', async () => {
    const h = await setup('/decks', { decks: [saved((d) => d)] });
    await h.navigateByUrl(`${EDIT}?step=main`);
    await settle(h);
    for (const s of ['battlefields', 'review']) await click(h, step(h, s));
    const goes = vi.spyOn(TestBed.inject(Location), 'historyGo');
    const save = q(h, 'app-guide-review .save')!;
    save.click();
    save.click(); // the first press still goes back
    await settle(h, 16);
    expect(goes.mock.calls).toEqual([[-2], [-1]]); // over the two steps, then off the entry that drops them
    expect(url()).toBe(`/decks/${ID}`);
    TestBed.inject(Location).back();
    await settle(h);
    expect(url()).toBe('/decks');
  });

  it('DECK-157 DECK-162 DECK-168 (g) AC 78 AC 91 choosing a Legend: "Chosen", 6 + 6 runes in the deck list and in the line, no jump, the next tag lights up, the name follows, the polite line names Next', async () => {
    const h = await setup('/decks/new');
    await click(h, art(h, AHRI));
    expect(url()).toBe('/decks/new?step=legend');
    expect(current(h)).toEqual(['legend']);
    expect(text(q(h, 'h1'))).toBe('Ahri, Nine-Tailed Fox');
    expect(document.title).toContain('Ahri, Nine-Tailed Fox'); // DECK-151
    expect(heading(h)).toBe('Legend, Ahri, Nine-Tailed Fox');
    expect([text(tile(h, AHRI).querySelector('.tag')), art(h, AHRI).getAttribute('aria-pressed')]).toEqual(['Chosen', 'true']);
    expect(lines(h)).toEqual(["You don't own any legends yet. Showing all."]); // it comes before the runes
    expect(row(h, 'runes', 'calm rune')!.getAttribute('aria-label')).toBe('Calm Rune, 6 in Runes, 6 missing');
    expect(polite(h)).toBe('Ahri, Nine-Tailed Fox is now the Legend. Next: Champion.');
    expect(text(q(h, '.unsaved'))).toBe('Unsaved');
    expect(outlined(h)).toBe(false);
    expect(step(h, 'champion').classList.contains('tag--next')).toBe(true);
    expect(step(h, 'legend').getAttribute('aria-label')).toBe('Step 1, Legend, complete');
    expect(step(h, 'main').getAttribute('aria-label')).toBe(`Step 3, Main Deck, 0 of ${R.mainDeckSize}`);
    // DECK-163, DECK-172 (b): the Legend's row only opens Card details.
    await click(h, row(h, 'legend', AHRI));
    expect(text(dialog())).toContain('Ahri, Nine-Tailed Fox');
  });

  it('DECK-173 (b), (c), (f) AC 91 Next comes with the Legend, before the chain, takes no focus, is one button for every step with its own words and look, and is gone on Review', async () => {
    const h = await setup('/decks/new');
    art(h, AHRI).focus();
    await click(h, art(h, AHRI));
    const button = forward(h)!;
    expect([text(button), outlined(h), button.hasAttribute('aria-haspopup')]).toEqual(['Next: Champion', false, false]);
    expect(document.activeElement).toBe(art(h, AHRI));
    // Its own child of the guide: a step that slides, or the column, would take it along.
    expect([...q(h, 'app-guide')!.children].slice(0, 3).map((e) => (e.matches('div') ? e.classList[0] : e.localName))).toEqual(['names', 'app-page-fab', 'main-col']);
    const seen: [string, boolean][] = [];
    for (const s of ['champion', 'main', 'battlefields', 'sideboard']) {
      await next(h);
      expect([current(h), document.activeElement]).toEqual([[s], q(h, '#guide-heading')]);
      expect(forward(h)).toBe(button); // no second arrival
      expect(qa(h, 'app-guide button').filter((b) => /^Next/.test(text(b)))).toEqual([button]); // none after the cards
      seen.push([text(button), outlined(h)]);
    }
    // Nothing chosen on them: outlined, and a press still went on. The Sideboard is optional.
    expect(seen).toEqual([['Next: Main Deck', true], ['Next: Battlefields', true], ['Next: Sideboard', true], ['Next: Review', false]]);
    await next(h);
    expect([current(h), forward(h), q(h, 'button.skip'), document.documentElement.classList.contains('has-fab')]).toEqual([['review'], null, null, false]);
    await click(h, step(h, 'main'));
    expect(text(forward(h))).toBe('Next: Battlefields');
  });

  it('DECK-173 (c) AC 84 AC 92 outlined with one card missing, filled at 40', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => fill(champion(d), 'main', 1))] });
    expect([text(forward(h)), outlined(h), step(h, 'battlefields').className.includes('tag--next')]).toEqual(['Next: Battlefields', true, false]);
    await click(h, qa(h, '.card').find((b) => !b.getAttribute('aria-disabled')));
    expect(step(h, 'main').getAttribute('aria-label')).toBe('Step 3, Main Deck, complete');
    expect([outlined(h), step(h, 'battlefields').className.includes('tag--next')]).toEqual([false, true]);
  });

  it('DECK-168 (f) DECK-173 (f) AC 93 Skip to Next stands before the cards and moves focus to Next', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved(champion)] });
    const skip = q(h, 'button.skip')!;
    expect(text(skip)).toBe('Skip to Next');
    expect(skip.compareDocumentPosition(q(h, 'ul.cards')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await click(h, skip);
    expect([document.activeElement === forward(h), current(h)]).toEqual([true, ['main']]);
  });

  it('DECK-173 (e) on a phone Next is folded while the search field has focus, with the same name', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved(champion)], width: 'phone' });
    const folded = () => forward(h)!.classList.contains('collapsed');
    expect(folded()).toBe(false);
    await click(h, q(h, '.search-button'));
    expect(document.activeElement).toBe(q(h, 'app-card-search input'));
    expect([folded(), text(forward(h))]).toEqual([true, 'Next: Battlefields']);
    await key(h, 'Escape', q(h, 'app-card-search input')!);
    expect(folded()).toBe(false);
  });

  it('DECK-154 DECK-157 a press on the chosen card does nothing; with an own Legend the line names the runes', async () => {
    const h = await setup('/decks/new', { owned: { [AHRI]: 1 } });
    await click(h, art(h, AHRI));
    expect(lines(h)).toEqual(['Runes added: 6 Calm, 6 Mind']);
    const before = kept();
    await click(h, art(h, AHRI));
    expect([dialog(), kept(), snack()]).toEqual([null, before, null]);
  });

  it('DECK-156 DECK-157 DECK-160 AC 73 SEARCH-074 AC 28 the champion step: only her champion units, own ones first, no search, filters or switch', async () => {
    const champs = fitting('champion');
    const own = champs[champs.length - 1];
    const h = await setup('/decks/new', { owned: { [own]: 2 } });
    await click(h, art(h, AHRI));
    await next(h);
    expect(url()).toBe('/decks/new?step=champion');
    expect(document.activeElement).toBe(q(h, '#guide-heading'));
    expect(tiles(h)).toEqual([own, ...champs.filter((k) => k !== own)]);
    expect(q(h, 'app-card-search')).toBeNull();
    expect(q(h, 'button.mine')).toBeNull();
    expect(heading(h)).toBe('Chosen Champion, Choose a champion');
    expect(facts(h, own)).toEqual(['Own 2']);
    expect(lines(h)).toContain('Runes added: 6 Calm, 6 Mind');
    await click(h, art(h, ALLURING));
    expect(polite(h)).toBe('Ahri, Alluring is now your Chosen Champion.');
    expect(row(h, 'champion', ALLURING)).not.toBeNull();
    expect(step(h, 'main').getAttribute('aria-label')).toBe(`Step 3, Main Deck, 1 of ${R.mainDeckSize}`);
    // DECK-163: another champion, no question; the first one leaves the deck.
    const other = champs.find((k) => k !== ALLURING)!;
    await click(h, art(h, other));
    expect(dialog()).toBeNull();
    expect([row(h, 'champion', other) !== null, row(h, 'champion', ALLURING), row(h, 'main', ALLURING)]).toEqual([true, null, null]);
  });

  it('DECK-158 DECK-159 DECK-170 AC 75 AC 85 Main Deck: a press on the card adds a copy; the corner turns from (i) into the count; "Max" at 3 with its sentence', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    await click(h, mine(h)); // off for good: this account owns nothing
    expect(heading(h)).toBe(`Main Deck, 0 of ${R.mainDeckSize}`);
    expect(art(h, a).getAttribute('aria-label')).toBe(`Add ${shown(a)} to Main Deck, not owned`);
    expect([corner(h, a).getAttribute('aria-label'), corner(h, a).getAttribute('aria-expanded')]).toEqual([`Card details: ${shown(a)}`, null]);
    art(h, a).focus();
    const same = corner(h, a);
    await click(h, art(h, a));
    expect(document.activeElement).toBe(art(h, a));
    expect(corner(h, a)).toBe(same); // so focus on it stays
    expect(count(h, a)).toBe('×1');
    expect(corner(h, a).getAttribute('aria-label')).toBe(`${shown(a)}, 1 in Main Deck. Change number or see details`);
    expect(art(h, a).getAttribute('aria-label')).toBe(`Add one ${shown(a)}, 1 in deck, not owned, 1 missing`);
    expect(polite(h)).toBe(`Main Deck, 1 of ${R.mainDeckSize}. 1 missing.`);
    for (let i = 1; i < R.copyLimit!; i++) await click(h, art(h, a));
    expect([art(h, a).getAttribute('aria-disabled'), reason(art(h, a))]).toEqual(['true', '3 copies is the limit.']);
    await click(h, art(h, a));
    expect(snack()).toBe('3 copies is the limit.');
    expect([count(h, a), text(corner(h, a).querySelector('small'))]).toEqual(['×3Max', 'Max']); // a gap apart on screen
    expect([text(inPanel(h, '.plus')), reason(inPanel(h, '.plus'))]).toEqual(['Max', '3 copies is the limit.']);
    // The same limit on + in the deck list.
    await click(h, row(h, 'main', a));
    expect([text(rowPanel(h, '.plus')), rowPanel(h, '.plus').getAttribute('aria-disabled'), reason(rowPanel(h, '.plus'))]).toEqual(['Max', 'true', '3 copies is the limit.']);
    await click(h, rowPanel(h, '.plus'));
    expect(text(row(h, 'main', a)!.querySelector('.qty'))).toBe('×3');
  });

  it('DECK-169 AC 86 the panel opens by itself on the first copy, stays on other cards and at 0, and only once', async () => {
    const [a, b] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 3 } });
    await click(h, mine(h));
    await click(h, art(h, a));
    expect(panel(h)!.previousElementSibling).toBe(tile(h, a)); // next in Tab order
    expect([corner(h, a).getAttribute('aria-expanded'), corner(h, a).getAttribute('aria-controls')]).toEqual(['true', 'guide-panel']);
    expect(inPanel(h, 'app-guide-panel, [role="group"]').getAttribute('aria-label')).toBe(shown(a));
    expect([text(inPanel(h, '.name')), text(inPanel(h, '.own')), text(inPanel(h, '.qty'))]).toEqual([shown(a), 'Own 3', '1']);
    expect([...panel(h)!.querySelectorAll('button')].map((x) => x.getAttribute('aria-label') ?? text(x))).toEqual([`Remove one ${shown(a)}`, `Add one ${shown(a)}`, 'Card details']);
    await click(h, art(h, a));
    expect(text(inPanel(h, '.qty'))).toBe('2');
    await click(h, art(h, b));
    expect([panel(h)!.previousElementSibling, count(h, b)]).toEqual([tile(h, a), '×1']);
    await click(h, inPanel(h, '.minus'));
    await click(h, inPanel(h, '.minus'));
    expect([text(inPanel(h, '.qty')), inPanel(h, '.minus').getAttribute('aria-disabled'), corner(h, a).getAttribute('aria-label')]).toEqual(['0', 'true', `Card details: ${shown(a)}`]);
    await click(h, inPanel(h, '.minus'));
    await click(h, inPanel(h, '.plus'));
    expect(count(h, a)).toBe('×1');
    await click(h, step(h, 'sideboard'));
    expect(panel(h)).toBeNull();
    await click(h, art(h, a));
    expect([count(h, a), panel(h)]).toEqual(['×1', null]);
  });

  it('DECK-169 (e), (g) AC 86 closes by its tag, Escape, an empty place, another tag and when its card leaves the list', async () => {
    const [a, b] = PLAIN;
    const deck = saved((d) => ({ ...d, main: [a, b].map((k) => ({ cardKey: k, name: card(k).name, qty: 1 })) }));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck], owned: { [a]: 1, [b]: 1 } });
    expect(panel(h)).toBeNull();
    await click(h, corner(h, a));
    expect([panel(h) !== null, document.activeElement]).toEqual([true, corner(h, a)]);
    await click(h, corner(h, a));
    expect([panel(h), document.activeElement]).toEqual([null, corner(h, a)]);
    await click(h, corner(h, a));
    inPanel(h, '.plus').focus();
    expect((await key(h, 'Escape')).defaultPrevented).toBe(true);
    expect([panel(h), document.activeElement]).toEqual([null, corner(h, a)]);
    await click(h, corner(h, a));
    await click(h, corner(h, b));
    expect([qa(h, '.panel-row').length, panel(h)!.previousElementSibling]).toEqual([1, tile(h, b)]);
    await click(h, inPanel(h, '.name'));
    expect(panel(h)).not.toBeNull();
    await click(h, q(h, '.end'));
    expect(panel(h)).toBeNull();
    await click(h, corner(h, a));
    // Card details above the panel take the first Escape.
    await click(h, inPanel(h, '.details'));
    await key(h, 'Escape', document.body);
    expect(panel(h)).not.toBeNull();
    bar(h).text.set(shown(b));
    await settle(h);
    expect(panel(h)).toBeNull();
  });

  it('DECK-159 AC 75 a full Main Deck reads "Full" in the tools row and in Card details, and "Move to" lists only moves that fit', async () => {
    const deck = saved((d) => fill(champion(d), 'main'));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck] });
    expect(heading(h)).toBe(`Main Deck, ${R.mainDeckSize} of ${R.mainDeckSize}, Full`);
    const free = tiles(h).find((k) => !deck.main.some((e) => e.cardKey === k) && PLAIN.includes(k))!;
    expect([art(h, free).getAttribute('aria-disabled'), reason(art(h, free))]).toEqual(['true', 'Main Deck is full. Remove a card to add another.']);
    await click(h, art(h, free));
    expect([snack(), panel(h)]).toEqual(['Main Deck is full. Remove a card to add another.', null]);
    await click(h, corner(h, free));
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
    await click(h, row(h, 'sideboard', free));
    await click(h, rowPanel(h, '.more'));
    expect(menuItems().map(text)).toEqual(['Remove from deck']);
  });

  it('DECK-154 DECK-158 (b) DECK-159 AC 75 battlefields: a press adds, a second takes out, a fourth is refused; always (i), never a panel', async () => {
    const h = await setup(`${EDIT}?step=battlefields`, { decks: [saved((d) => d)] });
    const [first] = FIELDS;
    expect(art(h, first).getAttribute('aria-label')).toBe(`Add ${shown(first)}`);
    for (const k of FIELDS.slice(0, R.battlefieldCount)) await click(h, art(h, k));
    expect([art(h, first).getAttribute('aria-label'), art(h, first).getAttribute('aria-pressed'), text(tile(h, first).querySelector('.tag'))]).toEqual([`Remove ${shown(first)}`, null, 'In deck']);
    expect([corner(h, first).getAttribute('aria-label'), panel(h)]).toEqual([`Card details: ${shown(first)}`, null]);
    expect(step(h, 'battlefields').getAttribute('aria-label')).toBe('Step 4, Battlefields, complete');
    expect(heading(h)).toBe('Battlefields, 3 of 3, Full');
    const fourth = FIELDS[R.battlefieldCount];
    expect(art(h, fourth).getAttribute('aria-disabled')).toBe('true');
    await click(h, art(h, fourth));
    expect(snack()).toBe('You have 3 battlefields. Remove one to add another.');
    await click(h, art(h, first));
    expect([row(h, 'battlefields', first), art(h, fourth).getAttribute('aria-disabled')]).toEqual([null, null]);
  });

  it('DECK-154 DECK-155 (a) DECK-158 (c) DECK-170 (d) Sideboard: "Optional", Next always filled, its count is its own and "in deck" the whole deck’s', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=sideboard`, { decks: [saved((d) => guideAdd(G, d, card(a), 'main')!)], owned: { [a]: 3 } });
    expect(heading(h)).toBe(`Sideboard, 0 of ${R.sideboardMax}, Optional`);
    expect(outlined(h)).toBe(false);
    expect([count(h, a), facts(h, a)]).toEqual(['', ['1 in Main Deck', 'Own 3']]);
    expect(art(h, a).getAttribute('aria-label')).toBe(`Add ${shown(a)} to Sideboard, 1 in deck, own 3`);
    // The deck isn't finished yet, so nothing is ticked off.
    expect([step(h, 'sideboard').getAttribute('aria-label'), step(h, 'sideboard').querySelector('.number') !== null]).toEqual(['Step 5, Sideboard, optional', true]);
    await click(h, art(h, a));
    expect(count(h, a)).toBe('×1');
    expect(art(h, a).getAttribute('aria-label')).toBe(`Add one ${shown(a)}, 2 in deck, own 3`);
    expect(step(h, 'sideboard').getAttribute('aria-label')).toBe(`Step 5, Sideboard, 1 of ${R.sideboardMax}`);
    expect(text(q(h, 'app-guide-deck-list h3[data-zone="sideboard"]'))).toBe(`Sideboard 1 of ${R.sideboardMax}`);
  });

  it('DECK-160 SEARCH-074 AC 76 AC 28 starts on My cards with Show all cards last; the choice holds for the next steps; no Owned or Ban status filter', async () => {
    const [a, b] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 1, [b]: 2, [FIELDS[0]]: 1 } });
    expect(mineOn(h)).toBe(true);
    expect(tiles(h).sort()).toEqual([a, b].sort());
    expect(groupIds(h)).toEqual(expect.arrayContaining(['domain', 'cat', 'set']));
    expect(groupIds(h)).not.toContain('owned');
    expect(groupIds(h)).not.toContain('ban');
    expect(bar(h).groups().every((g) => g.options.length > 1)).toBe(true);
    await click(h, qa(h, '.end button').find((x) => text(x) === 'Show all cards'));
    expect(mineOn(h)).toBe(false);
    expect(tiles(h).length).toBeGreaterThan(2);
    expect(document.activeElement).toBe(mine(h)); // the pressed button is gone
    await click(h, step(h, 'battlefields'));
    expect(mineOn(h)).toBe(false);
    expect(groupIds(h)).toEqual(['set']);
    await click(h, step(h, 'legend'));
    expect(groupIds(h)).toEqual(['domain', 'set']);
    await click(h, step(h, 'battlefields'));
    await click(h, mine(h));
    expect(tiles(h)).toEqual([FIELDS[0]]);
  });

  it('SEARCH-074 (g) AC 28 / H-1832 Legend and Battlefields show "Include rules text" without More; the Main Deck keeps More', async () => {
    const h = await setup(`${EDIT}?step=legend`, { decks: [saved((d) => d)] });
    const sheet = async (id: string) => {
      await click(h, step(h, id));
      await click(h, q(h, 'button[aria-label="Filter and sort"]'));
      const rules = [...dialog()!.querySelectorAll<HTMLElement>('.opt')].find((o) => text(o) === 'Include rules text') ?? null;
      return { more: dialog()!.querySelector('.more-toggle') !== null, rules };
    };
    const close = async () => {
      dialog()!.querySelector<HTMLElement>('.close-button')!.click();
      await settle(h);
      expect(dialog()).toBeNull();
    };
    const main = await sheet('main');
    expect([main.more, main.rules]).toEqual([true, null]);
    await close();
    const fields = await sheet('battlefields');
    expect([fields.more, fields.rules !== null]).toEqual([false, true]);
    await close();
    const legend = await sheet('legend');
    expect([legend.more, legend.rules?.getAttribute('aria-checked')]).toEqual([false, 'false']);
    legend.rules!.click();
    await settle(h);
    expect(legend.rules!.getAttribute('aria-checked')).toBe('true');
    dialog()!.querySelector<HTMLElement>('.footer .show')!.click();
    await settle(h);
    expect(qa(h, '.chip').map(text)).toEqual(['Rules text']);
  });

  it('SEARCH-074 (e) AC 28 no match on My cards offers Show all cards only when all cards have one', async () => {
    const [a, b] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 1 } });
    bar(h).text.set(shown(b));
    await settle(h);
    expect(qa(h, 'app-empty-state button').map(text)).toEqual(['Clear search', 'Show all cards']);
    bar(h).text.set('zzzz');
    await settle(h);
    expect(qa(h, 'app-empty-state button').map(text)).toEqual(['Clear search']);
  });

  it('SEARCH-074 (f), (g) AC 28 phones: search behind its icon; Filter and sort has the sort, applied by Show', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], width: 'phone' });
    const icon = q(h, '.search-button')!;
    expect([icon.getAttribute('aria-label'), icon.getAttribute('aria-expanded'), q(h, 'app-card-search input')]).toEqual(['Search', 'false', null]);
    await click(h, icon);
    const field = q(h, 'app-card-search input') as HTMLInputElement;
    expect([icon.getAttribute('aria-expanded'), document.activeElement]).toEqual(['true', field]);
    await key(h, 'Escape', field);
    expect([q(h, 'app-card-search input'), document.activeElement]).toEqual([null, icon]);
    await click(h, q(h, 'button[aria-label="Filter and sort"]'));
    expect(text(dialog()!.querySelector('h2'))).toBe('Filter and sort');
    const [name, set] = [...dialog()!.querySelectorAll<HTMLElement>('[aria-labelledby="filters-sheet-sort"] [role="radio"]')];
    expect([name.getAttribute('aria-checked'), set.getAttribute('aria-checked')]).toEqual(['true', 'false']);
    set.click();
    await settle(h);
    expect([name.getAttribute('aria-checked'), set.getAttribute('aria-checked')]).toEqual(['false', 'true']);
    expect(bar(h).sort()).toBe(bar(h).sorts()[0].value); // not before Show
    const show = dialog()!.querySelector<HTMLElement>('.footer .show')!; // not the filter "Showcase"
    expect(text(show)).toMatch(/^Show \d+ cards$/);
    show.click();
    await settle(h);
    expect(dialog()).toBeNull();
    // Applied once the sheet's history entry is gone (H-1825).
    await vi.waitFor(() => expect(bar(h).sort()).toBe(bar(h).sorts()[1].value), 3000);
    await settle(h);
    expect(facts(h, tiles(h)[0])).toEqual(['Not owned']);
  });

  it('DECK-160 (b) AC 76 an account with no cards: every step shows all cards, My cards is off with its own line', async () => {
    const h = await setup('/decks/new');
    const check = (s: string, line: string) => {
      expect(lines(h), s).toEqual([line]);
      expect([mineOn(h), mine(h).getAttribute('aria-disabled'), reason(mine(h))], s).toEqual([false, 'true', line]);
      expect(tiles(h).length, s).toBeGreaterThan(0);
    };
    check('legend', "You don't own any legends yet. Showing all.");
    await click(h, art(h, AHRI));
    for (const [s, line] of [
      ['main', "You don't own any cards for this step yet. Showing all."],
      ['battlefields', "You don't own any battlefields yet. Showing all."],
      ['sideboard', "You don't own any cards for this step yet. Showing all."],
    ]) {
      await click(h, step(h, s));
      check(s, line);
    }
  });

  it('DECK-161 AC 77 DECK-160 (f) the second copy of a card owned once adds "1 missing", also in the names, the panel, the deck row and the polite line; − takes it away', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], owned: { [a]: 1 } });
    expect(lines(h)).toEqual(['1 spot is kept for your Chosen Champion.']);
    expect(facts(h, a)).toEqual(['Own 1']);
    await click(h, art(h, a));
    expect(facts(h, a)).toEqual(['Own 1']);
    await click(h, art(h, a));
    expect(facts(h, a)).toEqual(['1 missing', 'Own 1']); // phones show the first
    expect(art(h, a).getAttribute('aria-label')).toBe(`Add one ${shown(a)}, 2 in deck, own 1, 1 missing`);
    expect(text(inPanel(h, '.own'))).toBe('Own 1, 1 missing');
    expect(row(h, 'main', a)!.getAttribute('aria-label')).toBe(`${shown(a)}, 2 in Main Deck, 1 missing`);
    expect(polite(h)).toBe(`Main Deck, 2 of ${R.mainDeckSize}. 1 missing.`);
    await click(h, inPanel(h, '.minus'));
    expect(facts(h, a)).toEqual(['Own 1']);
    expect(polite(h)).toBe(`Main Deck, 1 of ${R.mainDeckSize}.`);
  });

  it('DECK-172 AC 88 the deck list: a row is one button with one panel under it; at 0 focus goes to the zone; a move and a rune', async () => {
    const [a, b] = PLAIN;
    const deck = saved((d) => ({ ...champion(d), main: [a, b].map((k) => ({ cardKey: k, name: card(k).name, qty: 1 })) }));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck], owned: { [a]: 1, [b]: 1 } });
    expect(qa(h, 'app-guide-deck-list h3').map((x) => x.dataset['zone'])).toEqual(['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard']);
    await click(h, row(h, 'main', a));
    expect([row(h, 'main', a)!.getAttribute('aria-expanded'), row(h, 'main', a)!.nextElementSibling!.localName]).toEqual(['true', 'app-guide-panel']);
    await click(h, row(h, 'main', b));
    expect([row(h, 'main', a)!.getAttribute('aria-expanded'), qa(h, 'app-guide-deck-list app-guide-panel').length]).toEqual(['false', 1]);
    await menu(h, 'Move to Sideboard', rowPanel(h, '.more'));
    expect([row(h, 'main', b), row(h, 'sideboard', b) !== null, document.activeElement]).toEqual([null, true, q(h, 'h3[data-zone="main"]')]);
    await click(h, row(h, 'main', a));
    await click(h, rowPanel(h, '.minus'));
    expect([row(h, 'main', a), document.activeElement]).toEqual([null, q(h, 'h3[data-zone="main"]')]);
    // DECK-162 (e): − gives the rune to the other; no ⋮.
    await click(h, row(h, 'runes', 'mind rune'));
    expect(q(h, 'app-guide-deck-list .more')).toBeNull();
    await click(h, rowPanel(h, '.minus'));
    expect(['calm rune', 'mind rune'].map((k) => text(row(h, 'runes', k)!.querySelector('.qty')))).toEqual(['×7', '×5']);
    expect(polite(h)).toBe('Runes, 7 Calm, 5 Mind.');
    await key(h, 'Escape', row(h, 'runes', 'mind rune')!);
    expect([q(h, 'app-guide-deck-list app-guide-panel'), document.activeElement]).toEqual([null, row(h, 'runes', 'mind rune')]);
    // The champion: Card details and ⋮, no − or +.
    await click(h, row(h, 'champion', ALLURING));
    expect([q(h, 'app-guide-deck-list .plus'), rowPanel(h, '.more') !== null]).toEqual([null, true]);
  });

  it('DECK-164 DECK-162 AC 77 AC 78 AC 80 AC 89 Review: "Legal in Standard", pictures with counts, linked runes, missing copies; Save writes a manual deck', async () => {
    // One battlefield short, so the deck opens in the guide.
    const deck = saved((d) => fill(finished(d), 'battlefields'));
    const last = deck.battlefields[deck.battlefields.length - 1].cardKey;
    const h = await setup(EDIT, { decks: [{ ...deck, battlefields: deck.battlefields.slice(0, -1) }] });
    expect(current(h)).toEqual(['battlefields']);
    await click(h, art(h, last));
    // An empty Sideboard is never something missing: "Next" after Battlefields, then done.
    const side = () => [step(h, 'sideboard').getAttribute('aria-label'), step(h, 'sideboard').className.match(/tag--(\w+)/)![1]];
    expect([deck.sideboard, side()]).toEqual([[], ['Step 5, Sideboard, optional', 'next']]);
    // DECK-152 (e): finishing it doesn't leave the guide. Review opens straight from Battlefields.
    await click(h, step(h, 'review'));
    expect(text(q(h, '.verdict'))).toBe('Legal in Standard');
    expect(q(h, '.problems')).toBeNull();
    expect(side()).toEqual(['Step 5, Sideboard, optional', 'done']);
    expect(text(q(h, 'app-guide-deck-list h3[data-zone="sideboard"]'))).toBe('Sideboard Optional');
    expect(q(h, '#guide-deck-name')).toBeNull(); // a saved deck is renamed on Deck detail
    expect([text(q(h, '#guide-heading')), forward(h)]).toEqual(['Review', null]);
    const total = 1 + R.mainDeckSize + R.battlefieldCount + R.runeDeckSize;
    expect(text(q(h, '.missing'))).toBe(`${total} copies missing`);
    const part = (id: string) => q(h, `[data-part="${id}"]`)!;
    expect(['main', 'battlefields', 'sideboard', 'runes'].map((id) => text(part(id).querySelector('h3')))).toEqual(['Main Deck 40 of 40', 'Battlefields 3 of 3', 'Sideboard Optional', 'Runes 12 of 12']);
    expect([part('main').querySelectorAll('li').length, part('battlefields').querySelectorAll('li').length]).toEqual([deck.main.length, R.battlefieldCount]);
    expect([part('main').querySelector('app-count-badge') !== null, part('battlefields').querySelector('app-count-badge'), part('main').querySelector('button')]).toEqual([true, null, null]);
    const rune = (k: string) => q(h, `[data-rune="${k}"]`)!;
    const add = rune('calm rune').querySelector<HTMLElement>('button')!;
    expect([add.getAttribute('aria-label'), rune('calm rune').querySelectorAll('button').length]).toEqual(['Add one Calm Rune, remove one Mind Rune', 1]);
    await click(h, add);
    expect(['calm rune', 'mind rune'].map((k) => text(rune(k).querySelector('b')))).toEqual(['7', '5']);
    expect(polite(h)).toBe('Runes, 7 Calm, 5 Mind.');
    // DECK-171 (b): Save is here, so not in the menu.
    await click(h, q(h, 'button.deck-options'));
    expect(menuItems().map(text)).toEqual(['Full editor', 'Discard']);
    await key(h, 'Escape', menuItems()[0]);
    await click(h, q(h, 'app-guide-review .save'));
    await settle(h);
    expect(url()).toBe(`/decks/${ID}`);
    expect(snack()).toBe('Deck saved.');
    const now = (await stores.raw.decks.get(ID))!;
    expect(now.runes.map((e) => e.qty).sort()).toEqual([5, 7]);
    expect(now.sourceFormat).toBe('manual');
  });

  it('DECK-164 DECK-165 AC 81 AC 89 a new deck: the typed name, nothing missing hides Missing, problems show only on Review, an unfinished deck saves with no question', async () => {
    const h = await setup('/decks/new', { owned: { [AHRI]: 1, 'calm rune': 6, 'mind rune': 6 } });
    await click(h, art(h, AHRI));
    await click(h, step(h, 'review'));
    expect(q(h, '.verdict')!.textContent).toContain('Not legal in Standard');
    expect(qa(h, '.problems li').length).toBeGreaterThan(0);
    // The problems are read before Save.
    expect(q(h, '.problems')!.compareDocumentPosition(q(h, '.save')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
    const save = q(h, 'app-guide-review .save')!;
    expect([save.getAttribute('aria-busy'), save.getAttribute('aria-disabled')]).toEqual([null, null]);
    save.click();
    h.fixture.detectChanges(); // before the write is done
    expect([save.getAttribute('aria-busy'), save.getAttribute('aria-disabled')]).toEqual(['true', 'true']);
    await settle(h);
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
    await click(h, art(h, BODY_ORDER));
    expect(text(dialog()!.querySelector('h2'))).toBe(`Change Legend to ${shown(BODY_ORDER)}?`);
    expect(text(dialog()!.querySelector('.confirm-body'))).toBe(`${n} cards don't fit and will be removed.`);
    dialogButton('Cancel').click();
    await settle(h);
    expect(row(h, 'legend', AHRI)).not.toBeNull();
    expect(qa(h, '[data-row^="main|"]')).toHaveLength(deck.main.length);
    bar(h).text.set(shown(BODY_ORDER));
    await settle(h);
    expect(tiles(h)).toEqual([BODY_ORDER]);
    await click(h, art(h, BODY_ORDER));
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
    await click(h, art(h, BODY_ORDER));
    expect(dialog()).toBeNull();
    expect(snack()).toBe('Choose a new Chosen Champion.');
    expect(polite(h)).toBe(`${shown(BODY_ORDER)} is now the Legend.`); // DECK-168 (g): Next only with the first one
    expect(qa(h, '[data-row^="champion|"]')).toEqual([]);
  });

  it('DECK-155 (b) SYNC-087 / H-2110 "Choose a Legend first." closes as soon as a Legend is chosen', async () => {
    const h = await setup('/decks/new');
    await click(h, step(h, 'main'));
    expect(snack()).toBe('Choose a Legend first.');
    await click(h, art(h, AHRI));
    expect([snack(), current(h)]).toEqual([null, ['legend']]);
  });

  it('DECK-159 SYNC-087 / H-2110 the limit notice closes when a copy is taken out, on a step change and in the full editor; a newer notice stays', async () => {
    const [a] = PLAIN;
    const deck = saved((d) => ({ ...champion(d), main: [{ cardKey: a, name: card(a).name, qty: R.copyLimit! }] }));
    const h = await setup(`${EDIT}?step=main`, { decks: [deck], owned: { [a]: 3 } });
    const refuse = async () => {
      await click(h, art(h, a));
      expect(snack()).toBe('3 copies is the limit.');
    };
    await refuse();
    await click(h, corner(h, a));
    expect(snack()).toBe('3 copies is the limit.'); // its reason still holds
    await click(h, inPanel(h, '.minus'));
    expect(snack()).toBeNull();
    await click(h, inPanel(h, '.plus'));
    await refuse();
    await click(h, step(h, 'sideboard'));
    expect(snack()).toBeNull();
    await click(h, step(h, 'main'));
    await refuse();
    await menu(h, 'Full editor');
    expect([q(h, 'app-guide'), snack()]).toEqual([null, null]);
    await click(h, q(h, 'button.switch-editor'));
    await refuse();
    TestBed.inject(MatSnackBar).open('Card removed.', 'Undo');
    await settle(h);
    await click(h, step(h, 'sideboard'));
    expect([current(h), snack()]).toEqual([['sideboard'], 'Card removed.']);
  });

  it('DECK-163 SYNC-087 / H-2110 "Choose a new Chosen Champion." does not follow to the next step or into the full editor', async () => {
    for (const leave of [(h: H) => next(h), (h: H) => menu(h, 'Full editor')]) {
      const h = await setup(`${EDIT}?step=legend`, { decks: [saved(champion)] });
      await click(h, art(h, BODY_ORDER));
      expect(snack()).toBe('Choose a new Chosen Champion.');
      await leave(h);
      expect(snack()).toBeNull();
    }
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
    await click(h, art(h, FIELDS[0]));
    const button = () => q(h, 'button.switch-editor');
    await menu(h, 'Full editor');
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
    expect(document.activeElement).toBe(q(h, 'button.deck-options'));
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
    for (const k of [a, b]) corner(h, k).click();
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
    await click(h, art(h, BODY_ORDER));
    const n = asked();
    dialogButton('Cancel').click();
    await settle(h);
    await click(h, row(h, 'main', gone.cardKey));
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    art(h, BODY_ORDER).click();
    await tick(h);
    expect(dialog()).toBeNull();
    rowPanel(h, '.minus').click();
    await tick(h);
    finish();
    await tick(h);
    expect(asked()).toBe(n - 1);
  });

  it('DECK-165 (b) two leaves while a step change still runs ask once', async () => {
    const h = await setup('/decks/new');
    await click(h, art(h, AHRI));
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
    await click(h, row(h, 'main', k));
    rowPanel(h, '.minus').click();
    await tick(h);
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    void TestBed.inject(Router).navigateByUrl('/decks');
    await tick(h);
    rowPanel(h, '.plus').click();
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
    await click(h, row(h, 'main', deck.main[0].cardKey));
    rowPanel(h, '.minus').click();
    await tick(h);
    await stores.raw.decks.put({ ...deck, updatedAt: '2026-12-21T10:00:00.000Z' }); // changed in another tab
    await click(h, q(h, 'button.deck-options'));
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((done) => (finish = done)));
    menuItems().find((b) => text(b) === 'Save')!.click();
    await tick(h);
    expect(dialog()).toBeNull();
    h.fixture.destroy();
    finish();
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
    expect(dialog()).toBeNull();
  });

  it('DECK-165 AC 81 a step change never asks; Discard asks, goes to Decks and leaves nothing in session storage', async () => {
    const h = await setup('/decks/new');
    await click(h, art(h, AHRI));
    for (const s of ['champion', 'main', 'legend']) await click(h, step(h, s));
    expect(dialog()).toBeNull();
    expect(kept()).not.toBeNull();
    await click(h, q(h, 'button.deck-options'));
    menuItems().find((b) => text(b) === 'Discard')!.click();
    await tick(h);
    expect(text(dialog()!.querySelector('h2'))).toBe('Discard changes?');
    dialogButton('Keep editing').click();
    await tick(h);
    await settle(h);
    expect([kept() !== null, q(h, 'app-guide') !== null]).toEqual([true, true]);
    await click(h, q(h, 'button.deck-options'));
    menuItems().find((b) => text(b) === 'Discard')!.click();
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
    await menu(h, 'Full editor');
    await click(h, q(h, 'button.switch-editor'));
    await click(h, step(h, 'main'));
    expect(bar(h).text()).toBe(shown(PLAIN[0]));
  });

  it('DECK-166 AC 82 a reload brings the cards, the typed name and the step back with "Earlier deck kept."; the line goes with the first change', async () => {
    let h = await setup('/decks/new');
    await click(h, art(h, AHRI));
    await click(h, step(h, 'main'));
    await click(h, art(h, PLAIN[0]));
    await menu(h, 'Rename deck');
    const field = q(h, '#deck-name-field') as HTMLInputElement;
    field.value = 'Storm';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(h);
    expect(kept()).toContain('Storm');
    h = await setup(url()); // a new app with the same session storage
    expect([text(q(h, 'h1')), q(h, 'h1')!.title, current(h)]).toEqual(['Storm', 'Storm', ['main']]);
    expect(row(h, 'main', PLAIN[0])).not.toBeNull();
    expect(text(q(h, 'app-guide .line'))).toBe('Earlier deck kept. Start over');
    await click(h, art(h, PLAIN[1]));
    expect(lines(h).join()).not.toContain('Earlier deck kept.');
  });

  it('DECK-166 (b) AC 82 with no step in the address a kept draft opens at its first unfinished step; the line goes with the first step; Start over asks, then an empty deck at Legend', async () => {
    let h = await setup('/decks/new');
    await click(h, art(h, AHRI));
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

  it('DECK-166 (b) Back on the Start over question closes only the question; after "Discard changes" the address changes once its history entry is gone', async () => {
    // An earlier test may end with its dialog open, whose marker then stays in jsdom's current entry: this one starts on a clean one.
    history.pushState(null, '', location.href);
    let h = await setup('/decks/new');
    await click(h, art(h, AHRI));
    h = await setup('/decks/new?step=main', { appDialog: true });
    const startOver = () => click(h, qa(h, 'app-guide .line button').find((b) => text(b) === 'Start over'));
    const before = kept();
    await startOver();
    expect(dialog()).not.toBeNull();
    history.back();
    await vi.waitFor(async () => {
      await settle(h, 1);
      expect(dialog()).toBeNull();
    });
    await settle(h);
    expect([url(), current(h), kept()]).toEqual(['/decks/new?step=main', ['main'], before]);

    await startOver();
    const router = TestBed.inject(Router);
    const navigate = router.navigate.bind(router);
    const entries: unknown[] = [];
    vi.spyOn(router, 'navigate').mockImplementation((...args) => {
      entries.push((history.state as Record<string, unknown> | null)?.['riftDialog']);
      return navigate(...args);
    });
    dialogButton('Discard changes').click();
    await vi.waitFor(async () => {
      await settle(h, 1);
      expect(url()).toBe('/decks/new?step=legend');
    });
    expect(entries).toEqual([undefined]);
    await settle(h);
    expect([text(q(h, 'h1')), current(h), kept()]).toEqual(['New deck', ['legend'], null]);
  });

  it('DECK-166 (a), (e), (f) the full editor keeps a new deck too; a saved deck’s changes are not kept', async () => {
    let h = await setup('/decks/new?editor=full');
    await click(h, tile(h, PLAIN[0]).querySelector<HTMLElement>('button.add'));
    h = await setup('/decks/new?editor=full');
    expect(row(h, 'main', PLAIN[0])).not.toBeNull();
    expect(text(q(h, '.kept'))).toBe('Earlier deck kept. Start over');
    sessionStorage.clear();
    h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)] });
    await click(h, art(h, PLAIN[0]));
    expect(kept()).toBeNull();
  });

  it('DECK-166 (c) AC 82 SYNC-091 a new deck still on screen after another tab switched account or signed out is kept for nobody', async () => {
    const h = await setup('/decks/new');
    await click(h, art(h, AHRI));
    const log = TestBed.inject(AppStores).account.log;
    for (const uid of ['u2', null]) {
      sessionStorage.clear(); // what the app-wide guard does (kept-draft-guard)
      await log.save({ ...emptySyncLog(), uid, sessionExpected: uid !== null });
      await click(h, step(h, 'main'));
      await click(h, art(h, PLAIN[uid ? 0 : 1]));
      expect(row(h, 'main', PLAIN[uid ? 0 : 1])).not.toBeNull();
      expect(Object.keys(sessionStorage)).toEqual([]);
    }
  });

  it('DECK-153 (d) DECK-164 AC 81 / H-1833 a kept draft with a card banned since then opens in the full editor, where its problem links to the card', async () => {
    const [k] = PLAIN;
    sessionStorage.setItem(KEY, serializeKeptDraft(saved((d) => guideAdd(G, d, card(k), 'main')!), null));
    const bans = structuredClone(DATA.bans);
    const list = bans.lists.find((l) => l.format === 'standard')!;
    list.waves.push({ ...structuredClone(list.waves[0]), id: 'later', announced: '2026-12-01', effective: '2026-12-02', datesArePlaceholder: false, remove: [], add: [{ ...list.waves[0].add[0], name: card(k).name }] });
    const h = await setup('/decks/new', { legality: () => ({ ...DATA, bans }) });
    expect([url(), q(h, 'app-guide')]).toEqual(['/decks/new?editor=full', null]);
    await click(h, q(h, '[aria-controls="editor-problems"]')); // the list starts closed
    expect(qa(h, '.problem-link').some((b) => text(b).includes(shown(k)) || text(b).includes(card(k).name))).toBe(true);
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
    expect(forward(h)).toBeNull(); // DECK-173 (b)
    on = true;
    await click(h, qa(h, '.banner button')[0]);
    expect([q(h, '.banner'), current(h), text(forward(h))]).toEqual([null, ['champion'], 'Next: Main Deck']);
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
    await click(h, art(h, AHRI));
    const before = kept();
    let on = false;
    h = await setup('/decks/new?step=legend', { catalog: () => on });
    expect(text(q(h, '.banner p'))).toBe('Card data not loaded.');
    expect(forward(h)).toBeNull(); // DECK-173 (b)
    expect(qa(h, '.banner button').map(text)).toEqual(['Try again']);
    expect(kept()).toBe(before);
    on = true;
    await click(h, qa(h, '.banner button')[0]);
    expect([q(h, '.banner'), text(q(h, 'h1'))]).toEqual([null, 'Ahri, Nine-Tailed Fox']);
  });

  it('DECK-167 AC 83 an unreadable collection: all cards, no switch, no ownership text, no missing', async () => {
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => d)], unreadable: true });
    expect(q(h, 'button.mine')).toBeNull();
    expect(tiles(h).length).toBeGreaterThan(2);
    await click(h, art(h, PLAIN[0]));
    expect(facts(h, PLAIN[0])).toEqual([]);
    expect(art(h, PLAIN[0]).getAttribute('aria-label')).toBe(`Add one ${shown(PLAIN[0])}, 1 in deck`);
    expect(panel(h)!.querySelector('.own')).toBeNull();
    expect(text(q(h, 'app-guide'))).not.toContain('Not owned');
    await click(h, step(h, 'review'));
    expect(q(h, '.missing')).toBeNull();
  });

  it('DECK-155 (g) DECK-159 DECK-172 AC 88 on a phone the deck opens from the name line with all six zones; its + stops at the same limit; Escape closes its panel first', async () => {
    const [a] = PLAIN;
    const h = await setup(`${EDIT}?step=main`, { decks: [saved((d) => ({ ...d, main: [{ cardKey: a, name: card(a).name, qty: 3 }] }))], width: 'phone' });
    expect(q(h, 'aside')).toBeNull();
    const deck = q(h, 'button.open-deck')!;
    expect([text(deck), deck.getAttribute('aria-label')]).toEqual([`Deck ${1 + 3 + R.runeDeckSize}`, `Deck, ${1 + 3 + R.runeDeckSize} cards`]);
    await click(h, deck);
    expect(Array.from(dialog()!.querySelectorAll('.zone')).map((z) => z.getAttribute('aria-label'))).toEqual(['Legend', 'Chosen Champion', 'Main Deck', 'Battlefields', 'Runes', 'Sideboard']);
    const line = dialog()!.querySelector<HTMLElement>(`[data-row="main|${a}"]`)!;
    await click(h, line);
    const add = dialog()!.querySelector<HTMLElement>('app-guide-panel .plus')!;
    expect([add.getAttribute('aria-disabled'), reason(add)]).toEqual(['true', '3 copies is the limit.']);
    await key(h, 'Escape', add);
    expect([dialog()!.querySelector('app-guide-panel'), document.activeElement]).toEqual([null, line]);
    await key(h, 'Escape', line);
    expect(dialog()).toBeNull();
  });

  it('DECK-171 AC 87 Deck options: its entries by deck and step; Rename keeps with Enter, cancels with Escape, focus back on ⋮; Start over asks', async () => {
    const h = await setup('/decks/new');
    const entries = async () => {
      await click(h, q(h, 'button.deck-options'));
      const all = menuItems().map(text);
      await key(h, 'Escape', menuItems()[0]);
      return all;
    };
    expect(await entries()).toEqual(['Rename deck', 'Full editor', 'Discard']);
    await click(h, art(h, AHRI));
    expect(await entries()).toEqual(['Rename deck', 'Full editor', 'Save', 'Start over', 'Discard']);
    for (const [name, end, now] of [
      ['Fox fire', 'Enter', 'Fox fire'],
      ['Other', 'Escape', 'Fox fire'],
    ]) {
      await menu(h, 'Rename deck');
      const field = q(h, '#deck-name-field') as HTMLInputElement;
      expect(document.activeElement).toBe(field);
      field.value = name;
      await key(h, end, field);
      expect([text(q(h, 'h1')), document.activeElement]).toEqual([now, q(h, 'button.deck-options')]);
    }
    await click(h, step(h, 'review'));
    expect(await entries()).toEqual(['Rename deck', 'Full editor', 'Start over', 'Discard']);
    await menu(h, 'Start over');
    dialogButton('Discard changes').click();
    await settle(h);
    expect([text(q(h, 'h1')), current(h)]).toEqual(['New deck', ['legend']]);
    const old = await setup(EDIT, { decks: [saved(champion)] });
    await click(old, q(old, 'button.deck-options'));
    expect(menuItems().map(text)).toEqual(['Full editor', 'Save', 'Discard']);
  });
});
