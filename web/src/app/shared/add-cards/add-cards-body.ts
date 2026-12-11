import { NgTemplateOutlet } from '@angular/common';
import { Component, Directive, TemplateRef, computed, contentChild, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { EmptyState } from '../empty-state';
import { CardSearchBar, SearchSort } from '../search/card-search-bar';
import { CardFilters, FilterGroup, NO_MATCH_FILTERS, emptyFilters, hasNoMatchFilters } from '../search/card-search';

/** SEARCH-068 (d): results first shown, and added per Show more cards press. */
export const ADD_CARDS_PAGE = 60;

/** The sort every Add cards host offers (SEARCH-066 host table): Name, then Set & number. */
export const ADD_CARDS_SORTS: readonly SearchSort[] = [
  { value: 'name', label: 'Name' },
  { value: 'set', label: 'Set & number' },
];

/** Context of a result template: `let-r` is the result, `let-i="index"` its position. */
export interface AddCardsTileContext<T> {
  readonly $implicit: T;
  readonly index: number;
}

/** Marks the host's result template: `<ng-template appAddCardsResult let-r let-i="index"><li>…</li></ng-template>`. */
@Directive({ selector: 'ng-template[appAddCardsResult]' })
export class AddCardsResultDef {
  readonly template = inject<TemplateRef<AddCardsTileContext<unknown>>>(TemplateRef);
}

/**
 * The body of the shared Add cards element (SPEC-014 SEARCH-068; H-1191; RJ 2026-12-10: "the same reusable elemtn for
 * both and for decks too"; order and numbers *default, proposed*, Open question 18): the search bar with the host's
 * sort and the count line (sticky), the host's notice slot (`[addCardsNotice]`, 12 px below the bar), the results grid
 * (16 px below; above 40rem auto-fill at `--tile-min` with 16 px gaps, at 40rem and below 3 columns 8 px apart), the
 * two no-match states (SEARCH-052) and Show more cards (60, then 60 more; a new query starts again at 60). It is
 * the same in every host that opens it: the Wishlist, Collection's Search for a card and the trade pickers (RJ kept the deck
 * editor as it is, 2026-12-10: "actually just keep the deck editor the same as it is now").
 *
 * The host gives each result's markup as a template (`appAddCardsResult`, an `<li>` holding `app-add-cards-tile`); the
 * grid, its gaps and the empty states are only here. Clear search empties the box and puts focus in it (SEARCH-068 (e)).
 */
@Component({
  selector: 'app-add-cards-body',
  imports: [CardSearchBar, EmptyState, NgTemplateOutlet],
  template: `
    <app-card-search
      #bar
      [(text)]="text"
      [(filters)]="filters"
      [groups]="groups()"
      [sorts]="sorts()"
      [(sort)]="sort"
      [phone]="phone()"
      [countMatches]="countMatches()"
      [countText]="countText()"
      [countId]="countId()"
    />
    <ng-content select="[addCardsStatus]" />
    <div class="notice"><ng-content select="[addCardsNotice]" /></div>
    @if (results().length === 0) {
      @if (noMatchFiltered()) {
        <app-empty-state class="no-match" [heading]="noMatch">
          <button type="button" class="button button--outlined clear-all" (click)="filters.set(emptyFilters())">Clear all</button>
        </app-empty-state>
      } @else if (text().trim()) {
        <app-empty-state class="no-match" [heading]="'No cards match “' + text().trim() + '”.'">
          <button type="button" class="button clear-search" (click)="clearSearch()">Clear search</button>
        </app-empty-state>
      }
    } @else {
      <ng-content select="[addCardsBeforeGrid]" />
      <ul class="results" [attr.aria-label]="listLabel()" [attr.aria-describedby]="countId()">
        @if (resultDef(); as def) {
          @for (r of shown(); track trackKey()(r); let i = $index) {
            <ng-container *ngTemplateOutlet="def.template; context: { $implicit: r, index: i }" />
          }
        }
      </ul>
      @if (shown().length < results().length) {
        <button type="button" class="button button--outlined more" (click)="limit.set(limit() + page)">Show more cards</button>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    /* SEARCH-067: in the shell the bar sticks to the sheet's own top (the shell sets --add-cards-bar-top); in the
       page, under the page header (the bar's own default). */
    app-card-search {
      top: var(--add-cards-bar-top, var(--header-height));
      margin-bottom: 0;
    }
    /* SEARCH-068 (b): the host's notice, 12 px below the bar, only when it has something to say. */
    .notice {
      margin-top: var(--space-3);
    }
    .notice:empty {
      display: none;
    }
    /* SEARCH-068 (c): the grid, 16 px below the bar or the notice. */
    .results {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--tile-min, 9rem), 1fr));
      gap: var(--space-4);
      margin: var(--space-4) 0 0;
      padding: 0;
      list-style: none;
    }
    @media (max-width: 40rem) {
      .results {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--space-2);
      }
    }
    /* SEARCH-068 (e): the no-match block, 16 px below the bar. */
    .no-match {
      display: block;
      margin-top: var(--space-4);
    }
    /* SEARCH-068 (d). */
    .more {
      display: block;
      margin: var(--space-4) auto 0;
    }
    @media (max-width: 40rem) {
      .more {
        min-height: 44px;
      }
    }
  `,
})
export class AddCardsBody<T = unknown> {
  readonly text = model('');
  readonly filters = model<CardFilters>(emptyFilters());
  readonly sort = model('name');
  readonly groups = input<readonly FilterGroup[]>([]);
  readonly sorts = input<readonly SearchSort[]>(ADD_CARDS_SORTS);
  readonly phone = input(false);
  readonly countMatches = input<(f: CardFilters) => number>(() => 0);
  readonly countText = input<string | null>(null);
  readonly countId = input.required<string>();
  /** Every result of the query, in order; the body shows the first 60 and Show more adds 60. */
  readonly results = input.required<readonly T[]>();
  readonly trackKey = input.required<(r: T) => string>();
  readonly listLabel = input<string | null>(null);

  protected readonly resultDef = contentChild(AddCardsResultDef);
  private readonly bar = viewChild<CardSearchBar>('bar');
  protected readonly noMatch = NO_MATCH_FILTERS;
  protected readonly page = ADD_CARDS_PAGE;
  protected readonly emptyFilters = emptyFilters;
  protected readonly limit = signal(ADD_CARDS_PAGE);
  protected readonly shown = computed(() => this.results().slice(0, this.limit()));
  /** SEARCH-052 (c): which no-match state shows (Include rules text and a mode with no value are not filters). */
  protected readonly noMatchFiltered = computed(() => hasNoMatchFilters(this.filters()));

  constructor() {
    // SEARCH-068 (d): a new query, filter or sort starts again at the first 60.
    effect(() => {
      this.text();
      this.filters();
      this.sort();
      untracked(() => this.limit.set(ADD_CARDS_PAGE));
    });
  }

  /** SEARCH-068 (e): Clear search empties the box and puts focus in it, in every host. */
  protected clearSearch(): void {
    this.text.set('');
    this.focus();
  }

  /** Focuses the search box. */
  focus(): void {
    this.bar()?.focus();
  }
}
