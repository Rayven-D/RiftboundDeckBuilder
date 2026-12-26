/**
 * SPEC-007 0.49 COLL-139, COLL-140, COLL-143, COLL-144, ACs 96, 104 to 106 (H-1765; RJ 2026-12-24: a promo control beside
 * the foil one, shown only for a printing that has a promo version or of which the user has a promo copy, and staying
 * while the dialog is open) on the rendered Collection page with the app's own stores. A signed-in user; the stand-in
 * list (`prices/standins`, PRICE-145, PRICE-146) is what `listed` gives its reader.
 */
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CardData } from '../../core/cards/card-data';
import { provideCardSnapshot, snapshotOf } from '../../core/cards/testing/card-snapshot';
import { PRICE_READER } from '../../core/prices/price-notice';
import { Copies } from '../../core/copies/copies.service';
import { StandInData } from '../../core/prices/stand-in-data';
import { STAND_IN_READER } from '../../core/prices/stand-in-reader';
import type { PlayableCard, Printing } from '../../core/decks/types';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { ALT, P, clearOverlays, markPage as page } from './testing/mark-page';

const LIST = (...promo: string[]) => ({ schemaVersion: 1, enabled: true, s: {}, was: {}, promo });
const reader = (read: () => Promise<unknown>) => [{ provide: STAND_IN_READER, useValue: read }];
const listed = (...ids: string[]) => reader(async () => LIST(...ids));
const BASE = `p:${P}`;
const markPage = (o: Parameters<typeof page>[0]) => page({ signedIn: { showPrices: true }, ...o });

afterEach(() => {
  clearOverlays();
  vi.restoreAllMocks();
});

describe('CollectionPage: which tiles show the mark controls (H-1765)', () => {
  it('COLL-139 (a), (b) / AC 96 (0.49): the Foil row shows on all four tiles of a printing, with the same numbers: f + fp of all copies', async () => {
    const t = await markPage({ card: { quantity: 5, byPrinting: { [P]: 5 }, marks: { [P]: { f: 1, p: 1, fp: 1 } } } });
    expect(t.tiles().sort()).toEqual([BASE, `${BASE}~f`, `${BASE}~fp`, `${BASE}~p`]);
    for (const id of t.tiles()) {
      await t.open(id);
      expect([t.reads('foil'), t.reads('promo')], id).toEqual(['2 of 5', '2 of 5']);
      await t.close();
    }
  });

  it('COLL-143: no Promo row for a printing that is not on the list and has no promo copy, also when there is no list', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } } });
    await t.open(BASE);
    expect(t.reads('foil')).toBe('0 of 1');
    expect(t.reads('promo')).toBeNull();
  });

  it('COLL-143, COLL-140 / AC 105: a foil-only print on the list shows the Promo row alone; its sibling printing not on the list has none', async () => {
    const t = await markPage({ card: { quantity: 2, byPrinting: { [P]: 1, [ALT]: 1 } }, providers: listed(ALT) });
    await t.open(`p:${ALT}`);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '0 of 1']);
    t.press('promo', 1);
    await t.settle();
    expect(await t.marks()).toEqual({ [ALT]: { p: 1 } });
    expect(t.heading()).toContain('Promo');
    expect(t.q('app-card-price')!.textContent).toContain('$2.50');
    await t.close();
    await t.open(BASE);
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 1', null]);
  });

  it('COLL-143: a promo copy in any place shows the row, here for one in a deck while Main binder is in view', async () => {
    const deck = { ...ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { [P]: 1 } }), copyMarks: { [ION]: { [P]: { p: 1 } } } };
    const t = await markPage({
      card: { quantity: 2, byPrinting: { [P]: 2 }, marks: { [P]: { p: 1 } } },
      folders: ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } }),
      decks: [deck],
      url: `/collection?in=${MAIN_BINDER}`,
    });
    await t.open(BASE);
    expect(t.reads('promo')).toBe('0 of 1');
  });

  it('COLL-144 (c) / IMP-083 (m2): while a deleted deck can still be undone its copies count in neither number, and + marks one copy', async () => {
    const deck = { ...ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { [P]: 1 } }), copyMarks: { [ION]: { [P]: { p: 1 } } } };
    const t = await markPage({ card: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { p: 1 } } }, providers: listed(P) });
    TestBed.inject(Copies).holdDeleted(deck);
    await t.open(BASE);
    expect(t.reads('promo')).toBe('0 of 2');
    t.press('promo', 1);
    await t.settle();
    expect(t.reads('promo')).toBe('1 of 2');
    expect(await t.marks()).toEqual({ [P]: { p: 2 } });
  });

  it('COLL-143: at 0 the row stays while the dialog is open (not on the list); opened again it is gone', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { p: 1 } } } });
    await t.open(`${BASE}~p`);
    expect(t.reads('promo')).toBe('1 of 1');
    t.press('promo', -1);
    await t.settle();
    expect(await t.marks()).toBeUndefined();
    expect(t.reads('promo')).toBe('0 of 1');
    t.press('promo', 1); // and it still works
    await t.settle();
    expect(t.reads('promo')).toBe('1 of 1');
    t.press('promo', -1);
    await t.settle();
    await t.close();
    await t.open(BASE);
    expect(t.reads('promo')).toBeNull();
  });
});

