import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { CommitHooks, PreparedOk } from '../../shared/import/collection-commit';
import type { FillAnswer, FillNote, FillStep } from '../../shared/import/fill-step';
import type { CopyCounts, StoredCollection, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { deckPlace } from '../copies';
import { Copies } from '../copies/copies.service';
import { CollectionImport } from './collection-import';

/**
 * H-960: SPEC-003 IMP-081 (ACs 52 to 57) and SPEC-015 COPY-067 (ACs 24, 25, 31 to 33) through the real import commit
 * and its Undo, on the stores; SPEC-016 WISH-072 v0.1.16 (AC 21). The fill step itself is answered through
 * `hooks.askFill` (the dialog side is in `shared/import/fill-step.spec.ts`).
 */

let stores: BrowserStores;

const owned = (n: number): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: '2026-11-24T00:00:00.000Z',
  catalogVersion: 'test',
  cards: n ? { [ION]: { quantity: n, byPrinting: { 'OGN-012': n } } } : {},
});

/** The ACs' decks, each needing 2 Ion Arc: Jinx Aggro created 2026-11-01 (edited 2026-12-01), Kennen Tempo 2026-11-10 (edited 2026-12-08). */
const jinx = (copies?: CopyCounts): UserDeck => ({
  ...ionDeck(JINX, 'Jinx Aggro', 2, copies),
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});
const kennen = (copies?: CopyCounts): UserDeck => ({
  ...ionDeck(KENNEN, 'Kennen Tempo', 2, copies),
  createdAt: '2026-11-10T00:00:00.000Z',
  updatedAt: '2026-12-08T00:00:00.000Z',
});

async function setup(opts: { collection: StoredCollection; decks: UserDeck[] }): Promise<CollectionImport> {
  const backend = new MemoryBackend();
  const clock = Date.parse('2026-12-09T12:00:00.000Z');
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
  await stores.folders.save(ionFolders({}));
  for (const d of opts.decks) await stores.decks.create(d);
  return TestBed.inject(CollectionImport);
}

