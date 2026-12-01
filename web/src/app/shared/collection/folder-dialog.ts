import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import type { Folder, FolderIcon } from '../storage/records';
import { Icon } from '../icon';
import {
  FOLDER_ICONS,
  FOLDER_ICON_LABELS,
  FOLDER_ICON_ORDER,
  FOLDER_NAME_MAX,
  FOLDER_TEXT,
  clampFolderName,
  duplicateWarning,
} from './places-view';

export interface FolderDialogData {
  /** The folder being edited (Rename, Change icon); absent = New folder. */
  readonly folder?: Folder;
  /** Every folder, for the duplicate-name warning (COPY-011). */
  readonly folders: readonly Folder[];
}

export interface FolderDialogResult {
  readonly name: string;
  readonly icon: FolderIcon;
  readonly useForDecks: boolean;
}

let seq = 0;

/**
 * SPEC-015 COPY-010, COPY-011, COPY-013 (Brief H-707 §4): New folder / Edit folder. Name 1–40 characters with a counter,
 * duplicates allowed with a warning (never an error), Icon as three radio tiles (Binder preselected, arrow keys move),
 * and "Use cards in this folder for decks" on by default with a help line that follows it.
 */
@Component({
  selector: 'app-folder-dialog',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatSlideToggle, Icon],
  template: `
    <h2 mat-dialog-title>{{ data.folder ? text.editTitle : text.newTitle }}</h2>
    <mat-dialog-content>
      <form class="form" (submit)="$event.preventDefault(); submit()">
        <div class="field">
          <label class="label" [for]="ids.name">Name</label>
          <input
            #nameInput
            class="input"
            type="text"
            autocomplete="off"
            [id]="ids.name"
            [value]="name()"
            [attr.maxlength]="max"
            [attr.aria-describedby]="ids.help"
            [attr.aria-invalid]="tried() && !trimmed() ? 'true' : null"
            (input)="onName($any($event.target))"
            (paste)="onPaste($event)"
          />
          <div class="under" [id]="ids.help">
            <span class="msg">
              @if (!trimmed()) {
                <span [class.error]="tried()">{{ text.needName }}</span>
              } @else if (duplicate(); as warn) {
                <span class="warn"><app-icon name="warning" />{{ warn }}</span>
              }
            </span>
            <span class="counter" aria-hidden="true">{{ length() }} / {{ max }}</span>
          </div>
          <span class="visually-hidden" role="status" aria-live="polite">{{ status() }}</span>
        </div>

        <div class="field">
          <span class="label" [id]="ids.icon">Icon</span>
          <div class="icons" role="radiogroup" [attr.aria-labelledby]="ids.icon">
            @for (k of iconOrder; track k) {
              <button
                type="button"
                role="radio"
                class="icon-tile"
                [class.icon-tile--on]="icon() === k"
                [attr.aria-checked]="icon() === k"
                [tabIndex]="icon() === k ? 0 : -1"
                [attr.data-icon]="k"
                (keydown)="onIconKey($event)"
                (click)="icon.set(k)"
              >
                <app-icon [name]="icons[k]" class="glyph" />
                <span>{{ labels[k] }}</span>
                @if (icon() === k) {
                  <app-icon name="check" class="mark" />
                }
              </button>
            }
          </div>
        </div>

        <div class="field">
          <mat-slide-toggle [checked]="useForDecks()" (change)="useForDecks.set($event.checked)" [attr.aria-describedby]="ids.switchHelp">
            {{ text.switchLabel }}
          </mat-slide-toggle>
          <p class="help" [id]="ids.switchHelp">{{ useForDecks() ? text.helpOn : text.helpOff }}</p>
        </div>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="ref.close()">Cancel</button>
      <button
        matButton="filled"
        type="button"
        class="primary"
        [disabled]="!trimmed()"
        disabledInteractive
        [attr.aria-describedby]="!trimmed() ? ids.help : null"
        (click)="submit()"
      >
        {{ data.folder ? text.save : text.create }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .form {
      display: grid;
      gap: var(--space-4);
      padding-top: var(--space-1);
    }
    .field {
      display: grid;
      gap: var(--space-2);
    }
    .label {
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .input {
      min-height: 44px;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
    }
    .input:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 1px;
    }
    .under {
      display: flex;
      justify-content: space-between;
      gap: var(--space-2);
      min-height: 1.25rem;
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .warn,
    .error {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    .warn app-icon {
      font-size: 14px;
    }
    .error {
      color: var(--color-danger, var(--color-text));
    }
    .counter {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .icons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .icon-tile {
      position: relative;
      display: grid;
      justify-items: center;
      align-content: center;
      gap: var(--space-1);
      width: 96px;
      height: 88px;
      padding: var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      font-size: var(--font-size-sm);
      cursor: pointer;
    }
    .icon-tile--on {
      border: 2px solid var(--color-accent);
      padding: calc(var(--space-2) - 1px);
    }
    .glyph {
      font-size: 32px;
    }
    .mark {
      position: absolute;
      top: 4px;
      right: 4px;
      font-size: 16px;
      color: var(--color-accent);
    }
    .help {
      margin: 0;
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
  `,
})
export class FolderDialog {
  protected readonly data = inject<FolderDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<FolderDialog, FolderDialogResult>>(MatDialogRef);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly text = FOLDER_TEXT;
  protected readonly max = FOLDER_NAME_MAX;
  protected readonly icons = FOLDER_ICONS;
  protected readonly labels = FOLDER_ICON_LABELS;
  protected readonly iconOrder = FOLDER_ICON_ORDER;
  private readonly n = ++seq;
  protected readonly ids = {
    name: `folder-name-${this.n}`,
    help: `folder-name-help-${this.n}`,
    icon: `folder-icon-${this.n}`,
    switchHelp: `folder-switch-help-${this.n}`,
  };

