import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef } from '@angular/material/dialog';
import type { PlaceRef } from '../../core/copies/types';
import { Icon } from '../icon';
import { copiesText } from './collection-view';
import { deleteCopiesQuestion } from './places-view';

export interface DeleteCopiesData {
  readonly cardName: string;
  /** Card Inbox and folders holding this printing (never decks, COPY-066), with their counts. */
  readonly sources: readonly { place: PlaceRef; name: string; count: number }[];
  /** Opened from a folder or Card Inbox: no From select. */
  readonly fixed: boolean;
}

export interface DeleteCopiesResult {
  readonly from: PlaceRef;
  readonly count: number;
}

/**
 * SPEC-015 COPY-073 (Brief H-707 §9): "Delete <n> cop(y/ies) of <card> from your collection?" with a stepper when the
 * place holds more than one, a From select when opened from Master, **Cancel** (default focus) and **Delete** (danger).
 */
@Component({
  selector: 'app-delete-copies-dialog',
  imports: [MatDialogContent, MatDialogActions, MatButton, MatIconButton, Icon],
  template: `
    <mat-dialog-content>
      <p class="question" id="delete-copies-q">{{ question() }}</p>
      @if (!data.fixed && data.sources.length > 1) {
        <div class="row">
          <span class="label" id="delete-from-label">From</span>
          <select class="select" aria-labelledby="delete-from-label" (change)="pick(+$any($event.target).value)">
            @for (s of data.sources; track $index) {
              <option [value]="$index" [selected]="$index === index()">{{ s.name }} · {{ copies(s.count) }}</option>
            }
          </select>
        </div>
      } @else if (!data.fixed) {
        <p class="muted">From {{ source().name }}</p>
      }
      @if (source().count > 1) {
        <div class="row">
          <span class="label" id="delete-count-label">Copies</span>
          <div class="stepper" role="group" aria-labelledby="delete-count-label">
            <button matIconButton type="button" aria-label="Fewer copies" [disabled]="count() <= 1" (click)="set(count() - 1)">
              <app-icon name="remove" />
            </button>
            <span class="num">{{ count() }}</span>
            <button matIconButton type="button" aria-label="More copies" [disabled]="count() >= source().count" (click)="set(count() + 1)">
              <app-icon name="add" />
            </button>
            <span class="muted">of {{ source().count }}</span>
          </div>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" class="cancel" cdkFocusInitial (click)="ref.close()">Cancel</button>
      <button matButton="filled" type="button" class="danger" (click)="confirm()">Delete</button>
    </mat-dialog-actions>
  `,
  styles: `
    .question {
      margin: 0 0 var(--space-3);
      font-weight: 600;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-2);
    }
    .label {
      font-size: var(--font-size-sm);
      font-weight: 600;
      min-width: 4rem;
    }
    .select {
      min-height: 44px;
      max-width: 100%;
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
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
    .muted {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
  `,
})
export class DeleteCopiesDialog {
  protected readonly data = inject<DeleteCopiesData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<DeleteCopiesDialog, DeleteCopiesResult>>(MatDialogRef);
  protected readonly copies = copiesText;
  protected readonly index = signal(0);
  protected readonly source = computed(() => this.data.sources[this.index()]);
  protected readonly count = signal(1);
  protected readonly question = computed(() => deleteCopiesQuestion(this.count(), this.data.cardName));

  protected pick(i: number): void {
    this.index.set(i);
    this.count.set(1);
  }

  protected set(n: number): void {
    this.count.set(Math.max(1, Math.min(n, this.source().count)));
  }

  protected confirm(): void {
    this.ref.close({ from: this.source().place, count: this.count() });
  }
}