describe('CollectionPage: the mark counts while a deleted deck can be undone (H-1778)', () => {
  // 7 OGN-012: Jinx (deleted) 2, 1 foil and promo; Kennen 2, 1 foil; Main binder 2, 1 promo; Card Inbox 1, unmarked.
  const jinx = { ...ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { [P]: 2 } }), copyMarks: { [ION]: { [P]: { fp: 1 } } } };
  const kennen = { ...ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { [P]: 2 } }), copyMarks: { [ION]: { [P]: { f: 1 } } } };
  /** The page as it is after Jinx was deleted, its Undo still open. */
  async function deleted(url: string) {
    const t = await markPage({
      card: { quantity: 7, byPrinting: { [P]: 7 }, marks: { [P]: { f: 1, p: 1, fp: 1 } } },
      folders: { ...ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }), placementMarks: { [MAIN_BINDER]: { [ION]: { [P]: { p: 1 } } } } },
      decks: [kennen],
      url,
      providers: listed(P),
    });
    TestBed.inject(Copies).holdDeleted(jinx);
    const counts = async () => {
      await t.open(BASE);
      const r = [t.reads('foil'), t.reads('promo')];
      await t.close();
      return r;
    };
    /** What Deck detail's Undo does. */
    const undo = async () => {
      await t.stores.decks.create(jinx);
      TestBed.inject(Copies).releaseDeleted(JINX);
      await t.settle();
    };
    return { ...t, counts, undo };
  }

  it('COLL-139 (c), COLL-144 (c) / IMP-083 (m2): In decks counts and marks only the other decks\' copies; the deleted deck comes back as it was', async () => {
    const t = await deleted('/collection?in=decks');
    expect(await t.counts()).toEqual(['1 of 2', '0 of 2']);
    await t.open(BASE);
    t.press('promo', 1);
    await t.settle();
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['1 of 2', '1 of 2']);
    expect((await t.stores.decks.get(KENNEN))!.copyMarks).toEqual({ [ION]: { [P]: { f: 1, p: 1 } } });
    expect(await t.marks()).toEqual({ [P]: { f: 1, p: 2, fp: 1 } });
    await t.close();
    await t.undo();
    expect(await t.counts()).toEqual(['2 of 4', '2 of 4']);
    expect((await t.stores.decks.get(JINX))!.copyMarks).toEqual(jinx.copyMarks);
  });

  it('COLL-139 (c), COLL-144 (c) / IMP-083 (m2): a folder counts its own copies, and + marks one there', async () => {
    const t = await deleted(`/collection?in=${MAIN_BINDER}`);
    expect(await t.counts()).toEqual(['0 of 2', '1 of 2']);
    await t.open(BASE);
    t.press('promo', 1);
    await t.settle();
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 2', '2 of 2']);
    expect((await t.stores.folders.load())!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { [P]: { p: 2 } } } });
    expect(await t.marks()).toEqual({ [P]: { f: 1, p: 2, fp: 1 } });
  });

  it.each([
    ['Master collection', '', ['1 of 5', '1 of 5'], ['2 of 7', '2 of 7']],
    ['Card Inbox', '?in=none', ['0 of 1', '0 of 1'], ['0 of 1', '0 of 1']],
    ['In decks', '?in=decks', ['1 of 2', '0 of 2'], ['2 of 4', '1 of 4']],
    ['a folder', `?in=${MAIN_BINDER}`, ['0 of 2', '1 of 2'], ['0 of 2', '1 of 2']],
  ])('COLL-139 (c), COLL-143 (c) / IMP-083 (m2): after Undo the deck\'s copies count again, in %s', async (_, query, during, after) => {
    const t = await deleted(`/collection${query}`);
    expect(await t.counts()).toEqual(during);
    await t.undo();
    expect(await t.counts()).toEqual(after);
    expect(await t.marks()).toEqual({ [P]: { f: 1, p: 1, fp: 1 } });
  });
});