  protected readonly name = signal(this.data.folder?.name ?? '');
  /** COPY-010: Binder preselected (RJ approved, H-725). */
  protected readonly icon = signal<FolderIcon>(this.data.folder?.icon ?? 'binder');
  protected readonly useForDecks = signal(this.data.folder?.useForDecks ?? true);
  protected readonly tried = signal(false);
  protected readonly status = signal('');
  protected readonly trimmed = computed(() => this.name().trim());
  protected readonly length = computed(() => [...this.name()].length);
  protected readonly duplicate = computed(() => duplicateWarning(this.name(), this.data.folders, this.data.folder?.id ?? null));

  protected onName(el: HTMLInputElement): void {
    const c = clampFolderName(el.value);
    if (c.cut) {
      el.value = c.value;
      this.status.set(FOLDER_TEXT.tooLong);
    }
    this.name.set(c.value);
  }

  /** COPY-011: a longer paste is cut to 40 with the polite status. */
  protected onPaste(e: ClipboardEvent): void {
    const el = e.target as HTMLInputElement;
    const pasted = e.clipboardData?.getData('text') ?? '';
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + pasted + el.value.slice(end);
    const c = clampFolderName(next);
    if (!c.cut) return;
    e.preventDefault();
    el.value = c.value;
    this.name.set(c.value);
    this.status.set(FOLDER_TEXT.tooLong);
  }

  protected onIconKey(e: KeyboardEvent): void {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const order = FOLDER_ICON_ORDER;
    const next = order[(order.indexOf(this.icon()) + dir + order.length) % order.length];
    this.icon.set(next);
    (e.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(`[data-icon="${next}"]`)?.focus();
  }

  protected submit(): void {
    if (!this.trimmed()) {
      this.tried.set(true);
      this.nameInput()?.nativeElement.focus();
      return;
    }
    this.ref.close({ name: this.trimmed(), icon: this.icon(), useForDecks: this.useForDecks() });
  }
}
