import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WISH_MAX_ENTRIES, addCard, emptyWishlist, removeOneCard, wantedCopies } from '../../core/wishlist/wishlist';
import type { StoredWishlist } from '../storage/records';
import { AppDialog } from '../app-dialog';
import { withStandIns } from '../cards/stand-ins';
import { FURY, REAL, listDoc } from '../cards/testing/stand-in-fixtures';
import { resetDialogHistory } from '../dialog-history';
import { generateLargeSample } from '../collection/sample-data';
import { WishlistAddDialog, type WishlistAddDialogData, wishAddStatus } from './wishlist-add-dialog';
import { emptyFilters } from '../search/card-search';
import { NOT_FILTERS, noMatchState, pressNoMatch, searchBarIn } from '../search/testing/no-match';

@Component({ template: '' })
class Blank {}

const NOW = '2026-12-09T10:00:00.000Z';
const catalog = generateLargeSample(30).catalog;
const cards = Object.values(catalog.cards).sort((a, b) => a.name.localeCompare(b.name));
const [ION, RUSH] = cards;

const container = () => document.querySelector<HTMLElement>('mat-dialog-container')!;
const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const resultOf = (name: string) =>
  Array.from(container().querySelectorAll<HTMLElement>('li.result')).find((li) => text(li.querySelector('.name')) === name)!;
const addOf = (name: string) => resultOf(name).querySelector<HTMLButtonElement>('button.half--add')!;
const removeOf = (name: string) => resultOf(name).querySelector<HTMLButtonElement>('button.half--remove');
const badgeOf = (name: string) => resultOf(name).querySelector('app-count-badge .badge');
const status = () => text(container().querySelector('.tap-status'));

/** A fake page: the dialog reads and writes this in-memory wishlist through the real engine. */
function fakePage(start: StoredWishlist = emptyWishlist(NOW), opts: { unreadable?: boolean } = {}) {
  const page = { w: start, saves: 0 };
  const data: WishlistAddDialogData = {
    catalog,
    bans: null,
    today: '2026-12-09',
    phone: false,
    ownedQuantity: () => 0,
    wanted: (k) => wantedCopies(page.w, k),
    anyWant: (k) => page.w.entries.find((e) => e.cardKey === k && e.anyPrinting)?.want ?? null,
    full: () => page.w.entries.length >= WISH_MAX_ENTRIES,
    add: async (card) => {
      if (opts.unreadable) return 'unavailable';
      const r = addCard(page.w, card, NOW);
      if (r.outcome === 'added') page.saves++;
      page.w = r.wishlist;
      return r.outcome;
    },
    remove: async (cardKey) => {
      if (opts.unreadable) return 'unavailable';
      const r = removeOneCard(page.w, cardKey, [], NOW);
      if (r.outcome !== 'none') page.saves++;
      page.w = r.wishlist;
      return r.outcome;
    },
  };
  return { page, data };
}

async function settle(ms = 0): Promise<void> {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(ms);
  TestBed.tick();
}

