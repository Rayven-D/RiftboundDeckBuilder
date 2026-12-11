import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import type { RemovalChoice } from '../../core/copies';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { DialogShell } from '../dialog/dialog-shell';
import { dialogConfig } from '../dialog/dialog-sizes';
import {
  REMOVAL_TEXT,
  RemovalStep,
  choiceOf,
  countsOfChoice,
  stepComplete,
  suggestedCounts,
  unlockedLineText,
  unlockedNames,
} from './removal-step';

export interface ImportConfirmData {
  readonly title: string;
  readonly text: string;
  readonly confirm: string;
  /**
   * False: there is no confirmation of its own (an Undo with no later change), so the dialog opens on the removal step
   * and it has no Back (IMP-050b "Undo: its own dialog").
   */
  readonly confirmStep?: boolean;
  /** SPEC-003 IMP-050b / SPEC-015 COPY-062: the "Where should the rest come from?" step; null = skipped. */
  readonly removal?: RemovalStep | null;
  /** H-960: the steppers start from this earlier answer (Back from the fill step); else the suggestion. */
  readonly initialChoice?: RemovalChoice | null;
}

/** The answer: null = Cancel (nothing written); else the removal choice (empty when there was no step). */
export type ImportConfirmResult = { choice: RemovalChoice } | null;

/**
 * The Replace confirmation (SPEC-003 IMP-050, IMP-079) and the Undo confirmation (COLL-058, IMP-075), then, when
 * Card Inbox can't cover the removal, the step "Where should the rest come from?" (IMP-050a, IMP-050b; SPEC-015
 * COPY-061, COPY-062) in the same dialog: one line per (card, printing) with a stepper per place holding it, prefilled
 * with the suggestion; Continue only when every line adds up; Use suggested; Back returns to the confirmation; Cancel
 * and Escape change nothing.
 */
