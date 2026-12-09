import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { PreparedOk } from '../../shared/import/collection-commit';
import type { CopyCounts, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, ionDeck, ionFolders, lockedDecks } from '../../shared/deck-detail/copies-fixtures';
import { CollectionImport } from './collection-import';

/**
 * H-724: SPEC-003 IMP-050a / IMP-050b (AC 51) and SPEC-015 COPY-060…064 (ACs 10, 11) through the real import commit
 * and its Undo, on the stores.
 */

let stores: BrowserStores;
let clock: number;

const owned = (byPrinting: Record<string, number>): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: '2026-11-24T00:00:00.000Z',
  catalogVersion: 'test',
  cards: {
    [ION]: { quantity: Object.values(byPrinting).reduce((a, b) => a + b, 0), byPrinting: Object.fromEntries(Object.entries(byPrinting).filter(([k]) => k !== 'u')) },
  },
});

async function setup(opts: {
  collection: StoredCollection;
  placements?: Record<string, CopyCounts>;
  decks?: UserDeck[];
  locked?: string[];
}): Promise<CollectionImport> {
  const backend = new MemoryBackend();
  clock = Date.parse('2026-12-01T12:00:00.000Z');
  stores = createBrowserStores(backend, { now: () => clock, changed: () => undefined, readOnly: () => false });
  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG }) as unknown as CatalogResult;
  const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
    ],
  });
  await stores.raw.collection.save(opts.collection);
  await stores.folders.save(ionFolders(opts.placements ?? {}));
  for (const d of opts.decks ?? []) await stores.decks.create(d);
  if (opts.locked) await stores.locks.save(lockedDecks(...opts.locked));
  return TestBed.inject(CollectionImport);
}

/** The import as the review step hands it over (IMP-047, IMP-048): Ion Arc with these per-printing counts. */
function importOf(byPrinting: Record<string, number>): PreparedOk {
  const quantity = Object.values(byPrinting).reduce((a, b) => a + b, 0);
  return {
    status: 'ok',
    catalog: ION_CATALOG,
    resolved: { cards: { [ION]: { quantity, byPrinting } }, copies: quantity, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
  };
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 4; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const dialog = () => document.querySelector('mat-dialog-container');
const dialogText = () => (dialog()?.textContent ?? '').replace(/\s+/g, ' ');
function button(label: string): HTMLButtonElement {
  const b = Array.from(dialog()!.querySelectorAll<HTMLButtonElement>('button')).find(
    (x) => (x.textContent?.trim() ?? '') === label || x.getAttribute('aria-label') === label,
  );
  if (!b) throw new Error(`no ${label} button`);
  return b;
}
const steppers = () => Array.from(dialog()!.querySelectorAll('.num')).map((n) => Number(n.textContent?.trim()));
const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
const snackText = () => document.querySelector('mat-snack-bar-container')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

const ionCount = async () => (await stores.collection.load())?.cards[ION]?.byPrinting ?? {};
const folderHas = async (id: string) => ((await stores.folders.load()) as StoredFolders).placements[id]?.[ION] ?? {};
const deckHas = async (id: string) => (await stores.decks.get(id))?.copies?.[ION] ?? {};
const lockedIds = async () => ((await stores.locks.load())?.locks ?? []).map((l) => l.deckId);

/** AC 51's data: Ion Arc OGN-012 ×3 = Card Inbox 1, Main binder 1, Jinx Aggro 1 (locked, its need is 1). */
const ac51 = () =>
  setup({
    collection: owned({ 'OGN-012': 3 }),
    placements: { [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } },
    decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 1 } })],
    locked: [JINX],
  });

