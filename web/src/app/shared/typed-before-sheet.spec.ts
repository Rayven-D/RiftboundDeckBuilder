import { Component, computed, effect, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { NEVER } from 'rxjs';
import { addressSettled } from './address-settled';
import { DEFAULT_DECK_QUERY, type DeckListQuery } from './deck/deck-list';
import type { DeckFiltersDialogData } from './deck/deck-filters-dialog';
import { DeckToolbar } from './deck/deck-toolbar';
import type { CardFiltersSheetData } from './search/card-filters-sheet';
import { emptyFilters } from './search/card-search';
import { CardSearchBar } from './search/card-search-bar';

/**
 * H-2177 (b): text typed less than 150 ms before a phone's Filters sheet opens reaches the list and the address first. The
 * sheet's own history entry goes when it closes, and an address written on it would go too.
 */
const log: string[] = [];
const opened: unknown[] = [];
const dialog = {
  open: (_sheet: unknown, config: { data: unknown }) => {
    log.push('open');
    opened.push(config.data);
    return { afterClosed: () => NEVER };
  },
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
function type(el: HTMLElement, text: string): void {
  const field = el.querySelector<HTMLInputElement>('input[type="search"]')!;
  field.value = text;
  field.dispatchEvent(new Event('input'));
}
const press = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button[aria-label="Filters"]')!.click();

beforeEach(() => {
  log.length = 0;
  opened.length = 0;
  TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: dialog }] });
});

/** As the pages do it: the address is written in an effect, and `countMatches` counts with the text of the last render. */
@Component({
  imports: [CardSearchBar],
  template: `<app-card-search [text]="text()" (textChange)="change($event)" [phone]="true" [countMatches]="count()" />`,
})
class Page {
  readonly text = signal('');
  /** A friend's pages take every change of the bar only after a closing dialog could have gone (`AddressState.afterDialog`). */
  friend = false;
  protected readonly count = computed(() => {
    const n = this.text().length;
    return () => n;
  });
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (this.text()) log.push(`address ${this.text()}`);
    });
  }

  protected change(text: string): void {
    if (this.friend) void addressSettled(this.router).then(() => this.text.set(text));
    else this.text.set(text);
  }
}

describe('the card search bar (H-2177 (b), SEARCH-010, SEARCH-053, SEARCH-070)', () => {
  async function settle(f: { detectChanges: () => void }): Promise<void> {
    for (let i = 0; i < 4; i++) {
      await wait(10);
      f.detectChanges();
    }
  }

  it.each([
    ['your own page', false],
    ["a friend's page", true],
  ])('%s: the waiting text is in the address before the sheet opens, and its Show button counts it', async (_name, friend) => {
    const f = TestBed.createComponent(Page);
    f.componentInstance.friend = friend;
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    type(el, 'Gambit');
    press(el);
    press(el); // pressed again while it waits: still one sheet
    await settle(f);
    expect(log).toEqual(['address Gambit', 'open']);
    expect((opened[0] as CardFiltersSheetData).count(emptyFilters())).toBe('Gambit'.length);
    await wait(200); // the 150 ms are over: nothing is written while the sheet is open
    f.detectChanges();
    expect(log).toEqual(['address Gambit', 'open']);
  });

  it('opens at once when no text is waiting', () => {
    const f = TestBed.createComponent(Page);
    f.detectChanges();
    press(f.nativeElement as HTMLElement);
    expect(log).toEqual(['open']);
  });
});

describe('the decks toolbar (H-2177 (b), OWN-105)', () => {
  it('the waiting text reaches the page before the sheet opens, and the sheet starts from it', async () => {
    const f = TestBed.createComponent(DeckToolbar);
    const inputs: Record<string, unknown> = {
      query: DEFAULT_DECK_QUERY,
      entries: [],
      formatName: 'Standard',
      phone: true,
      change: (q: DeckListQuery) => {
        log.push(`address ${q.text}`);
        return Promise.resolve(false);
      },
    };
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    type(el, 'Locked');
    press(el);
    expect(log).toEqual(['address Locked', 'open']);
    expect((opened[0] as DeckFiltersDialogData).query).toEqual({ ...DEFAULT_DECK_QUERY, text: 'Locked' });
    await wait(200);
    expect(log).toEqual(['address Locked', 'open']);
  });
});
