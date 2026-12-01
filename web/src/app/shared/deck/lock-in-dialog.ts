import type { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialog, openConfirmDialog } from '../dialog/confirm-dialog';
import { LOCK_TEXT, lockInTitle } from './deck-locks';

export interface LockInDialogData {
  readonly deckName: string;
  /** SHARE-021 (SHOULD) "2 other decks use some of these cards: …", or null. */
  readonly others: string | null;
}

/**
 * SPEC-008 SHARE-021 / SHARE-029 (d) Lock in confirmation ([[Decks Components]] §7): title "Lock in '<name>'?", the
 * body line, the optional other-decks line (muted), Cancel · Lock in (filled, focused first). Escape = Cancel. Closes
 * with true only for Lock in. The shared confirm dialog (shared/dialog).
 */
export function openLockInDialog(dialog: MatDialog, data: LockInDialogData): MatDialogRef<ConfirmDialog, boolean> {
  return openConfirmDialog(dialog, {
    title: lockInTitle(data.deckName),
    body: LOCK_TEXT.confirmBody,
    note: data.others ?? undefined,
    cancel: LOCK_TEXT.cancel,
    confirm: LOCK_TEXT.lockIn,
    focus: 'confirm',
  });
}
