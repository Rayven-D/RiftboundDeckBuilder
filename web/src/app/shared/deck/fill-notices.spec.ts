import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { Copies } from '../../core/copies/copies.service';
import { type BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import type { CopyCounts, StoredFolders, UserDeck } from '../storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, SHOWCASE, ionDeck, ionFolders, lockedDecks, ownedIon } from '../deck-detail/copies-fixtures';
import { FILL_UNDO_MS, FillNotices } from './fill-notices';

let stores: BrowserStores;

async function setup(opts: { owned?: number; placements: Record<string, CopyCounts>; decks: UserDeck[]; locked?: string[] }): Promise<FillNotices> {
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.parse('2026-11-30T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async () => ({ status: 'ok', catalog: ION_CATALOG }) as unknown as CatalogResult,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.collection.save(ownedIon(opts.owned ?? 4));
  await stores.folders.save(ionFolders(opts.placements));
  for (const d of opts.decks) await stores.decks.create(d);
  if (opts.locked) await stores.locks.save(lockedDecks(...opts.locked));
  return TestBed.inject(FillNotices);
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 6; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const snackText = () => document.querySelector('mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')?.textContent?.trim() ?? null;
const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('mat-snack-bar-container button'));
const labels = () => buttons().map((b) => b.textContent?.trim());
const held = async (id: string) => (await stores.decks.get(id))?.copies?.[ION] ?? {};
const binder = async (id: string) => ((await stores.folders.load()) as StoredFolders).placements[id]?.[ION] ?? {};

/** SPEC-015 AC 1's places: Card Inbox 1 OGN-012, Main binder 2 OGN-012, Showcase 1 OGN-012a; no deck holds any. */
const AC1 = { [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } };
/** SPEC-015 AC 3 / SPEC-005's data: Jinx holds 2, Kennen holds 1, Showcase 1 OGN-012a; Card Inbox empty. */
const AC3_DECKS = () => [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 1 } })];
const AC3_PLACES = { [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } };

