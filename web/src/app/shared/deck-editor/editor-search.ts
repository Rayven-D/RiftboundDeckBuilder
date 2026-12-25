import { Component, Signal, WritableSignal, computed, effect, input, output, signal, untracked, viewChild } from '@angular/core';
import { CardSearchBar, SearchSort } from '../search/card-search-bar';
import { CardFilters, FilterGroup, NO_MATCH_FILTERS, emptyFilters, hasNoMatchFilters } from '../search/card-search';
import { EmptyState } from '../empty-state';
import { EditorResult, EditorResultView } from './editor-result';
import { EDITOR_TEXT } from './editor-draft';

/** DECK-112 / SEARCH-060 editor host sorts (Brief H-706 A6): Name, then Set & number. */
export const EDITOR_SORTS: readonly SearchSort[] = [
  { value: 'name', label: 'Name' },
  { value: 'set', label: 'Set & number' },
];

/** How many result tiles render before "Show more cards" (the whole catalog is about 1,200 cards). */
export const RESULT_PAGE = 60;

/** SPEC-014 SEARCH-074 (H-1829): what the search area shows differently in one step of the guided New deck. */
export interface GuideSearch {
  /** false = no search box, filters or sort (Chosen Champion). */
  readonly bar: boolean;
  /** Phones: two tiles across instead of three. */
  readonly wide: boolean;
  /** The list's name for screen readers. */
  readonly label: string;
  /** On My cards: the button after the last tile that shows all cards (DECK-160 (d)). */
  readonly showAll: Signal<boolean>;
  /** On My cards with no match: all cards would have one (SEARCH-074 (e)). */
  readonly allWouldMatch: Signal<boolean>;
  all(): void;
  dec(cardKey: string): void;
}

/**
 * The editor's search state and results, owned by the editor page so the query survives the phone sheet closing and
 * reopening (SEARCH-072) and the tablet tab switch.
 */
export interface EditorSearchContext {
  readonly text: WritableSignal<string>;
  readonly filters: WritableSignal<CardFilters>;
  readonly sort: WritableSignal<string>;
  readonly groups: Signal<readonly FilterGroup[]>;
  readonly countMatches: Signal<(f: CardFilters) => number>;
  readonly results: Signal<readonly EditorResultView[]>;
  readonly countText: Signal<string>;
  readonly phone: Signal<boolean>;
  /** Card data is not loaded (Brief H-706 B10). */
  readonly catalogMissing: Signal<boolean>;
  add(cardKey: string): void;
  /** The guided New deck's differences (SEARCH-074); absent = the full editor. */
  readonly guide?: GuideSearch;
  details(cardKey: string): void;
  retry(): void;
}

/**
 * The deck editor's search area (SPEC-014 deck-editor host, SEARCH-060; SPEC-006 DECK-112, DECK-125; Brief H-706 B2,
 * B5): `app-card-search`, the count line, and the full-colour result tiles with Add. Used in the desktop column, the
 * tablet "Find cards" tab and the phone "Add cards" sheet.
 */
