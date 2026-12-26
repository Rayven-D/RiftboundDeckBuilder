import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, type MatDialogConfig } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCardsDialogConfig } from '../add-cards/add-cards-shell';
import { AppDialog } from '../app-dialog';
import { withStandIns } from '../cards/stand-ins';
import { FURY, R01, REAL, RUNE, listDoc } from '../cards/testing/stand-in-fixtures';
import { resetDialogHistory } from '../dialog-history';
import { HOST_GROUPS, emptyFilters } from '../search/card-search';
import { NOT_FILTERS, noMatchState, pressNoMatch, searchBarIn } from '../search/testing/no-match';
import { catalogOf, fixtureCard } from '../search/search-fixtures';
import { listToImport } from './add-list';
import type { CommitHooks, CommitOutcome, PreparedOk } from './collection-commit';
import { CollectionAddDialog, type CollectionAddDialogData, type CollectionAddResult } from './collection-add-dialog';
import type { FillAnswer, FillStep } from './fill-step';

@Component({ template: '' })
class Blank {}

// SPEC-014 AC 23's catalog: Ion Arc OGN-012 (owned ×1), Kai'Sa, Survivor OGN-007 and OGN-007a (Alt Art), Gust, the
// unowned Zap and one token. Attributes are invented test values (SEARCH-007).
const ION = fixtureCard('Ion Arc', { domains: ['fury'] }, [{ set: 'OGN', number: '012', variant: 'base' }]);
const KAISA = fixtureCard("Kai'Sa, Survivor", { domains: ['chaos'] }, [
  { set: 'OGN', number: '007', variant: 'base' },
  { set: 'OGN', number: '007a', variant: 'alt-art' },
]);
const GUST = fixtureCard('Gust', { category: 'spell', type: 'Spell', domains: ['calm'] }, [{ set: 'SFD', number: '020', variant: 'base' }]);
const ZAP = fixtureCard('Zap', { category: 'spell', type: 'Spell', domains: ['fury'] }, [{ set: 'SFD', number: '021', variant: 'base' }]);
const TOKEN = fixtureCard('Sand Soldier', { category: 'token', type: 'Token Unit' }, [{ set: 'SFD', number: 'T01', variant: 'base' }]);
const catalog = catalogOf([ION, KAISA, GUST, ZAP, TOKEN]);
const ion = ION.printings[0].printingId;
const [kaiBase, kaiAlt] = KAISA.printings.map((p) => p.printingId);

const container = () => document.querySelector<HTMLElement>('app-collection-add-dialog')!;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const result = (printingId: string) => container().querySelector<HTMLElement>(`li.result[data-printing="${printingId}"]`)!;
const addOf = (printingId: string) => result(printingId).querySelector<HTMLButtonElement>('.half--add')!;
const removeOf = (printingId: string) => result(printingId).querySelector<HTMLButtonElement>('.half--remove');
const badgeOf = (printingId: string) => text(result(printingId).querySelector('app-count-badge'));
const totals = () => text(container().querySelector('.foot .totals'));
const commitButton = () => container().querySelector<HTMLButtonElement>('.foot .commit')!;
const footButton = (label: string) =>
  Array.from(container().querySelectorAll<HTMLButtonElement>('.foot button')).find((b) => text(b) === label)!;
const confirmDialog = () => document.querySelector<HTMLElement>('app-confirm-dialog');

async function settle(ms = 0): Promise<void> {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(ms);
  TestBed.tick();
}