@Component({
  selector: 'app-import-confirm-dialog',
  imports: [DialogShell, MatButton, MatIconButton, Icon, MetaChip],
  template: `
    @if (step() === 'confirm') {
      <app-dialog-shell [title]="data.title">
        @if (data.text) {
          <p>{{ data.text }}</p>
        }
        <ng-container dialogActions>
          <button matButton type="button" (click)="ref.close(null)">Cancel</button>
          <button matButton="filled" type="button" (click)="confirm()">{{ data.confirm }}</button>
        </ng-container>
      </app-dialog-shell>
    } @else {
      <app-dialog-shell [title]="text.title">
        @for (line of removal.lines; track $index; let i = $index) {
          <section class="line" [attr.aria-labelledby]="'removal-line-' + i">
            <!-- IMP-050 / IMP-075 v0.30 (H-1212): the card with the "more to remove" chip, the printing on a muted second line. -->
            <p class="line-text" [id]="'removal-line-' + i"
              ><span class="chip-row">{{ line.card }}<app-meta-chip [text]="line.chip" /><span class="visually-hidden sr-zero">, </span></span
              ><span class="line-printing">{{ line.printing }}</span></p
            >
            @for (row of line.rows; track $index; let j = $index) {
              <div class="row">
                <span class="place" [id]="'removal-row-' + i + '-' + j">
                  <span>{{ row.name }}@if (!row.unlocksDeck) {<span class="visually-hidden sr-zero">, </span>}</span>
                  @if (row.unlocksDeck) {
                    <span class="unlocks">&#32;{{ text.unlocksDeck }}<span class="visually-hidden sr-zero">, </span></span>
                  }<span class="has">{{ row.hasText }}</span>
                </span>
                <div class="stepper" role="group" [attr.aria-labelledby]="'removal-row-' + i + '-' + j">
                  <button
                    matIconButton
                    type="button"
                    [attr.aria-label]="'Take fewer from ' + row.name"
                    [disabled]="counts()[i][j] <= 0"
                    (click)="set(i, j, counts()[i][j] - 1)"
                  >
                    <app-icon name="remove" />
                  </button>
                  <span class="num" aria-live="polite">{{ counts()[i][j] }}</span>
                  <button
                    matIconButton
                    type="button"
                    [attr.aria-label]="'Take more from ' + row.name"
                    [disabled]="counts()[i][j] >= row.has"
                    (click)="set(i, j, counts()[i][j] + 1)"
                  >
                    <app-icon name="add" />
                  </button>
                </div>
              </div>
            }
          </section>
        }
        @if (unlocked().length) {
          <p class="unlocked">{{ unlockedLine() }}</p>
        }
        <ng-container dialogActions>
          <button matButton type="button" class="suggested" (click)="useSuggested()">{{ text.useSuggested }}</button>
          <span class="spacer"></span>
          @if (hasConfirm) {
            <button matButton type="button" (click)="step.set('confirm')">{{ text.back }}</button>
          }
          <button matButton type="button" (click)="ref.close(null)">{{ text.cancel }}</button>
          <button matButton="filled" type="button" [disabled]="!complete()" (click)="finish()">{{ removal.continueLabel }}</button>
        </ng-container>
      </app-dialog-shell>
    }
  `,
  styles: `
    /* H-762: 44px action buttons. */
    .mat-mdc-dialog-actions .mat-mdc-button-base {
      min-height: 44px;
    }
    .line {
      margin-bottom: var(--space-3);
    }
    .line-text {
      margin: 0 0 var(--space-1);
      font-weight: 600;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      flex-wrap: wrap;
    }
    .unlocks {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    .line-printing,
    .has {
      display: block;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-weight: 400;
    }
    .stepper {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    .num {
      min-width: 2ch;
      text-align: center;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .unlocked {
      margin: var(--space-2) 0 0;
    }
    .spacer {
      flex: 1;
    }
  `,
})
export class ImportConfirmDialog {
  protected readonly data = inject<ImportConfirmData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ImportConfirmDialog, ImportConfirmResult>>(MatDialogRef);
  protected readonly text = REMOVAL_TEXT;
  protected readonly hasConfirm = this.data.confirmStep !== false;
  protected readonly step = signal<'confirm' | 'removal'>(this.hasConfirm ? 'confirm' : 'removal');
  protected readonly removal = this.data.removal ?? { plan: { fromNone: [], lines: [], reKeyed: [] }, lines: [], continueLabel: '' };
  protected readonly counts = signal<number[][]>(countsOfChoice(this.removal, this.data.initialChoice));
  protected readonly complete = computed(() => stepComplete(this.removal, this.counts()));
  protected readonly unlocked = computed(() => unlockedNames(this.removal, this.counts()));
  protected readonly unlockedLine = computed(() => unlockedLineText(this.unlocked()));

  protected confirm(): void {
    if (this.data.removal) this.step.set('removal');
    else this.ref.close({ choice: [] });
  }

  protected set(i: number, j: number, n: number): void {
    const max = this.removal.lines[i].rows[j].has;
    this.counts.update((c) => c.map((row, x) => (x === i ? row.map((v, y) => (y === j ? Math.max(0, Math.min(max, n)) : v)) : row)));
  }

  protected useSuggested(): void {
    this.counts.set(suggestedCounts(this.removal));
  }

  protected finish(): void {
    if (this.complete()) this.ref.close({ choice: choiceOf(this.removal, this.counts()) });
  }
}

/** Opens the confirmation (and the removal step); resolves null on Cancel or Escape. */
export async function confirmImport(dialog: MatDialog, data: ImportConfirmData): Promise<ImportConfirmResult> {
  const ref = dialog.open<ImportConfirmDialog, ImportConfirmData, ImportConfirmResult>(
    ImportConfirmDialog,
    dialogConfig(data.removal ? 'medium' : 'small', { data }),
  );
  return (await firstValueFrom(ref.afterClosed())) ?? null;
}
