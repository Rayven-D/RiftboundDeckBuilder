import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { STAND_IN_LINE_TEXT, standInNameSuffix } from '../cards/stand-in-text';
import { CardArt } from '../deck/card-art';
import { EmptyState } from '../empty-state';
import { Icon } from '../icon';
import { ADD_LIST_TEXT } from '../import/add-list';
import { MetaChip } from '../meta-chip';
import type { ScanPrinting } from './scan-catalog';
import { SCAN_SEARCH_PAGE, type ScanSearch } from './scan-search';
import { SCAN_TEXT } from './scan-text';

/**
 * SPEC-020 SCAN-050 to SCAN-055 and SCAN-061 (H-1229; Brief H-1229 §4): "Is this the right card?" and "Change
 * printing", one sheet (a phone sheet through AppDialog, a 40rem dialog on desktop). Closes with the chosen printing,
 * or with nothing: Skip, Escape, Back, the backdrop and a swipe are all Skip (SCAN-053) or, for Change printing, Back
 * (no change, SCAN-061).
 *
 * `added` (0.4.0, SCAN-119, SCAN-120; H-1569): the strip's "Not right?" opened it about a card already on the list. Its
 * one footer button, None of these, closes with `'remove'` (RJ Q28; no search, no Skip); every other way out keeps the card.
 */
export interface ScanPickerData {
  readonly mode: 'pick' | 'change' | 'added';
  readonly title: string;
  /** The reason line (pick) or the card's name (change); read when the sheet opens (`aria-describedby`). */
  readonly reason: string;
  /** Pick: the best guess. Change: the printing on the list ("On your list"). */
  readonly best: ScanPrinting;
  /** Pick: the other possibilities (at most 9, SCAN-051). Change: every other printing of the card. */
  readonly options: readonly ScanPrinting[];
  readonly search: ScanSearch;
  /** SCAN-120 (c): the printings at the 99 limit: their options refuse. */
  readonly full?: ReadonlySet<string>;
}

export type ScanPickerResult = ScanPrinting | 'remove';

export const SCAN_PICKER_TITLE_ID = 'scan-picker-title';
export const SCAN_PICKER_REASON_ID = 'scan-picker-reason';

