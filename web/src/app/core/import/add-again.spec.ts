/**
 * SPEC-003 IMP-049, IMP-080, SPEC-015 COPY-105 in the places that add cards (the Set checklist, Search for a card, a pasted list, the
 * scanner's review and "I own this deck"), on the real commit and the real stores: a quick second press adds nothing twice;
 * when the cards change before every try the picked list stays, and pressing again saves it.
 */
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import { JINX, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { openOwnDeckDialog } from '../../shared/deck-detail/own-deck-dialog';
import { NOTHING_ABOUT } from '../../shared/deck-detail/own-deck-view';
import { preparedFromList } from '../../shared/import/add-list';
import { CollectionAddDialog, type CollectionAddDialogData } from '../../shared/import/collection-add-dialog';
import { ImportDialog, type ImportDialogData, type ImportDialogResult, type ScannedRow } from '../../shared/import/import-dialog';
import { ownDeckList } from '../../shared/import/own-deck';
import type { ScanList } from '../../shared/scan/scan-list';
import { ScanScreen } from '../../shared/scan/scan-screen';
import { SetChecklistDialog, type SetChecklistDialogData, setChecklistDialogConfig } from '../../shared/set-checklist/set-checklist-dialog';
import { ION, checklistCatalog } from '../../shared/set-checklist/testing/checklist-fixtures';
import { CardData, type CatalogResult } from '../cards/card-data';
import { computePlaces } from '../copies';
import { Copies } from '../copies/copies.service';
import type { CollectionCatalogView } from '../decks/types';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { COMMIT_TEXT, CollectionImport } from './collection-import';

const CARD = 'ion arc';
const catalog = checklistCatalog();

let stores: BrowserStores;
let importer: CollectionImport;
let copies: Copies;
let dialog: MatDialog;

beforeEach(async () => {
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse('2026-12-26T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog });
  const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
    ],
  });
  await stores.folders.save(ionFolders({}));
  importer = TestBed.inject(CollectionImport);
  copies = TestBed.inject(Copies);
  dialog = TestBed.inject(MatDialog);
});

afterEach(async () => {
  TestBed.inject(MatSnackBar).dismiss();
  dialog.closeAll();
  await flush(4);
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

async function flush(rounds = 12): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < rounds; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}
const all = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(`mat-dialog-container ${sel}`));
const texts = (sel: string) => all(sel).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()).join(' | ');
const primary = () => all('.commit, .own-deck-confirm')[0] as HTMLButtonElement;
const quantity = async (key: string) => (await stores.collection.load())?.cards[key]?.quantity ?? 0;

/** Another device's card arrives just before each of the next `times` tries. */
function arriveBeforeWrites(times: number) {
  const write = copies.writeWithCollection.bind(copies);
  let n = 0;
  return vi.spyOn(copies, 'writeWithCollection').mockImplementation(async (...args) => {
    if (n < times) {
      const c = (await stores.raw.collection.load()) ?? { schemaVersion: 1 as const, updatedAt: '', catalogVersion: 'test', cards: {} };
      await stores.raw.collection.save({ ...c, updatedAt: '2026-12-26T09:00:00.000Z', cards: { ...c.cards, gust: { quantity: ++n, byPrinting: {} } } });
    }
    return write(...args);
  });
}

/** The scan screen with 2 Ion Arc on its list, its review opened as the Collection page does. */
function scanner() {
  const list = signal<ScanList>([{ printingId: ION, cardKey: CARD, count: 2 }]);
  const [clear, close] = [vi.fn(), vi.fn()];
  const review = async (l: ScanList, cat: CollectionCatalogView, rows: readonly ScannedRow[]) => {
    const ref = dialog.open<ImportDialog, ImportDialogData, ImportDialogResult>(ImportDialog, {
      data: { kind: 'collection', committer: importer, scan: { prepared: preparedFromList(l, cat), rows } },
    });
    return (await firstValueFrom(ref.afterClosed())) === 'committed' ? 'committed' : 'back';
  };
  const screen = Object.assign(Object.create(ScanScreen.prototype) as object, {
    scanData: { catalog },
    list,
    rows: () => list().map((l) => ({ printingId: l.printingId, name: 'Ion Arc', label: 'OGN-012/298', count: l.count, foil: false, promo: false })),
    reviewing: signal(false),
    decider: { warmUp: () => undefined },
    clearLockView: () => undefined,
    stopCamera: () => undefined,
    startCamera: async () => undefined,
    closing: () => false,
    store: { clear },
    ref: { close },
    data: { review },
  }) as unknown as { addCopies(): Promise<void> };
  return { list, clear, close, add: () => screen.addCopies() };
}

