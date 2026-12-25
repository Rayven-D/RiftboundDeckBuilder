import type { MatDialog } from '@angular/material/dialog';
import type { CollectionCatalogView, DeckCard } from '../../core/decks/types';
import { dialogConfig } from '../dialog/dialog-sizes';

export interface TestDrawData {
  /** The Main Deck when the dialog opened: a stored deck's or the editor's unsaved draft's. */
  main: readonly DeckCard[];
  /** null = card data not loaded: names only. */
  catalog: Pick<CollectionCatalogView, 'cards' | 'printings'> | null;
}

/** SPEC-023 DRAW-010 / DRAW-016: loads the dialog on the first press and opens it; focus goes back to `button` on close. */
export async function openTestDraw(dialog: MatDialog, data: TestDrawData, button: HTMLElement): Promise<void> {
  const { TestDrawDialog } = await import('./test-draw-dialog');
  // While it loaded: the page was left, or a second press (or something else) opened a dialog.
  if (!button.isConnected || dialog.openDialogs.length > 0) return;
  dialog.open(TestDrawDialog, dialogConfig('large', { data, autoFocus: 'dialog', restoreFocus: button }));
}