describe('CollectionPage: the Promo row while the dialog is open (H-1765, COLL-143 (b))', () => {
  it('COLL-143 (b): at 0 it stays on that printing; after Next and Previous it is evaluated again and gone', async () => {
    const t = await markPage({ card: { quantity: 2, byPrinting: { [P]: 1, [ALT]: 1 }, marks: { [P]: { p: 1 } } } });
    await t.open(`${BASE}~p`);
    t.press('promo', -1);
    await t.settle();
    expect(t.reads('promo')).toBe('0 of 1');
    t.q('button[aria-label="Next card"]')!.click();
    await t.settle();
    expect(t.heading()).toContain(ALT);
    expect(t.reads('promo')).toBeNull();
    t.q('button[aria-label="Previous card"]')!.click();
    await t.settle();
    expect(t.heading()).not.toContain(ALT);
    expect(t.reads('promo')).toBeNull();
  });

  it('COLL-143 (b) / AC 105: a list that arrives while the dialog is open adds the row under the Foil row and focus does not move; the list switched off does not take the row away', async () => {
    let arrive: (doc: unknown) => void = () => undefined;
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, providers: reader(() => new Promise((r) => (arrive = r))) });
    await t.open(BASE);
    expect(t.reads('promo')).toBeNull();
    t.q('.foil-more')!.focus();
    arrive(LIST(P));
    await t.settle();
    expect(t.reads('promo')).toBe('0 of 1');
    expect(t.q('.foil-row')!.nextElementSibling).toBe(t.q('.promo-row'));
    expect(document.activeElement).toBe(t.q('.foil-more'));

    const now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now + 25 * 60 * 60 * 1000);
    TestBed.inject(StandInData).want();
    arrive({ ...LIST(P), enabled: false });
    await t.settle();
    expect(TestBed.inject(StandInData).promo()).toBeNull();
    expect(t.reads('promo')).toBe('0 of 1');
    await t.close();
    await t.open(BASE);
    expect(t.reads('promo')).toBeNull();
  });
});

