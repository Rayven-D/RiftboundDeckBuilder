import { NgTemplateOutlet } from '@angular/common';
import { Component, ViewEncapsulation, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';
import { Icon } from '../icon';

/**
 * RJ 2026-12-01: the one frame every plain dialog is built in, so they look and behave the same.
 *
 * ```html
 * <app-dialog-shell title="Rename deck" [form]="true" (submitted)="save()">
 *   …content…
 *   <ng-container dialogActions>
 *     <button matButton type="button" mat-dialog-close>Cancel</button>
 *     <button matButton="filled" type="submit">Save</button>
 *   </ng-container>
 * </app-dialog-shell>
 * ```
 *
 * It renders Material's own parts (`mat-dialog-title`, `mat-dialog-content`, `mat-dialog-actions`), so the title names
 * the dialog (aria-labelledby), the content scrolls, and `AppDialog`'s phone sheet finds its drag zones. The shell's
 * element and its form take no box (`display: contents`): the parts sit in Material's surface as before.
 *
 * Conventions (*default, proposed*, from what most dialogs already did):
 * - Actions sit at the end, in reading order: the way out first (Cancel / Close / Not now, a **text** button), other
 *   choices next (**outlined**), the main action **last and filled**; `class="danger"` on it when it deletes or
 *   discards. A dialog with only Close uses a text Close.
 * - The ✕ (`closeButton`) is only for dialogs without a Cancel or Close in their actions.
 * - `stackActions`: on phones the actions stack full width (three actions don't fit a row).
 */
@Component({
  selector: 'app-dialog-shell',
  imports: [NgTemplateOutlet, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatIconButton, Icon],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'app-dialog-shell' },
  template: `
    @if (title()) {
      <h2 mat-dialog-title class="app-dialog-title" [class.app-dialog-title--close]="closeButton()">{{ title() }}</h2>
    }
    @if (closeButton()) {
      <button matIconButton type="button" class="app-dialog-close" aria-label="Close" [mat-dialog-close]="undefined">
        <app-icon name="close" />
      </button>
    }
    @if (form()) {
      <form class="app-dialog-form" [attr.novalidate]="nativeValidation() ? null : ''" (submit)="onSubmit($event)">
        <ng-container [ngTemplateOutlet]="body" />
      </form>
    } @else {
      <ng-container [ngTemplateOutlet]="body" />
    }
    <ng-template #body>
      <mat-dialog-content class="app-dialog-content">
        <ng-content />
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="app-dialog-actions" [class.app-dialog-actions--stack]="stackActions()">
        <ng-content select="[dialogActions]" />
      </mat-dialog-actions>
    </ng-template>
  `,
  styleUrl: './dialog-shell.scss',
})
export class DialogShell {
  /** The heading; it names the dialog. Leave it out only when the open site gives `ariaLabel` / `ariaLabelledBy`. */
  readonly title = input<string | null>(null);
  /** A ✕ at the top end that closes with no result (for dialogs without a Cancel or Close action). */
  readonly closeButton = input(false);
  /** Content and actions sit in one `<form novalidate>`: a `type="submit"` action or Enter emits `submitted`. */
  readonly form = input(false);
  /** With `form`: let the browser check the fields (`type="url"`…) before `submitted`; off by default (`novalidate`). */
  readonly nativeValidation = input(false);
  /** On phones (40rem and below) the actions stack full width, in DOM order. */
  readonly stackActions = input(false);
  /** The form was submitted (the browser's own submit is prevented). */
  readonly submitted = output<void>();

  protected onSubmit(e: Event): void {
    e.preventDefault();
    this.submitted.emit();
  }
}
