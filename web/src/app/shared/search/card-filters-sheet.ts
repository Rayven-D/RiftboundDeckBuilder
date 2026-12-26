import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconButton } from '@angular/material/button';
import { Icon } from '../icon';
import { PriceFilterBody } from '../collection/price-filter-body';
import { NO_PRICE_RANGE, type PriceRange } from '../collection/price-filter';
import { CardSymbolIcon } from '../card-text/card-symbol';
import { CARD_SYMBOLS } from '../card-text/card-symbols';
import { optionSymbol } from '../card-text/symbol-names';
import { DomainSwatch } from './domain-swatch';
import { CardSheet, cardDialogConfig } from '../card-sheet/card-sheet';
import {
  CardFilters,
  FilterGroup,
  FilterOption,
  MultiGroupId,
  emptyFilters,
  groupValues,
  setDomainMode,
  shownOptions,
  showButtonText,
  toggleValue,
} from './card-search';
import { SearchButton, searchButtons } from './search-sections';

export interface CardFiltersSheetData {
  readonly groups: readonly FilterGroup[];
  /** The query as applied now; the sheet edits a copy. */
  readonly filters: CardFilters;
  /** Results for a pending filter set with the current text ("Show n cards", live). */
  readonly count: (f: CardFilters, price?: PriceRange | null) => number;
  /** COLL-142 (H-1733): the applied price range; absent / null = no Price section. */
  readonly price?: PriceRange | null;
  /** SEARCH-074 (g): a Sort section on top, and the title "Filter and sort"; absent = filters only. */
  readonly sort?: { readonly options: readonly { readonly value: string; readonly label: string }[]; readonly value: string };
}

export interface CardFiltersSheetResult {
  readonly filters: CardFilters;
  readonly price: PriceRange | null;
  /** Clear all was pressed before Show: the host clears its own filters too. */
  readonly cleared: boolean;
  /** The chosen sort; undefined = the sheet had none. */
  readonly sort?: string;
}

export const FILTER_AND_SORT = 'Filter and sort';
export const FILTERS_SHEET_TITLE_ID = 'filters-sheet-title';

/** Opens the phone Filters sheet (H-698 shell), or with `phone` false the same as a dialog (SEARCH-074 (g)). Resolves with the filters on Show, undefined on Close / Back / swipe. */
export function openFiltersSheet(
  dialog: MatDialog,
  data: CardFiltersSheetData,
  phone = true,
): MatDialogRef<CardFiltersSheet, CardFiltersSheetResult> {
  return dialog.open<CardFiltersSheet, CardFiltersSheetData, CardFiltersSheetResult>(CardFiltersSheet, {
    ...cardDialogConfig(phone, phone ? { width: '100vw', maxHeight: '100dvh' } : { width: 'min(32rem, calc(100vw - 2 * var(--content-gutter)))', maxHeight: 'min(90svh, 48rem)' }),
    data,
    ariaLabelledBy: FILTERS_SHEET_TITLE_ID,
    autoFocus: `#${FILTERS_SHEET_TITLE_ID}`,
    restoreFocus: false,
  });
}

/**
 * SEARCH-053 phone Filters sheet (Brief H-706 A5): every shown group as a section of toggle chips; changes edit a
 * **pending** query only (the grid behind doesn't move); **Show `<n>` cards** applies it (its number is live; at 0 it
 * reads "No cards match" and is `aria-disabled`); Close, Back or a swipe down keep the query as it was. Clear all
 * clears the pending query (the typed name is not part of it).
 */
