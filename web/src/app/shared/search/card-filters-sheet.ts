import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconButton } from '@angular/material/button';
import { Icon } from '../icon';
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
  readonly count: (f: CardFilters) => number;
}

export const FILTERS_SHEET_TITLE_ID = 'filters-sheet-title';

/** Opens the phone Filters sheet (H-698 shell). Resolves with the filters on Show, undefined on Close / Back / swipe. */
export function openFiltersSheet(dialog: MatDialog, data: CardFiltersSheetData): MatDialogRef<CardFiltersSheet, CardFilters> {
  return dialog.open<CardFiltersSheet, CardFiltersSheetData, CardFilters>(CardFiltersSheet, {
    ...cardDialogConfig(true, { width: '100vw', maxHeight: '100dvh' }),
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
  imports: [Icon, DomainSwatch, MatIconButton, NgTemplateOutlet],
  templateUrl: './card-filters-sheet.html',
  styleUrl: './card-filters-sheet.scss',
})
export class CardFiltersSheet {
  protected readonly data = inject<CardFiltersSheetData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<CardFiltersSheet, CardFilters>>(MatDialogRef);
  /** H-698 shell: animated close, swipe down, Back closes it (dialog-history). */
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close(this.result ?? undefined));
  private result: CardFilters | null = null;

  protected readonly titleId = FILTERS_SHEET_TITLE_ID;
  protected readonly pending = signal<CardFilters>(this.data.filters);
  protected readonly buttons = searchButtons(this.data.groups);
  protected readonly main = this.buttons.filter((b) => b.id !== 'more');
  protected readonly more = this.buttons.find((b) => b.id === 'more') ?? null;
  protected readonly moreOpen = signal(false);
  protected readonly kwFilter = signal('');
  protected readonly matches = computed(() => this.data.count(this.pending()));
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
  }

  protected show(): void {
    if (this.matches() === 0) return; // aria-disabled: focusable, does nothing
    this.result = this.pending();
    this.sheet.dismiss();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }
}
