import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { Icon, IconName } from '../../shared/icon';

/** What the Add deck sheet closed with; `undefined` = dismissed. */
export type AddDeckChoice = 'new' | 'import';

export interface AddDeckSheetData {
  /** H-679: imports stay sign-in only, so guest test data shows New deck alone. */
  readonly canImport: boolean;
}

interface AddDeckOption {
  readonly choice: AddDeckChoice;
  readonly icon: IconName;
  readonly label: string;
  readonly hint: string;
}

/**
 * SPEC-005 OWN-157 (b) (R-11, RJ 2026-12-01 "Yes, one Add deck"; Brief H-786 §3.3): the phone Add deck sheet. Two rows,
 * New deck first; the strings and the row sizes are the brief's (*default, proposed*). It is a plain dialog, so
 * `AppDialog` opens it as the OWN-153 bottom sheet (handle, slide, Back and swipe close it). The page acts on the
 * choice after the sheet has closed (navigate, or open Import deck).
 */
export const ADD_DECK_OPTIONS: readonly AddDeckOption[] = [
  { choice: 'new', icon: 'edit', label: 'New deck', hint: 'Build it card by card' },
  { choice: 'import', icon: 'upload', label: 'Import deck', hint: 'Paste or upload a deck list' },
];

@Component({
  selector: 'app-add-deck-sheet',
  imports: [DialogShell, Icon],
  template: `
    <app-dialog-shell title="Add deck" [closeButton]="true">
      <ul class="options" role="list">
        @for (o of options; track o.choice) {
          <li>
            <button type="button" class="option" [attr.data-choice]="o.choice" (click)="ref.close(o.choice)">
              <app-icon [name]="o.icon" class="option-icon" />
              <span class="option-text">
                <span class="option-label">{{ o.label }}</span>
                <span class="option-hint">{{ o.hint }}</span>
              </span>
            </button>
          </li>
        }
      </ul>
    </app-dialog-shell>
  `,
  styles: `
    .options {
      margin: 0 calc(-1 * var(--space-3));
      padding: 0;
      list-style: none;
    }
    .option {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      width: 100%;
      min-height: 56px;
      padding: var(--space-2) var(--space-3);
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: var(--color-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .option:hover {
      background: var(--color-surface-raised);
    }
    .option-icon {
      flex: none;
      font-size: 24px;
      color: var(--color-accent-text);
    }
    .option-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .option-label {
      font-size: var(--font-size-md);
      font-weight: 600;
    }
    .option-hint {
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
  `,
})
export class AddDeckSheet {
  protected readonly ref = inject<MatDialogRef<AddDeckSheet, AddDeckChoice>>(MatDialogRef);
  private readonly data = inject<AddDeckSheetData>(MAT_DIALOG_DATA);
  protected readonly options = ADD_DECK_OPTIONS.filter((o) => o.choice !== 'import' || this.data.canImport);
}