describe('CollectionPage: the read of the stand-in list (H-1765, PRICE-145)', () => {
  const one = { quantity: 1, byPrinting: { [P]: 1 } };

  // H-1764: the catalog load asks for the list, so these use the app's own CardData, not the harness's stand-in for it.
  for (const [name, signedIn, reads] of [
    ['signed in, prices on: the stand-in list once and the price document once', { showPrices: true }, [1, 1]],
    ['signed in, price switch off: the stand-in list once, the price document never', { showPrices: false }, [1, 0]],
    ['signed out: the price document once, the stand-in list never', undefined, [0, 1]],
  ] as const)
    it(`PRICE-145, PRICE-112 / SPEC-021 AC 42: reads when the page loads, ${name}; opening card details reads nothing more`, async () => {
      const list = vi.fn(async (): Promise<unknown> => LIST(P));
      const prices = vi.fn(async (): Promise<unknown> => null);
      const t = await page({
        card: one,
        ...(signedIn ? { signedIn } : {}),
        providers: [...reader(list), { provide: PRICE_READER, useValue: prices }, CardData, provideCardSnapshot(async () => snapshotOf(ION_CATALOG))],
      });
      const calls = () => [list.mock.calls.length, prices.mock.calls.length];
      await vi.waitFor(
        async () => {
          await t.settle();
          expect(t.tiles()).toEqual([BASE]);
          expect(calls()).toEqual(reads);
        },
        { timeout: 10_000 },
      );
      for (let i = 0; i < 2; i++) {
        await t.open(BASE);
        expect(t.reads('promo')).toBe(signedIn ? '0 of 1' : null);
        await t.close();
      }
      expect(calls()).toEqual(reads);
    });

  it('PRICE-145: a signed-out visitor\'s card details read nothing', async () => {
    const read = vi.fn(async () => LIST(P));
    const t = await page({ card: one, providers: reader(read) });
    await t.open(BASE);
    expect(read).not.toHaveBeenCalled();
    expect(t.reads('promo')).toBeNull();
  });
});

