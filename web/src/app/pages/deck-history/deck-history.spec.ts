/**
 * Version history `/decks/:id/history` end to end over real tracked stores (H-712): SPEC-006 DECK-131…144 (ACs 53, 54,
 * 57, 58) and SPEC-005 OWN-127, OWN-128 (AC 53); Brief H-706 Part C.
 */
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { lock, makeCatalog, makeDeck } from '../../core/decks/engine-fixtures';
import type { NameLock, UserDeck } from '../../core/decks';
import { NEW_DECK_ID } from '../../core/import/deck-import';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { savedRecord } from '../../shared/deck-editor/editor-draft';
import { initialHistory, keptVersions, versionZones } from '../../shared/deck-history/deck-history';
import { DEVICE_STORAGE, RAW_DECK_RECORD } from '../deck-detail/deck-detail';

type Width = 'desktop' | 'tablet' | 'phone';

const CATALOG = makeCatalog(['Lightning Rush', 'Gust', 'Ion Arc', 'Storm Bolt', 'Calm Rune']);
const ID = '0b7c0000-0000-4000-8000-0000000000e1';
const NEW_ID = '0b7c0000-0000-4000-8000-0000000000f1';

const setMain = (d: UserDeck, name: string, qty: number) => {
  const k = name.toLowerCase();
  const i = d.main.findIndex((e) => e.cardKey === k);
  if (qty === 0) d.main = d.main.filter((e) => e.cardKey !== k);
  else if (i >= 0) d.main[i] = { ...d.main[i], qty };
  else d.main.push({ cardKey: k, name, qty });
};

/**
 * "Storm test" at version 4 (SPEC-006 AC 57): v1 imported (Lightning Rush 3), v2 adds Gust 1, v3 Lightning Rush 2,
 * v4 removes Gust, adds Ion Arc 2, Storm Bolt 1 and Calm Rune 4 (4 change lines: "and 1 more").
 */
function stormTest(): UserDeck {
  let d: UserDeck = { ...makeDeck(ID, 'Storm test', { main: [['Lightning Rush', 3]] }), history: initialHistory('imported', '2026-11-20T10:00:00.000Z') };
  const edits: ((x: UserDeck) => void)[] = [
    (x) => setMain(x, 'Gust', 1),
    (x) => setMain(x, 'Lightning Rush', 2),
    (x) => {
      setMain(x, 'Gust', 0);
      setMain(x, 'Ion Arc', 2);
      setMain(x, 'Storm Bolt', 1);
      x.runes.push({ cardKey: 'calm rune', name: 'Calm Rune', qty: 4 });
    },
  ];
  edits.forEach((edit, i) => {
    const draft = structuredClone(d);
    edit(draft);
    d = savedRecord(d, draft, { id: ID, now: `2026-11-2${i + 1}T10:00:00.000Z`, catalogVersion: d.catalogVersion, name: d.name });
  });
  return d;
}

interface Setup {
  decks?: UserDeck[];
  locks?: NameLock[];
  width?: Width;
  raw?: Record<string, string>;
  /** R-06 (H-788): the catalog read waits for this promise (the page stays loading until it settles). */
  hold?: Promise<void>;
}

let backend: MemoryBackend;
let stores: BrowserStores;

function breakpoints(width: Width) {
  const matches = (q: string) => (width === 'desktop' ? q.includes('min-width') : width === 'phone' ? q.includes('max-width') : false);
  return { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches };
}

