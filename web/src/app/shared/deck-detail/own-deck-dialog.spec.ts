import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import type { OwnDeckCard, OwnDeckList, OwnDeckOutcome } from '../import/own-deck';
import { type OwnDeckDialogData, type OwnDeckDialogResult, openOwnDeckDialog } from './own-deck-dialog';
import type { OwnDeckAbout } from './own-deck-view';

/** H-1104: the "I own this deck" review, SPEC-005 OWN-175 to OWN-177 (ACs 102 to 105). */
const card = (cardKey: string, name: string, amount: number): OwnDeckCard => ({ cardKey, name, printingId: `p-${cardKey}`, amount, count: amount });
const ION: OwnDeckList = { cards: [card('ion arc', 'Ion Arc', 2)], leftOut: [] };
const ABOUT: OwnDeckAbout = { free: 3, cards: new Map([['ion arc', { imageUrl: null, landscape: false, note: '3 in other decks' }]]) };

const root = () => document.querySelector<HTMLElement>('app-own-deck-dialog')!;
const q = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel);
const text = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const add = () => q<HTMLButtonElement>('.hit')!;
const minus = () => q<HTMLButtonElement>('.minus')!;
const cancel = () => q<HTMLButtonElement>('.own-deck-cancel')!;
const confirm = () => q<HTMLButtonElement>('.own-deck-confirm')!;

async function flush(rounds = 4): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < rounds; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

async function open(over: Partial<OwnDeckDialogData> = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  const commits: OwnDeckList[] = [];
  const ended: OwnDeckOutcome[] = [];
  let finish: (out: OwnDeckOutcome) => void = () => undefined;
  const results: (OwnDeckDialogResult | undefined)[] = [];
  const ref = openOwnDeckDialog(TestBed.inject(MatDialog), {
    list: ION,
    about: () => ABOUT,
    commit: (list) => {
      commits.push(list);
      return new Promise((resolve) => (finish = resolve));
    },
    reload: async () => undefined,
    endedAfterClose: (out) => ended.push(out),
    ...over,
  });
  ref.afterClosed().subscribe((r) => results.push(r));
  await flush();
  return { ref, commits, ended, results, finish: (out: OwnDeckOutcome) => finish(out) };
}