describe('Wishlist Add cards overlay (SPEC-016 WISH-021…028, Note H-977, H-978)', () => {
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
    // H-1014: removing the focused element makes jsdom schedule its focus fixup on a (fake) setInterval. Run it before
    // switching back, or jsdom keeps that dead interval as its frame timer and requestAnimationFrame never fires again
    // for any later spec file in this worker (isolate: false): page-fab.spec timed out, wishlist-page.spec read 6.
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  async function open(data: WishlistAddDialogData): Promise<void> {
    dialog.open(WishlistAddDialog, { data });
    await settle();
  }

  it('SEARCH-010 / SPEC-014 AC 18 (H-998): the add dialog search box reads "Search" (placeholder and accessible name)', async () => {
    await open(fakePage().data);
    const input = container().querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
    expect(input.placeholder).toBe('Search');
    expect(input.getAttribute('aria-label')).toBe('Search');
    expect(container().querySelectorAll('input[type="search"]')).toHaveLength(1);
  });

  it('WISH-021 / SPEC-016 AC 21 / Note H-977 AC 1: no Add button under a result; every result has an overlay; the name stays under the art', async () => {
    await open(fakePage().data);
    const results = container().querySelectorAll('li.result');
    expect(results.length).toBeGreaterThan(1);
    for (const li of Array.from(results)) {
      expect(li.querySelector('.overlay button.half--add')).not.toBeNull();
      // The only buttons of a result are the overlay halves (inside .art), none below the card.
      expect(Array.from(li.querySelectorAll('button')).every((b) => b.closest('.overlay'))).toBe(true);
      expect(li.querySelector('.face + .name')).not.toBeNull();
      expect(text(li)).not.toMatch(/Want \d/);
    }
  });

  it('WISH-025 v0.2.4 / SPEC-016 AC 31 (RJ "Stay hidden until a card is tapped"): a tap on a card reveals only its overlay and adds nothing; another card moves it; a tap outside the cards or focus leaving hides it', async () => {
    const { page, data } = fakePage();
    await open(data);
    const revealed = () => Array.from(container().querySelectorAll('li.result.result--revealed')).map((li) => text(li.querySelector('.name')));
    expect(revealed()).toEqual([]);
    // The first tap lands on the card face (the hidden overlay takes no tap under (hover: none)).
    resultOf(ION.name).querySelector<HTMLElement>('.face app-card-art')!.click();
    await settle();
    expect(revealed()).toEqual([ION.name]);
    expect(page.w.entries).toHaveLength(0);
    resultOf(RUSH.name).querySelector<HTMLElement>('.face app-card-art')!.click();
    await settle();
    expect(revealed()).toEqual([RUSH.name]);
    // A tap on its "Add 1" adds and keeps it revealed.
    addOf(RUSH.name).click();
    await settle(300);
    expect(page.w.entries).toHaveLength(1);
    expect(revealed()).toEqual([RUSH.name]);
    // A tap outside the cards (the count line) hides it.
    container().querySelector<HTMLElement>('.results')!.parentElement!.click();
    await settle();
    expect(revealed()).toEqual([]);
    // Focus leaving the revealed card for another element hides it; within the card it stays.
    resultOf(ION.name).querySelector<HTMLElement>('.face app-card-art')!.click();
    await settle();
    addOf(ION.name).focus();
    addOf(RUSH.name).focus();
    await settle();
    expect(revealed()).toEqual([]);
    // Keyboard and screen readers still reach both halves: real buttons, in the tab order, never aria-hidden.
    for (const b of [addOf(RUSH.name), removeOf(RUSH.name)!]) {
      expect(b.tabIndex).toBe(0);
      expect(b.closest('[aria-hidden="true"], [inert]')).toBeNull();
    }
  });

  it('WISH-023 / WISH-024 / SPEC-016 AC 22 / Note H-977 AC 3, AC 5: 0 = one "Add 1", badge hidden; Add 1 splits with ×1, keeps focus; Remove 1 at 1 merges and focuses Add 1', async () => {
    const { page, data } = fakePage();
    await open(data);
    expect(removeOf(ION.name)).toBeNull();
    expect(badgeOf(ION.name)).toBeNull();
    expect(text(addOf(ION.name))).toBe('Add 1');
    expect(resultOf(ION.name).classList).not.toContain('result--split');

    const add = addOf(ION.name);
    add.focus();
    add.click();
    await settle(300);
    expect(page.w.entries).toHaveLength(1);
    expect(page.w.entries[0]).toMatchObject({ cardKey: ION.cardKey, anyPrinting: true, want: 1 });
    expect(text(badgeOf(ION.name))).toBe('×1');
    expect(resultOf(ION.name).classList).toContain('result--split');
    // The same node: focus stays on Add 1 (top), Remove 1 is below it.
    expect(addOf(ION.name)).toBe(add);
    expect(document.activeElement).toBe(add);
    expect(text(removeOf(ION.name))).toBe('Remove 1');
    expect(status()).toBe(`${ION.name}: 1.`);

    const remove = removeOf(ION.name)!;
    remove.focus();
    remove.click();
    await settle(300);
    expect(page.w.entries).toHaveLength(0);
    expect(removeOf(ION.name)).toBeNull();
    expect(badgeOf(ION.name)).toBeNull();
    expect(resultOf(ION.name).classList).not.toContain('result--split');
    expect(document.activeElement).toBe(addOf(ION.name));
    expect(status()).toBe(`${ION.name} removed from your wishlist.`);
  });

  it('WISH-024 / WISH-028 / SPEC-016 AC 23, AC 24: many cards and copies in one visit, each tap one save, Close just closes', async () => {
    const { page, data } = fakePage();
    await open(data);
    for (let i = 0; i < 3; i++) {
      addOf(ION.name).click();
      await settle();
    }
    addOf(RUSH.name).click();
    await settle(300);
    expect(text(badgeOf(ION.name))).toBe('×3');
    expect(text(badgeOf(RUSH.name))).toBe('×1');
    expect(page.saves).toBe(4);
    expect(wantedCopies(page.w, ION.cardKey)).toBe(3);
    expect(wantedCopies(page.w, RUSH.cardKey)).toBe(1);
    expect(text(container())).not.toMatch(/Add \d+ cards/);
    container().querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
    await settle(500);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(wantedCopies(page.w, ION.cardKey)).toBe(3);
  });

  it('WISH-026 / SPEC-016 AC 16, AC 26 / Note H-977 AC 8: at 99 "Add 1" is aria-disabled with the help line, a press announces it, Remove 1 still works', async () => {
    let w = emptyWishlist(NOW);
    w = { ...w, entries: [{ id: 'w_ion099', cardKey: ION.cardKey, printingId: ION.defaultPrintingId, anyPrinting: true, want: 99, fromDecks: {}, createdAt: NOW, updatedAt: NOW }] };
    const { page, data } = fakePage(w);
    await open(data);
    const add = addOf(ION.name);
    expect(add.getAttribute('aria-disabled')).toBe('true');
    const help = container().querySelector(`#${add.getAttribute('aria-describedby')}`);
    expect(text(help)).toBe('Max 99.');
    expect(help!.closest('li')).toBe(resultOf(ION.name));
    add.click();
    await settle(300);
    expect(page.w.entries[0].want).toBe(99);
    expect(status()).toBe('Max 99.');
    expect(removeOf(ION.name)!.getAttribute('aria-disabled')).toBeNull();
    removeOf(ION.name)!.click();
    await settle(300);
    expect(page.w.entries[0].want).toBe(98);
    expect(addOf(ION.name).getAttribute('aria-disabled')).toBeNull();
  });

  it('WISH-026 / SPEC-016 AC 26: at 2,000 entries "Add 1" on a card with no entry is disabled ("full"), on a card with an entry it works', async () => {
    const entries = Array.from({ length: WISH_MAX_ENTRIES - 1 }, (_, i) => ({
      id: `w_${String(i).padStart(6, '0')}`,
      cardKey: `filler ${i}`,
      printingId: `X-${i}`,
      anyPrinting: true,
      want: 1,
      fromDecks: {},
      createdAt: NOW,
      updatedAt: NOW,
    }));
    entries.push({ ...entries[0], id: 'w_ion001', cardKey: ION.cardKey, printingId: ION.defaultPrintingId });
    const { page, data } = fakePage({ ...emptyWishlist(NOW), entries });
    await open(data);
    expect(addOf(RUSH.name).getAttribute('aria-disabled')).toBe('true');
    expect(text(container().querySelector(`#${addOf(RUSH.name).getAttribute('aria-describedby')}`))).toBe('Wishlist full (2,000).');
    addOf(RUSH.name).click();
    await settle(300);
    expect(wantedCopies(page.w, RUSH.cardKey)).toBe(0);
    expect(status()).toBe('Wishlist full (2,000).');
    expect(addOf(ION.name).getAttribute('aria-disabled')).toBeNull();
    addOf(ION.name).click();
    await settle(300);
    expect(wantedCopies(page.w, ION.cardKey)).toBe(2);
  });

  it('WISH-027 / SPEC-016 AC 27 / Note H-977 AC 6: names are "Add 1 <card> to wishlist" / "Remove 1 <card> from wishlist", in that DOM order; status after each tap; equal taps re-announce', async () => {
    const { data } = fakePage();
    await open(data);
    addOf(ION.name).click();
    await settle(300);
    const li = resultOf(ION.name);
    const names = Array.from(li.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual([`Add 1 ${ION.name} to wishlist`, `Remove 1 ${ION.name} from wishlist`]);
    expect(Array.from(li.querySelectorAll('button')).every((b) => b.type === 'button' && !b.hasAttribute('aria-pressed'))).toBe(true);
    addOf(ION.name).click();
    await settle();
    // Cleared first, so the next equal message is a change the screen reader hears.
    expect(status()).toBe('');
    await settle(300);
    expect(status()).toBe(`${ION.name}: 2.`);
    removeOf(ION.name)!.click();
    await settle(300);
    expect(status()).toBe(`${ION.name}: 1.`);
    removeOf(ION.name)!.click();
    await settle(300);
    expect(status()).toBe(`${ION.name} removed from your wishlist.`);
  });

  it('Note H-977 §4: rapid taps speak only the latest count', async () => {
    const { data } = fakePage();
    await open(data);
    addOf(ION.name).click();
    await settle(50);
    addOf(ION.name).click();
    await settle(50);
    expect(status()).toBe('');
    await settle(300);
    expect(status()).toBe(`${ION.name}: 2.`);
  });

  it('Note H-977 §6: an unreadable wishlist disables both halves and shows one line at the top, not per card', async () => {
    let w = emptyWishlist(NOW);
    w = addCard(w, { cardKey: ION.cardKey, defaultPrintingId: ION.defaultPrintingId }, NOW).wishlist;
    const { data } = fakePage(w, { unreadable: true });
    await open(data);
    addOf(RUSH.name).click();
    await settle(300);
    const line = "Wishlist unreadable.";
    expect(text(container().querySelector('.unreadable'))).toBe(line);
    expect(addOf(ION.name).getAttribute('aria-disabled')).toBe('true');
    expect(removeOf(ION.name)!.getAttribute('aria-disabled')).toBe('true');
    expect(container().querySelectorAll('.help')).toHaveLength(0);
  });

  it('H-1056 (10) / COLL-034: the Name sort is natural ("… 13" before "… 1013"), as the wishlist page', async () => {
    const renamed = { ...catalog, cards: { ...catalog.cards } };
    renamed.cards[ION.cardKey] = { ...ION, name: 'Cinder Recruit 1013' };
    renamed.cards[RUSH.cardKey] = { ...RUSH, name: 'Cinder Recruit 13' };
    await open({ ...fakePage().data, catalog: renamed });
    const names = Array.from(container().querySelectorAll('li.result .name')).map(text);
    expect(names.indexOf('Cinder Recruit 13')).toBeGreaterThanOrEqual(0);
    expect(names.indexOf('Cinder Recruit 13')).toBeLessThan(names.indexOf('Cinder Recruit 1013'));
  });

  it('H-1056 (16): two search bars (Add cards over the page) get their own Sort by label id; each combobox points at its own', async () => {
    await open(fakePage().data);
    await open(fakePage().data);
    const dialogs = Array.from(document.querySelectorAll('mat-dialog-container'));
    expect(dialogs).toHaveLength(2);
    const labels = dialogs.map((d) => d.querySelector('.sort-label')!.id);
    expect(labels[0]).toMatch(/^sort-label-\d+$/);
    expect(labels[0]).not.toBe(labels[1]);
    dialogs.forEach((d, i) => {
      const combo = d.querySelector('mat-select')!;
      expect(combo.getAttribute('aria-labelledby')!.split(/\s+/)).toContain(labels[i]);
    });
    expect(document.querySelectorAll('#sort-label')).toHaveLength(0);
  });

  it("H-1050 (d): the empty state's Clear search empties the field and leaves focus on the dialog's search input", async () => {
    await open(fakePage().data);
    const input = container().querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
    input.value = 'zzzz';
    input.dispatchEvent(new Event('input'));
    await settle(200);
    const clear = Array.from(container().querySelectorAll<HTMLButtonElement>('app-empty-state button')).find((b) => text(b) === 'Clear search')!;
    expect(clear).toBeTruthy();
    clear.focus();
    clear.click();
    await settle(200);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('');
    expect(container().querySelectorAll('li.result').length).toBeGreaterThan(0);
  });

  it(`H-1056 (17) / WISH-026: at Want 99 the help sits inside the card face (out of the grid row's flow), still described by "Add 1"`, async () => {
    let w = emptyWishlist(NOW);
    for (let i = 0; i < 99; i++) w = addCard(w, { cardKey: ION.cardKey, defaultPrintingId: ION.defaultPrintingId }, NOW).wishlist;
    await open(fakePage(w).data);
    const help = resultOf(ION.name).querySelector('.help')!;
    expect(text(help)).toBe('Max 99.');
    expect(help.parentElement!.classList).toContain('face');
    expect(addOf(ION.name).getAttribute('aria-describedby')).toBe(help.id);
  });

  it('WISH-027: wishAddStatus strings', () => {
    expect(wishAddStatus('Ion Arc', 2)).toBe('Ion Arc: 2.');
    expect(wishAddStatus('Ion Arc', 0)).toBe('Ion Arc removed from your wishlist.');
  });

  it('SEARCH-052 (a), SEARCH-068 (e) / H-2152: Clear all under "No cards match these filters." puts the focus in the search box; the text stays', async () => {
    await open(fakePage().data);
    const bar = searchBarIn(container());
    bar.filters.set({ ...emptyFilters(), cat: ['spell'] });
    bar.text.set('zzzz');
    await settle(200);
    const clear = container().querySelector<HTMLButtonElement>('app-empty-state .clear-all')!;
    clear.focus();
    pressNoMatch(container(), 'Clear all');
    await settle(200);
    expect(bar.filters()).toEqual(emptyFilters());
    expect(document.activeElement).toBe(container().querySelector('input[type="search"]'));
    expect(bar.text()).toBe('zzzz');
  });

  it('SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080): `zzzz` with only Include rules text, Fits with no domain or Has all with no keyword shows "No cards match “zzzz”." with Clear search and no Clear all; the setting stays after Clear search', async () => {
    await open(fakePage().data);
    for (const c of NOT_FILTERS) {
      const bar = searchBarIn(container());
      bar.filters.set(c.filters);
      bar.text.set('zzzz');
      await settle(200);
      expect(noMatchState(container()), c.name).toEqual({ heading: 'No cards match “zzzz”.', buttons: ['Clear search'] });
      pressNoMatch(container(), 'Clear search');
      await settle(200);
      expect(searchBarIn(container()).text(), c.name).toBe('');
      expect(searchBarIn(container()).filters(), c.name).toEqual(c.filters);
      expect(noMatchState(container()).buttons, c.name).toEqual([]);
    }
  });

  it('WISH-086, SEARCH-073, CARD-086 (a) / AC 35, SPEC-014 AC 27: the Fury Rune result shows the default printing: no chip and no stand-in line', async () => {
    const { view } = withStandIns(REAL, listDoc());
    await open({ ...fakePage().data, catalog: { ...view, cards: { [FURY]: view.cards[FURY] } } });
    const li = resultOf('Fury Rune');
    expect(li.querySelector('img')!.getAttribute('src')).toBe(REAL.printings[REAL.cards[FURY].defaultPrintingId].art.thumbnailUrl);
    expect(li.querySelector('app-stand-in-chip')).toBeNull();
    expect(container().textContent).not.toContain('Stand-in');
  });
});
