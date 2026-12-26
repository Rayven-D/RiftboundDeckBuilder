import { Component, inject } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { CardSheet, cardDialogConfig } from '../card-sheet/card-sheet';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { HISTORY_TEXT, type HistoryZones, type VersionRow } from './deck-history';
import { VersionCards } from './version-cards';

export type VersionAction = 'restore' | 'fork';

export interface VersionDialogData {
  readonly row: VersionRow;
  readonly when: string;
  readonly zones: HistoryZones;
  readonly imageOf: (cardKey: string) => string | null;
  readonly nameOf?: (cardKey: string) => string | null;
  /** DECK-139 / OWN-119 (c): a read-only deck's Restore is `aria-disabled` with this reason. */
  readonly readOnlyReason: string | null;
}

/**
 * Below 64rem (Brief H-706 Part C): View opens one version in the H-698 sheet (phone) or a dialog (tablet): its cards
 * read-only, then **Restore this version** (not on the current version) and **New deck from this version**. The
 * dialog closes with the chosen action; the history page runs it (so the page stays, DECK-144).
 */
@Component({
  selector: 'app-version-dialog',
  imports: [Icon, MetaChip, MatButton, MatIconButton, VersionCards],
  template: `
    @let r = data.row;
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" id="version-dialog-title">{{ text.version(r.n) }}</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
      <!-- H-1212 (idea B B4): the time, the label and the chip "Current" as separate items. -->
      <p class="sub fact-row"><span>{{ data.when }}@if (r.label || r.current) {<span class="visually-hidden sr-zero">, </span>}</span>@if (r.label) {<span>{{ r.label }}@if (r.current) {<span class="visually-hidden sr-zero">, </span>}</span>}@if (r.current) {<app-meta-chip [text]="text.current" [lead]="false" />}</p>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <app-version-cards [zones]="data.zones" [imageOf]="data.imageOf" [nameOf]="data.nameOf ?? noName" />
    </div>
    <div class="tray">
      @if (!r.current) {
        <button
          matButton="outlined"
          type="button"
          [disabled]="!!data.readOnlyReason"
          disabledInteractive
          [attr.title]="data.readOnlyReason"
          (click)="choose('restore')"
        >
          {{ text.restore }}
        </button>
      }
      <button matButton type="button" [attr.aria-label]="text.forkLabel(r.n)" (click)="choose('fork')">
        <app-icon matButtonIcon name="call_split" />{{ text.fork }}
      </button>
    </div>
  `,
  styleUrl: '../deck-editor/editor-sheets.scss',
  styles: `
    .sub {
      margin: var(--space-1) 0 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    /* H-1422 (Decks finding 4): in the phone sheet the head has no padding of its own; the meta row takes the title
       row's 16 px inset (and its bottom space), so it lines up with the title. */
    @media (max-width: 40rem) {
      .sub {
        margin: 0;
        padding: 0 var(--space-4) var(--space-3);
      }
    }
    .tray {
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    /* H-1954: the icon is in Material's slot; its size and the button's padding stay as they were. */
    .tray button {
      --mat-button-text-with-icon-horizontal-padding: 12px;
      min-height: 44px;
    }
    .tray app-icon {
      margin-right: var(--space-1);
      font-size: inherit;
    }
    [aria-disabled='true'] {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `,
})
export class VersionDialog {
  protected readonly data = inject<VersionDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<VersionDialog, VersionAction>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly text = HISTORY_TEXT;
  protected readonly noName = (): string | null => null;

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  protected choose(action: VersionAction): void {
    if (action === 'restore' && this.data.readOnlyReason) return;
    this.ref.close(action);
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }
}

export function openVersionDialog(dialog: MatDialog, phone: boolean, data: VersionDialogData): MatDialogRef<VersionDialog, VersionAction> {
  return dialog.open<VersionDialog, VersionDialogData, VersionAction>(VersionDialog, {
    ...cardDialogConfig(phone, { width: 'min(32rem, calc(100vw - 2 * var(--content-gutter)))', maxHeight: 'min(90svh, 48rem)' }),
    ariaLabelledBy: 'version-dialog-title',
    data,
  });
}