@Component({
  selector: 'app-editor-search',
  imports: [CardSearchBar, EditorResult, EmptyState],
  template: `
    @let c = ctx();
    @if (c.catalogMissing()) {
      <div class="banner" role="alert">
        <p>{{ text.noCatalog }}</p>
        <button type="button" class="button button--outlined" (click)="c.retry()">Try again</button>
      </div>
    } @else {
      @if (c.guide?.bar ?? true) {
      <app-card-search
        #bar
        [text]="c.text()"
        (textChange)="c.text.set($event)"
        [filters]="c.filters()"
        (filtersChange)="c.filters.set($event)"
        [groups]="c.groups()"
        [sorts]="sorts"
        [sort]="c.sort()"
        (sortChange)="c.sort.set($event)"
        [phone]="c.phone()"
        [countMatches]="c.countMatches()"
        [countText]="c.countText()"
        countId="editor-search-count"
      />
      }
      @if (c.results().length === 0) {
        @if (filtering()) {
          <app-empty-state [heading]="noMatchFilters">
            <button type="button" class="button button--outlined" (click)="c.filters.set(clear())">Clear all</button>
            @if (c.guide?.allWouldMatch?.()) {
              <button type="button" class="button button--outlined" (click)="c.guide!.all()">{{ showAll }}</button>
            }
          </app-empty-state>
        } @else if (c.text().trim()) {
          <app-empty-state [heading]="'No cards match “' + c.text().trim() + '”.'">
            <button type="button" class="button" (click)="c.text.set('')">Clear search</button>
            @if (c.guide?.allWouldMatch?.()) {
              <button type="button" class="button button--outlined" (click)="c.guide!.all()">{{ showAll }}</button>
            }
          </app-empty-state>
        } @else if (c.guide) {
          <app-empty-state heading="No cards for this step." />
        }
      } @else {
        @if (showSkip()) {
          <button type="button" class="skip" (click)="skip.emit()">{{ c.guide ? 'Skip to Next' : 'Skip to deck' }}</button>
        }
        <ul class="results" role="list" [class.results--wide]="c.guide?.wide" [attr.aria-label]="c.guide?.label ?? 'Cards to add'" [attr.aria-describedby]="(c.guide?.bar ?? true) ? 'editor-search-count' : null">
          @for (r of shown(); track r.cardKey) {
            <li [attr.data-result]="r.cardKey">
              <app-editor-result [result]="r" (add)="c.add(r.cardKey)" (dec)="c.guide?.dec(r.cardKey)" (details)="c.details(r.cardKey)" />
            </li>
          }
        </ul>
        @if (c.results().length > limit()) {
          <button type="button" class="button button--outlined more" (click)="more()">Show more cards</button>
        } @else if (c.guide?.showAll?.()) {
          <button type="button" class="button button--outlined more" (click)="c.guide!.all()">{{ showAll }}</button>
        }
      }
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    /* With the deck panel beside it the bar ends with its column: its background would cover the panel's edge. */
    @media (min-width: 64rem) {
      app-card-search {
        --search-gutter-end: 0px;

        margin-inline-end: 0;
      }
    }
    /* In the phone sheet the bar sticks to the sheet's own top, not under the page header. */
    :host(.in-sheet) app-card-search {
      top: 0;
    }
    /* H-1002: in the phone sheet stick flush under the head, not below the body's --space-2 top padding (as Wishlist). */
    @media (max-width: 40rem) {
      :host(.in-sheet) app-card-search {
        top: calc(var(--space-2) * -1);
      }
    }
    .results {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--tile-min), 1fr));
      gap: var(--space-4) var(--space-3);
      margin: var(--space-3) 0 0;
      padding: 0;
      list-style: none;
    }
    /* DECK-147 (R-03; Brief H-786 §3.1): three compact tiles across at 40rem and below, 8 px apart. */
    @media (max-width: 40rem) {
      .results {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--space-2);
      }
      /* DECK-160 (f): Legend, Chosen Champion and Battlefields two across, with the name. */
      .results--wide {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4) var(--space-3);
      }
    }
    .skip {
      position: absolute;
      left: -9999px;
      min-height: 44px;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
      color: var(--color-text);
      font: inherit;
    }
    .skip:focus {
      position: static;
      display: block;
      margin-top: var(--space-2);
    }
    .more {
      display: block;
      margin: var(--space-4) auto 0;
    }
    .banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border: 1px solid color-mix(in srgb, var(--color-warning) 45%, var(--color-border));
      border-radius: var(--radius-lg);
      background: color-mix(in srgb, var(--color-warning) 6%, var(--color-surface));
    }
    .banner p {
      margin: 0;
      flex: 1;
    }
  `,
})
export class EditorSearch {
  readonly ctx = input.required<EditorSearchContext>();
  /** Desktop: a "Skip to deck" button before the results, visible on focus (Brief H-706 B11). */
  readonly showSkip = input(false);
  readonly skip = output<void>();
  protected readonly text = EDITOR_TEXT;
  protected readonly sorts = EDITOR_SORTS;
  protected readonly noMatchFilters = NO_MATCH_FILTERS;
  protected readonly showAll = 'Show all cards';
  protected readonly limit = signal(RESULT_PAGE);
  protected readonly shown = computed(() => this.ctx().results().slice(0, this.limit()));
  /** SEARCH-052 (c): which no-match state shows (Include rules text and a mode with no value are not filters). */
  protected readonly filtering = computed(() => hasNoMatchFilters(this.ctx().filters()));
  private readonly bar = viewChild<CardSearchBar>('bar');

  constructor() {
    // A new query starts again at the first page.
    effect(() => {
      this.ctx().text();
      this.ctx().filters();
      this.ctx().sort();
      untracked(() => this.limit.set(RESULT_PAGE));
    });
  }

  protected more(): void {
    this.limit.update((n) => n + RESULT_PAGE);
  }

  protected clear(): CardFilters {
    return emptyFilters();
  }

  /** Focuses the name field (New deck's disabled Save, Brief H-706 B8). */
  focus(): void {
    this.bar()?.focus();
  }
}