describe('CollectionPage: AC 105, which prints show the Promo row (H-1765, COLL-143 (b))', () => {
  const TOKEN = 'baron pit';
  const token: Pick<typeof ION_CATALOG, 'cards' | 'printings'> = {
    cards: { [TOKEN]: { ...(ION_CATALOG.cards[ION] as PlayableCard), cardKey: TOKEN, name: 'Baron Pit', printingIds: ['UNL-T01'], defaultPrintingId: 'UNL-T01' } },
    printings: { 'UNL-T01': { ...ION_CATALOG.printings[P], printingId: 'UNL-T01', cardKey: TOKEN, setCode: 'UNL', collectorNumber: 'T01', publicCode: 'UNL-T01' } },
  };
  const three = { quantity: 3, byPrinting: { [P]: 3 } };

  it('AC 105: listed OGN-012 reads "0 of 3"; OGN-012a, not listed, has neither row; UNL-T01 (no price entry) has a Foil row only', async () => {
    const t = await markPage({
      card: { quantity: 4, byPrinting: { [P]: 3, [ALT]: 1 } },
      cards: { [TOKEN]: { quantity: 1, byPrinting: { 'UNL-T01': 1 } } },
      catalog: token,
      providers: listed(P),
    });
    const rows = async (id: string) => {
      await t.open(id);
      const r = [t.reads('foil'), t.reads('promo'), document.querySelectorAll('mat-dialog-container .mark-row').length];
      await t.close();
      return r;
    };
    expect(await rows(BASE)).toEqual(['0 of 3', '0 of 3', 2]);
    expect(await rows(`p:${ALT}`)).toEqual([null, null, 0]);
    expect(await rows('p:UNL-T01')).toEqual(['0 of 1', null, 1]);
  });

  it('AC 105 / COLL-135 (l): OGN-012a not listed but marked promo: "1 of 1", $2.50, the tile\'s chip still "AA", told apart by the heading and the tile\'s name', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [ALT]: 1 }, marks: { [ALT]: { p: 1 } } }, providers: listed(P) });
    const tile = t.page().querySelector<HTMLElement>(`[data-entry="p:${ALT}~p"]`)!;
    expect(tile.closest('app-collection-tile')!.textContent).toContain('AA');
    expect(tile.getAttribute('aria-label')).toContain(', promo');
    await t.open(`p:${ALT}~p`);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
    expect(t.heading()).toMatch(/Promo/);
    expect(t.q('app-card-price')!.textContent).toContain('$2.50');
  });

  it('AC 105 / PRICE-146, SPEC-021 AC 43: the list off, missing, unusable or failed: no Promo row, the Foil row as before; a promo mark the user has stays visible and editable', async () => {
    const lists: (() => Promise<unknown>)[] = [
      async () => ({ ...LIST(P), enabled: false }),
      async () => null,
      async () => ({ ...LIST(P), schemaVersion: 2 }),
      async () => Promise.reject(new Error('offline')),
    ];
    for (const read of lists) {
      const t = await markPage({ card: three, providers: reader(read) });
      await t.open(BASE);
      expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 3', null]);
      TestBed.resetTestingModule();
      clearOverlays();
      const m = await markPage({ card: { ...three, marks: { [P]: { p: 1 } } }, providers: reader(read) });
      expect(m.tiles()).toEqual([BASE, `${BASE}~p`]);
      await m.open(`${BASE}~p`);
      expect(m.reads('promo')).toBe('1 of 3');
      m.press('promo', 1);
      await m.settle();
      expect(await m.marks()).toEqual({ [P]: { p: 2 } });
      TestBed.resetTestingModule();
      clearOverlays();
    }
  });

  it('AC 105: a stand-in printing has the row only with a promo copy', async () => {
    const id = 'SFD-R01';
    const standIn = { ...ION_CATALOG.printings[P], printingId: id, setCode: 'SFD', collectorNumber: 'R01', publicCode: id, variant: { kind: 'promo', label: null, evidence: null } } as unknown as Printing;
    for (const [marks, reads] of [[undefined, null], [{ [id]: { p: 1 } }, '1 of 1']] as const) {
      const t = await markPage({ card: { quantity: 1, byPrinting: { [id]: 1 }, ...(marks ? { marks } : {}) }, catalog: { cards: {}, printings: { [id]: standIn } }, providers: listed(P) });
      await t.open(t.tiles()[0]);
      expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 1', reads]);
      TestBed.resetTestingModule();
      clearOverlays();
    }
  });

  it('AC 105: copies with no printing follow the default printing: the row shows when OGN-012 is listed, and marks key u', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: {} }, providers: listed(P) });
    await t.open(`u:${ION}`);
    expect(t.reads('promo')).toBe('0 of 1');
    t.press('promo', 1);
    await t.settle();
    expect(await t.marks()).toEqual({ u: { p: 1 } });
  });

  it('AC 105 (price): Master stays $3.70 with one OGN-012 copy marked promo; Foil + on its PROMO tile makes $4.40', async () => {
    const t = await markPage({
      card: { quantity: 4, byPrinting: { [P]: 3, [ALT]: 1 } },
      cards: { [TOKEN]: { quantity: 1, byPrinting: { 'UNL-T01': 1 } } },
      catalog: token,
      providers: listed(P),
    });
    const total = () => t.page().querySelector('.header-total')!.textContent;
    expect(total()).toContain('$3.70');
    await t.open(BASE);
    t.press('promo', 1);
    await t.settle();
    expect(total()).toContain('$3.70');
    await t.close();
    await t.open(`${BASE}~p`);
    expect(t.q('app-card-price')!.textContent).toContain('$0.40');
    t.press('foil', 1);
    await t.settle();
    expect(t.heading()).toContain('Promo foil');
    expect(t.q('app-card-price')!.textContent).toContain('$1.10');
    expect(total()).toContain('$4.40');
  });

  it('AC 105 / COLL-143 (a): no row for a missing printing or with unreadable folders, though listed and marked; in Select mode no dialog opens', async () => {
    const gone = await markPage({ card: { quantity: 1, byPrinting: { 'OGN-005': 1 }, marks: { 'OGN-005': { p: 1 } } }, providers: listed('OGN-005') });
    await gone.open(gone.tiles()[0]);
    expect(gone.heading()).toContain('no longer found');
    expect(gone.q('.mark-row')).toBeNull();
    TestBed.resetTestingModule();
    clearOverlays();

    const unreadable = await markPage({ card: { ...three, marks: { [P]: { p: 1 } } }, foldersUnreadable: true, providers: listed(P) });
    await unreadable.open(BASE);
    expect(unreadable.heading()).toContain(P);
    expect(unreadable.q('.mark-row')).toBeNull();
    TestBed.resetTestingModule();
    clearOverlays();

    const select = await markPage({ card: three, providers: listed(P) });
    select.page().querySelector<HTMLElement>('.select-button')!.click();
    await select.settle();
    await select.open(BASE);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
  });
});