@Component({
  selector: 'app-scan-picker',
  host: { '(keydown)': 'onArrow($event)' },
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, NgTemplateOutlet, CardArt, Icon, MetaChip, EmptyState],
  template: `
    <h2 mat-dialog-title [id]="titleId">{{ data.title }}</h2>
    <mat-dialog-content class="picker-body">
      @if (!searching()) {
        <p class="reason" [id]="reasonId">{{ data.reason }}</p>
        <div class="options">
          <button type="button" class="opt opt-best" [attr.aria-label]="label(data.best, true)" (click)="choose(data.best)">
            <span class="art" [class.art--wide]="data.best.landscape">
              <app-card-art [name]="data.best.name" state="full" [fill]="1" [imageUrl]="data.best.imageUrl" [landscape]="data.best.landscape" [variant]="data.best.variant" [recordTypes]="data.best.recordTypes" decorative eager />
            </span>
            <span class="caption" aria-hidden="true">
              <span class="name">{{ data.best.name }}</span>
              <span class="code">{{ data.best.code }}@if (data.best.variantLabel) { {{ data.best.variantLabel }}}</span>
              <!-- SCAN-181 (c) (H-1777): may wrap, is never cut. -->
              @if (data.best.standIn) {
                <span class="stand-in">{{ standInText }}</span>
              }
              <app-meta-chip [text]="firstChip" [lead]="false" />
            </span>
          </button>
          @if (data.options.length) {
            <p class="others-label" aria-hidden="true">{{ data.mode === 'change' ? words.otherPrintings : words.otherPossibilities }}</p>
            <div class="grid">
              @for (p of data.options; track p.printingId) {
                <ng-container [ngTemplateOutlet]="tile" [ngTemplateOutletContext]="{ $implicit: p }" />
              }
            </div>
          }
        </div>
      } @else {
        <div class="search-head">
          <button matButton type="button" class="search-back" (click)="leaveSearch()"><app-icon matButtonIcon name="arrow_back" />{{ data.mode === 'change' ? words.backToPrintings : words.back }}</button>
        </div>
        <label class="field-label" for="scan-picker-search">{{ words.searchLabel }}</label>
        <div class="search-field">
          <app-icon name="search" class="search-icon" aria-hidden="true" />
          <input
            id="scan-picker-search"
            class="search-input"
            type="search"
            autocomplete="off"
            spellcheck="false"
            [placeholder]="words.searchPlaceholder"
            [value]="query()"
            (input)="onQuery($event)"
            aria-describedby="scan-picker-search-hint"
          />
          @if (query()) {
            <button type="button" class="search-clear" [attr.aria-label]="words.clearSearch" (click)="clearQuery()"><app-icon name="close" /></button>
          }
        </div>
        @if (!query().trim()) {
          <p class="search-hint" id="scan-picker-search-hint">{{ words.searchBefore }}</p>
        } @else if (!results().length) {
          <p class="visually-hidden" id="scan-picker-search-hint"></p>
          <app-empty-state [message]="words.noMatch(query().trim())" messageRole="status" />
        } @else {
          <p class="visually-hidden" id="scan-picker-search-hint" role="status">{{ words.resultCount(results().length) }}</p>
          <div class="options">
            <div class="grid">
              @for (p of shown(); track p.printingId) {
                <ng-container [ngTemplateOutlet]="tile" [ngTemplateOutletContext]="{ $implicit: p }" />
              }
            </div>
          </div>
          @if (results().length > shown().length) {
            <button matButton="outlined" type="button" class="more" (click)="more()">{{ words.showMore }}</button>
          }
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions class="picker-actions" align="end">
      @if (data.mode === 'added') {
        <button matButton="outlined" type="button" class="none" (click)="ref.close('remove')">{{ words.noneOfThese }}</button>
      } @else {
        <button matButton type="button" class="skip" (click)="ref.close()">{{ data.mode === 'pick' ? words.skip : words.back }}</button>
      }
      @if (data.mode !== 'added' && !searching()) {
        <button matButton="outlined" type="button" class="none" (click)="openSearch()">{{ words.noneOfThese }}</button>
      }
    </mat-dialog-actions>
    <!-- H-1255 #19 (SCAN-091): the reason is also spoken as the sheet opens (filled after the first render). -->
    <p class="visually-hidden" role="status">{{ spoken() }}</p>
    <span class="visually-hidden" [id]="fullId">{{ maxText }}</span>

    <ng-template #tile let-p>
      <button type="button" class="opt" [class.opt--wide]="p.landscape" [attr.aria-label]="label(p, false)" [attr.aria-disabled]="isFull(p) ? 'true' : null" [attr.aria-describedby]="isFull(p) ? fullId : null" [attr.title]="isFull(p) ? maxText : null" (click)="choose(p)">
        <span class="art" [class.art--wide]="p.landscape">
          <app-card-art [name]="p.name" state="full" [fill]="1" [imageUrl]="p.imageUrl" [landscape]="p.landscape" [variant]="p.variant" [recordTypes]="p.recordTypes" decorative />
        </span>
        <span class="caption" aria-hidden="true">
          <span class="name">{{ p.name }}</span>
          <span class="code">{{ p.code }}@if (p.variantLabel) { {{ p.variantLabel }}}</span>
          @if (p.standIn) {
            <span class="stand-in">{{ standInText }}</span>
          }
        </span>
      </button>
    </ng-template>
  `,
  styleUrl: './scan-picker.scss',
})
export class ScanPicker {
  protected readonly data = inject<ScanPickerData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ScanPicker, ScanPickerResult>>(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly words = SCAN_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly titleId = SCAN_PICKER_TITLE_ID;
  protected readonly reasonId = SCAN_PICKER_REASON_ID;
  protected readonly fullId = 'scan-picker-full';
  protected readonly maxText = ADD_LIST_TEXT.atMax;
  protected readonly firstChip = { pick: SCAN_TEXT.bestGuess, change: SCAN_TEXT.onYourList, added: SCAN_TEXT.addedAs }[this.data.mode];

  protected readonly searching = signal(false);
  protected readonly spoken = signal('');
  protected readonly query = signal('');
  private readonly limit = signal(SCAN_SEARCH_PAGE);
  protected readonly results = computed(() => this.data.search(this.query()));
  protected readonly shown = computed(() => this.results().slice(0, this.limit()));

  /** SCAN-055: "<name>, <code>" (plus ", stand-in picture" for a stand-in, SCAN-181 (c); ", best guess" for the first, in pick mode; ", added" from the strip, SCAN-119). */
  protected label(p: ScanPrinting, best: boolean): string {
    const code = p.variantLabel ? `${p.code} ${p.variantLabel}` : p.code;
    return SCAN_TEXT.optionName(p.name, code, !best || this.data.mode === 'change' ? null : this.data.mode === 'pick' ? 'best guess' : 'added', standInNameSuffix(p.standIn));
  }

  protected choose(p: ScanPrinting): void {
    // SCAN-120 (c): said again on every press (a trailing zero-width space toggles).
    if (this.isFull(p)) this.spoken.update((s) => (s === this.maxText ? `${s}\u200b` : this.maxText));
    else this.ref.close(p);
  }

  protected isFull(p: ScanPrinting): boolean {
    return !!this.data.full?.has(p.printingId) && p.printingId !== this.data.best.printingId;
  }

  constructor() {
    afterNextRender(() => setTimeout(() => this.spoken.set(this.data.reason), 50));
  }

  /** SCAN-054: None of these swaps the body for the search (same sheet), its field focused. */
  protected openSearch(): void {
    // H-1255 #15: the body swaps in place at the height it had (no jump).
    const body = this.host.querySelector<HTMLElement>('.picker-body');
    if (body) body.style.minHeight = `${body.offsetHeight}px`;
    this.searching.set(true);
    afterNextRender(() => this.host.querySelector<HTMLElement>('.search-input')?.focus(), { injector: this.injector });
  }

  protected clearQuery(): void {
    this.query.set('');
    this.limit.set(SCAN_SEARCH_PAGE);
    this.host.querySelector<HTMLElement>('.search-input')?.focus();
  }

  protected leaveSearch(): void {
    this.host.querySelector<HTMLElement>('.picker-body')?.style.removeProperty('min-height');
    this.searching.set(false);
    this.query.set('');
    this.limit.set(SCAN_SEARCH_PAGE);
    afterNextRender(() => this.host.querySelector<HTMLElement>('.opt-best')?.focus(), { injector: this.injector });
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
    this.limit.set(SCAN_SEARCH_PAGE);
  }

  protected more(): void {
    this.limit.update((n) => n + SCAN_SEARCH_PAGE);
  }

  /** SCAN-055 / Brief §4: Arrow keys move across the options in grid order (left, right, up, down); Tab as usual. */
  protected onArrow(e: KeyboardEvent): void {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (!keys.includes(e.key)) return;
    const opts = [...this.host.querySelectorAll<HTMLElement>('.options .opt')];
    const at = opts.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    const to = gridMove(
      opts.map((o) => ({ top: o.offsetTop, left: o.offsetLeft })),
      at,
      e.key as 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown',
    );
    opts[to]?.focus();
  }
}

/**
 * The option a key moves to, in grid order: Left and Right step one (stopping at the ends), Up and Down go to the
 * nearest option in the row above or below (by its left edge); at the top or bottom row focus stays.
 */
export function gridMove(boxes: readonly { top: number; left: number }[], at: number, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): number {
  if (key === 'ArrowLeft') return Math.max(0, at - 1);
  if (key === 'ArrowRight') return Math.min(boxes.length - 1, at + 1);
  const here = boxes[at];
  const rows = [...new Set(boxes.map((b) => b.top))].sort((a, b) => a - b);
  const row = rows.indexOf(here.top) + (key === 'ArrowDown' ? 1 : -1);
  if (row < 0 || row >= rows.length) return at;
  let best = at;
  let bestD = Infinity;
  boxes.forEach((b, i) => {
    if (b.top !== rows[row]) return;
    const d = Math.abs(b.left - here.left);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}
