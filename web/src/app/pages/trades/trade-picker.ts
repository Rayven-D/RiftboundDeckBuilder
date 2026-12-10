import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { map } from 'rxjs';
import type { CollectionCatalogView } from '../../core/decks';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { CardArt } from '../../shared/deck/card-art';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { EmptyState } from '../../shared/empty-state';
import { Icon } from '../../shared/icon';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import {
  NO_MATCH_FILTERS,
  buildGroups,
  cardCountLine,
  emptyFilters,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  type CardFilters,
  type CardSearchInput,
} from '../../shared/search/card-search';
import { TRADE_TEXT, pickId, pickSearchItems } from '../../shared/trades/trade-screen';

/** One printing a picker offers (TRADE-011, TRADE-012). */
export interface PickRow {
  readonly cardKey: string;
  readonly copyKey: string;
  readonly name: string;
  readonly printing: string;
  readonly thumb: string | null;
  /** "2 of 3 can be sent · 1 in locked decks" / "Ana can send 3". */
  readonly countText: string;
  /** Why Add is `aria-disabled` ("All 3 are in locked decks."), or null. */
  readonly blocked: string | null;
  /** Copies of this printing already on the trade (this side). */
  readonly onTrade: number;
  /** Add would go past the stepper's maximum (TRADE-013) or the 50-line limit (TRADE-140). */
  readonly full: string | null;
}

export interface TradePickerData {
  readonly title: string;
  readonly rows: Signal<readonly PickRow[]>;
  /** The card data: the Domain / Type / Set filters read it (null while it loads: those groups are hidden). */
  readonly catalog: Signal<CollectionCatalogView | null>;
  /** Adds one copy; the rows signal follows. */
  readonly add: (row: PickRow) => void;
  /** Shown when there is nothing at all to pick. */
  readonly none: string;
}

/** Results shown at once; "Show more cards" adds as many again (the Wishlist add mode's page, *default, proposed*). */
export const PICKER_LIMIT = 60;

/**
 * SPEC-019 TRADE-011 / TRADE-012 (brief H-830 §7.2): "Add your cards" / "Add `<friend>`'s cards". The SPEC-014 search
 * in add mode (`app-card-search`, host `trade`: name search, Domain, Type and Set; Owned is off since everything listed
 * is owned) over the side's results, **per printing**, full colour, with the counts and the locked-deck reason (results
 * are shown, never hidden). **Add** adds one copy and keeps the picker open with a polite "Added `<card>`." status. A
 * dialog on desktop and tablet; `AppDialog` makes it the phone sheet (H-864, replacing H-834's name-only search).
 */