describe('H-724 import removal: Card Inbox first, then "Where should the rest come from?" (SPEC-003 IMP-050a, IMP-050b; SPEC-015 COPY-060…064)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('SPEC-003 AC 51 / SPEC-015 AC 10 (IMP-050a, IMP-050b, COPY-061, COPY-062): after the confirmation the step shows the line and the prefilled rows; moving the 1 to Jinx Aggro lists it as unlocked; Replace collection writes the collection, placements and unlock together', async () => {
    const importer = await ac51();
    const out = importer.commit(importOf({ 'OGN-012': 1 }), 'replace');
    await flush();
    expect(dialogText()).toContain('Replace your collection?');
    button('Replace').click();
    await flush();
    const text = dialogText();
    expect(text).toContain('Where should the rest come from?');
    expect(text).toContain('Ion Arc · OGN-012 · 1 more to remove');
    expect(text).toContain('Main binder · has 1');
    expect(text).toContain('Jinx Aggro · has 1 (unlocks this deck)');
    expect(text).not.toContain('Card Inbox'); // the Card Inbox copy is taken without asking
    expect(steppers()).toEqual([1, 0]);
    expect(text).not.toContain('These decks will be unlocked');

    button('Take fewer from Main binder').click();
    await flush();
    expect(button('Replace collection').disabled).toBe(true); // 0 of 1: Continue only when the line adds up
    button('Take more from Jinx Aggro').click();
    await flush();
    expect(steppers()).toEqual([0, 1]);
    expect(dialogText()).toContain('These decks will be unlocked: Jinx Aggro.');
    button('Replace collection').click();
    expect(await out).toEqual({ status: 'written' });
    expect(await ionCount()).toEqual({ 'OGN-012': 1 });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(JINX)).toEqual({});
    expect(await lockedIds()).toEqual([]);
  });

  it('SPEC-003 AC 51 / IMP-050b: the suggestion (Main binder) keeps Jinx Aggro locked; Use suggested refills; Back returns to the confirmation', async () => {
    const importer = await ac51();
    const out = importer.commit(importOf({ 'OGN-012': 1 }), 'replace');
    await flush();
    button('Replace').click();
    await flush();
    button('Take more from Jinx Aggro').click();
    button('Take fewer from Main binder').click();
    await flush();
    expect(steppers()).toEqual([0, 1]);
    button('Use suggested').click();
    await flush();
    expect(steppers()).toEqual([1, 0]);
    button('Back').click();
    await flush();
    expect(dialogText()).toContain('Replace your collection?');
    button('Replace').click();
    await flush();
    button('Replace collection').click();
    expect(await out).toEqual({ status: 'written' });
    expect(await ionCount()).toEqual({ 'OGN-012': 1 });
    expect(await folderHas(MAIN_BINDER)).toEqual({});
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    expect(await lockedIds()).toEqual([JINX]);
  });

  it('SPEC-003 AC 51 / SPEC-015 AC 10: Cancel at the step writes nothing', async () => {
    const importer = await ac51();
    const out = importer.commit(importOf({ 'OGN-012': 1 }), 'replace');
    await flush();
    button('Replace').click();
    await flush();
    button('Cancel').click();
    expect(await out).toEqual({ status: 'cancelled' });
    expect(await ionCount()).toEqual({ 'OGN-012': 3 });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    expect(await lockedIds()).toEqual([JINX]);
  });

  it('IMP-050a / COPY-062: when Card Inbox covers the removal, the step is skipped (only the IMP-050 confirmation)', async () => {
    const importer = await ac51();
    const out = importer.commit(importOf({ 'OGN-012': 2 }), 'replace');
    await flush();
    button('Replace').click();
    expect(await out).toEqual({ status: 'written' });
    expect(dialog()).toBeNull();
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    expect(await lockedIds()).toEqual([JINX]);
  });

  it('SPEC-003 AC 51 / SPEC-015 COPY-060 (IMP-049): an Add import of 2 OGN-012 lands both in Card Inbox and no deck’s held count changes', async () => {
    const importer = await ac51();
    expect(await importer.commit(importOf({ 'OGN-012': 2 }), 'add')).toEqual({ status: 'written' });
    expect(dialog()).toBeNull();
    expect(await ionCount()).toEqual({ 'OGN-012': 5 });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
  });

  it('SPEC-015 AC 11 (COPY-063): a Replace that turns 3 unassigned Ion Arc into 3 OGN-012 keeps Jinx Aggro filled and locked, with no removal step', async () => {
    const importer = await setup({
      collection: owned({ u: 3 }),
      decks: [ionDeck(JINX, 'Jinx Aggro', 3, { [ION]: { u: 3 } })],
      locked: [JINX],
    });
    const out = importer.commit(importOf({ 'OGN-012': 3 }), 'replace');
    await flush();
    expect(dialogText()).not.toContain('Jinx Aggro');
    button('Replace').click();
    expect(await out).toEqual({ status: 'written' });
    expect(dialog()).toBeNull();
    expect(await ionCount()).toEqual({ 'OGN-012': 3 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 3 });
    expect(await lockedIds()).toEqual([JINX]);
  });

  it('SPEC-015 COPY-064 / IMP-075: Undo of that Replace with nothing moved since puts the places and the lock back at once', async () => {
    const importer = await ac51();
    const out = importer.commit(importOf({ 'OGN-012': 1 }), 'replace');
    await flush();
    button('Replace').click();
    await flush();
    button('Take more from Jinx Aggro').click();
    button('Take fewer from Main binder').click();
    await flush();
    button('Replace collection').click();
    await out;
    await flush();
    expect(await lockedIds()).toEqual([]);
    snackAction()!.click();
    await flush();
    await flush();
    expect(dialog()).toBeNull();
    expect(snackText()).toContain('Import undone.');
    expect(await ionCount()).toEqual({ 'OGN-012': 3 });
    expect(await folderHas(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(JINX)).toEqual({ 'OGN-012': 1 });
    expect(await lockedIds()).toEqual([JINX]);
  });

  it('SPEC-015 COPY-064, COPY-061, COPY-062 / IMP-075: Undo of an Add after its copies were moved takes Card Inbox first, then asks in its own dialog (no Back)', async () => {
    const importer = await setup({
      collection: owned({ 'OGN-012': 1 }),
      decks: [ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 1 } })],
    });
    await importer.commit(importOf({ 'OGN-012': 2 }), 'add');
    await flush();
    // One of the 2 new copies moves into Kennen Tempo after the commit (a place change, not a collection change).
    const deck = (await stores.decks.get(KENNEN))!;
    await stores.decks.update({ ...deck, copies: { [ION]: { 'OGN-012': 2 } } }, deck.updatedAt);
    snackAction()!.click();
    await flush();
    const text = dialogText();
    expect(text).toContain('Where should the rest come from?');
    expect(text).toContain('Ion Arc · OGN-012 · 1 more to remove');
    expect(text).toContain('Kennen Tempo · has 2');
    expect(() => button('Back')).toThrow();
    button('Undo import').click();
    await flush();
    await flush();
    expect(await ionCount()).toEqual({ 'OGN-012': 1 });
    expect(await deckHas(KENNEN)).toEqual({ 'OGN-012': 1 });
    expect(snackText()).toContain('Import undone.');
  });
});
