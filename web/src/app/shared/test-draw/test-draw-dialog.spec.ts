/** SPEC-023 Test draw: the dialog (DRAW-010 to DRAW-016). */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { statsFixtureCatalog, statsFixtureDeck } from '../../core/decks/deck-stats-fixtures';
import type { DeckCard } from '../../core/decks/types';
import { TEST_DRAW_LOAD_FAILED, openTestDraw, type TestDrawData } from './open-test-draw';
import { noticeOptions } from '../sync/notice';
import { TEST_DRAW_RANDOM } from './test-draw-dialog';

const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const box = () => document.querySelector<HTMLElement>('mat-dialog-container')!;
const cards = () => Array.from(box().querySelectorAll<HTMLButtonElement>('button.card'));
const labels = () => cards().map((c) => c.getAttribute('aria-label'));
const pressed = () => cards().map((c) => c.getAttribute('aria-pressed') === 'true');
const locked = () => cards().map((c) => c.getAttribute('aria-disabled') === 'true');
const action = (name: string) => Array.from(box().querySelectorAll<HTMLButtonElement>('mat-dialog-actions button')).find((b) => text(b) === name);
const press = (b: HTMLElement | undefined) => {
  b!.click();
  TestBed.tick();
};

let button: HTMLButtonElement;

/** `inOrder`: no card moves in the shuffle, so the hand is A, A, A, B and the next cards are B, C, D, E, E, F, G, G. */
async function open(data: Partial<TestDrawData> = {}, random = () => 0.999999) {
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: TEST_DRAW_RANDOM, useValue: random },
    ],
  });
  await openTestDraw(TestBed.inject(MatDialog), TestBed.inject(MatSnackBar), { main: statsFixtureDeck().main, catalog: statsFixtureCatalog(), ...data }, button);
  await new Promise((r) => setTimeout(r));
  TestBed.tick();
}

const main = (qty: number): DeckCard[] => [{ cardKey: 'st-a', name: 'Fixture A', qty }];