async function setup(url: string, s: Setup = {}) {
  backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  for (const d of s.decks ?? [stormTest()]) await stores.raw.decks.put(d);
  if (s.locks) await stores.raw.locks.putRaw({ schemaVersion: 2, updatedAt: '', locks: s.locks });
  for (const [k, v] of Object.entries(s.raw ?? {})) backend.set(k, v);
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => {
      if (s.hold) await s.hold;
      return { status: 'ok', catalog: CATALOG };
    },
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }),
    loadBans: async () => null,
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
      { provide: DEVICE_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
      { provide: RAW_DECK_RECORD, useValue: (id: string) => backend.get(`${STORAGE_KEYS.deckPrefix}${id}`) },
      { provide: NEW_DECK_ID, useValue: () => `0b7c0000-0000-4000-8000-0000000000f${++n}` },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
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

const URL_ = `/decks/${ID}/history`;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const q = (h: RouterTestingHarness, sel: string) => root(h).querySelector<HTMLElement>(sel);
const qa = (h: RouterTestingHarness, sel: string) => Array.from(root(h).querySelectorAll<HTMLElement>(sel));
const url = () => TestBed.inject(Router).url;
const snack = () => text(document.querySelector('mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')) || null;
const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
const dialog = () => document.querySelector<HTMLElement>('mat-dialog-container');
const dialogButton = (label: string) => Array.from(dialog()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((b) => text(b) === label);
const rows = (h: RouterTestingHarness) => qa(h, 'li.version');
const rowOf = (h: RouterTestingHarness, n: number) => rows(h).find((r) => text(r.querySelector('h2')) === `Version ${n}`)!;
const button = (el: HTMLElement, label: string) => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === label);
const byLabel = (el: ParentNode, label: string) => el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const panel = (h: RouterTestingHarness) => q(h, 'aside.panel')!;

describe('Version history page (H-712)', () => {
  it('R-06 (H-788): while loading, a skeleton of 3 bordered version rows (2 line bars each) with the 200 ms CSS reveal, aria-busy and "Loading version history…"; then the versions', async () => {
    let release!: () => void;
    const hold = new Promise<void>((r) => (release = r));
    const h = await setup(URL_, { hold });
    const loading = root(h).querySelector('.loading[aria-busy="true"]')!;
    expect(loading).not.toBeNull();
    const skeleton = loading.querySelector('.skeleton-delayed')!;
    expect(skeleton).not.toBeNull();
    expect(text(skeleton.querySelector('.visually-hidden'))).toBe('Loading version history…');
    const rows = skeleton.querySelectorAll('.skeleton-version');
    expect(rows).toHaveLength(3);
    for (const r of Array.from(rows)) expect(r.querySelectorAll('.skeleton-bar.skeleton-block')).toHaveLength(2);
    expect(root(h).querySelector('h1')!.textContent).toBe('Version history');
    release();
    await settle(h);
    expect(root(h).querySelector('.loading')).toBeNull();
    expect(root(h).querySelectorAll('ol.versions > li').length).toBeGreaterThan(0);
  });

  it('R-05 (H-788): the page header: back link with the deck name ("Back to <deck>"), the h1 in the title row; H-1422 E18 no lede', async () => {
    const h = await setup(URL_);
    const header = root(h).querySelector('header.history-header')!;
    const back = header.querySelector<HTMLAnchorElement>(':scope > app-back-link > a.back-link')!;
    expect(back.getAttribute('aria-label')).toBe('Back to Storm test');
    expect(text(back)).toBe('Storm test');
    expect(header.querySelector('.lede')).toBeNull();
    expect(header.querySelector(':scope > .page-title-row > h1')).not.toBeNull();
  });

  it('H-1422 Decks finding 7: each row\'s View button is named "View version N" (visible text View)', async () => {
    const h = await setup(URL_);
    const views = rows(h).map((r) => button(r, 'View')!);
    expect(views.map((b) => b.getAttribute('aria-label'))).toEqual(['View version 4', 'View version 3', 'View version 2', 'View version 1']);
  });

  it('SPEC-005 AC 53 / DECK-131 / OWN-128: versions 4 to 1 newest first, 4 marked Current, each with New deck from this; ≤ 3 lines then "and n more"', async () => {
    const h = await setup(URL_);
    expect(text(q(h, 'h1'))).toBe('Version history');
    expect(rows(h).map((r) => text(r.querySelector('h2')))).toEqual(['Version 4', 'Version 3', 'Version 2', 'Version 1']);
    expect(text(rowOf(h, 4).querySelector('.chip'))).toBe('Current');
    expect(rowOf(h, 3).querySelector('.chip')).toBeNull();
    expect(text(rowOf(h, 1).querySelector('.label'))).toBe('Imported');
    expect(text(rowOf(h, 4).querySelector('.when'))).toMatch(/^Nov 2\d, 2026, /);
    for (const n of [1, 2, 3, 4]) expect(byLabel(rowOf(h, n), `New deck from version ${n}`)).toBeTruthy();
    // version 4: 4 change lines → 3 shown and "and 1 more"
    const v4 = rowOf(h, 4);
    expect(v4.querySelectorAll('.lines li').length).toBe(3);
    const more = v4.querySelector<HTMLButtonElement>('button.more')!;
    expect(text(more)).toBe('and 1 more');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    more.click();
    await settle(h);
    expect(v4.querySelectorAll('.lines li').length).toBe(4);
    expect(text(v4.querySelector('.lines'))).toContain('Added 2 Ion Arc to Main Deck');
    expect(text(rowOf(h, 2).querySelector('.lines'))).toBe('Added 1 Gust to Main Deck');
    // desktop: the current version is open in the panel, with no Restore
    expect(text(panel(h).querySelector('h2'))).toBe('Version 4, Current');
    expect(button(panel(h), 'Restore')).toBeUndefined();
    expect(byLabel(panel(h), 'New deck from version 4')).toBeTruthy();
    expect(document.title).toBe('Version history: Storm test | Rift Builder');
  });

  it('DECK-131 View opens a version in the panel read-only, by zone, without ownership fill', async () => {
    const h = await setup(URL_);
    button(rowOf(h, 2), 'View')!.click();
    await settle(h);
    const p = panel(h);
    expect(text(p.querySelector('h2'))).toBe('Version 2');
    expect(qa(h, 'aside.panel app-version-cards .zone-head').map(text)).toEqual(['Main Deck 4']);
    expect(Array.from(p.querySelectorAll('.row .name')).map(text)).toEqual(['Lightning Rush', 'Gust']);
    expect(Array.from(p.querySelectorAll('.row .qty')).map(text)).toEqual(['3', '1']);
    expect(p.querySelector('app-card-art')).toBeNull();
    expect(button(p, 'Restore')).toBeTruthy();
  });

  it('SPEC-006 AC 53 / DECK-132 DECK-133: restoring version 1 asks (no body, H-1422 E19b), sets the cards, says "Restored." and adds version 5 on top', async () => {
    const before = stormTest();
    const h = await setup(URL_);
    button(rowOf(h, 1), 'View')!.click();
    await settle(h);
    button(panel(h), 'Restore')!.click();
    await settle(h);
    expect(text(dialog()!.querySelector('h2'))).toBe('Restore version 1?');
    expect(text(dialog())).not.toContain("Your deck's cards will match it.");
    expect(Array.from(dialog()!.querySelectorAll('button')).map(text)).toEqual(['Cancel', 'Restore']); // the safe one first
    dialogButton('Restore')!.click();
    await settle(h, 12);
    const stored = (await stores.decks.get(ID))!;
    expect(stored.main).toEqual(versionZones(before, 1)!.main);
    expect(stored.runes).toEqual([]);
    expect(stored.name).toBe('Storm test');
    expect(stored.notes).toBe(before.notes);
    expect(keptVersions(stored)).toEqual([5, 4, 3, 2, 1]);
    expect(snack()).toBe('Restored.'); // H-1422 E20
    expect(text(rowOf(h, 5).querySelector('.label'))).toBe('Restored version 1');
    expect(text(rowOf(h, 5).querySelector('.chip'))).toBe('Current');
    expect(button(rowOf(h, 4), 'View')).toBeTruthy(); // version 4 is still there to view and restore
    expect(versionZones(stored, 4)!.main).toEqual(before.main);
  });

  it('DECK-132 Cancel restores nothing', async () => {
    const h = await setup(URL_);
    button(rowOf(h, 2), 'View')!.click();
    await settle(h);
    button(panel(h), 'Restore')!.click();
    await settle(h);
    dialogButton('Cancel')!.click();
    await settle(h);
    expect(keptVersions((await stores.decks.get(ID))!)).toEqual([4, 3, 2, 1]);
  });

  it('SPEC-006 AC 54 / DECK-135: on a locked deck Restore says "Can\'t restore. This deck is locked." and nothing changes; every version is listed', async () => {
    const deck = stormTest();
    const h = await setup(URL_, { decks: [deck], locks: lock(deck) });
    expect(rows(h).length).toBe(4);
    button(rowOf(h, 2), 'View')!.click();
    await settle(h);
    const restore = button(panel(h), 'Restore')!;
    expect(restore.getAttribute('aria-disabled')).toBeNull(); // stays focusable (Brief Part C)
    restore.click();
    await settle(h);
    expect(dialog()).toBeNull();
    expect(snack()).toBe("Can't restore. This deck is locked.");
    expect(await stores.decks.get(ID)).toEqual(deck);
  });

  it('SYNC-087 / AC 114 / H-1081: the locked-restore notice closes when the user leaves Deck history, and stays through a query change', async () => {
    const deck = stormTest();
    const h = await setup(URL_, { decks: [deck], locks: lock(deck) });
    button(rowOf(h, 2), 'View')!.click();
    await settle(h);
    button(panel(h), 'Restore')!.click();
    await settle(h);
    expect(snack()).toBe("Can't restore. This deck is locked.");
    await h.navigateByUrl(`${URL_}?x=1`);
    await settle(h);
    expect(snack()).toBe("Can't restore. This deck is locked.");
    await h.navigateByUrl('/decks');
    await settle(h, 10);
    expect(snack()).toBeNull();
  });

  it('SPEC-006 AC 57 / SPEC-005 AC 53 / DECK-144: New deck from version 2 needs no confirmation, the page stays, the notice offers Open; the original is unchanged', async () => {
    const before = stormTest();
    const h = await setup(URL_);
    byLabel(rowOf(h, 2), 'New deck from version 2')!.click();
    await settle(h, 10);
    expect(dialog()).toBeNull();
    expect(url()).toBe(URL_);
    expect(snack()).toBe('Deck created.'); // H-1422 E20
    expect(text(snackAction())).toBe('Open');
    const fork = (await stores.decks.get(NEW_ID))!;
    expect(fork.name).toBe('Storm test (from version 2)');
    expect(fork.main.map((e) => [e.name, e.qty])).toEqual([
      ['Lightning Rush', 3],
      ['Gust', 1],
    ]);
    expect(fork.forkedFrom).toEqual({ deckId: ID, version: 2 });
    expect(keptVersions(fork)).toEqual([1]);
    const original = (await stores.decks.get(ID))!;
    expect(original.updatedAt).toBe(before.updatedAt);
    expect(original.history).toEqual(before.history);
    expect(original.main).toEqual(before.main);
    snackAction()!.click();
    await settle(h, 10);
    expect(url()).toBe(`/decks/${NEW_ID}`);
  });

  it('DECK-140 AC 57: from the current version (4) the new deck holds version 4\'s cards', async () => {
    const h = await setup(URL_);
    byLabel(panel(h), 'New deck from version 4')!.click();
    await settle(h, 10);
    const fork = (await stores.decks.get(NEW_ID))!;
    expect(fork.name).toBe('Storm test (from version 4)');
    expect(fork.main).toEqual(stormTest().main);
    expect(fork.runes).toEqual(stormTest().runes);
  });

  it('SPEC-006 AC 58 / SPEC-005 AC 53 / DECK-141: forking a locked deck is enabled, shows no locked notice and leaves the lock as it was', async () => {
    const deck = stormTest();
    const h = await setup(URL_, { decks: [deck], locks: lock(deck) });
    const locksBefore = (await stores.locks.load())!.locks;
    const fork = byLabel(rowOf(h, 3), 'New deck from version 3')!;
    expect(fork.disabled).toBe(false);
    fork.click();
    await settle(h, 10);
    expect(snack()).toBe('Deck created.'); // H-1422 E20
    expect((await stores.locks.load())!.locks).toEqual(locksBefore);
    expect(locksBefore.some((l) => l.deckId === NEW_ID)).toBe(false);
    expect(await stores.decks.get(ID)).toEqual(deck);
    expect((await stores.decks.get(NEW_ID))!.name).toBe('Storm test (from version 3)');
  });

  it('SPEC-006 AC 58 / DECK-139 / DECK-141: a read-only deck shows its history, Restore is aria-disabled with the reason, forking works', async () => {
    const deck = stormTest();
    const raw = { [`${STORAGE_KEYS.deckPrefix}${ID}`]: JSON.stringify({ ...deck, schemaVersion: 2 }) };
    const h = await setup(URL_, { decks: [], raw });
    expect(rows(h).length).toBe(4);
    button(rowOf(h, 1), 'View')!.click();
    await settle(h);
    const restore = button(panel(h), 'Restore')!;
    expect(restore.getAttribute('aria-disabled')).toBe('true');
    expect(text(q(h, '#restore-reason'))).toContain('Saved by a newer version');
    restore.click();
    await settle(h);
    expect(dialog()).toBeNull();
    byLabel(panel(h), 'New deck from version 1')!.click();
    await settle(h, 10);
    expect(snack()).toBe('Deck created.'); // H-1422 E20
    expect((await stores.decks.get(NEW_ID))!.main.map((e) => [e.name, e.qty])).toEqual([['Lightning Rush', 3]]);
    expect(JSON.parse(backend.get(`${STORAGE_KEYS.deckPrefix}${ID}`)!).schemaVersion).toBe(2); // never overwritten
  });

  it('Brief Part C phone: View opens the version in the sheet with Restore and New deck; New deck there forks and the page stays', async () => {
    const h = await setup(URL_, { width: 'phone' });
    expect(q(h, 'aside.panel')).toBeNull();
    button(rowOf(h, 2), 'View')!.click();
    await settle(h);
    const d = dialog()!;
    expect(text(d.querySelector('h2'))).toBe('Version 2');
    expect(dialogButton('Restore')).toBeTruthy();
    expect(Array.from(d.querySelectorAll('.row .name')).map(text)).toEqual(['Lightning Rush', 'Gust']);
    byLabel(d, 'New deck from version 2')!.click();
    await settle(h, 12);
    expect(snack()).toBe('Deck created.'); // H-1422 E20
    expect(url()).toBe(URL_);
    expect((await stores.decks.get(NEW_ID))!.forkedFrom).toEqual({ deckId: ID, version: 2 });
  });

  for (const width of ['desktop', 'phone'] as const)
    it(`DECK-140 / H-2139 (${width}): New deck from this does nothing while the first one is being saved; after a failed save it can be pressed again`, async () => {
      const h = await setup(URL_, { width });
      const saves: { deck: UserDeck; fail: (e: Error) => void }[] = [];
      vi.spyOn(stores.decks, 'create').mockImplementation((deck) => new Promise((_, fail) => saves.push({ deck, fail })));
      const label = 'New deck from version 2';
      if (width === 'phone') {
        button(rowOf(h, 2), 'View')!.click();
        await settle(h);
        const inSheet = byLabel(dialog()!, label)!;
        inSheet.click();
        inSheet.click();
        await settle(h, 12);
        expect(dialog()).toBeNull();
      } else {
        const inList = byLabel(rowOf(h, 2), label)!;
        inList.click();
        inList.click();
        await settle(h);
      }
      const all = () => [...qa(h, 'button.fork')] as HTMLButtonElement[];
      expect(all().map((b) => b.disabled)).toEqual(all().map(() => true));
      for (const b of all()) b.click();
      await settle(h);
      expect(saves).toHaveLength(1);
      saves[0].fail(new Error('full'));
      await settle(h);
      expect(snack()).toBe("Couldn't save. Try again.");
      byLabel(rowOf(h, 2), label)!.click();
      await settle(h);
      expect(saves).toHaveLength(2);
      expect(saves[1].deck.forkedFrom).toEqual({ deckId: ID, version: 2 });
    });

  it('Brief Part C tablet: View → Restore in the dialog asks, then restores', async () => {
    const h = await setup(URL_, { width: 'tablet' });
    button(rowOf(h, 1), 'View')!.click();
    await settle(h);
    const restoreButton = dialogButton('Restore')!;
    expect(restoreButton.disabled).toBe(false);
    restoreButton.click();
    await settle(h);
    await new Promise((r) => setTimeout(r, 300)); // the version dialog's close motion
    await settle(h);
    expect(text(document.querySelector('mat-dialog-container[role="alertdialog"] h2'))).toBe('Restore version 1?');
    dialogButton('Restore')!.click();
    await settle(h, 12);
    expect(snack()).toBe('Restored.'); // H-1422 E20
    expect(keptVersions((await stores.decks.get(ID))!)).toEqual([5, 4, 3, 2, 1]);
  });

  it('DECK-136 a deck saved before version history lists one version, Current; H-1422 DECK-C16 no "Before version history" label', async () => {
    const h = await setup(URL_, { decks: [makeDeck(ID, 'Old deck', { main: [['Gust', 2]] })] });
    expect(rows(h).map((r) => text(r.querySelector('h2')))).toEqual(['Version 1']);
    expect(rowOf(h, 1).querySelector('.label')).toBeNull();
    expect(text(rowOf(h, 1))).not.toContain('Before version history');
  });

  it('OWN-119 (b), H-1422 E8: an unknown deck id shows "Deck not found" with the back link only', async () => {
    const h = await setup(`/decks/0b7c0000-0000-4000-8000-0000000000ee/history`);
    expect(text(q(h, 'h1'))).toBe('Deck not found');
    expect(q(h, 'app-empty-state p')).toBeNull();
    expect(q(h, 'app-empty-state a, app-empty-state button')).toBeNull();
    expect(q(h, 'app-back-link a')!.getAttribute('href')).toBe('/decks');
  });
  it('FRND-045 (d) (H-833): a fork (New deck from version) of a hidden deck starts hidden; a fork of a visible deck stays visible', async () => {
    const h = await setup(URL_);
    await stores.sharing.save({ schemaVersion: 1, updatedAt: '2026-12-05T10:00:00.000Z', hiddenDecks: { [ID]: { h: true, t: Date.now() - 1000 } }, hiddenFolders: {}, hiddenCards: {} });
    byLabel(rowOf(h, 2), 'New deck from version 2')!.click();
    await settle(h, 10);
    expect(await stores.decks.get(NEW_ID)).not.toBeNull();
    expect(Object.keys((await stores.sharing.load())!.hiddenDecks).sort()).toEqual([ID, NEW_ID].sort());
  });

  it('FRND-045 (d) (H-833): a fork of a deck that is not hidden is not hidden', async () => {
    const h = await setup(URL_);
    byLabel(rowOf(h, 2), 'New deck from version 2')!.click();
    await settle(h, 10);
    expect(await stores.decks.get(NEW_ID)).not.toBeNull();
    expect((await stores.sharing.load())?.hiddenDecks ?? {}).toEqual({});
  });
});