@Component({
  selector: 'app-card-filters-sheet',
  imports: [Icon, CardSymbolIcon, DomainSwatch, MatIconButton, NgTemplateOutlet, PriceFilterBody],
  templateUrl: './card-filters-sheet.html',
  styleUrl: './card-filters-sheet.scss',
})
export class CardFiltersSheet {
  protected readonly data = inject<CardFiltersSheetData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<CardFiltersSheet, CardFiltersSheetResult>>(MatDialogRef);
  /** H-698 shell: animated close, swipe down, Back closes it (dialog-history). */
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close(this.result ?? undefined));
  private result: CardFiltersSheetResult | null = null;
  protected readonly pendingPrice = signal<PriceRange | null>(this.data.price ?? null);
  protected readonly pendingSort = signal(this.data.sort?.value);
  protected readonly title = this.data.sort ? FILTER_AND_SORT : 'Filters';
  private cleared = false;

  protected readonly titleId = FILTERS_SHEET_TITLE_ID;
  /** SPEC-022 SYM-020: null = today's look. */
  protected readonly symbols = inject(CARD_SYMBOLS);
  protected readonly optionSymbol = optionSymbol;
  protected readonly pending = signal<CardFilters>(this.data.filters);
  protected readonly buttons = searchButtons(this.data.groups);
  protected readonly main = this.buttons.filter((b) => b.id !== 'more');
  protected readonly more = this.buttons.find((b) => b.id === 'more') ?? null;
  /** SEARCH-074 (g): the guide's sheet shows "Include rules text" itself when More would hold nothing else (H-1832). */
  protected readonly rulesOnly = !!this.data.sort && !!this.more?.sections.every((s) => s.kind === 'rules');
  protected readonly moreOpen = signal(false);
  protected readonly kwFilter = signal('');
  protected readonly matches = computed(() => this.data.count(this.pending(), this.pendingPrice()));
  protected readonly showText = computed(() => showButtonText(this.matches()));
  protected readonly domainModes = [
    { value: 'any', label: 'Any of' },
    { value: 'fits', label: 'Fits these domains' },
  ] as const;
  protected readonly kwModes = [
    { value: 'any', label: 'Has any' },
    { value: 'all', label: 'Has all' },
  ] as const;

  constructor() {
    this.ref.disableClose = true; // Escape and the backdrop go through the sheet's animated close
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  protected options(g: FilterGroup): readonly FilterOption[] {
    const all = shownOptions(g, this.pending());
    if (g.id !== 'kw') return all;
    const q = this.kwFilter().trim().toLowerCase();
    return q ? all.filter((o) => o.label.toLowerCase().includes(q)) : all;
  }

  protected isOn(id: string, value: string): boolean {
    return groupValues(this.pending(), id as MultiGroupId).includes(value);
  }

  protected toggle(id: string, value: string): void {
    this.pending.update((f) => toggleValue(f, id as MultiGroupId, value));
  }

  protected choice(id: string): string {
    return id === 'ban' ? this.pending().ban : this.pending().owned;
  }

  protected setChoice(id: string, value: string): void {
    this.pending.update((f) =>
      id === 'ban' ? { ...f, ban: value as CardFilters['ban'] } : { ...f, owned: value as CardFilters['owned'] },
    );
  }

  protected mode(id: string): string {
    return id === 'domain' ? this.pending().domain.mode : this.pending().kw.mode;
  }

  protected setMode(id: string, mode: string): void {
    this.pending.update((f) =>
      id === 'domain' ? setDomainMode(f, mode as 'any' | 'fits') : { ...f, kw: { ...f.kw, mode: mode as 'any' | 'all' } },
    );
  }

  protected toggleRules(): void {
    this.pending.update((f) => ({ ...f, includeRulesText: !f.includeRulesText }));
  }

  protected statName(g: FilterGroup, o: FilterOption): string {
    return o.value === '_unknown' ? `Unknown ${g.label.toLowerCase()}` : `${g.label} ${o.label}`;
  }

  protected sectionId(b: SearchButton): string {
    return `filters-sheet-${b.id}`;
  }

  protected clearAll(): void {
    this.pending.set(emptyFilters());
    if (this.pendingPrice()) this.pendingPrice.set(NO_PRICE_RANGE);
    this.cleared = true;
  }

  protected show(): void {
    if (this.matches() === 0) return; // aria-disabled: focusable, does nothing
    this.result = { filters: this.pending(), price: this.pendingPrice(), cleared: this.cleared, sort: this.pendingSort() };
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }
}