describe('CollectionPage: a battlefield, whose art is landscape (H-1765; RJ 2026-12-24: battlefields can be promos too)', () => {
  const FIELD = 'altar to unity';
  const F = 'OGN-275';
  const field: Pick<typeof ION_CATALOG, 'cards' | 'printings'> = {
    cards: { [FIELD]: { ...(ION_CATALOG.cards[ION] as PlayableCard), cardKey: FIELD, name: 'Altar to Unity', category: 'battlefield', printingIds: [F], defaultPrintingId: F } },
    printings: { [F]: { ...ION_CATALOG.printings[P], printingId: F, cardKey: FIELD, collectorNumber: '275', publicCode: F } },
  };
  const withField = (n: number, marks?: { p: number }, ...promo: string[]) =>
    markPage({
      card: { quantity: 1, byPrinting: { [P]: 1 } },
      cards: { [FIELD]: { quantity: n, byPrinting: { [F]: n }, ...(marks ? { marks: { [F]: marks } } : {}) } },
      catalog: field,
      providers: listed(...promo),
    });

  it('COLL-143 (a), (b) / AC 105: a listed battlefield has the Promo row directly under the Foil row, and + marks a copy', async () => {
    const t = await withField(2, undefined, F);
    await t.open(`p:${F}`);
    expect(t.q('.art-frame .art')!.classList).toContain('art--landscape');
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 2', '0 of 2']);
    expect(t.q('.foil-row')!.compareDocumentPosition(t.q('.promo-row')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    t.press('promo', 1);
    await t.settle();
    expect((await t.stores.collection.load())!.cards[FIELD].marks).toEqual({ [F]: { p: 1 } });
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 2', '1 of 2']);
  });

  it('COLL-143 (b) / AC 105: the same battlefield, not listed and with no promo copy, has no Promo row', async () => {
    const t = await withField(2, undefined, P);
    await t.open(`p:${F}`);
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 2', null]);
  });

  it('COLL-135 (f), (l): a battlefield tile with promo copies has one PROMO chip inside its landscape art, above the ×2; the unmarked tile has none', async () => {
    const t = await withField(3, { p: 2 });
    const art = (id: string) => t.page().querySelector(`[data-entry="${id}"] .art`)!;
    const chips = (id: string) => [...art(id).querySelectorAll('.ribbon')];
    expect(art(`p:${F}~p`).classList).toContain('art--landscape');
    expect(chips(`p:${F}~p`).map((c) => c.textContent!.trim())).toEqual(['PROMO']);
    expect(chips(`p:${F}~p`)[0].classList).toContain('ribbon--badge');
    expect(chips(`p:${F}`)).toEqual([]);
  });
});

describe('CollectionPage: changing marks (H-1765, COLL-144)', () => {
  it('COLL-144 (b), (d) / AC 104: from the FOIL tile Promo + makes the foil copy both, though an unmarked one is there; the dialog shows PROMO foil', async () => {
    const t = await markPage({ card: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } }, providers: listed(P) });
    await t.open(`${BASE}~f`);
    t.press('promo', 1);
    await t.settle();
    expect(await t.marks()).toEqual({ [P]: { fp: 1 } });
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['1 of 3', '1 of 3']);
    expect(t.heading()).toContain('OGN-012 Promo foil');
  });

  it('AC 106 / COLL-144 (e): one unmarked copy, Foil + then Promo + before the first save ends: foil and promo, both "1 of 1", PROMO foil shown', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, providers: listed(P) });
    await t.open(BASE);
    t.press('foil', 1);
    t.press('promo', 1);
    await t.settle();
    expect(await t.marks()).toEqual({ [P]: { fp: 1 } });
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['1 of 1', '1 of 1']);
    expect(t.heading()).toContain('OGN-012 Promo foil');
    expect(t.tiles()).toEqual([`${BASE}~fp`]);
  });

  it('COLL-143 (f) / AC 105: a promo change alone keeps the $0.40; Foil + on the PROMO tile makes it $1.10', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, providers: listed(P) });
    await t.open(BASE);
    const price = () => t.q('app-card-price')!.textContent;
    expect(price()).toContain('$0.40');
    const href = t.q('app-card-price a')!.getAttribute('href');
    t.press('promo', 1);
    await t.settle();
    expect(t.heading()).toContain('OGN-012 Promo');
    expect(price()).toContain('$0.40');
    expect(t.q('app-card-price a')!.getAttribute('href')).toBe(href);
    t.press('foil', 1);
    await t.settle();
    expect(price()).toContain('$1.10');
  });

  it.each<[string, (t: Awaited<ReturnType<typeof markPage>>) => unknown, number]>([
    ['Close', (t) => t.q('button[aria-label="Close"]')!.click(), 1],
    ['the backdrop', () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(), 1],
    ['Back', () => new Promise<void>((r) => (addEventListener('popstate', () => setTimeout(r, 0), { once: true }), history.back())), 1],
    ['Escape', (t) => t.q('.foil-box')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })), 0],
  ])('COLL-139 (d): a typed Foil count whose box never lost focus, then %s: one save, or none for Escape', async (_, leave, saves) => {
    const t = await markPage({ card: { quantity: 3, byPrinting: { [P]: 3 } }, providers: listed(P) });
    await t.open(BASE);
    const setMark = vi.spyOn(TestBed.inject(Copies), 'setMark');
    const box = t.q<HTMLInputElement>('.foil-box')!;
    box.value = '2';
    box.dispatchEvent(new Event('input'));
    await leave(t);
    box.dispatchEvent(new FocusEvent('blur')); // the box leaves with the dialog: nothing is saved twice
    await t.settle();
    expect(t.q('.foil-box')).toBeNull();
    expect(setMark).toHaveBeenCalledTimes(saves);
    expect(await t.marks()).toEqual(saves ? { [P]: { f: 2 } } : undefined);
  });

  it.each<['foil' | 'promo', object]>([
    ['foil', { f: 2 }],
    ['promo', { p: 2 }],
  ])('COLL-139 (d), COLL-143 (d): a typed %s count whose box never lost focus, then a deck link: one save, and the link is followed', async (mark, marks) => {
    const t = await markPage({
      card: { quantity: 3, byPrinting: { [P]: 3 } },
      decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { [P]: 1 } })],
      providers: listed(P),
    });
    await t.open(BASE);
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true); // the deck page is not part of this
    const setMark = vi.spyOn(TestBed.inject(Copies), 'setMark');
    const box = t.q<HTMLInputElement>(`.${mark}-box`)!;
    box.value = '2';
    box.dispatchEvent(new Event('input'));
    t.q('a.deck-link')!.click();
    box.dispatchEvent(new FocusEvent('blur')); // the box leaves with the dialog: nothing is saved twice
    await t.settle();
    expect(t.q(`.${mark}-box`)).toBeNull();
    expect(go).toHaveBeenCalledTimes(1);
    expect(String(go.mock.calls[0][0])).toBe(`/decks/${JINX}`);
    expect(setMark).toHaveBeenCalledTimes(1);
    expect(await t.marks()).toEqual({ [P]: marks });
  });

  it('COLL-139 (d), COLL-143 (d) / AC 106: a save that fails changes nothing: both rows show the stored numbers and a notice shows', async () => {
    const t = await markPage({ card: { quantity: 2, byPrinting: { [P]: 2 } }, providers: listed(P) });
    await t.open(BASE);
    t.stores.collection.save = () => Promise.reject(new Error('full'));
    t.press('promo', 1);
    await t.settle();
    expect(await t.marks()).toBeUndefined();
    expect([t.reads('foil'), t.reads('promo')]).toEqual(['0 of 2', '0 of 2']);
    expect(document.querySelector('mat-snack-bar-container')?.textContent).toContain('couldn’t be read');
  });
});
