import type { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { openConfirmDialog, type ConfirmDialogData } from '../dialog/confirm-dialog';
import { EDITOR_TEXT } from './editor-draft';

/**
 * The editor's two questions (SPEC-006 DECK-120 leave warning, DECK-094 / DECK-119 "changed in another tab"; Brief
 * H-706 B7) and the DECK-132 Restore question: the shared confirm dialog (shared/dialog), the safe answer first and
 * focused (Keep editing / Reload / Cancel). Resolves true for the action, false for the safe answer, undefined when
 * closed without a choice.
 */
async function ask(dialog: MatDialog, data: ConfirmDialogData, closeOnNavigation = true): Promise<boolean | undefined> {
  return firstValueFrom(openConfirmDialog(dialog, data, { closeOnNavigation }).afterClosed());
}

/** DECK-120: "Discard your changes to <name>?" Keep editing (focused) / Discard changes (danger). True = discard. */
export async function confirmDiscard(dialog: MatDialog, name: string): Promise<boolean> {
  const r = await ask(dialog, {
    title: EDITOR_TEXT.discardTitle(name),
    cancel: EDITOR_TEXT.keep,
    confirm: EDITOR_TEXT.discard,
    danger: true,
  });
  return r === true;
}

/** DECK-094 / DECK-119: "This deck changed in another tab. Overwrite or reload?" Null = closed without a choice. */
export async function askConflict(dialog: MatDialog): Promise<'overwrite' | 'reload' | null> {
  const r = await ask(dialog, { title: EDITOR_TEXT.conflict, cancel: 'Reload', confirm: 'Overwrite' });
  return r === true ? 'overwrite' : r === false ? 'reload' : null;
}

/**
 * DECK-132: "Restore version <n>? Your deck's cards will match it." Cancel (focused) / Restore. True = restore.
 * Opened right after the version sheet closes, whose history clean-up (`history.back()`, dialog-history) would close a
 * dialog that closes on navigation, so this one doesn't.
 */
export async function confirmRestore(dialog: MatDialog, n: number): Promise<boolean> {
  const r = await ask(
    dialog,
    { title: `Restore version ${n}?`, body: "Your deck's cards will match it.", confirm: 'Restore' },
    false,
  );
  return r === true;
}
