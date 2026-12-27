import type { MatDialog } from '@angular/material/dialog';
import type { MatSnackBar } from '@angular/material/snack-bar';
import type { CollectionCatalogView, DeckCard } from '../../core/decks/types';
import { dialogConfig } from '../dialog/dialog-sizes';
import { noticeOptions } from '../sync/notice';

export const TEST_DRAW_LOAD_FAILED = "Couldn't load.";

export interface TestDrawData {
  /** The Main Deck when the dialog opened: a stored deck's or the editor's unsaved draft's. */
  main: readonly DeckCard[];
  /** null = card data not loaded: names only. */
  catalog: Pick<CollectionCatalogView, 'cards' | 'printings'> | null;
}

/**
 * SPEC-023 DRAW-010 / DRAW-016: loads the dialog on the first press and opens it; focus goes back to `button` on close. A notice
 * says when it can't load (offline, or a new version is out). `load`: for the tests.
 */
export async function openTestDraw(
  dialog: MatDialog,
  notices: MatSnackBar,
  data: TestDrawData,
  button: HTMLElement,
  load = () => import('./test-draw-dialog'),
): Promise<void> {
  const loaded = await load().catch(() => null);
  if (!loaded) {
    if (button.isConnected) notices.open(TEST_DRAW_LOAD_FAILED, 'OK', noticeOptions('error'));
    return;
  }
  // While it loaded: the page was left, or a second press (or something else) opened a dialog.
  if (!button.isConnected || dialog.openDialogs.length > 0) return;
  dialog.open(loaded.TestDrawDialog, dialogConfig('large', { data, autoFocus: 'dialog', restoreFocus: button }));
}
