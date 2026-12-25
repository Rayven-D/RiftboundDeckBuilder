import { Component, inject, signal, type WritableSignal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { takeUntil } from 'rxjs';
import { DialogShell } from '../dialog/dialog-shell';
import { dialogConfig } from '../dialog/dialog-sizes';
import { Icon } from '../icon';
import { ADD_LIST_TEXT } from '../import/add-list';
import { SCAN_TEXT } from './scan-text';

export interface ExtraDialogData {
  readonly name: string;
  /** The number shown, kept by the caller: a dialog that had to open again shows the same one. */
  readonly count: WritableSignal<number>;
  /** The most that can be added (99 on the row). */
  readonly max: number;
}

/**
 * SPEC-020 SCAN-172 (H-1780, RJ Q71 to Q75): "Add <card> x3 to scanned list?", when scanning paused itself after 3 extra copies.
 * Closes with how many to add (0: Discard); Escape and the backdrop do nothing.
 */
@Component({
  selector: 'app-scan-extra-dialog',
  imports: [DialogShell, MatButton, MatDialogClose, Icon],
  template: `
    <app-dialog-shell [title]="words.extraQuestion(data.name, count())">
      <div class="extra-number">
        <button type="button" class="extra-step extra-fewer" [attr.aria-label]="words.oneFewer(data.name)" [attr.aria-disabled]="count() <= 1 ? 'true' : null" (click)="step(-1)">
          <app-icon name="remove" />
        </button>
        <input
          class="extra-count"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          autocomplete="off"
          [attr.aria-label]="words.extraCount"
          [value]="draft() ?? count()"
          (focus)="select($event)"
          (input)="typed($event)"
          (blur)="draft.set(null)"
        />
        <button
          type="button"
          class="extra-step extra-more"
          [attr.aria-label]="words.oneMore(data.name)"
          [attr.aria-disabled]="count() >= data.max ? 'true' : null"
          [attr.title]="count() >= data.max ? atMax : null"
          [attr.aria-describedby]="count() >= data.max ? 'scan-extra-max' : null"
          (click)="step(1)"
        >
          <app-icon name="add" />
        </button>
        <span class="visually-hidden" id="scan-extra-max">{{ atMax }}</span>
        <span class="visually-hidden" aria-live="polite">{{ count() }}</span>
      </div>
      <ng-container dialogActions>
        <button matButton type="button" class="extra-discard" [mat-dialog-close]="0">{{ words.extraDiscard }}</button>
        <button matButton="filled" type="button" class="extra-add" [disabled]="draft() !== null" disabledInteractive (mousedown)="keepDraft($event)" (click)="add()">{{ words.extraAdd }}</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .extra-number {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
    }
    .extra-count {
      box-sizing: border-box;
      width: 4rem;
      height: 44px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-control);
      background: transparent;
      color: var(--color-text);
      font: inherit;
      font-size: 20px;
      font-weight: 600;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .extra-step {
      display: inline-grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--color-text);
      font-size: 22px;
      cursor: pointer;
    }
    .extra-step[aria-disabled='true'] {
      opacity: 0.38;
      cursor: default;
    }
    .extra-step:focus-visible,
    .extra-count:focus-visible {
      outline: 2px solid var(--color-accent);
    }
    .extra-discard,
    .extra-add {
      min-height: 44px;
    }
  `,
})
export class ScanExtraDialog {
  protected readonly data = inject<ExtraDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ScanExtraDialog, number>>(MatDialogRef);
  protected readonly words = SCAN_TEXT;
  protected readonly atMax = ADD_LIST_TEXT.atMax;
  protected readonly count = this.data.count;
  /** The field while it is empty or 0: nothing can be added; `count` (and the question) keep the last number. */
  protected readonly draft = signal<string | null>(null);

  protected step(by: 1 | -1): void {
    this.draft.set(null);
    this.count.update((n) => Math.min(this.data.max, Math.max(1, n + by)));
  }

  protected select(e: Event): void {
    (e.target as HTMLInputElement).select();
  }

  /** Digits only, at most 2; a number above the top becomes the top. */
  protected typed(e: Event): void {
    const field = e.target as HTMLInputElement;
    const digits = field.value.replace(/\D/g, '').slice(0, 2);
    const n = Math.min(this.data.max, Number(digits));
    this.draft.set(n ? null : digits);
    if (n) this.count.set(n);
    field.value = n ? String(n) : digits;
  }

  /** A press on Add with no number leaves the field as it is: its blur would bring the last number back and add that. */
  protected keepDraft(e: Event): void {
    if (this.draft() !== null) e.preventDefault();
  }

  protected add(): void {
    if (this.draft() === null) this.ref.close(this.count());
  }
}

/**
 * Asks the question; focus goes back to the scanner's pause / play button (SCAN-172 (e)). SCAN-172 (d): it closes, with no answer,
 * as soon as the `scanner` starts to close or is taken away.
 */
export function openExtraDialog(dialog: MatDialog, data: ExtraDialogData, scanner: Pick<MatDialogRef<unknown, unknown>, 'beforeClosed'>): MatDialogRef<ScanExtraDialog, number> {
  const ref = dialog.open<ScanExtraDialog, ExtraDialogData, number>(
    ScanExtraDialog,
    dialogConfig('small', { data, role: 'alertdialog', disableClose: true, autoFocus: '.extra-add', restoreFocus: '.round.pause' }),
  );
  scanner
    .beforeClosed()
    .pipe(takeUntil(ref.afterClosed()))
    .subscribe(() => ref.close());
  return ref;
}