describe('OwnDeckDialog (H-1104)', () => {
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('OWN-175 (a) to (g) / OWN-177 (a) AC 102: title, text, one tile per card, the left-out lines, Cancel and the focused primary', async () => {
    await open({ list: { ...ION, leftOut: [{ cardKey: 'old card', name: 'Old Card', reason: 'not-in-card-data' }] } });
    expect(text(q('h2'))).toBe('I own this deck');
    expect(text(q('.lede'))).toBe('These go into your collection and this deck. 3 free copies go in too.');
    expect(Array.from(root().querySelectorAll('.left-out')).map(text)).toEqual(['Not in the card data, so not added: Old Card.']);
    expect(root().querySelectorAll('app-card-count-tile')).toHaveLength(1);
    expect(text(q('.name'))).toBe('Ion Arc, 2 copies');
    expect(text(q('.note'))).toBe('3 in other decks');
    expect([text(cancel()), text(confirm())]).toEqual(['Cancel', 'Add 2 copies']);
    expect(document.activeElement).toBe(confirm());
  });

  it('OWN-175 (d), (g) AC 102: − twice gives a dimmed + and a disabled "Add 0 copies", the free line stays; three card presses give 2, never 3', async () => {
    const { commits } = await open();
    minus().click();
    await flush();
    expect(text(confirm())).toBe('Add 1 copy');
    minus().click();
    minus().click();
    await flush();
    expect(q('.badge.slate')).not.toBeNull();
    expect(q('.art--none')).not.toBeNull();
    expect(minus().getAttribute('aria-disabled')).toBe('true');
    expect([text(confirm()), confirm().getAttribute('aria-disabled')]).toEqual(['Add 0 copies', 'true']);
    expect(text(q('.lede'))).toContain('3 free copies go in too.');
    confirm().click();
    expect(commits).toEqual([]);
    for (let i = 0; i < 3; i++) add().click();
    await flush();
    expect(text(q('.name'))).toBe('Ion Arc, 2 copies');
    expect(add().getAttribute('aria-disabled')).toBe('true');
  });

  it('OWN-177 (b), (c) AC 105: the tab order is the card, its −, Cancel, the primary', async () => {
    await open();
    expect(Array.from(root().querySelectorAll('button')).map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Add 1 Ion Arc', 'Remove 1 Ion Arc', 'Cancel', 'Add 2 copies']);
  });

  it('OWN-177 (d) AC 105: a change is announced politely; of quick presses only the latest', async () => {
    await open();
    const status = () => text(q('.count-status'));
    minus().click();
    minus().click();
    add().click();
    await flush();
    expect(status()).toBe('');
    await vi.waitFor(async () => {
      await flush(1);
      expect(status()).toBe('Ion Arc: 1.');
    });
  });

  it('OWN-176 (a) AC 103: the numbers shown are committed once and a written result closes', async () => {
    const { commits, finish, results, ended } = await open();
    minus().click();
    await flush();
    confirm().click();
    confirm().click();
    await flush();
    expect(commits.map((l) => l.cards.map((c) => [c.cardKey, c.count]))).toEqual([[['ion arc', 1]]]);
    finish({ status: 'written' });
    await flush();
    expect([results, ended]).toEqual([['added'], []]);
  });

  it('OWN-176 (b) AC 104: while saving, "Saving…", both actions disabled but focusable, the tile does nothing', async () => {
    await open();
    confirm().focus();
    confirm().click();
    await flush();
    expect(text(confirm())).toBe('Saving…');
    expect([cancel(), confirm(), add(), minus()].map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true', 'true', 'true']);
    expect(document.activeElement).toBe(confirm());
    minus().click();
    cancel().click();
    await flush();
    expect(text(q('.name'))).toBe('Ion Arc, 2 copies');
  });

  it('OWN-176 (b) AC 104: closed while saving, the write goes on and its end is handed to the page', async () => {
    const { ref, finish, results, ended } = await open();
    confirm().click();
    ref.close(); // Escape, Back, the backdrop and a swipe close it like this
    await flush();
    expect([results, ended]).toEqual([[undefined], []]);
    finish({ status: 'error', message: "Couldn't save. Try again." });
    await flush();
    expect(ended).toEqual([{ status: 'error', message: "Couldn't save. Try again." }]);
  });

  it('OWN-176 (c) AC 104: a failed write keeps the numbers and shows its message above the actions as an alert', async () => {
    const { finish, results } = await open();
    minus().click();
    confirm().click();
    finish({ status: 'error', message: "Couldn't save. Try again." });
    await flush();
    const alert = q('[role="alert"]')!;
    expect(text(alert)).toBe("Couldn't save. Try again.");
    expect(alert.querySelector('app-icon')).not.toBeNull();
    expect(alert.compareDocumentPosition(cancel()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect([text(confirm()), confirm().getAttribute('aria-disabled')]).toEqual(['Add 1 copy', null]);
    expect(results).toEqual([]);
  });

  it('OWN-176 (d) AC 104: changed elsewhere, the new numbers, lines and "Decks changed. Try again." show', async () => {
    let about = ABOUT;
    const { finish } = await open({ about: () => about, reload: async () => void (about = { ...ABOUT, free: 4 }) });
    confirm().click();
    finish({ status: 'changed', list: { cards: [card('ion arc', 'Ion Arc', 1)], leftOut: [] } });
    await flush();
    expect(text(q('.name'))).toBe('Ion Arc, 1 copy');
    expect(text(q('.lede'))).toContain('4 free copies go in too.');
    expect(text(q('.changed'))).toBe('Decks changed. Try again.');
    expect(q('.changed')!.closest('[role="status"]')).not.toBeNull();
    expect(text(confirm())).toBe('Add 1 copy');
  });

  it('OWN-176 (d): nothing left to add, no tile and a disabled "Add 0 copies"; refused, the review closes', async () => {
    const { finish, results } = await open();
    confirm().click();
    finish({ status: 'nothing', list: { cards: [], leftOut: [] } });
    await flush();
    expect(root().querySelectorAll('app-card-count-tile')).toHaveLength(0);
    expect([text(confirm()), confirm().getAttribute('aria-disabled')]).toEqual(['Add 0 copies', 'true']);
    cancel().click();
    await flush();
    expect(results).toEqual([undefined]);
  });

  it('OWN-176 (d): an action no longer offered closes the review as refused', async () => {
    const { finish, results } = await open();
    confirm().click();
    finish({ status: 'refused', reason: 'locked' });
    await flush();
    expect(results).toEqual(['refused']);
  });
});