@Component({
  selector: 'app-trade-picker',
  imports: [CardArt, CardSearchBar, DialogShell, EmptyState, Icon, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="data.title">
      <!-- First in the content, so it is the picker's own status (the search's count line follows). -->
      <p class="visually-hidden pick-status" role="status" aria-live="polite">{{ status() }}</p>
      @if (data.rows().length === 0) {
        <p class="none">{{ data.none }}</p>
      } @else {
        <app-card-search
          [text]="text()"
          (textChange)="text.set($event)"
          [filters]="filters()"
          (filtersChange)="filters.set($event)"
          [groups]="groups()"
          [phone]="phone()"
          [countMatches]="countMatches()"
          [countText]="countText()"
          countId="trade-pick-count"
        />
        @if (matches().length === 0) {
          @if (noMatchFiltered()) {
            <app-empty-state [heading]="noMatch">
              <button type="button" class="button button--outlined" (click)="filters.set(empty())">Clear all</button>
            </app-empty-state>
          } @else {
            <app-empty-state [heading]="'No cards match “' + text().trim() + '”.'">
              <button type="button" class="button" (click)="text.set('')">Clear search</button>
            </app-empty-state>
          }
        } @else {
          <ul class="results" aria-describedby="trade-pick-count">
            @for (r of shown(); track r.cardKey + '|' + r.copyKey; let i = $index) {
              <li class="result">
                <app-card-art class="art" [name]="r.name" state="full" [fill]="1" [imageUrl]="r.thumb" decorative />
                <span class="who">
                  <span class="name">{{ r.name }}</span>
                  <span class="line">{{ r.printing }} · {{ r.countText }}</span>
                  @if (r.onTrade > 0) {
                    <span class="line on-trade">{{ words.onTrade(r.onTrade) }}</span>
                  }
                  @if (r.blocked) {
                    <span class="line reason" [id]="'pick-why-' + i"><app-icon name="lock" />{{ r.blocked }}</span>
                  } @else if (r.full) {
                    <span class="line reason" [id]="'pick-why-' + i">{{ r.full }}</span>
                  }
                </span>
                <button
                  matButton="outlined"
                  type="button"
                  class="add"
                  [attr.aria-label]="words.add + ' ' + r.name + ' (' + r.printing + ')'"
                  [disabled]="r.blocked || r.full" disabledInteractive
                  [attr.aria-describedby]="r.blocked || r.full ? 'pick-why-' + i : null"
                  (click)="add(r)"
                >
                  {{ words.add }}
                </button>
              </li>
            }
          </ul>
          @if (shown().length < matches().length) {
            <button type="button" class="button button--outlined more" (click)="limit.set(limit() + page)">Show more cards</button>
          }
        }
      }
      <ng-container dialogActions>
        <button matButton type="button" [mat-dialog-close]="undefined">{{ words.close }}</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    // The bar sticks to the dialog's own scroll top, not under the page header (as in the Wishlist add mode).
    // H-908: the bar bleeds by --content-gutter to reach the edges; in this dialog the edge is Material's 24 px content
    // padding (Dialog Conventions), not the page gutter (32 px from 64rem), which made the content scroll sideways by 8 px.
    app-card-search {
      top: 0;
      --content-gutter: var(--space-5);
    }

    .results {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .result {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-2) 0;

      & + & {
        border-top: 1px solid var(--color-border);
      }
    }

    .art {
      flex: none;
      width: 40px;
    }

    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }

    .name {
      font-size: var(--font-size-sm);
      font-weight: 600;
    }

    .line {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }

    .reason {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }

    .add[aria-disabled='true'] {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .none {
      margin: var(--space-3) 0 0;
      color: var(--color-text-muted);
    }

    .more {
      margin-top: var(--space-3);
    }
  `,
})
export class TradePicker {
  protected readonly data = inject<TradePickerData>(MAT_DIALOG_DATA);
  protected readonly words = TRADE_TEXT;
  protected readonly noMatch = NO_MATCH_FILTERS;
  protected readonly page = PICKER_LIMIT;
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly limit = signal(PICKER_LIMIT);
  protected readonly status = signal('');

  /** The base set: the side's results, one per printing (SEARCH-002 as the trade host reads it). */
  private readonly input = computed(
    (): CardSearchInput => ({
      host: 'trade',
      items: pickSearchItems(this.data.rows(), this.data.catalog()),
      sets: this.data.catalog()?.sets ?? [],
      banStatus: null,
    }),
  );
  protected readonly groups = computed(() => buildGroups(this.input()));
  protected readonly filtering = computed(() => hasFilters(this.filters()));
  /** SEARCH-052 (c): which no-match state shows (Include rules text and a mode with no value are not filters). */
  protected readonly noMatchFiltered = computed(() => hasNoMatchFilters(this.filters()));
  /** The matching results, in the host's order (name, then printing). */
  protected readonly matches = computed(() => {
    const ids = new Set(matchItems(this.input(), this.groups(), { ...this.filters(), text: this.text() }));
    return this.data.rows().filter((r) => ids.has(pickId(r)));
  });
  protected readonly shown = computed(() => this.matches().slice(0, this.limit()));
  protected readonly countText = computed(() =>
    cardCountLine(this.matches().length, this.data.rows().length, this.filtering() || this.text().trim() !== ''),
  );
  protected readonly countMatches = computed(() => {
    const t = this.text();
    return (f: CardFilters) => matchItems(this.input(), this.groups(), { ...f, text: t }).length;
  });

  protected empty(): CardFilters {
    return emptyFilters();
  }

  protected add(r: PickRow): void {
    if (r.blocked || r.full) return;
    this.data.add(r);
    // A new text each time, so a second Add of the same card is announced too.
    this.status.set('');
    queueMicrotask(() => this.status.set(TRADE_TEXT.added(r.name)));
  }
}
