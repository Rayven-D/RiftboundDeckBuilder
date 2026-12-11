import { Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { Icon } from '../../shared/icon';
import { TRADE_TEXT } from '../../shared/trades/trade-screen';

/** One line of the Review dialog: "2 × Ion Arc" with "OGN-012a Showcase" on a muted second line (H-1212), plus a deck
 *  note on Sending. */
export interface ReviewLine {
  readonly text: string;
  readonly code?: string | null;
  readonly deckNote: string | null;
}

export interface TradeReviewData {
  readonly title: string;
  /** TRADE-014a: the One-sided sentence (null for a two-sided trade). */
  readonly oneSided: string | null;
  readonly give: readonly ReviewLine[];
  readonly get: readonly ReviewLine[];
  readonly giveCount: number;
  readonly getCount: number;
  /** "You give nothing." / "You get nothing. This is a gift." when that side is empty. */
  readonly giveEmpty: string;
  readonly getEmpty: string;
  readonly footer: string;
  readonly confirm: string;
  /** Sends the trade; resolves to null on success, else the message to show (the dialog stays, brief §7.4). */
  readonly send: () => Promise<string | null>;
}

/**
 * SPEC-019 TRADE-015 (H-834; brief §7.4): the Review dialog. Title, the One-sided tag and sentence (TRADE-014a), "You
 * give (a)" / "You get (b)" with each deck source note, the "Nothing changes until …" line, and **Back** · **Send
 * trade** (counter: **Send counter-offer**). Send shows "Sending…" while it runs (TRADE-101); a failure keeps the
 * dialog open with the TRADE-150 message (`role="alert"`). Closes with `true` once sent.
 */
@Component({
  selector: 'app-trade-review',
  imports: [DialogShell, Icon, MatButton],
  template: `
    <app-dialog-shell [title]="data.title">
      @if (data.oneSided) {
        <p class="one-sided"><span class="tag"><app-icon name="redeem" />{{ text.oneSided }}</span> {{ data.oneSided }}</p>
      }
      <h3>{{ text.youGive(data.giveCount) }}</h3>
      @if (data.give.length) {
        <ul>
          @for (l of data.give; track $index) {
            <li>{{ l.text }}@if (l.code) {<span class="visually-hidden sr-zero">, </span><span class="code">{{ l.code }}</span>}@if (l.deckNote) {<span class="deck-note"> — <app-icon name="warning" />{{ l.deckNote }}</span>}</li>
          }
        </ul>
      } @else {
        <p class="empty"><app-icon name="redeem" />{{ data.giveEmpty }}</p>
      }
      <h3>{{ text.youGet(data.getCount) }}</h3>
      @if (data.get.length) {
        <ul>
          @for (l of data.get; track $index) {
            <li>{{ l.text }}@if (l.code) {<span class="visually-hidden sr-zero">, </span><span class="code">{{ l.code }}</span>}</li>
          }
        </ul>
      } @else {
        <p class="empty"><app-icon name="redeem" />{{ data.getEmpty }}</p>
      }
      <p class="footer">{{ data.footer }}</p>
      @if (error()) {
        <p class="error" role="alert"><app-icon name="error" />{{ error() }}</p>
      }
      <ng-container dialogActions>
        <button matButton type="button" class="back" [disabled]="busy()" (click)="ref.close(false)">{{ text.back }}</button>
        <button matButton="filled" type="button" class="send" [attr.aria-busy]="busy() ? 'true' : null" (click)="send()">
          {{ busy() ? text.sending_ : data.confirm }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    h3 {
      margin: var(--space-4) 0 var(--space-2);
      font-size: var(--font-size-md);
    }
    ul {
      margin: 0;
      padding-inline-start: var(--space-5);
    }
    li + li {
      margin-top: var(--space-1);
    }
    .one-sided,
    .empty,
    .footer,
    .error {
      margin: var(--space-3) 0 0;
    }
    .one-sided .tag,
    .empty,
    .deck-note,
    .error {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    .one-sided .tag {
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-control);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .empty,
    .footer {
      color: var(--color-text-muted);
    }
    .deck-note {
      color: var(--color-warning-text, var(--color-warning));
    }
    .code {
      display: block;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    .error {
      color: var(--color-danger);
    }
  `,
})
export class TradeReview {
  protected readonly data = inject<TradeReviewData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<TradeReview, boolean>>(MatDialogRef);
  protected readonly text = TRADE_TEXT;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  /** TRADE-015 / TRADE-101: one send at a time (a second press while it runs does nothing). */
  protected async send(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.ref.disableClose = true;
    const message = await this.data.send().catch(() => TRADE_TEXT.sendFailed);
    this.busy.set(false);
    this.ref.disableClose = false;
    if (message === null) this.ref.close(true);
    else this.error.set(message);
  }
}
