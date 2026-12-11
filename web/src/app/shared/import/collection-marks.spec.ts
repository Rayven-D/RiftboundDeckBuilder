/**
 * SPEC-003 Collection Import 0.28.1 IMP-083 (H-1168): foil and promo marks on copies, the import side. RJ 2026-12-10:
 * "Track at least foil per printing and per card. Same card/prtinign can ben foiled or not. Not display for it yet",
 * "Track if a card is promo"; how (`marks` counts per copy key, the suffix words, the merge, Add / Replace) is
 * *default, proposed*. ACs 73, 74 and 77 on fixture F1; every line is invented, as the ACs give them.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { CollectionCatalogView } from '../../core/decks/types';
import { exportCollectionCsv } from '../collection/export-csv';
import type { StoredCollection } from '../storage/records';
import {
  type ImportCommitter,
  addToCollection,
  applyPicks,
  commitNotice,
  replaceCollection,
  resolveCollectionImport,
} from './collection-commit';
import { EMPTY_REVIEW_STATE, prepareDeckImport, reviewDeck } from './deck-import';
import { ImportDialog } from './import-dialog';
import { parseCardText, sourceLines } from './parse-card-list';
import { fixtureF1 } from './testing/fixture-f1';

const AT = '2026-12-10T12:00:00.000Z';
const resolve = (text: string, catalog: CollectionCatalogView = fixtureF1()) => resolveCollectionImport(parseCardText(text), catalog);

const AC73 = ['2 Fury Rune OGN-007a', '1 Fury Rune OGN-007a-Foil', '1 OGN-169-p', '1 Gust OGN-169-p-Foil', '1 Gust', '1 Gust OGN-169-Foil-p'].join('\n');
const AC73_CARDS = {
  'fury rune': { quantity: 3, byPrinting: { 'OGN-007a/298': 3 }, marks: { 'OGN-007a/298': { f: 1 } } },
  gust: { quantity: 3, byPrinting: {}, marks: { u: { p: 1, fp: 1 } } },
};

describe('SPEC-003 0.28.1 AC 73: suffix words set the marks; a merge adds them (IMP-083 (a), (b), (d), (e); IMP-064 (f), IMP-067 (1), (3), (4))', () => {
  it('AC 73: lines 1-2 OGN-007a/298 with no issue; 3 and 4 Gust with no printing and the promo notes; 5 Gust by name; 6 printing null and UNKNOWN_CARD', () => {
    const r = resolve(AC73);
    expect(r.lines!.map((l) => [l.line, l.status, l.resolved?.cardKey ?? null, l.resolved?.printingId ?? null, l.printing === null, l.issues.map((i) => i.code)])).toEqual([
      [1, 'resolved', 'fury rune', 'OGN-007a/298', false, []],
      [2, 'resolved', 'fury rune', 'OGN-007a/298', false, []],
      [3, 'resolved', 'gust', null, false, ['UNKNOWN_PRINTING']],
      [4, 'resolved', 'gust', null, false, ['UNKNOWN_PRINTING']],
      [5, 'resolved', 'gust', null, true, []],
      [6, 'error', null, null, true, ['UNKNOWN_CARD']],
    ]);
    expect(r.notes).toEqual([
      { line: 3, code: 'UNKNOWN_PRINTING', message: "OGN-169-p is a promo the card data doesn't have, so it was added as Gust with no printing." },
      { line: 4, code: 'UNKNOWN_PRINTING', message: "OGN-169-p-Foil is a promo the card data doesn't have, so it was added as Gust with no printing." },
    ]);
    expect(r.leftOut).toEqual([{ line: 6, code: 'UNKNOWN_CARD', message: 'No card named "Gust OGN-169-Foil-p" in the card data.' }]);
    expect([r.copies, r.cardCount]).toEqual([6, 2]);
  });

  it('AC 73: committed with Add to an empty collection, Fury Rune holds 1 foil of 3 and Gust 1 promo and 1 foil promo of 3; notice "Added 6 copies of 2 cards."', () => {
    const r = resolve(AC73);
    const written = addToCollection(null, r, AT);
    expect(written.cards).toStrictEqual(AC73_CARDS);
    expect(commitNotice('add', r, written)).toBe('Added 6 copies of 2 cards.');
  });

  it('IMP-083 (e): lines that differ only in their marks add their counts, raise no issue and are not duplicates', () => {
    const r = resolve('2 Fury Rune OGN-007a\n1 Fury Rune OGN-007a-Foil');
    expect(r.cards['fury rune']).toStrictEqual({ quantity: 3, byPrinting: { 'OGN-007a/298': 3 }, marks: { 'OGN-007a/298': { f: 1 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
  });

  it('IMP-083 (d): a line with no code, and a line the exact-name guard resolves, carry no mark', () => {
    expect(resolve('3 Gust').cards['gust']).toStrictEqual({ quantity: 3, byPrinting: {} });
    // An invented card whose name ends in a promo code, so the IMP-067 exact-name guard resolves the line by name.
    const catalog = fixtureF1();
    catalog.cards['gust ogn169p'] = { ...catalog.cards['gust'], cardKey: 'gust ogn169p', name: 'Gust OGN-169-p' };
    const guard = resolve('1 Gust OGN-169-p', catalog);
    expect(guard.lines![0]).toMatchObject({ printing: null, resolved: { cardKey: 'gust ogn169p', method: 'exact' } });
    expect(guard.cards).toStrictEqual({ 'gust ogn169p': { quantity: 1, byPrinting: {} } });
  });

  it('IMP-067 (4): the marks hold through the name fallback of IMP-069 (a): "1 Gust OGN-999-p-Foil" counts 1 Gust, unassigned, foil and promo, with UNKNOWN_PRINTING', () => {
    const r = resolve('1 Gust OGN-999-p-Foil');
    expect(r.cards).toStrictEqual({ gust: { quantity: 1, byPrinting: {}, marks: { u: { fp: 1 } } } });
    expect(r.notes.map((n) => [n.code, n.message])).toEqual([['UNKNOWN_PRINTING', "OGN-999-p-Foil isn't in the card data, so the card name was used."]]);
  });

  it('IMP-067 (4): the marks hold through a user pick in IMP-068 (b): the code\'s card keeps its printing and the foil mark; the name\'s card gets it on u', () => {
    const r = resolve('2 Hextech Ray OGN-007a-Foil');
    expect(r.toPick).toHaveLength(1);
    const code = applyPicks(r, new Map([[0, 'fury rune']]));
    expect(code.cards).toStrictEqual({ 'fury rune': { quantity: 2, byPrinting: { 'OGN-007a/298': 2 }, marks: { 'OGN-007a/298': { f: 2 } } } });
    const name = applyPicks(r, new Map([[0, 'hextech ray']]));
    expect(name.cards).toStrictEqual({ 'hextech ray': { quantity: 2, byPrinting: {}, marks: { u: { f: 2 } } } });
  });

  it('IMP-067 (4): a line left out (no pick) marks nothing', () => {
    const r = resolve('2 Hextech Ray OGN-007a-Foil');
    expect(applyPicks(r, new Map()).cards).toStrictEqual({});
  });
});

describe('SPEC-003 0.28.1 AC 74: Add adds marks, Replace sets them (IMP-083 (f))', () => {
  const ac73: StoredCollection = { schemaVersion: 1, updatedAt: AT, catalogVersion: 'x', cards: structuredClone(AC73_CARDS) };

  it('AC 74: Add of "1 Fury Rune OGN-007a-Foil" to AC 73\'s collection → quantity 4, OGN-007a/298 4, marks f 2; Gust unchanged', () => {
    const after = addToCollection(ac73, resolve('1 Fury Rune OGN-007a-Foil'), '2026-12-10T12:00:01.000Z');
    expect(after.cards['fury rune']).toStrictEqual({ quantity: 4, byPrinting: { 'OGN-007a/298': 4 }, marks: { 'OGN-007a/298': { f: 2 } } });
    expect(after.cards['gust']).toStrictEqual(AC73_CARDS.gust);
    expect(ac73.cards['fury rune']).toStrictEqual(AC73_CARDS['fury rune']); // the stored record is not changed in place
  });

  it('AC 74: Replace with "3 Fury Rune OGN-007a" → Fury Rune 3 with no marks; Gust is gone (the tombstone on sync) with no marks', () => {
    const after = replaceCollection(resolve('3 Fury Rune OGN-007a'), '2026-12-10T12:00:01.000Z');
    expect(after.cards).toStrictEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007a/298': 3 } } });
  });

  it('IMP-083 (f): Search for a card\'s list (IMP-082 (c)) adds unmarked copies: an Add with no marks keeps the stored marks as they are', () => {
    const list = { ...resolve('1 Fury Rune OGN-007a'), lines: undefined };
    const after = addToCollection(ac73, list, '2026-12-10T12:00:01.000Z');
    expect(after.cards['fury rune']).toStrictEqual({ quantity: 4, byPrinting: { 'OGN-007a/298': 4 }, marks: { 'OGN-007a/298': { f: 1 } } });
  });
});

describe('SPEC-003 0.28.1 AC 77: nothing shows a mark; old records load (IMP-083 (c), (j); IMP-055)', () => {
  const empty = { schemaVersion: 3 as const, updatedAt: '', tags: [], assignments: {} };
  const codes = { schemaVersion: 1 as const, updatedAt: '', codes: {} };

  it('AC 77: the export rows are "3,Fury Rune OGN 007a/298" and "3,Gust" (no -Foil, no promo word), the same as with no marks', () => {
    const cards = { 'fury rune': AC73_CARDS['fury rune'], gust: { quantity: 3, byPrinting: {}, marks: { u: { p: 1, fp: 1 } } } };
    const marked = exportCollectionCsv({ catalog: fixtureF1(), tags: empty, printingCodes: codes, collection: { schemaVersion: 1, updatedAt: AT, catalogVersion: 'x', cards } });
    const plain = exportCollectionCsv({
      catalog: fixtureF1(),
      tags: empty,
      printingCodes: codes,
      collection: {
        schemaVersion: 1,
        updatedAt: AT,
        catalogVersion: 'x',
        cards: { 'fury rune': { quantity: 3, byPrinting: { 'OGN-007a/298': 3 } }, gust: { quantity: 3, byPrinting: {} } },
      },
    });
    expect(marked.csv.split(/\r?\n/).filter(Boolean).slice(1)).toEqual(['3,Fury Rune OGN 007a/298', '3,Gust']);
    expect(marked).toEqual(plain);
    expect(marked.csv.toLowerCase()).not.toMatch(/foil|promo/);
  });
});

describe('SPEC-006 0.33 DECK-015: the deck import ignores marks (IMP-083 (l))', () => {
  it('DECK-015: "-Foil" and a promo word resolve the card as any code does; the deck keeps cards only, with no mark field and no added note', () => {
    const text = 'Main Deck:\n2 Fury Rune OGN-007a-Foil\n1 OGN-169-p-Foil\n2 Lightning Rush VEN-156';
    const p = prepareDeckImport(parseCardText(text, { deck: true }), sourceLines(text), fixtureF1());
    const r = reviewDeck(p, EMPTY_REVIEW_STATE, new Date(2026, 11, 10));
    expect(r.draft.main.map((c) => [c.cardKey, c.qty])).toEqual([
      ['fury rune', 2],
      ['gust', 1],
      ['lightning rush', 2],
    ]);
    expect(JSON.stringify(r.draft)).not.toMatch(/"marks"|"m":|foil/i);
  });
});

describe('SPEC-003 0.28.1 AC 73 / IMP-083 (j): the review step adds no foil or promo text (H-1169)', () => {
  type Fixture = ComponentFixture<ImportDialog>;
  function open(): Fixture {
    const catalog = fixtureF1();
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit: vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'written' }),
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), updateSize: vi.fn() } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return f;
  }
  async function settle(f: Fixture): Promise<void> {
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    f.detectChanges();
  }

  it('AC 73: "Ready: 6 copies of 2 cards.", Check these lists only the two promo notes, line 6 is left out as typed, and no other text or accessible name says foil or promo', async () => {
    const f = open();
    const el: HTMLElement = f.nativeElement;
    const box = el.querySelector('textarea')!;
    box.value = AC73;
    box.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    f.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Continue')!.click();
    await settle(f);
    const text = el.textContent!.replace(/\s+/g, ' ');
    expect(el.querySelector('.totals')!.textContent!.trim()).toBe('Ready: 6 copies of 2 cards.');
    const allowed = [
      "OGN-169-p is a promo the card data doesn't have, so it was added as Gust with no printing.",
      "OGN-169-p-Foil is a promo the card data doesn't have, so it was added as Gust with no printing.",
      'No card named "Gust OGN-169-Foil-p" in the card data.',
    ];
    for (const a of allowed) expect(text).toContain(a);
    expect(text.match(/is a promo the card data/g)).toHaveLength(2);
    const rest = allowed.reduce((t, a) => t.split(a).join(''), text);
    expect(rest).not.toMatch(/foil|promo/i);
    const names = [...el.querySelectorAll('[aria-label],[title]')].map((n) => `${n.getAttribute('aria-label') ?? ''} ${n.getAttribute('title') ?? ''}`).join(' ');
    expect(names).not.toMatch(/foil|promo/i);
  });
});