function importOf(n: number): PreparedOk {
  return {
    status: 'ok',
    catalog: ION_CATALOG,
    resolved: { cards: { [ION]: { quantity: n, byPrinting: { 'OGN-012': n } } }, copies: n, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
  };
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 4; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** The fill step as the committer shows it: records each step and note, answers from `answers` in turn. */
function asker(...answers: (FillAnswer | ((step: FillStep) => Promise<FillAnswer>))[]) {
  const shown: { step: FillStep; note: FillNote }[] = [];
  const hooks: CommitHooks = {
    askFill: async (step, note) => {
      shown.push({ step, note });
      const a = answers.shift() ?? 'cancel';
      return typeof a === 'function' ? a(step) : a;
    },
  };
  return { hooks, shown };
}
const groups = (s: FillStep) => s.groups.map((g) => [g.deckName, ...g.rows.map((r) => `${r.card} | ${r.count} | ${r.from}`)]);

const dialogText = () => (document.querySelector('mat-dialog-container')?.textContent ?? '').replace(/\s+/g, ' ');
function dialogButton(label: string): HTMLButtonElement {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((x) => x.textContent?.trim() === label);
  if (!b) throw new Error(`no ${label} button`);
  return b;
}
const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
const snackText = () => document.querySelector('mat-snack-bar-container')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

const ionOwned = async () => (await stores.collection.load())?.cards[ION]?.quantity ?? 0;
const deckHas = async (id: string) => (await stores.decks.get(id))?.copies?.[ION]?.['OGN-012'] ?? 0;
const deckRecord = (id: string) => stores.decks.get(id);

describe('H-960 import fill: SPEC-003 IMP-081 / SPEC-015 COPY-067 through the import commit', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('IMP-081 AC 52 / COPY-067 AC 24 (a) to (d): before anything is written the step lists Jinx Aggro then Kennen Tempo and the total; accepting writes the collection and both decks; the notice has the deck sentence', async () => {
    const importer = await setup({ collection: owned(0), decks: [kennen(), jinx()] });
    let storedWhileAsked = -1;
    const { hooks, shown } = asker(async () => {
      storedWhileAsked = await ionOwned();
      return 'fill';
    });
    const out = await importer.commit(importOf(3), 'add', hooks);
    expect(out).toEqual({ status: 'written' });
    expect(storedWhileAsked).toBe(0); // nothing written while the step was open
    expect(shown).toHaveLength(1);
    expect(groups(shown[0].step)).toEqual([
      ['Jinx Aggro', 'Ion Arc | 2 | From Card Inbox'],
      ['Kennen Tempo', 'Ion Arc | 1 | From Card Inbox'],
    ]);
    expect(shown[0].step.total).toBe('3 copies into 2 decks.');
    expect(shown[0].step.mode).toBe('add');
    expect(await ionOwned()).toBe(3);
    expect(await deckHas(JINX)).toBe(2);
    expect(await deckHas(KENNEN)).toBe(1);
    await flush();
    expect(snackText()).toContain('Added 3 copies of 1 card. 3 copies went into 2 decks.');
    expect(snackAction()?.textContent?.trim()).toBe('Undo');
  });

  it('IMP-081 AC 53 / COPY-067 AC 25 (f): "Add without filling" leaves all 3 in Card Inbox, no deck copies or copiesUpdatedAt change, no deck sentence', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    const before = await deckRecord(JINX);
    const { hooks } = asker('skip');
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'written' });
    expect(await ionOwned()).toBe(3);
    expect(await deckHas(JINX)).toBe(0);
    expect(await deckHas(KENNEN)).toBe(0);
    expect((await deckRecord(JINX))?.copiesUpdatedAt).toBe(before?.copiesUpdatedAt);
    await flush();
    expect(snackText()).toContain('Added 3 copies of 1 card.');
    expect(snackText()).not.toContain('went into');
  });

  it('IMP-081 AC 53 (c): Back and closing the dialog write nothing (collection, decks and folders unchanged)', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    const folders = await stores.folders.load();
    expect(await importer.commit(importOf(3), 'add', asker('back').hooks)).toEqual({ status: 'cancelled' });
    expect(await importer.commit(importOf(3), 'add', asker('cancel').hooks)).toEqual({ status: 'cancelled' });
    expect(await ionOwned()).toBe(0);
    expect(await deckHas(JINX)).toBe(0);
    expect(await stores.folders.load()).toEqual(folders);
  });

  it('IMP-081 AC 54 / COPY-067 AC 31 (i): no deck short of an added card: no step, written at once, no deck sentence', async () => {
    const importer = await setup({ collection: owned(4), decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen({ [ION]: { 'OGN-012': 2 } })] });
    const { hooks, shown } = asker('fill');
    expect(await importer.commit(importOf(2), 'add', hooks)).toEqual({ status: 'written' });
    expect(shown).toHaveLength(0);
    expect(await ionOwned()).toBe(6);
    await flush();
    expect(snackText()).toContain('Added 2 copies of 1 card.');
    expect(snackText()).not.toContain('went into');
  });

  it('IMP-081 AC 55 / COPY-067 AC 32 (a): Replace confirms first, then the fill step lists only Kennen Tempo (Replace wording); accepting fills it and the notice reads "Collection replaced: 1 card. 2 copies went into 1 deck."', async () => {
    const importer = await setup({ collection: owned(2), decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen()] });
    const { hooks, shown } = asker('fill');
    const out = importer.commit(importOf(4), 'replace', hooks);
    await flush();
    expect(dialogText()).toContain('Replace your collection?');
    expect(shown).toHaveLength(0); // the confirmation comes first
    dialogButton('Replace').click();
    expect(await out).toEqual({ status: 'written' });
    expect(groups(shown[0].step)).toEqual([['Kennen Tempo', 'Ion Arc | 2 | From Card Inbox']]);
    expect(shown[0].step.mode).toBe('replace');
    expect(await deckHas(JINX)).toBe(2);
    expect(await deckHas(KENNEN)).toBe(2);
    await flush();
    expect(snackText()).toContain('Collection replaced: 1 card. 2 copies went into 1 deck.');
  });

  it('IMP-081 (c), H-959 §1: Back on a Replace fill step reopens the Replace confirmation; Cancel there writes nothing', async () => {
    const importer = await setup({ collection: owned(2), decks: [jinx({ [ION]: { 'OGN-012': 2 } }), kennen()] });
    const { hooks, shown } = asker('back');
    const out = importer.commit(importOf(4), 'replace', hooks);
    await flush();
    dialogButton('Replace').click();
    await flush();
    await flush();
    expect(shown).toHaveLength(1);
    expect(dialogText()).toContain('Replace your collection?');
    dialogButton('Cancel').click();
    expect(await out).toEqual({ status: 'cancelled' });
    expect(await ionOwned()).toBe(2);
    expect(await deckHas(KENNEN)).toBe(0);
  });

  it('IMP-081 AC 56 / COPY-067 AC 33 / COPY-064: Undo with no later change puts Ion Arc back to 0 and empties both decks, with no confirmation', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    await importer.commit(importOf(3), 'add', asker('fill').hooks);
    await flush();
    snackAction()!.click();
    await flush();
    await flush();
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(snackText()).toContain('Import undone.');
    expect(await ionOwned()).toBe(0);
    expect(await deckHas(JINX)).toBe(0);
    expect(await deckHas(KENNEN)).toBe(0);
  });

  it('SPEC-015 AC 48 / COPY-064 / IMP-075: Undo also takes back a copy marked foil in the deck since the commit', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx()] });
    await importer.commit(importOf(2), 'add', asker('fill').hooks);
    const copies = TestBed.inject(Copies);
    copies.now = () => '2027-01-01T00:00:00.000Z'; // not the commit's own time
    expect(await copies.setMark(ION, 'OGN-012', deckPlace(JINX), 'foil', 1, false)).toEqual({ count: 1, max: 2 });
    await flush();
    snackAction()!.click();
    await flush();
    dialogButton('Undo import').click(); // the mark changed the collection, so it is asked first (COLL-058)
    await flush();
    await flush();
    expect(snackText()).toContain('Import undone.');
    expect(await ionOwned()).toBe(0);
    expect((await deckRecord(JINX))?.copies).toBeUndefined();
    expect((await deckRecord(JINX))?.copyMarks).toBeUndefined();
  });

  it('IMP-081 AC 56 / COPY-067 AC 33 / IMP-075 v0.21: a deck changed by hand after the commit is left as it is; the unchanged deck gives its copies back and the rest follows COPY-061', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    await importer.commit(importOf(3), 'add', asker('fill').hooks);
    await flush();
    // By hand: Kennen Tempo's copy goes back to Card Inbox (its copies change since the commit).
    const k = (await deckRecord(KENNEN))!;
    const { copies: _c, ...rest } = k;
    void _c;
    expect(await stores.decks.update({ ...rest, copiesUpdatedAt: '2026-12-09T12:30:00.000Z' }, k.updatedAt)).not.toBe('conflict');
    snackAction()!.click();
    await flush();
    await flush();
    // Jinx Aggro's 2 went back to Card Inbox first, so Card Inbox covers the removal and nothing is asked.
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(snackText()).toContain('Import undone.');
    expect(await ionOwned()).toBe(0);
    expect(await deckHas(JINX)).toBe(0);
    expect(await deckHas(KENNEN)).toBe(0);
  });

  it('IMP-081 AC 57 (e): the plan changed under the step (a sync pull gave Jinx Aggro its 2): nothing is written, the step shows only Kennen Tempo with "changed"; pressing again writes that plan', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    const { hooks, shown } = asker(async () => {
      // The pull: the collection gains 2 Ion Arc and Jinx Aggro holds them.
      await stores.raw.collection.save({ ...owned(2), updatedAt: '2026-12-09T11:00:00.000Z' });
      const j = (await deckRecord(JINX))!;
      await stores.decks.update({ ...j, copies: { [ION]: { 'OGN-012': 2 } } }, j.updatedAt);
      return 'fill';
    }, async () => {
      expect(await deckHas(KENNEN)).toBe(0); // nothing written on the changed plan
      return 'fill';
    });
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'written' });
    expect(shown).toHaveLength(2);
    expect(shown[1].note).toEqual({ changed: true });
    expect(groups(shown[1].step)).toEqual([['Kennen Tempo', 'Ion Arc | 2 | From Card Inbox']]);
    expect(await ionOwned()).toBe(5);
    expect(await deckHas(JINX)).toBe(2);
    expect(await deckHas(KENNEN)).toBe(2);
  });

  it('IMP-081 (e): the plan changed so that nothing moves any more: the plain import is written at once', async () => {
    const importer = await setup({ collection: owned(0), decks: [kennen()] });
    const { hooks, shown } = asker(async () => {
      const k = (await deckRecord(KENNEN))!;
      await stores.decks.update({ ...k, main: [] }, k.updatedAt); // Kennen no longer needs Ion Arc
      return 'fill';
    });
    expect(await importer.commit(importOf(2), 'add', hooks)).toEqual({ status: 'written' });
    expect(shown).toHaveLength(1);
    expect(await ionOwned()).toBe(2);
    expect(await deckHas(KENNEN)).toBe(0);
  });

  it('IMP-081 (d), COPY-105: a failed write changes nothing and shows the error on the step (no notice)', async () => {
    const importer = await setup({ collection: owned(0), decks: [jinx(), kennen()] });
    const save = vi.spyOn(stores.collection, 'save').mockRejectedValueOnce(new Error('disk'));
    const { hooks, shown } = asker('fill', 'cancel');
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'cancelled' });
    expect(save).toHaveBeenCalledTimes(1);
    expect(shown[1].note).toEqual({ error: "Couldn't save your collection. It wasn't changed. Try again." });
    expect(await ionOwned()).toBe(0);
    expect(await deckHas(JINX)).toBe(0);
    expect(await deckHas(KENNEN)).toBe(0);
    await flush();
    expect(snackText()).toBe('');
  });

  it('SPEC-016 WISH-072 v0.1.16 AC 21: a copy the fill puts into Kennen Tempo still counts; the linked entry leaves and the notice has the deck sentence then the wishlist sentence; a skip gives the same wishlist result', async () => {
    for (const answer of ['fill', 'skip'] as const) {
      TestBed.resetTestingModule();
      const importer = await setup({ collection: owned(1), decks: [kennen({ [ION]: { 'OGN-012': 1 } })] });
      await stores.wishlist.save({
        schemaVersion: 1,
        updatedAt: '2026-11-24T00:00:00.000Z',
        entries: [
          {
            id: 'w_test00',
            cardKey: ION,
            printingId: 'OGN-012',
            anyPrinting: true,
            want: 1,
            fromDecks: { [KENNEN]: 1 },
            createdAt: '2026-11-24T00:00:00.000Z',
            updatedAt: '2026-11-24T00:00:00.000Z',
          },
        ],
      });
      expect(await importer.commit(importOf(1), 'add', asker(answer).hooks)).toEqual({ status: 'written' });
      expect((await stores.wishlist.load())?.entries ?? []).toEqual([]);
      expect(await deckHas(KENNEN)).toBe(answer === 'fill' ? 2 : 1);
      await flush();
      expect(snackText()).toContain(
        answer === 'fill'
          ? 'Added 1 copy of 1 card. 1 copy went into 1 deck. 1 card removed from your wishlist: you have it now.'
          : 'Added 1 copy of 1 card. 1 card removed from your wishlist: you have it now.',
      );
      TestBed.inject(MatSnackBar).dismiss();
      document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    }
  });
});
