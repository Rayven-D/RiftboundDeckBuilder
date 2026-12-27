import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import type { CommitHooks, CommitOutcome, PreparedOk } from '../import/collection-commit';
import type { FillAnswer, FillStep } from '../import/fill-step';
import { SetChecklistDialog, setChecklistDialogConfig, type SetChecklistDialogData, type SetChecklistResult } from './set-checklist-dialog';
import { ION, RAD1, checklistCatalog } from './testing/checklist-fixtures';

@Component({ template: '' })
class Blank {}

const LIMIT = 'You can add up to 99 copies of one printing at once.';
const step: FillStep = {
  mode: 'add',
  plan: {} as FillStep['plan'],
  groups: [{ deckId: 'd1', deckName: 'Jinx Aggro', rows: [{ card: 'Ion Arc', count: '2', from: 'From Card Inbox' }] }],
  total: '2 copies into 1 deck.',
};

const root = () => document.querySelector<HTMLElement>('app-set-checklist-dialog');
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root()!.querySelector<T>(sel);
const $$ = (sel: string) => Array.from(root()!.querySelectorAll<HTMLElement>(sel));
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const grid = (sel = '.set-grid') => $$(`${sel} .no`).map(text);
const tile = (id: string, sel = '.set-grid') => $(`${sel} > li[data-printing="${id}"]`)!;
const hit = (id: string, sel?: string) => tile(id, sel).querySelector<HTMLButtonElement>('.hit')!;
const minus = (id: string, sel?: string) => tile(id, sel).querySelector<HTMLButtonElement>('.minus');
const tag = (id: string, sel?: string) => {
  const b = tile(id, sel).querySelector('.badge')!;
  return b.classList.contains('slate') ? '+' : text(b);
};
const box = () => $<HTMLInputElement>('.number-box')!;
const ringed = () => $$('.set-grid .face--ringed').map((f) => text(f.closest('li')!.querySelector('.no')));
const foot = () => $$('.foot-row > *').map(text);
const button = (label: string) => $$('button').find((b) => text(b) === label) as HTMLButtonElement;
const status = () => text($('.checklist-status'));
const confirm = () => document.querySelector<HTMLElement>('app-confirm-dialog');
const confirmButton = (label: string) => Array.from(confirm()!.querySelectorAll('button')).find((b) => text(b) === label)!;

async function settle(ms = 0): Promise<void> {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(ms);
  TestBed.tick();
}

