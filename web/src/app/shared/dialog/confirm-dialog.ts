import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose, type MatDialogConfig, type MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DialogShell } from './dialog-shell';
import { dialogConfig, type DialogSize } from './dialog-sizes';

export interface ConfirmDialogData {
  /** The question ("Delete 'Ezreal Draven'?"). Without it the dialog is named by `body` (or `ariaLabel`). */
  readonly title?: string;
  /** One line under the title. */
  readonly body?: string;
  /** A muted second line (who else is affected, a hint). */
  readonly note?: string;
  /** The action's label ("Delete", "Lock in", "Replace"). */
  readonly confirm: string;
  /** The way out's label; default "Cancel". */
  readonly cancel?: string;
  /** The action deletes or discards: the danger style. */
  readonly danger?: boolean;
  /** Which button has focus when it opens; default the way out (a slip of Enter changes nothing). */
  readonly focus?: 'cancel' | 'confirm';
}

/**
 * RJ 2026-12-01: the app's one yes / no question ([[Dialog Conventions]] *default, proposed*). `role="alertdialog"`, the
 * small size, the way out first as a text button and the action last, filled (danger when it deletes or discards).
 * Closes with `true` for the action, `false` for the way out, and nothing for Escape, Back or the backdrop.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [DialogShell, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="data.title ?? null">
      @if (data.body) {
        <p class="confirm-body">{{ data.body }}</p>
      }
      @if (data.note) {
        <p class="confirm-note">{{ data.note }}</p>
      }
      <ng-container dialogActions>
        <button matButton type="button" class="cancel" [mat-dialog-close]="false">{{ data.cancel ?? 'Cancel' }}</button>
        <button matButton="filled" type="button" class="confirm" [class.danger]="!!data.danger" [mat-dialog-close]="true">
          {{ data.confirm }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    p {
      margin: 0;
    }
    p + p {
      margin-top: var(--space-3);
    }
    .confirm-note {
      color: var(--color-text-muted);
    }
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}

/** Open-site options beyond the question: a bigger size, `closeOnNavigation`, `restoreFocus`… */
export type ConfirmDialogOptions = Omit<MatDialogConfig<ConfirmDialogData>, 'data' | 'role' | 'autoFocus'> & {
  readonly size?: DialogSize;
};

/** Opens the confirmation; the ref closes with `true` (action), `false` (way out) or nothing (dismissed). */
export function openConfirmDialog(
  dialog: MatDialog,
  data: ConfirmDialogData,
  options: ConfirmDialogOptions = {},
): MatDialogRef<ConfirmDialog, boolean> {
  const { size = 'small', ...config } = options;
  const named = data.title ? {} : { ariaLabel: data.body ?? data.confirm };
  return dialog.open<ConfirmDialog, ConfirmDialogData, boolean>(
    ConfirmDialog,
    dialogConfig(size, {
      ...named,
      ...config,
      data,
      role: 'alertdialog',
      autoFocus: data.focus === 'confirm' ? '.confirm' : '.cancel',
    }),
  );
}

/** Asks the question; resolves true only for the action. */
export async function confirmDialog(
  dialog: MatDialog,
  data: ConfirmDialogData,
  options?: ConfirmDialogOptions,
): Promise<boolean> {
  return (await firstValueFrom(openConfirmDialog(dialog, data, options).afterClosed())) === true;
}