/** Each opens its list with 2 Ion Arc on it, by quick taps where it has cards to tap; `list` is what it shows of them. */
const HOSTS: readonly { name: string; open: () => Promise<unknown>; list: () => string; shows: string }[] = [
  {
    name: 'SEARCH-078 (e) the Set checklist',
    open: async () => {
      const data: SetChecklistDialogData = {
        catalog,
        phone: false,
        lastSet: 'OGN',
        rememberSet: () => undefined,
        ownedCopies: () => 0,
        commit: (p, h) => importer.commit(p, 'add', h),
        failedAfterClose: () => undefined,
      };
      dialog.open(SetChecklistDialog, { ...setChecklistDialogConfig(false), data });
      await flush();
      const hit = all(`.set-grid > li[data-printing="${ION}"] .hit`)[0];
      hit.click();
      hit.click();
    },
    list: () => texts(`.set-grid > li[data-printing="${ION}"] .badge`),
    shows: '×2',
  },
  {
    name: 'IMP-082 (c) Search for a card',
    open: async () => {
      const data: CollectionAddDialogData = { catalog, phone: false, ownedCopies: () => 0, commit: (p, h) => importer.commit(p, 'add', h), failedAfterClose: () => undefined };
      dialog.open(CollectionAddDialog, { data });
      for (let i = 0; i < 2; i++) {
        await flush();
        all(`li.result[data-printing="${ION}"] .half--add`)[0].click();
      }
    },
    list: () => texts('.foot .totals'),
    shows: '2 copies of 1 card',
  },
  {
    name: 'IMP-072 a pasted list in the review',
    open: async () => {
      dialog.open(ImportDialog, { data: { kind: 'collection', committer: importer } });
      await flush();
      const box = all('textarea')[0] as HTMLTextAreaElement;
      box.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText' }));
      box.value = '2 Ion Arc';
      box.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
      await flush();
      all('button')
        .find((b) => b.textContent?.trim() === 'Continue')!
        .click();
    },
    list: () => texts('.totals'),
    shows: '2 cards ready.',
  },
  {
    name: 'IMP-084 the scanner’s review',
    open: async () => {
      const s = scanner();
      void s.add();
      void s.add(); // two quick presses on the scan screen open one review
      await flush();
      expect(dialog.openDialogs).toHaveLength(1);
    },
    list: () => texts('.scanned-row'),
    shows: '×2',
  },
  {
    name: 'IMP-085 (f) "I own this deck"',
    open: async () => {
      await stores.decks.create({ ...ionDeck(JINX, 'Jinx Aggro', 2), main: [{ cardKey: CARD, name: 'Ion Arc', qty: 2 }] });
      const input = (await copies.input(stores))!;
      openOwnDeckDialog(dialog, {
        list: ownDeckList(input, computePlaces(input), JINX),
        about: () => NOTHING_ABOUT,
        commit: (l) => importer.commitOwnDeck(JINX, l),
        reload: async () => undefined,
        endedAfterClose: () => undefined,
      });
    },
    list: () => texts('.own-deck-confirm'),
    shows: 'Add 2 copies',
  },
];

describe('Adding when the cards change meanwhile (IMP-049, IMP-080, COPY-105)', () => {
  for (const h of HOSTS) {
    it(`${h.name}: after three tries the error shows and the list is still there; pressing again saves it once`, async () => {
      const writes = arriveBeforeWrites(3);
      await h.open();
      await flush();
      const before = h.list();
      expect(before).toContain(h.shows);
      primary().click();
      primary().click(); // a quick second press
      await flush();
      expect(writes).toHaveBeenCalledTimes(3);
      expect(texts('[role="alert"]')).toContain(COMMIT_TEXT.failed);
      expect(h.list()).toBe(before);
      expect([await quantity(CARD), await quantity('gust')]).toEqual([0, 3]);
      primary().click();
      primary().click();
      await flush();
      expect(dialog.openDialogs).toHaveLength(0);
      expect(writes).toHaveBeenCalledTimes(4);
      expect([await quantity(CARD), await quantity('gust')]).toEqual([2, 3]);
    });
  }

  it('IMP-084 (f), SCAN-064: Back from the failed review keeps the scan list; Add again saves it and clears the list once', async () => {
    arriveBeforeWrites(3);
    const s = scanner();
    const first = s.add();
    await flush();
    primary().click();
    await flush();
    expect(texts('[role="alert"]')).toContain(COMMIT_TEXT.failed);
    dialog.openDialogs[0].close('back');
    await first;
    expect(s.list()).toEqual([{ printingId: ION, cardKey: CARD, count: 2 }]);
    expect(s.clear).not.toHaveBeenCalled();
    const second = s.add();
    await flush();
    primary().click();
    await second;
    expect(s.list()).toEqual([]);
    expect(s.clear).toHaveBeenCalledOnce();
    expect(s.close.mock.calls).toEqual([['committed']]);
    expect(await quantity(CARD)).toBe(2);
  });
});
