import { Component, computed, inject, signal, type Signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { CardArt } from '../../shared/deck/card-art';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { Icon } from '../../shared/icon';
import { TRADE_TEXT } from '../../shared/trades/trade-screen';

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
  /** Adds one copy; the rows signal follows. */
  readonly add: (row: PickRow) => void;
  /** Shown when there is nothing at all to pick. */
  readonly none: string;
}

/** Results shown at once; the search narrows the rest (*default, proposed*). */
export const PICKER_LIMIT = 60;

/**
 * SPEC-019 TRADE-011 / TRADE-012 (H-834; brief §7.2): "Add your cards" / "Add `<friend>`'s cards". Per printing, full
 * colour, with the counts and the locked-deck reason (results are shown, never hidden); **Add** adds one copy and keeps
 * the picker open with a polite "Added `<card>`." status. *Default, proposed*: a name search only (the brief's
 * `app-card-search` add mode with Domain / Type / Set filters is follow-up H-864).
 */
@Component({
  selector: 'app-trade-picker',
  imports: [CardArt, DialogShell, Icon, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="data.title">
      <label class="search">
        <span class="visually-hidden">{{ text.pickerSearch }}</span>
        <app-icon name="search" />
        <input type="search" [placeholder]="text.pickerSearch" [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      @if (data.rows().length === 0) {
        <p class="none">{{ data.none }}</p>
      } @else if (shown().length === 0) {
        <p class="none">{{ text.pickerEmpty }}</p>
      } @else {
        <ul class="results">
          @for (r of shown(); track r.cardKey + '|' + r.copyKey; let i = $index) {
            <li class="result">
              <app-card-art class="art" [name]="r.name" state="full" [fill]="1" [imageUrl]="r.thumb" decorative />
              <span class="who">
                <span class="name">{{ r.name }}</span>
                <span class="line">{{ r.printing }} · {{ r.countText }}</span>
                @if (r.onTrade > 0) {
                  <span class="line on-trade">{{ text.onTrade(r.onTrade) }}</span>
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
                [attr.aria-label]="text.add + ' ' + r.name + ' (' + r.printing + ')'"
                [disabled]="r.blocked || r.full" disabledInteractive
                [attr.aria-describedby]="r.blocked || r.full ? 'pick-why-' + i : null"
                (click)="add(r)"
              >
                {{ text.add }}
              </button>
            </li>
          }
        </ul>
        @if (more() > 0) {
          <p class="more">Showing {{ shown().length }} of {{ matches().length }}. Search to narrow the list.</p>
        }
      }
      <p class="visually-hidden" role="status" aria-live="polite">{{ status() }}</p>
      <ng-container dialogActions>
        <button matButton type="button" [mat-dialog-close]="undefined">{{ text.close }}</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .search {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-3);
      padding: 0 var(--space-3);
      min-height: 44px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-control);
      background: var(--color-surface);

      app-icon {
        color: var(--color-text-muted);
        font-size: 20px;
      }

      input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--color-text);
        font: inherit;
      }

      &:focus-within {
        outline: 2px solid var(--color-focus, var(--color-accent));
        outline-offset: 1px;
      }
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

    .none,
    .more {
      margin: var(--space-3) 0 0;
      color: var(--color-text-muted);
    }
  `,
})
export class TradePicker {
  protected readonly data = inject<TradePickerData>(MAT_DIALOG_DATA);
  protected readonly text = TRADE_TEXT;
  protected readonly query = signal('');
  protected readonly status = signal('');

  protected readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    const rows = this.data.rows();
    return q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.printing.toLowerCase().includes(q)) : rows;
  });
  protected readonly shown = computed(() => this.matches().slice(0, PICKER_LIMIT));
  protected readonly more = computed(() => this.matches().length - this.shown().length);

  protected add(r: PickRow): void {
    if (r.blocked || r.full) return;
    this.data.add(r);
    // A new text each time, so a second Add of the same card is announced too.
    this.status.set('');
    queueMicrotask(() => this.status.set(TRADE_TEXT.added(r.name)));
  }
}