describe('H-1101 Set checklist (SPEC-014 SEARCH-075 to SEARCH-079 and SEARCH-082, ACs 29 to 34; SPEC-003 IMP-086)', () => {
  let dialog: MatDialog;
  /** What the page keeps between two openings. */
  let lastSet: string | null = null;
  beforeEach(() => {
    vi.useFakeTimers();
    lastSet = null;
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
      ],
    });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  async function open(o: { commit?: SetChecklistDialogData['commit']; standIns?: boolean; set?: string; owned?: () => number } = {}) {
    if (o.set) lastSet = o.set;
    const calls: PreparedOk[] = [];
    const failed = vi.fn();
    const data: SetChecklistDialogData = {
      catalog: checklistCatalog(o.standIns ?? true),
      phone: false,
      lastSet,
      rememberSet: (code) => (lastSet = code),
      ownedCopies: (id) => (id === ION ? (o.owned?.() ?? 3) : 0),
      commit: async (p, h) => {
        calls.push(p);
        return o.commit ? o.commit(p, h) : { status: 'written' };
      },
      failedAfterClose: failed,
    };
    const ref = dialog.open<SetChecklistDialog, SetChecklistDialogData, SetChecklistResult>(SetChecklistDialog, { ...setChecklistDialogConfig(false), data });
    const closed = vi.fn();
    ref.afterClosed().subscribe(closed);
    await settle();
    return { ref, closed, calls, failed };
  }

  async function press(b: HTMLElement | null | undefined, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) {
      b!.click();
      await settle();
    }
  }
  async function type(value: string, wait = 200): Promise<void> {
    box().value = value;
    box().dispatchEvent(new Event('input'));
    await settle(wait);
  }
  async function enter(): Promise<void> {
    box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
  }
  async function escape(): Promise<void> {
    (root() ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    await settle(50);
  }
  async function pickSet(name: string): Promise<string[]> {
    $('.set-select .mat-mdc-select-trigger')!.click();
    await settle(50);
    const options = Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
    const labels = options.map((o) => text(o).replace(', ', ' '));
    options.find((o) => text(o).startsWith(name))!.click();
    await settle(50);
    return labels;
  }
  /** Ion Arc x 2 in Origins, then Zap x 1 in Radiance (AC 32's list). */
  async function threeCopies(): Promise<void> {
    await press(hit(ION), 2);
    await pickSet('Radiance');
    await press(hit(RAD1));
  }

  it('SEARCH-082 (a), (c), (d) / SEARCH-079 (a): titled "Set checklist"; no search bar, sort, filters, count line or Show more; the grid is a list named after the set', async () => {
    await open();
    expect(text($('h2'))).toBe('Set checklist');
    expect($$('app-card-search, .sort-select, .filter-button, app-add-cards-body, app-add-cards-tile')).toHaveLength(0);
    expect($('.set-grid')!.getAttribute('aria-label')).toBe('Radiance');
    expect(root()!.querySelector('.sheet-body .bar, .sheet-body .foot-row')).toBeNull(); // only the grid scrolls
  });

  it('SEARCH-075 (a), (b), (c) / AC 29: opens on Radiance; the menu has Radiance 1 and Origins 6; Origins shows six printings; opened again it shows Origins', async () => {
    const first = await open();
    expect(grid()).toEqual(['001']);
    expect(await pickSet('Origins')).toEqual(['Radiance 1', 'Origins 6']);
    expect(grid()).toEqual(['007', '007a', '007b', '012', '131', 'T01']);
    expect(text($$('.set-grid > li')[2].querySelector('.note'))).toBe('Stand-in picture');
    expect($$('.set-grid .note')).toHaveLength(1);
    expect($$('.set-grid .art--landscape')).toHaveLength(1);
    expect($$('.set-grid > li')[5].querySelector('.art--landscape')).not.toBeNull();
    first.ref.close();
    await settle(50);
    await open();
    expect($('.set-grid')!.getAttribute('aria-label')).toBe('Origins');
  });

  it('SEARCH-075 (b), (c) / AC 29: with the stand-in list off Origins has 5; an unknown remembered set opens the newest', async () => {
    const o = await open({ standIns: false, set: 'OGN' });
    expect(grid()).toEqual(['007', '007a', '012', '131', 'T01']);
    o.ref.close();
    await settle(50);
    await open({ set: 'XXX' });
    expect($('.set-grid')!.getAttribute('aria-label')).toBe('Radiance');
  });

  it('SEARCH-076 (b) to (e), (g) / AC 30: 012 shows "Own 3", + and no −; two taps ×2, still "Own 3", no other tile rebuilt, nothing written; − twice back to +', async () => {
    const o = await open({ set: 'OGN' });
    expect(text(tile(ION).querySelector('.no'))).toBe('012');
    expect(text(tile(ION).querySelector('.own'))).toContain('Own 3');
    expect($$('.set-grid .own')).toHaveLength(1);
    expect([tag(ION), minus(ION)]).toEqual(['+', null]);
    expect($$('.set-grid .name')).toHaveLength(0); // no name under the picture
    const parts = () => $$('.set-grid > li').flatMap((li) => [li, li.querySelector('img'), li.querySelector('.hit')]);
    const before = parts();
    await press(hit(ION), 2);
    expect(tag(ION)).toBe('×2');
    expect(text(tile(ION).querySelector('.own'))).toContain('Own 3');
    const after = parts();
    expect(after).toHaveLength(before.length);
    expect(after.every((e, i) => e === before[i])).toBe(true); // the same elements, not equal ones
    expect($$('.set-grid .minus')).toHaveLength(1);
    expect(o.calls).toEqual([]);
    await press(minus(ION));
    expect(tag(ION)).toBe('×1');
    await press(minus(ION));
    expect([tag(ION), minus(ION)]).toEqual(['+', null]);
  });

  it('SEARCH-076 (d): two presses before the screen is drawn again add two', async () => {
    await open({ set: 'OGN' });
    hit(ION).click();
    hit(ION).click();
    await settle();
    expect(tag(ION)).toBe('×2');
  });

  it('SEARCH-076 (f) / AC 30: at 99 the card is aria-disabled with the limit on it and announced; − takes it to 98', async () => {
    await open({ set: 'OGN' });
    await press(hit(ION), 99);
    expect(tag(ION)).toBe('×99');
    expect(hit(ION).getAttribute('aria-disabled')).toBe('true');
    const help = tile(ION).querySelector('.help')!;
    expect(text(help)).toBe(LIMIT);
    expect(hit(ION).getAttribute('aria-describedby')).toBe(help.id);
    await press(hit(ION));
    await settle(400);
    expect([tag(ION), status()]).toEqual(['×99', LIMIT]);
    await press(minus(ION));
    expect(tag(ION)).toBe('×98');
    expect(tile(ION).querySelector('.help')).toBeNull();
    expect(hit(ION).getAttribute('aria-disabled')).toBeNull();
  });

  it('SEARCH-077 (a) / SEARCH-079 (c): the No. box: numeric, "No.", its accessible name, a tap selects its text; above 40rem focus opens in it, on a phone on the sheet', async () => {
    await open({ set: 'OGN' });
    expect([box().inputMode || box().getAttribute('inputmode'), box().placeholder, box().getAttribute('aria-label')]).toEqual(['numeric', 'No.', 'Card number. Enter adds 1.']);
    await type('12');
    box().setSelectionRange(1, 1);
    box().click();
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, 2]);
    expect(setChecklistDialogConfig(false).autoFocus).toBe('.number-box');
    expect(setChecklistDialogConfig(true).autoFocus).toBe('dialog');
  });

  it('SEARCH-077 (b), (c), (d) / AC 31: "7" rings 007 alone after 150 ms, nothing before; Enter adds it and selects the text; every form finds its card', async () => {
    await open({ set: 'OGN' });
    await type('7', 100);
    expect(ringed()).toEqual([]);
    await settle(60);
    expect(ringed()).toEqual(['007']);
    await settle(400);
    expect(status()).toBe("Kai'Sa, Survivor, OGN 007.");
    await enter();
    expect(tag($$('.set-grid > li')[0].dataset['printing']!)).toBe('×1');
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, 1]);
    for (const [typed, number] of [
      ['007a', '007a'],
      ['7A', '007a'],
      ['7b', '007b'],
      ['012/298', '012'],
      ['0012', '012'],
      ['t1', 'T01'],
    ]) {
      await type(typed);
      expect(ringed()).toEqual([number]);
    }
    await type('');
    expect(ringed()).toEqual([]);
    expect($('.miss')).toBeNull();
  });

  it('SEARCH-077 (e) / AC 31: "1" is no card in this set: the line, no ring, Enter adds nothing and selects the text', async () => {
    await open({ set: 'OGN' });
    await type('7');
    await type('1');
    expect(text($('.miss'))).toBe('No card 1 in this set.');
    expect(ringed()).toEqual([]);
    await enter();
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, 1]);
    expect(foot()).toEqual(['Tap a card to add it.']);
    await settle(400);
    expect(status()).toBe('No card 1 in this set.');
  });

  it('SEARCH-077 (d) / AC 31: "131" and Enter inside 150 ms adds 131; "12", Enter adds the next; at 99 Enter adds nothing and says the limit', async () => {
    await open({ set: 'OGN' });
    await type('131', 20);
    await enter();
    expect(ringed()).toEqual(['131']);
    await type('12', 20);
    await enter();
    expect(tag(ION)).toBe('×1');
    expect(foot()).toEqual(['Show list', 'Add 2 copies']);
    for (let i = 0; i < 99; i++) await enter();
    await settle(400);
    expect([tag(ION), status()]).toEqual(['×99', LIMIT]);
  });

  it('SEARCH-077 (c): the ringed card\'s row comes to the top of the grid by the scroll position alone, and stays right when tile heights change', async () => {
    await open({ set: 'OGN' });
    const body = $('.sheet-body')!;
    let height = 200; // the estimate; the real height shows once the row is drawn
    let top = 0;
    Object.defineProperty(body, 'scrollTop', { get: () => top, set: (v: number) => ((top = v), (height = 180)), configurable: true });
    const rows = $$('.set-grid > li');
    body.getBoundingClientRect = () => ({ top: 100, bottom: 700 }) as DOMRect;
    rows.forEach((li, i) => (li.getBoundingClientRect = () => ({ top: 100 + i * height - top, bottom: 100 + (i + 1) * height - top }) as DOMRect));
    await type('131', 400);
    expect(top).toBe(4 * 180);
  });

  it('SEARCH-075 (e): changing the set keeps the list, empties the No. box and its ring, and asks nothing', async () => {
    await open({ set: 'OGN' });
    await press(hit(ION), 2);
    await type('7');
    $('.sheet-body')!.scrollTop = 300;
    await pickSet('Radiance');
    expect(confirm()).toBeNull();
    expect([box().value, ringed().length, $('.sheet-body')!.scrollTop]).toEqual(['', 0, 0]);
    expect(foot()).toEqual(['Show list', 'Add 2 copies']);
    await pickSet('Origins');
    expect(tag(ION)).toBe('×2');
  });

  it('SEARCH-078 (a), (b) / AC 32: the list over both sets, in order, with "OGN 012" and the name; tiles at 0 stay with + and Add is disabled; Hide list shows Radiance again', async () => {
    await open({ set: 'OGN' });
    expect(foot()).toEqual(['Tap a card to add it.']);
    expect($$('.foot-row button')).toHaveLength(0);
    await threeCopies();
    expect(foot()).toEqual(['Show list', 'Add 3 copies']);
    await press(button('Show list'));
    expect(text($('.bar h3'))).toBe('Your list');
    expect(document.activeElement).toBe($('.list-heading'));
    expect(text($('.bar app-meta-chip .t'))).toBe('3 copies of 2 cards');
    expect(grid('.list-grid')).toEqual(['OGN 012', 'RAD 001']);
    expect($$('.list-grid .name').map(text)).toEqual(['Ion Arc', 'Zap']);
    expect($$('.set-select, .number-box')).toHaveLength(0);
    expect($$('.grid-box')[0].hidden).toBe(true);
    await press(minus(ION, '.list-grid'), 2);
    await press(minus(RAD1, '.list-grid'));
    expect([tag(ION, '.list-grid'), tag(RAD1, '.list-grid')]).toEqual(['+', '+']);
    expect(foot()[0]).toBe('Hide list');
    expect($<HTMLButtonElement>('.commit')!.getAttribute('aria-disabled')).toBe('true');
    await press(button('Hide list'));
    expect($('.set-grid')!.getAttribute('aria-label')).toBe('Radiance');
    expect($$('.grid-box')).toHaveLength(1);
    expect($$('.grid-box')[0].hidden).toBe(false);
    expect(foot()).toEqual(['Tap a card to add it.']);
    expect(root()!.contains(document.activeElement)).toBe(true);
  });

  it('SEARCH-078 (b) / SEARCH-079 (c): a card added from the list counts in the set; Hide list puts focus back on Show list', async () => {
    await open({ set: 'OGN' });
    await press(hit(ION));
    await press(button('Show list'));
    await press(hit(ION, '.list-grid'));
    await press(button('Hide list'));
    expect(tag(ION)).toBe('×2');
    expect(text(document.activeElement)).toBe('Show list');
  });

  it('SEARCH-079 (a), (b), (c) / AC 34: the names with what is owned; two buttons side by side; the count announced; − leaving puts focus on its card', async () => {
    await open({ set: 'OGN' });
    expect(hit(ION).getAttribute('aria-label')).toBe('Add 1 Ion Arc, OGN 012, you own 3');
    await press(hit(ION));
    await press(hit(ION));
    await settle(400);
    expect(status()).toBe('Ion Arc: 2 on your list.');
    expect(minus(ION)!.getAttribute('aria-label')).toBe('Remove 1 Ion Arc, OGN 012');
    expect(hit(ION).contains(minus(ION))).toBe(false);
    minus(ION)!.focus();
    await press(minus(ION));
    expect(document.activeElement).toBe(minus(ION));
    await press(minus(ION));
    expect(document.activeElement).toBe(hit(ION));
    await settle(400);
    expect(status()).toBe('Ion Arc removed from your list.');
    // Tab order: Close, set, No., cards (the footer has no button yet).
    const order = $$('button, input, mat-select').map((e) => e.className.match(/close-button|set-select|number-box|hit/)?.[0]);
    expect(order.slice(0, 4)).toEqual(['close-button', 'set-select', 'number-box', 'hit']);
  });

  it('SEARCH-076 (c): "Own" follows the collection, not the list', async () => {
    const n = signal(3);
    await open({ set: 'OGN', owned: () => n() });
    n.set(5);
    await settle();
    expect(text(tile(ION).querySelector('.own'))).toContain('Own 5');
    n.set(0);
    await settle();
    expect(tile(ION).querySelector('.own')).toBeNull();
    expect(hit(ION).getAttribute('aria-label')).toBe('Add 1 Ion Arc, OGN 012');
  });

  it('SEARCH-078 (c) / IMP-086: Add commits the list over both sets as printings, unmarked, in one call, and closes', async () => {
    const o = await open({ set: 'OGN' });
    await threeCopies();
    await press(button('Add 3 copies'));
    await settle(50);
    expect(o.calls).toHaveLength(1);
    expect(o.calls[0].resolved.cards).toEqual({
      'ion arc': { quantity: 2, byPrinting: { [ION]: 2 } },
      zap: { quantity: 1, byPrinting: { [RAD1]: 1 } },
    });
    expect(o.closed).toHaveBeenCalledWith('committed');
    expect(o.failed).not.toHaveBeenCalled();
  });

  it('SEARCH-078 (c) / IMP-086 / AC 90: the fill step takes the grid\'s place; Back returns with every count and focus on Add; again, then the answer goes to the commit', async () => {
    const answers: FillAnswer[] = [];
    const o = await open({
      set: 'OGN',
      commit: async (_, h: CommitHooks): Promise<CommitOutcome> => {
        const a = await h.askFill!(step, {});
        answers.push(a);
        return { status: a === 'back' ? 'cancelled' : 'written' };
      },
    });
    await press(hit(ION), 3);
    await press(button('Add 3 copies'));
    expect(text($('.fill-heading'))).toBe('Fill your decks?');
    expect(document.activeElement).toBe($('.fill-heading'));
    expect($$('.grid-box')[0].hidden).toBe(true);
    expect($$('.bar, .foot-row')).toHaveLength(0);
    await press(button('Back'));
    expect($('.fill-content')).toBeNull();
    expect(tag(ION)).toBe('×3');
    expect(document.activeElement).toBe($('.commit'));
    await press(button('Add 3 copies'));
    await press(button('Add and fill decks'));
    await settle(50);
    expect(answers).toEqual(['back', 'fill']);
    expect(o.closed).toHaveBeenCalledWith('committed');
  });

  it('SEARCH-078 (d): while the write runs the primary says "Saving…" and the cards, −, the set menu, the No. box and the footer do nothing; a second press writes nothing more', async () => {
    const o = await open({ set: 'OGN', commit: () => new Promise<CommitOutcome>(() => undefined) });
    await press(hit(ION), 2);
    const add = button('Add 2 copies');
    await press(add, 2);
    expect(foot()).toEqual(['Show list', 'Saving…']);
    await press(hit(ION));
    await press(minus(ION));
    await enter();
    await press(button('Show list'));
    expect(o.calls).toHaveLength(1);
    expect([tag(ION), $('.list-grid')]).toEqual(['×2', null]);
    expect($('.set-select')!.getAttribute('aria-disabled')).toBe('true');
    expect(box().readOnly).toBe(true);
  });

  for (const [how, close] of [
    ['Escape', escape],
    ['✕', () => press($('.close-button'))],
    ['the backdrop', () => press(Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-backdrop')).at(-1))],
  ] as const) {
    it(`SEARCH-078 (d) / AC 33: ${how} closes at once while the write runs, with no question; the write still ends, and only a failure is passed to the page`, async () => {
      for (const out of [{ status: 'written' }, { status: 'error', message: "Couldn't save." }] as const) {
        let done!: (o: CommitOutcome) => void;
        const o = await open({ set: 'OGN', commit: () => new Promise<CommitOutcome>((r) => (done = r)) });
        await press(hit(ION));
        await press(button('Add 1 copy'));
        await close();
        await settle(50);
        expect(confirm()).toBeNull();
        expect(root()).toBeNull();
        expect(o.closed).toHaveBeenCalledTimes(1);
        done(out);
        await settle(50);
        expect(o.failed.mock.calls).toEqual(out.status === 'error' ? [["Couldn't save."]] : []);
      }
    });
  }

  it('SEARCH-078 (d), IMP-086: closed while saving, before the fill step could show: the write goes on without filling a deck', async () => {
    let ask!: () => Promise<FillAnswer>;
    await open({
      set: 'OGN',
      commit: (_, h) => {
        ask = () => h.askFill!(step, {});
        return new Promise<CommitOutcome>(() => undefined);
      },
    });
    await press(hit(ION));
    await press(button('Add 1 copy'));
    await escape();
    expect(root()).toBeNull();
    expect(await ask()).toBe('skip');
  });

  it('SEARCH-078 (d), IMP-086: closed after "Add and fill decks", then the plan changes: nothing asks again and no deck is filled', async () => {
    let again!: () => Promise<FillAnswer>;
    const o = await open({
      set: 'OGN',
      commit: async (_, h) => {
        await h.askFill!(step, {});
        again = () => h.askFill!(step, { changed: true });
        return new Promise<CommitOutcome>(() => undefined);
      },
    });
    await press(hit(ION));
    await press(button('Add 1 copy'));
    await press(button('Add and fill decks'));
    await escape();
    expect(root()).toBeNull();
    expect(await again()).toBe('skip');
    expect(o.failed).not.toHaveBeenCalled();
  });

  it('SEARCH-078 (d), (e): closed after "Add and fill decks": a write that then fails is told by the page and is not tried again', async () => {
    let fail!: () => Promise<FillAnswer>;
    const o = await open({
      set: 'OGN',
      commit: async (_, h) => {
        await h.askFill!(step, {});
        return new Promise<CommitOutcome>((r) => {
          fail = async () => {
            const a = await h.askFill!(step, { error: "Couldn't save." });
            r({ status: 'cancelled' });
            return a;
          };
        });
      },
    });
    await press(hit(ION));
    await press(button('Add 1 copy'));
    await press(button('Add and fill decks'));
    await escape();
    expect(root()).toBeNull();
    expect(await fail()).toBe('cancel');
    await settle(50);
    expect(o.failed.mock.calls).toEqual([["Couldn't save."]]);
  });

  it('SEARCH-078 (e): a failed write shows its message above the footer row as an alert and keeps the list', async () => {
    const o = await open({ set: 'OGN', commit: async () => ({ status: 'error', message: "Couldn't save." }) });
    await press(hit(ION), 2);
    await press(button('Add 2 copies'));
    const alert = $('.foot-content [role="alert"]')!;
    expect(text(alert)).toContain("Couldn't save.");
    expect(alert.compareDocumentPosition($('.foot-row')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect([tag(ION), foot()[1]]).toEqual(['×2', 'Add 2 copies']);
    expect(o.closed).not.toHaveBeenCalled();
    expect(o.failed).not.toHaveBeenCalled();
  });

  it('SEARCH-078 (f) / AC 33: an empty list closes at once; else "Discard your list?" with the totals: Keep adding keeps every count, Discard closes with nothing written', async () => {
    let o = await open({ set: 'OGN' });
    await escape();
    expect(o.closed).toHaveBeenCalledWith(undefined);
    o = await open({ set: 'OGN' });
    await threeCopies();
    await escape();
    expect(text(confirm())).toContain('Discard your list?');
    expect(text(confirm())).toContain("3 copies of 2 cards won't be added.");
    await press(confirmButton('Keep adding'));
    await settle(50);
    expect(o.closed).not.toHaveBeenCalled();
    expect([tag(RAD1), foot()[1]]).toEqual(['×1', 'Add 3 copies']);
    await press($('.close-button'));
    await settle(50);
    await press(confirmButton('Discard'));
    await settle(50);
    expect(o.closed).toHaveBeenCalledWith(undefined);
    expect(o.calls).toEqual([]);
  });

  it('SEARCH-078 (f), (g) / AC 33: Discard on the fill step answers the commit with "cancel"; opened again the list is empty', async () => {
    const answers: FillAnswer[] = [];
    const o = await open({
      set: 'OGN',
      commit: async (_, h) => {
        answers.push(await h.askFill!(step, {}));
        return { status: 'cancelled' };
      },
    });
    await press(hit(ION));
    await press(button('Add 1 copy'));
    await escape();
    await press(confirmButton('Discard'));
    await settle(50);
    expect(answers).toEqual(['cancel']);
    expect(o.closed).toHaveBeenCalledWith(undefined);
    expect(o.failed).not.toHaveBeenCalled();
    await open({ set: 'OGN' });
    expect([tag(ION), foot()]).toEqual(['+', ['Tap a card to add it.']]);
  });
});