describe('H-1106 Collection add search (SPEC-014 SEARCH-065, AC 23)', () => {
  let dialog: MatDialog;
  beforeEach(() => {
    vi.useFakeTimers();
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

  function fake(commit?: (p: PreparedOk, h: CommitHooks) => Promise<CommitOutcome>) {
    const calls: PreparedOk[] = [];
    const failed = vi.fn();
    const data: CollectionAddDialogData = {
      catalog,
      phone: false,
      ownedCopies: (id) => (id === ion ? 1 : 0),
      commit: async (p, h) => {
        calls.push(p);
        return commit ? commit(p, h) : { status: 'written' };
      },
      failedAfterClose: failed,
    };
    return { data, calls, failed };
  }

  async function open(data: CollectionAddDialogData, config: MatDialogConfig = {}) {
    const ref = dialog.open<CollectionAddDialog, CollectionAddDialogData, CollectionAddResult>(CollectionAddDialog, { ...config, data });
    const closed = vi.fn();
    ref.afterClosed().subscribe(closed);
    await settle();
    return { ref, closed };
  }

  async function type(value: string): Promise<void> {
    const input = container().querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle(400);
  }

  async function tap(button: HTMLElement | null, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) {
      button!.click();
      await settle();
    }
  }

  it('SEARCH-065 (a), (b) / AC 23a: titled "Search for a card"; one result per printing over the whole catalog (Zap and the token too), the printing\'s art and label; kai\'sa lists OGN-007 and OGN-007a', async () => {
    await open(fake().data);
    expect(text(container().querySelector('h2'))).toBe('Search for a card');
    const all = Array.from(container().querySelectorAll<HTMLElement>('li.result'));
    expect(all.map((li) => li.dataset['printing'])).toHaveLength(6);
    expect(all.map((li) => text(li.querySelector('.name')))).toEqual(['Gust', 'Ion Arc', "Kai'Sa, Survivor", "Kai'Sa, Survivor", 'Sand Soldier', 'Zap']);
    await type("kai'sa");
    const kai = Array.from(container().querySelectorAll<HTMLElement>('li.result'));
    expect(kai.map((li) => li.dataset['printing'])).toEqual([kaiBase, kaiAlt]);
    expect(kai.map((li) => text(li.querySelector('.printing')))).toEqual(['OGN-007', 'OGN-007a Alt Art']);
    expect(kai.map((li) => text(li.querySelector('.name')))).toEqual(["Kai'Sa, Survivor", "Kai'Sa, Survivor"]);
  });

  it('SEARCH-065 (c) / AC 23b: the card number finds that printing only ("ogn-007a"), or the base and its variants ("OGN007")', async () => {
    await open(fake().data);
    await type('ogn-007a');
    expect(Array.from(container().querySelectorAll<HTMLElement>('li.result')).map((li) => li.dataset['printing'])).toEqual([kaiAlt]);
    await type('OGN007');
    expect(Array.from(container().querySelectorAll<HTMLElement>('li.result')).map((li) => li.dataset['printing'])).toEqual([kaiBase, kaiAlt]);
  });

  it('SEARCH-065 (c) / AC 23c (v0.6): the groups are Domain, Type, Set and Variant on the main row; More holds only Include rules text; the sort offers Name (selected) and Set & number', async () => {
    await open(fake().data);
    const buttons = Array.from(container().querySelectorAll<HTMLElement>('.row--groups .filter-button')).map((b) => text(b));
    expect(buttons).toEqual(['Domain', 'Type', 'Set', 'Variant', 'More']);
    expect(HOST_GROUPS['collection-add']).toEqual(['domain', 'cat', 'set', 'variant']);
    expect(container().querySelector('.sort-select')).not.toBeNull();
    expect(text(container().querySelector('.sort-select'))).toBe('Name');
    expect(container().querySelector('app-card-search')!.querySelector('.sort-label')).not.toBeNull();
  });

  it('SEARCH-065 (c) v0.6 / AC 25e: Set & number lists OGN-007 before OGN-007a before OGN-012; Name keeps name, then printing order', async () => {
    const { ref } = await open(fake().data);
    (ref.componentInstance as unknown as { sort: { set(v: string): void } }).sort.set('set');
    await settle();
    const order = () => Array.from(container().querySelectorAll<HTMLElement>('li.result')).map((li) => li.dataset['printing']);
    const ogn = order().filter((id) => id === kaiBase || id === kaiAlt || id === ion);
    expect(ogn).toEqual([kaiBase, kaiAlt, ion]);
    (ref.componentInstance as unknown as { sort: { set(v: string): void } }).sort.set('name');
    await settle();
    expect(order().filter((id) => id === kaiBase || id === kaiAlt || id === ion)).toEqual([ion, kaiBase, kaiAlt]);
  });

  it('SEARCH-065 (d) / AC 23d: "Add 1" builds the list: ×1 and the split overlay, the footer "1 copy of 1 card" and "Add 1 copy"; ×3; a second printing; Remove 1; nothing is committed', async () => {
    const { data, calls } = fake();
    await open(data);
    expect(totals()).toBe('No cards yet');
    expect(text(commitButton())).toBe('Add 1 copy');
    expect(commitButton().getAttribute('aria-disabled')).toBe('true'); // disabled while the list is empty
    expect(removeOf(ion)).toBeNull();
    await tap(addOf(ion));
    expect(badgeOf(ion)).toBe('×1');
    expect(removeOf(ion)).not.toBeNull();
    expect(result(ion).classList).toContain('result--split');
    expect(totals()).toBe('1 copy of 1 card');
    expect(text(commitButton())).toBe('Add 1 copy');
    await tap(addOf(ion), 2);
    expect(badgeOf(ion)).toBe('×3');
    expect(totals()).toBe('3 copies of 1 card');
    expect(text(commitButton())).toBe('Add 3 copies');
    await tap(addOf(kaiAlt));
    expect(totals()).toBe('4 copies of 2 cards');
    expect(text(commitButton())).toBe('Add 4 copies');
    await tap(removeOf(ion));
    expect(badgeOf(ion)).toBe('×2');
    expect(totals()).toBe('3 copies of 2 cards');
    expect(calls).toEqual([]);
  });

  it('SEARCH-065 (d) / AC 23e: Show list lists "Ion Arc" (OGN-012) with 2 and "Kai\'Sa, Survivor" (OGN-007a) with 1 with − / + and Remove line; + raises the badge; Remove line removes the line and the badge', async () => {
    await open(fake().data);
    await tap(addOf(ion), 2);
    await tap(addOf(kaiAlt));
    const show = footButton('Show list');
    expect(show.getAttribute('aria-expanded')).toBe('false');
    await tap(show);
    expect(footButton('Hide list').getAttribute('aria-expanded')).toBe('true');
    const rows = () => Array.from(container().querySelectorAll<HTMLElement>('.list-row'));
    expect(rows().map((r) => text(r.querySelector('.row-text')))).toEqual(['Ion Arc, OGN-012', "Kai'Sa, Survivor, OGN-007a"]);
    expect(rows().map((r) => text(r.querySelector('.row-count')))).toEqual(['2', '1']);
    expect(rows()[0].querySelectorAll('.step--down, .step--up')).toHaveLength(2);
    await tap(rows()[0].querySelector('.step--up'));
    expect(badgeOf(ion)).toBe('×3');
    expect(totals()).toBe('4 copies of 2 cards');
    await tap(rows()[0].querySelector('.step--down'));
    expect(badgeOf(ion)).toBe('×2');
    await tap(Array.from(rows()[1].querySelectorAll('button')).find((b) => text(b) === 'Remove line')!);
    expect(rows().map((r) => text(r.querySelector('.row-text')))).toEqual(['Ion Arc, OGN-012']);
    expect(rows().map((r) => text(r.querySelector('.row-count')))).toEqual(['2']);
    expect(container().querySelector(`li.result[data-printing="${kaiAlt}"] app-count-badge .badge`)).toBeNull();
  });

  it('SEARCH-065 (a) v0.5.1 / AC 23d (WISH-024): the ×N badge is the middle-right count (`middle`), shown from ×1, as the Wishlist Add cards', async () => {
    await open(fake().data);
    expect(result(ion).querySelector('app-count-badge .badge')).toBeNull();
    await tap(addOf(ion));
    const badge = result(ion).querySelector<HTMLElement>('.badge-slot app-count-badge .badge')!;
    expect(text(badge)).toBe('×1');
    expect(badge.classList).toContain('middle');
  });

  it('SEARCH-065 (a) v0.5.1 / AC 23j (WISH-025, RJ on the Wishlist: "it only shows the overlay when that card is in focus (the user taps the card)"): no card is revealed at rest; a tap on a card reveals it and adds nothing; Add 1 then adds to the list and it stays; a tap on another card moves it there and adds nothing; a tap outside the cards or focus leaving the card hides it', async () => {
    const { data, calls } = fake();
    await open(data);
    await tap(addOf(ion)); // Given: Ion Arc on the list at 1.
    await tap(container().querySelector<HTMLElement>('.foot .totals')); // a tap outside the cards
    const revealed = () => Array.from(container().querySelectorAll<HTMLElement>('li.result.result--revealed')).map((li) => li.dataset['printing']);
    expect(revealed()).toEqual([]);
    expect(badgeOf(ion)).toBe('×1');
    // The first tap lands on the card face (under (hover: none) the hidden overlay takes no tap): reveals only.
    await tap(result(kaiBase).querySelector<HTMLElement>('.face app-card-art'));
    expect(revealed()).toEqual([kaiBase]);
    expect(badgeOf(kaiBase)).toBe('');
    expect(totals()).toBe('1 copy of 1 card');
    // Add 1 on it adds to the list and the overlay stays.
    await tap(addOf(kaiBase));
    expect(badgeOf(kaiBase)).toBe('×1');
    expect(revealed()).toEqual([kaiBase]);
    expect(totals()).toBe('2 copies of 2 cards');
    // A tap on Ion Arc moves the overlay there; nothing is added there and OGN-007 keeps ×1.
    await tap(result(ion).querySelector<HTMLElement>('.face app-card-art'));
    expect(revealed()).toEqual([ion]);
    expect(badgeOf(ion)).toBe('×1');
    expect(badgeOf(kaiBase)).toBe('×1');
    // A tap outside the cards (the footer totals) hides it.
    await tap(container().querySelector<HTMLElement>('.foot .totals'));
    expect(revealed()).toEqual([]);
    // Focus leaving the revealed card for another element hides it; focus within the card keeps it.
    await tap(result(ion).querySelector<HTMLElement>('.face app-card-art'));
    addOf(ion).focus();
    removeOf(ion)!.focus();
    await settle();
    expect(revealed()).toEqual([ion]);
    addOf(kaiBase).focus();
    await settle();
    expect(revealed()).toEqual([]);
    // Keyboard and screen readers still reach both halves: real buttons in the tab order, never aria-hidden.
    for (const b of [addOf(kaiBase), removeOf(kaiBase)!]) {
      expect(b.tabIndex).toBe(0);
      expect(b.closest('[aria-hidden="true"]')).toBeNull();
    }
    expect(calls).toEqual([]);
  });

  it('SEARCH-065 (f) / AC 23f: "You own 1" under OGN-012, nothing under OGN-007; adding to the list does not change it', async () => {
    await open(fake().data);
    expect(text(result(ion).querySelector('.owned'))).toBe('You own 1');
    expect(result(kaiBase).querySelector('.owned')).toBeNull();
    await tap(addOf(ion), 2);
    expect(text(result(ion).querySelector('.owned'))).toBe('You own 1');
  });

  it('IMP-082 (d) / SPEC-003 AC 63: at 99 the add control is aria-disabled with "You can add up to 99 copies of one printing at once." and the line stays at 99', async () => {
    await open(fake().data);
    await tap(addOf(ion), 99);
    expect(badgeOf(ion)).toBe('×99');
    expect(addOf(ion).getAttribute('aria-disabled')).toBe('true');
    const help = result(ion).querySelector('.help')!;
    expect(text(help)).toBe('You can add up to 99 copies of one printing at once.');
    expect(addOf(ion).getAttribute('aria-describedby')).toBe(help.id);
    await tap(addOf(ion));
    expect(badgeOf(ion)).toBe('×99');
    expect(totals()).toBe('99 copies of 1 card');
  });

  it('SEARCH-065 (e) / AC 23g: Close with 3 copies of 2 cards asks "Discard your list?" (Keep adding focused); Keep adding keeps the list; Discard closes and nothing is committed', async () => {
    const { data, calls } = fake();
    const { closed } = await open(data);
    await tap(addOf(ion), 2);
    await tap(addOf(kaiAlt));
    await tap(footButton('Close'));
    await settle();
    expect(text(confirmDialog()?.querySelector('h2'))).toBe('Discard your list?');
    expect(text(confirmDialog()?.querySelector('.confirm-body'))).toBe("3 copies of 2 cards won't be added.");
    const keep = confirmDialog()!.querySelector<HTMLButtonElement>('.cancel')!;
    expect(text(keep)).toBe('Keep adding');
    expect(text(confirmDialog()!.querySelector('.confirm'))).toBe('Discard');
    await vi.waitFor(() => expect(document.activeElement).toBe(keep));
    keep.click();
    await settle(50);
    expect(confirmDialog()).toBeNull();
    expect(closed).not.toHaveBeenCalled();
    expect(totals()).toBe('3 copies of 2 cards');
    // Escape asks too.
    container().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await settle(50);
    expect(text(confirmDialog()?.querySelector('h2'))).toBe('Discard your list?');
    confirmDialog()!.querySelector<HTMLButtonElement>('.confirm')!.click();
    await settle(50);
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith(undefined));
    expect(calls).toEqual([]);
  });

  it('SEARCH-065 (e) / AC 23g: an empty list closes at once (no question)', async () => {
    const { closed } = await open(fake().data);
    await tap(footButton('Close'));
    await settle(50);
    expect(confirmDialog()).toBeNull();
    expect(closed).toHaveBeenCalledWith(undefined);
  });

  it('SEARCH-065 (d) / AC 23h / IMP-082 (c): Add <c> copies hands the list to the import commit once, as resolved lines with their printings; a written commit closes with "committed"', async () => {
    const { data, calls } = fake();
    const { closed } = await open(data);
    await tap(addOf(ion), 2);
    await tap(addOf(kaiAlt));
    await tap(commitButton());
    await settle();
    expect(calls).toHaveLength(1);
    expect(calls[0].resolved).toEqual(listToImport(
      [
        { printingId: ion, cardKey: ION.card.cardKey, count: 2 },
        { printingId: kaiAlt, cardKey: KAISA.card.cardKey, count: 1 },
      ],
      catalog,
    ));
    expect(calls[0].catalog).toBe(catalog);
    expect(closed).toHaveBeenCalledWith('committed');
  });

  it('IMP-082 (c) / IMP-081 / SPEC-003 AC 60, 62: the fill step opens in place of the list; Back returns to the list with every count kept; a failed write keeps the list with its message', async () => {
    const step: FillStep = {
      mode: 'add',
      plan: { taken: 3, decks: [] } as unknown as FillStep['plan'],
      groups: [
        { deckId: 'd1', deckName: 'Jinx Aggro', rows: [{ card: 'Ion Arc', count: '2', from: 'From Card Inbox' }] },
        { deckId: 'd2', deckName: 'Kennen Tempo', rows: [{ card: 'Ion Arc', count: '1', from: 'From Card Inbox' }] },
      ],
      total: '3 copies into 2 decks.',
    };
    let answer: string | null = null;
    const { data } = fake(async (_p, hooks) => {
      answer = await hooks.askFill!(step, {});
      return answer === 'back' ? { status: 'cancelled' } : { status: 'error', message: "Couldn't save your collection. It wasn't changed. Try again." };
    });
    const { closed } = await open(data);
    await tap(addOf(ion), 3);
    await tap(commitButton());
    await settle();
    expect(text(container().querySelector('.fill-heading'))).toBe('Fill your decks?');
    expect(container().querySelector('app-card-search')).toBeNull(); // in place of the list
    expect(text(container().querySelector('.fill-total'))).toBe('3 copies into 2 decks.');
    expect(Array.from(container().querySelectorAll('.fill-deck-name')).map(text)).toEqual(['Jinx Aggro', 'Kennen Tempo']);
    const spoken = (n: Node): string =>
      n.nodeType === Node.TEXT_NODE ? (n.textContent ?? '') : n instanceof Element && n.getAttribute('aria-hidden') === 'true' ? '' : Array.from(n.childNodes).map(spoken).join('');
    // IMP-081 (b): the row's name reads "<card>, <n>, from <places>" (lowercase "from"; the visible text keeps its capital).
    expect(Array.from(container().querySelectorAll('.fill-rows li')).map((li) => spoken(li).replace(/\s+/g, ' ').trim())).toEqual(['Ion Arc, 2, from Card Inbox', 'Ion Arc, 1, from Card Inbox']);
    expect(Array.from(container().querySelectorAll('.fill-rows li .fill-from')).map(text)).toEqual(['From Card Inbox', 'From Card Inbox']);
    await tap(footButton('Back'));
    await settle();
    expect(answer).toBe('back');
    expect(container().querySelector('.fill-heading')).toBeNull();
    expect(badgeOf(ion)).toBe('×3');
    expect(totals()).toBe('3 copies of 1 card');
    // Again, then "Add without filling" whose write fails: the message shows, the list stays, the dialog stays open.
    await tap(commitButton());
    await settle();
    await tap(footButton('Add without filling'));
    await settle();
    expect(answer).toBe('skip');
    expect(text(container().querySelector('.commit-error'))).toBe("Couldn't save your collection. It wasn't changed. Try again.");
    expect(totals()).toBe('3 copies of 1 card');
    expect(closed).not.toHaveBeenCalled();
  });

  // ---- H-1956: closing while it saves
  const FAILED = "Couldn't save your collection. It wasn't changed. Try again.";
  const FILL: FillStep = {
    mode: 'add',
    plan: { taken: 1, decks: [] } as unknown as FillStep['plan'],
    groups: [{ deckId: 'd1', deckName: 'Jinx Aggro', rows: [{ card: 'Ion Arc', count: '1', from: 'From Card Inbox' }] }],
    total: '1 copy into 1 deck.',
  };
  const escape = async () => {
    container().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    await settle(50);
  };
  /** The phone sheet's head dragged 130 px down in 1.3 s: past the 120 px that close an 800 px sheet, too slow for a flick. */
  const SWIPE = 'a swipe down';
  const swipeDown = async () => {
    Object.defineProperty(container().closest('.cdk-overlay-pane')!, 'offsetHeight', { value: 800 });
    const head = container().querySelector<HTMLElement>('.head')!;
    const send = (type: string, y: number, t: number) =>
      head.dispatchEvent(
        Object.defineProperties(new MouseEvent(type, { bubbles: true, clientY: y, button: 0 }), {
          pointerId: { value: 1 },
          isPrimary: { value: true },
          timeStamp: { value: t },
        }),
      );
    send('pointerdown', 10, 0);
    for (let i = 1; i <= 13; i++) send('pointermove', 10 + i * 10, i * 100);
    send('pointerup', 140, 1300);
  };
  const never = () => new Promise<CommitOutcome>(() => undefined);

  for (const [how, close] of [
    ['Escape', escape],
    ['Back', async () => history.back()],
    ['Close', () => tap(footButton('Close'))],
    ['✕', () => tap(container().querySelector<HTMLElement>('.close-button'))],
    [SWIPE, swipeDown],
    ['the backdrop', () => tap(Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-backdrop')).at(-1)!)],
  ] as const) {
    for (const out of [{ status: 'written' }, { status: 'error', message: FAILED }] as const) {
      it(`SEARCH-065 (e) / SPEC-014 AC 36: ${how} closes at once while it saves, with no question; the write ends once${out.status === 'error' ? ', and the page is told that it failed' : ''}`, async () => {
        let done!: (o: CommitOutcome) => void;
        const o = fake(() => new Promise<CommitOutcome>((r) => (done = r)));
        const { closed } = await open(o.data, how === SWIPE ? addCardsDialogConfig(true) : {});
        await tap(addOf(ion), 2);
        await tap(commitButton());
        expect(text(commitButton())).toBe('Saving…');
        await close();
        await vi.waitFor(async () => {
          await settle(50);
          expect(container()).toBeNull();
        });
        expect(confirmDialog()).toBeNull();
        expect(closed).toHaveBeenCalledTimes(1);
        done(out);
        await settle(50);
        expect(o.calls).toHaveLength(1);
        expect(o.failed.mock.calls).toEqual(out.status === 'error' ? [[FAILED]] : []);
      });
    }
  }

  it('SEARCH-065 (e) / SPEC-014 AC 36: a list being saved can\'t be changed: Add 1, Remove 1, −, + and Remove line do nothing', async () => {
    const { data, calls } = fake(never);
    await open(data);
    await tap(addOf(ion), 2);
    await tap(footButton('Show list'));
    await tap(commitButton(), 2);
    const line = (sel: string) => container().querySelector<HTMLElement>(`.list-row ${sel}`);
    for (const b of [() => addOf(ion), () => addOf(kaiAlt), () => removeOf(ion), () => line('.step--up'), () => line('.step--down'), () => line('.remove-line')]) {
      await tap(b());
      expect(totals()).toBe('2 copies of 1 card');
    }
    expect(calls).toHaveLength(1);
  });

  it('SEARCH-065 (e) / SPEC-014 AC 36: closed while it saves, before the fill step could show: the write goes on without filling a deck', async () => {
    let ask!: () => Promise<FillAnswer>;
    const { data } = fake((_, h) => {
      ask = () => h.askFill!(FILL, {});
      return never();
    });
    await open(data);
    await tap(addOf(ion));
    await tap(commitButton());
    await escape();
    expect(container()).toBeNull();
    expect(await ask()).toBe('skip');
  });

  it('SEARCH-065 (e) / SPEC-014 AC 36: closed after "Add and fill decks": a changed plan asks nothing more and fills no deck; a failed write is told by the page and not tried again', async () => {
    for (const [note, answer] of [[{ changed: true }, 'skip'], [{ error: FAILED }, 'cancel']] as const) {
      let again!: () => Promise<FillAnswer>;
      const o = fake(async (_, h) => {
        await h.askFill!(FILL, {});
        again = () => h.askFill!(FILL, note);
        return never();
      });
      await open(o.data);
      await tap(addOf(ion));
      await tap(commitButton());
      await tap(footButton('Add and fill decks'));
      await escape();
      expect(container()).toBeNull();
      expect(await again()).toBe(answer);
      expect(o.failed.mock.calls).toEqual(answer === 'cancel' ? [[FAILED]] : []);
    }
  });

  it('SEARCH-065 (e) / SPEC-014 AC 36: while "Fill your decks?" waits, closing still asks "Discard your list?", and Discard writes nothing', async () => {
    let answer: FillAnswer | null = null;
    const o = fake(async (_, h) => {
      answer = await h.askFill!(FILL, {});
      return { status: 'cancelled' };
    });
    const { closed } = await open(o.data);
    await tap(addOf(ion), 2);
    await tap(commitButton());
    await escape();
    expect(text(confirmDialog()?.querySelector('h2'))).toBe('Discard your list?');
    expect(text(confirmDialog()?.querySelector('.confirm-body'))).toBe("2 copies of 1 card won't be added.");
    expect(answer).toBeNull();
    confirmDialog()!.querySelector<HTMLButtonElement>('.confirm')!.click();
    await vi.waitFor(async () => {
      await settle(50);
      expect(closed).toHaveBeenCalledWith(undefined);
    });
    expect(answer).toBe('cancel');
    expect(o.failed).not.toHaveBeenCalled();
  });

  it('SEARCH-052 (a), SEARCH-068 (e) / H-2152: Clear all under "No cards match these filters." puts the focus in the search box; the text stays', async () => {
    await open(fake().data);
    const bar = searchBarIn(container());
    bar.filters.set({ ...emptyFilters(), cat: ['spell'] });
    bar.text.set('zzzz');
    await settle(400);
    const clear = container().querySelector<HTMLButtonElement>('app-empty-state .clear-all')!;
    clear.focus();
    pressNoMatch(container(), 'Clear all');
    await settle(400);
    expect(bar.filters()).toEqual(emptyFilters());
    expect(document.activeElement).toBe(container().querySelector('input[type="search"]'));
    expect(bar.text()).toBe('zzzz');
  });

  it('SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080): `zzzz` with only Include rules text, Fits with no domain or Has all with no keyword shows "No cards match “zzzz”." with Clear search and no Clear all; the setting stays after Clear search', async () => {
    await open(fake().data);
    for (const c of NOT_FILTERS) {
      const bar = searchBarIn(container());
      bar.filters.set(c.filters);
      bar.text.set('zzzz');
      await settle(400);
      expect(noMatchState(container()), c.name).toEqual({ heading: 'No cards match “zzzz”.', buttons: ['Clear search'] });
      pressNoMatch(container(), 'Clear search');
      await settle(400);
      expect(searchBarIn(container()).text(), c.name).toBe('');
      expect(searchBarIn(container()).filters(), c.name).toEqual(c.filters);
      expect(noMatchState(container()).buttons, c.name).toEqual([]);
    }
  });

  /** The add search over Fury Rune alone, with the stand-in list on or off. */
  const furyData = (enabled: boolean): CollectionAddDialogData => {
    const { view } = withStandIns(REAL, listDoc({ enabled }));
    return { ...fake().data, catalog: { ...view, cards: { [FURY]: view.cards[FURY] } }, ownedCopies: (id) => (id === R01 ? 2 : 0) };
  };

  it('SEARCH-073, CARD-086 (d) / AC 27: "Stand-in picture" directly under the printing label of a stand-in, before "You own n"; none on OGN-007, nothing on the pictures, Add 1 named as before', async () => {
    await open(furyData(true));
    await type('fury rune');
    const lines = (id: string) => Array.from(result(id).querySelectorAll('.line')).map(text);
    expect(lines(R01)).toEqual(['SFD-R01', 'Stand-in picture', 'You own 2']);
    expect(lines('OGN-007b/298')).toEqual(['OGN-007b/298 Promo', 'Stand-in picture']);
    expect(lines(RUNE)).toEqual([RUNE]);
    expect(container().querySelector('app-stand-in-chip')).toBeNull();
    for (const face of Array.from(container().querySelectorAll('.face'))) expect(text(face)).not.toContain('Stand-in');
    expect(addOf(R01).getAttribute('aria-label')).toBe('Add 1 Fury Rune SFD-R01 to your list');
  });

  it('SEARCH-073 / AC 27: the list off: no stand-in is listed and no line shows', async () => {
    await open(furyData(false));
    await type('fury rune');
    expect(result(RUNE)).not.toBeNull();
    expect(result(R01)).toBeNull();
    expect(container().textContent).not.toContain('Stand-in');
  });
});
