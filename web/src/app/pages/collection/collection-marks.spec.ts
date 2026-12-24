/**
 * SPEC-007 0.49 COLL-139, COLL-140, COLL-143, COLL-144, ACs 96, 104 to 106 (H-1765; RJ 2026-12-24: a promo control beside
 * the foil one, shown only for a printing that has a promo version or of which the user has a promo copy, and staying
 * while the dialog is open) on the rendered Collection page with the app's own stores. The list of printings with a promo
 * version is given here; the app has none yet.
 */
import { signal } from '@angular/core';
import { PROMO_PRINTINGS } from '../../core/prices/promo-printings';
import { ION, JINX, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { ALT, P, clearOverlays, markPage } from './testing/mark-page';

const listed = (...ids: string[]) => [{ provide: PROMO_PRINTINGS, useValue: signal(ids) }];
const BASE = `p:${P}`;

afterEach(clearOverlays);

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

  it('COLL-143 (b): a list that arrives while the dialog is open adds the row under the Foil row; one that goes again does not take it away', async () => {
    const list = signal<readonly string[] | null>(null);
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, providers: [{ provide: PROMO_PRINTINGS, useValue: list }] });
    await t.open(BASE);
    expect(t.reads('promo')).toBeNull();
    list.set([P]);
    await t.settle();
    expect(t.reads('promo')).toBe('0 of 1');
    expect(t.q('.foil-row')!.nextElementSibling).toBe(t.q('.promo-row'));
    list.set(null);
    await t.settle();
    expect(t.reads('promo')).toBe('0 of 1');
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
