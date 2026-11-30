import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogClose,
  MatDialogTitle,
} from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DIALOG_MOTION } from '../motion';
import { EDITOR_TEXT } from './editor-draft';

export interface EditorChoiceData {
  readonly title: string;
  /** The default-focus action (first, outlined). */
  readonly keep: { readonly label: string; readonly value: string };
  /** The second action (filled; danger for Discard). */
  readonly act: { readonly label: string; readonly value: string; readonly danger: boolean };
}

/**
 * The editor's two questions (SPEC-006 DECK-120 leave warning, DECK-094 / DECK-119 "changed in another tab"; Brief
 * H-706 B7): a title and two actions, the safe one first and focused (Keep editing / Reload).
 */
@Component({
  selector: 'app-editor-choice-dialog',
  imports: [MatDialogTitle, MatDialogActions, MatDialogClose, MatButton],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-actions align="end">
      <button matButton="outlined" type="button" [mat-dialog-close]="data.keep.value">{{ data.keep.label }}</button>
      <button matButton="filled" type="button" [class.danger]="data.act.danger" [mat-dialog-close]="data.act.value">{{ data.act.label }}</button>
    </mat-dialog-actions>
  `,
})
export class EditorChoiceDialog {
  protected readonly data = inject<EditorChoiceData>(MAT_DIALOG_DATA);
}

async function ask(dialog: MatDialog, data: EditorChoiceData): Promise<string | undefined> {
  const ref = dialog.open<EditorChoiceDialog, EditorChoiceData, string>(EditorChoiceDialog, {
    ...DIALOG_MOTION,
    data,
    width: '28rem',
    maxWidth: 'calc(100vw - 2rem)',
    autoFocus: 'first-tabbable',
    role: 'alertdialog',
  });
  return firstValueFrom(ref.afterClosed());
}

/** DECK-120: "Discard your changes to <name>?" Keep editing (focused) / Discard changes (danger). True = discard. */
export async function confirmDiscard(dialog: MatDialog, name: string): Promise<boolean> {
  const r = await ask(dialog, {
    title: EDITOR_TEXT.discardTitle(name),
    keep: { label: EDITOR_TEXT.keep, value: 'keep' },
    act: { label: EDITOR_TEXT.discard, value: 'discard', danger: true },
  });
  return r === 'discard';
}

/** DECK-094 / DECK-119: "This deck changed in another tab. Overwrite or reload?" Null = closed without a choice. */
export async function askConflict(dialog: MatDialog): Promise<'overwrite' | 'reload' | null> {
  const r = await ask(dialog, {
    title: EDITOR_TEXT.conflict,
    keep: { label: 'Reload', value: 'reload' },
    act: { label: 'Overwrite', value: 'overwrite', danger: false },
  });
  return r === 'overwrite' || r === 'reload' ? r : null;
}
