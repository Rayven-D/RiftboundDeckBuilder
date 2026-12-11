import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { DIALOG_WIDTH, dialogConfig, type DialogSize } from '../../shared/dialog/dialog-sizes';

interface ShellSampleData {
  readonly size: DialogSize;
  readonly close: boolean;
}

/** A sample dialog in the shared shell (RJ 2026-12-01): title, body, the way out, a secondary and the main action. */
@Component({
  selector: 'app-styleguide-shell-sample',
  imports: [DialogShell, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="'Dialog shell (' + data.size + ')'" [closeButton]="data.close">
      <p>The shared frame: Material's title, content and actions, with one set of rules for every dialog.</p>
      <p class="note">This one is {{ width }} wide{{ data.close ? ', with the ✕ (it has no Cancel or Close)' : '' }}.</p>
      <ng-container dialogActions>
        @if (!data.close) {
          <button matButton type="button" mat-dialog-close>Cancel</button>
        }
        <button matButton="outlined" type="button" mat-dialog-close>Secondary</button>
        <button matButton="filled" type="button" mat-dialog-close>Save</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .note {
      color: var(--color-text-muted);
    }
  `,
})
export class ShellSample {
  protected readonly data = inject<ShellSampleData>(MAT_DIALOG_DATA);
  protected readonly width = DIALOG_WIDTH[this.data.size];
}

/** Styleguide: the shared dialog shell, the confirm dialog and the size presets (shared/dialog). */
@Component({
  selector: 'app-styleguide-dialogs',
  imports: [MatButton],
  template: `
    <dl class="sizes">
      @for (s of sizes; track s) {
        <dt>{{ s }}</dt>
        <dd>
          {{ widths[s] }}
          <button matButton="outlined" type="button" (click)="openShell(s, false)">Open {{ s }}</button>
        </dd>
      }
    </dl>
    <div class="row">
      <button matButton="outlined" type="button" (click)="openShell('medium', true)">Shell with ✕</button>
      <button matButton="outlined" type="button" (click)="openConfirm(false)">Confirm</button>
      <button matButton="outlined" type="button" (click)="openConfirm(true)">Confirm, danger</button>
    </div>
  `,
  styles: `
    .sizes {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: var(--space-2) var(--space-4);
      align-items: center;
      margin: 0 0 var(--space-3);
    }
    dt {
      font-weight: 600;
    }
    dd {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      margin: 0;
      font-variant-numeric: tabular-nums;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class StyleguideDialogs {
  private readonly dialog = inject(MatDialog);
  protected readonly widths = DIALOG_WIDTH;
  protected readonly sizes = Object.keys(DIALOG_WIDTH) as DialogSize[];

  protected openShell(size: DialogSize, close: boolean): void {
    this.dialog.open(ShellSample, dialogConfig(size, { data: { size, close } satisfies ShellSampleData }));
  }

  protected openConfirm(danger: boolean): void {
    openConfirmDialog(
      this.dialog,
      danger
        ? { title: "Delete 'Kennen Tempo'?", body: 'Its 2 copies go back to Card Inbox.', confirm: 'Delete', danger: true }
        : {
            title: "Lock in 'Kennen Tempo'?",
            body: 'Its cards and copies stay as they are until you unlock it.',
            note: '2 other decks use some of these cards: Jinx Aggro, Draven Rush.',
            confirm: 'Lock in',
            focus: 'confirm',
          },
    );
  }
}