describe('SPEC-023 TestDrawDialog', () => {
  beforeEach(() => {
    button = document.createElement('button');
    document.body.append(button);
  });
  afterEach(async () => {
    TestBed.inject(MatDialog).closeAll();
    await new Promise((r) => setTimeout(r));
    button.remove();
  });

  it('DRAW-012 / DRAW-013 / AC 4 opens with 4 cards, each with its energy, and Close, New draw, Mulligan', async () => {
    await open();
    expect(text(box().querySelector('h2'))).toBe('Test draw');
    expect(labels()).toEqual(['Fixture A, Energy 1', 'Fixture A, Energy 1', 'Fixture A, Energy 1', 'Fixture B, Energy 2']);
    expect(cards().map((c) => text(c.querySelector('.energy')))).toEqual(['Energy 1', 'Energy 1', 'Energy 1', 'Energy 2']);
    expect(text(box().querySelector('.hint'))).toBe('Choose up to 2 cards to mulligan.');
    expect(Array.from(box().querySelectorAll('mat-dialog-actions button')).map(text)).toEqual(['Close', 'New draw', 'Mulligan']);
    expect(action('Mulligan')!.getAttribute('aria-disabled')).toBe('true');
  });

  it('DRAW-003 / DRAW-014 / AC 5 a third card can not be chosen; a chosen one can be let go', async () => {
    await open();
    press(cards()[0]);
    press(cards()[3]);
    expect(pressed()).toEqual([true, false, false, true]);
    expect(locked()).toEqual([false, true, true, false]);
    // The line says why, and the cards that can't be chosen point to it.
    expect(text(box().querySelector('.hint'))).toBe('2 chosen. Unselect one to choose another.');
    expect(cards().map((c) => c.getAttribute('aria-describedby'))).toEqual([null, 'test-draw-hint', 'test-draw-hint', null]);
    press(cards()[1]);
    expect(pressed()).toEqual([true, false, false, true]);
    press(cards()[0]);
    expect(pressed()).toEqual([false, false, false, true]);
    expect(locked()).toEqual([false, false, false, false]);
  });

  it('DRAW-003 / DRAW-014 / AC 6 Mulligan replaces the chosen cards once, says what was drawn, and New draw allows it again', async () => {
    await open();
    press(action('Mulligan')); // nothing chosen: nothing happens
    expect(text(box().querySelector('.hint'))).toBe('Choose up to 2 cards to mulligan.');
    press(cards()[0]);
    press(cards()[3]);
    press(action('Mulligan'));
    expect(labels()).toEqual(['Fixture B, Energy 2', 'Fixture A, Energy 1', 'Fixture A, Energy 1', 'Fixture C, Energy 2']);
    expect(pressed()).toEqual([false, false, false, false]);
    expect(locked()).toEqual([true, true, true, true]);
    expect(text(box().querySelector('.hint'))).toBe('Mulligan used. One per hand.');
    expect(text(box().querySelector('[role="status"]'))).toBe('Drew Fixture B; Fixture C.');
    press(cards()[1]);
    expect(pressed()).toEqual([false, false, false, false]);
    expect(action('Mulligan')!.getAttribute('aria-disabled')).toBe('true');

    press(action('New draw'));
    expect(text(box().querySelector('.hint'))).toBe('Choose up to 2 cards to mulligan.');
    expect(text(box().querySelector('[role="status"]'))).toBe('New hand: Fixture A; Fixture A; Fixture A; Fixture B.');
    expect(locked()).toEqual([false, false, false, false]);
  });

  it('DRAW-004 New draw clears the chosen cards', async () => {
    await open();
    press(cards()[0]);
    press(action('New draw'));
    expect(pressed()).toEqual([false, false, false, false]);
    expect(action('Mulligan')!.getAttribute('aria-disabled')).toBe('true');
  });

  it('DRAW-006 / AC 3 fewer than 4 Main Deck cards: one line and Close only', async () => {
    await open({ main: main(3) });
    expect(cards()).toHaveLength(0);
    expect(text(box().querySelector('.hint'))).toBe("Add at least 4 Main Deck cards to test a draw. The Chosen Champion doesn't count.");
    expect(Array.from(box().querySelectorAll('mat-dialog-actions button')).map(text)).toEqual(['Close']);
  });

  it('DRAW-006 / AC 3 with 5 cards 1 can be chosen, with 4 none', async () => {
    await open({ main: main(5) });
    expect(text(box().querySelector('.hint'))).toBe('Choose 1 card to mulligan.');
    press(cards()[0]);
    expect(locked()).toEqual([false, true, true, true]);
    expect(text(box().querySelector('.hint'))).toBe('1 chosen. Unselect it to choose another.');
    TestBed.inject(MatDialog).closeAll();
    await new Promise((r) => setTimeout(r));
    TestBed.resetTestingModule();
    await open({ main: main(4) });
    expect(text(box().querySelector('.hint'))).toBe('No cards left in the deck to mulligan.');
    expect(locked()).toEqual([true, true, true, true]);
  });

  it('DRAW-012 each card shows the picture of its default printing, not of another one', async () => {
    const catalog = statsFixtureCatalog();
    const p = catalog.printings['st-a-p1'];
    p.art = { ...p.art, thumbnailUrl: 'https://example.test/default.png' };
    catalog.printings['st-a-p2'] = { ...p, printingId: 'st-a-p2', art: { ...p.art, thumbnailUrl: 'https://example.test/other.png' } };
    catalog.cards['st-a'] = { ...catalog.cards['st-a'], printingIds: ['st-a-p2', 'st-a-p1'] };
    await open({ main: main(4), catalog });
    expect(cards().map((c) => c.querySelector('img.card-image')!.getAttribute('src'))).toEqual(new Array(4).fill('https://example.test/default.png'));
  });

  it('DRAW-012 a card missing from the card data, or no card data at all, shows its stored name and "Energy unknown"', async () => {
    await open({ main: [{ cardKey: 'gone', name: 'Old Card', qty: 4 }], catalog: null });
    expect(labels()).toEqual(new Array(4).fill('Old Card, Energy unknown'));
  });

  it('DRAW-016 opens once for two quick presses, and not at all when the button is gone', async () => {
    const [dialog, notices] = [TestBed.inject(MatDialog), TestBed.inject(MatSnackBar)];
    const data: TestDrawData = { main: main(10), catalog: null };
    await Promise.all([openTestDraw(dialog, notices, data, button), openTestDraw(dialog, notices, data, button)]);
    expect(dialog.openDialogs).toHaveLength(1);
    dialog.closeAll();
    await new Promise((r) => setTimeout(r, 300));
    button.remove();
    await openTestDraw(dialog, notices, data, button);
    expect(dialog.openDialogs).toHaveLength(0);
  });

  it('AC 9 / DRAW-016 its code can not load: an error notice says so, nothing opens, and the next press asks for it again; no notice once the page is left', async () => {
    const [dialog, notices] = [TestBed.inject(MatDialog), TestBed.inject(MatSnackBar)];
    const shown = vi.spyOn(notices, 'open');
    const data: TestDrawData = { main: main(10), catalog: null };
    const offline = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));
    await openTestDraw(dialog, notices, data, button, offline);
    expect(shown.mock.calls).toEqual([[TEST_DRAW_LOAD_FAILED, 'OK', noticeOptions('error')]]);
    expect(dialog.openDialogs).toHaveLength(0);
    await openTestDraw(dialog, notices, data, button);
    expect(dialog.openDialogs).toHaveLength(1);
    button.remove();
    await openTestDraw(dialog, notices, data, button, offline);
    expect(shown).toHaveBeenCalledTimes(1);
    notices.dismiss();
  });
});