describe('H-722 auto-fill notices with Undo (SPEC-015 COPY-035, COPY-080; SPEC-006 DECK-119 / 132 / 140)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((e) => (e.innerHTML = '')));

  it('SPEC-015 AC 2 / AC 21 / SPEC-006 AC 62 / DECK-119: "Deck saved. 2 moved in." with Undo; Undo puts both back', async () => {
    const fills = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 2), ionDeck(KENNEN, 'Kennen Tempo', 2)] });
    await fills.afterWrite(JINX, 'Deck saved.');
    await flush();
    expect(snackText()).toBe('Deck saved. 2 moved in.');
    expect(labels()).toEqual(['Undo']);
    expect(await held(JINX)).toEqual({ 'OGN-012': 2 });
    expect(await binder(MAIN_BINDER)).toEqual({ 'OGN-012': 1 });
    buttons()[0].click();
    await flush();
    expect(await held(JINX)).toEqual({});
    expect(await binder(MAIN_BINDER)).toEqual({ 'OGN-012': 2 }); // and 1 back in Card Inbox (the remainder)
    expect(await binder(SHOWCASE)).toEqual({ 'OGN-012a': 1 });
    expect((await stores.decks.get(JINX))!.main).toEqual([{ cardKey: ION, name: 'Ion Arc', qty: 2 }]); // cards kept
  });

  it('FRND-C6 (H-1462): a friend deck\'s Add to my decks reads "Added to your decks. 2 copies moved in." with Undo (copiesWord); other notices keep "2 moved in."', async () => {
    const fills = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 2), ionDeck(KENNEN, 'Kennen Tempo', 2)] });
    await fills.afterWrite(JINX, 'Added to your decks.', { label: 'Open', run: () => undefined }, { copiesWord: true });
    await flush();
    expect(snackText()).toBe('Added to your decks. 2 copies moved in.');
    expect(labels()).toEqual(expect.arrayContaining(['Undo', 'Open']));
    expect(labels()).toHaveLength(2);
  });

  it('SPEC-015 AC 21 / COPY-035 (e): a copy moved again before Undo → the rest goes back, "Partly undone."', async () => {
    const fills = await setup({ placements: AC1, decks: [ionDeck(JINX, 'Jinx Aggro', 2)] });
    await fills.afterWrite(JINX, 'Deck saved.');
    await flush();
    const jinx = (await stores.decks.get(JINX))!;
    await stores.decks.update({ ...jinx, copies: { [ION]: { 'OGN-012': 1 } } }, jinx.updatedAt); // one moved out
    buttons()[0].click();
    await flush();
    expect(snackText()).toBe('Partly undone.');
    expect(await held(JINX)).toEqual({});
  });

  it('SPEC-015 AC 21 / SPEC-006 AC 62 / COPY-035 (a): a Save that moved no copy says "Deck saved." with no Undo', async () => {
    const fills = await setup({ placements: AC3_PLACES, decks: AC3_DECKS() });
    await fills.afterWrite(JINX, 'Deck saved.');
    await flush();
    expect(snackText()).toBe('Deck saved.');
    expect(labels()).not.toContain('Undo');
  });

  it('SPEC-015 AC 6 / COPY-032: fewer needed → "Deck saved. 1 back to Card Inbox."; Undo puts it back into Jinx Aggro', async () => {
    const fills = await setup({ placements: {}, decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { 'OGN-012': 2 } })] });
    await fills.afterWrite(JINX, 'Deck saved.');
    await flush();
    expect(snackText()).toBe('Deck saved. 1 back to Card Inbox.');
    expect(await held(JINX)).toEqual({ 'OGN-012': 1 });
    buttons().find((b) => b.textContent?.trim() === 'Undo')!.click();
    await flush();
    expect(await held(JINX)).toEqual({ 'OGN-012': 2 }); // shown as 1 extra (COPY-035 (d))
    expect((await stores.decks.get(JINX))!.main[0].qty).toBe(1);
  });

  it('DECK-140 / OWN-146 / COPY-035 (a): Restore / Fork / Duplicate notices keep their first sentence and their own action beside Undo', async () => {
    const fills = await setup({ placements: AC1, decks: [ionDeck(KENNEN, 'Kennen Tempo', 2)] });
    const open = vi.fn();
    await fills.afterWrite(KENNEN, 'New deck created from version 3.', { label: 'Open', run: open });
    await flush();
    expect(snackText()).toBe('New deck created from version 3. 2 moved in.');
    expect(labels()).toEqual(['Open', 'Undo']);
    buttons()[0].click();
    await flush();
    expect(open).toHaveBeenCalledTimes(1);
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 2 }); // Open is not Undo
  });

  it('COPY-035 (b): the Undo notice lasts 10 s', () => {
    expect(FILL_UNDO_MS).toBe(10_000);
  });

  it('SPEC-005 AC 62 / SPEC-015 AC 17 / COPY-080: Fill with free copies → "Moved 1 copy into Kennen Tempo."; Undo puts it back in Card Inbox', async () => {
    const fills = await setup({ owned: 5, placements: AC3_PLACES, decks: AC3_DECKS() });
    await fills.fillFree(KENNEN, 'Kennen Tempo');
    await flush();
    expect(snackText()).toBe('Moved 1 copy into Kennen Tempo.');
    expect(labels()).toEqual(['Undo']);
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 2 });
    buttons()[0].click();
    await flush();
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 1 });
  });

  it('COPY-079 Move here: from Showcase into Kennen Tempo; never out of a locked deck (SPEC-005 AC 63)', async () => {
    const fills = await setup({ placements: AC3_PLACES, decks: AC3_DECKS(), locked: [JINX] });
    await fills.moveHere(KENNEN, 'Kennen Tempo', ION, 'Ion Arc', { kind: 'deck', deckId: JINX });
    await flush();
    expect(await held(JINX)).toEqual({ 'OGN-012': 2 });
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 1 });
    await fills.moveHere(KENNEN, 'Kennen Tempo', ION, 'Ion Arc', { kind: 'folder', folderId: SHOWCASE });
    await flush();
    expect(snackText()).toBe('Moved 1 copy of Ion Arc to Kennen Tempo.');
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 1, 'OGN-012a': 1 });
    expect(await binder(SHOWCASE)).toEqual({});
  });

  it('SPEC-015 AC 19 / COPY-051: no auto-fill runs on a locked deck (Fill with free copies moves nothing)', async () => {
    const fills = await setup({ owned: 5, placements: AC3_PLACES, decks: AC3_DECKS(), locked: [KENNEN] });
    await fills.fillFree(KENNEN, 'Kennen Tempo');
    await flush();
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 1 });
  });

  it('COPY-055 / SPEC-015 AC 7: a deleted deck\'s copies are not free during its Undo window, and free after it', async () => {
    const fills = await setup({ placements: AC3_PLACES, decks: AC3_DECKS() });
    const copies = TestBed.inject(Copies);
    const jinx = (await stores.decks.delete(JINX))!;
    copies.holdDeleted(jinx);
    await fills.fillFree(KENNEN, 'Kennen Tempo');
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 1 });
    copies.releaseDeleted(JINX);
    await fills.fillFree(KENNEN, 'Kennen Tempo');
    await flush();
    expect(await held(KENNEN)).toEqual({ 'OGN-012': 2 });
    expect(snackText()).toBe('Moved 1 copy into Kennen Tempo.');
  });
});
