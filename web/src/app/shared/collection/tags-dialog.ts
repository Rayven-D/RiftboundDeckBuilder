import { Component, ElementRef, Injector, type Signal, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MAT_SLIDE_TOGGLE_DEFAULT_OPTIONS, MatSlideToggle } from '@angular/material/slide-toggle';
import { DialogShell } from '../dialog/dialog-shell';
import { Icon } from '../icon';
import type { StoredTags, Tag, TagId } from '../storage/records';
import { TAG_TEXT, type TagUsage, copiesText, sortedTags } from './tag-edit';

/** What the Collection page gives the Your tags dialog (COLL-127). Every action saves at once (COLL-127 (g)). */
export interface TagsDialogData {
  /** The stored tags as the page has them now (follows saves, other tabs and sync, COLL-129 (d)). */
  readonly tags: Signal<StoredTags>;
  /** COLL-127 (b): owned cards and copies carrying a tag. */
  usage(id: TagId): TagUsage;
  /** COLL-127 (a): resolves an inline error, or null when the tag was stored. */
  create(label: string, excludeFromDecks: boolean): Promise<string | null>;
  /** COLL-127 (c): resolves an inline error, or null when saved. */
  rename(id: TagId, label: string): Promise<string | null>;
  /** COLL-127 (d): the page asks first when the flip changes a Decks count. */
  setExclude(id: TagId, on: boolean): Promise<void>;
  /** COLL-127 (e): the page asks first, then deletes and shows the notice. */
  remove(id: TagId): Promise<void>;
}

let seq = 0;

/**
 * SPEC-007 0.28 COLL-127 (H-1029; RJ 2026-12-09: "Bring the tag editor only to collection"; everything below is
 * *default, proposed*, Open question 19): the Your tags dialog. New tag (name, Exclude from decks, Create tag), the list
 * (label, the excluded marker, "`<c>` copies", the switch, Rename, Delete), no merge, colour or bulk control
 * (COLL-024, COLL-028, COLL-027 deferred: H-1031, H-1032, H-1030). A `DialogShell`, medium; a bottom sheet on phones.
 */
@Component({
  selector: 'app-tags-dialog',
  imports: [DialogShell, MatButton, MatSlideToggle, Icon],
  // COLL-127 (d): the switch only asks; the stored flag decides what it shows (a Cancel leaves it as it was).
  providers: [{ provide: MAT_SLIDE_TOGGLE_DEFAULT_OPTIONS, useValue: { disableToggleValue: true, hideIcon: false } }],
  template: `
    <app-dialog-shell [title]="text.title">
      <section class="new" [attr.aria-labelledby]="ids.newHeading">
        <h3 class="heading" [id]="ids.newHeading">{{ text.newTag }}</h3>
        <form class="form" (submit)="$event.preventDefault(); create()">
          <div class="field">
            <label class="label" [for]="ids.name">{{ text.nameLabel }}</label>
            <input
              #nameInput
              class="input"
              type="text"
              autocomplete="off"
              [id]="ids.name"
              [value]="name()"
              [attr.aria-invalid]="createError() ? 'true' : null"
              [attr.aria-describedby]="createError() ? ids.nameError : null"
              (input)="name.set($any($event.target).value); createError.set(null)"
            />
            @if (createError(); as e) {
              <p class="error" role="alert" [id]="ids.nameError"><app-icon name="error" />{{ e }}</p>
            }
          </div>
          <div class="field">
            <mat-slide-toggle [checked]="newExclude()" (toggleChange)="newExclude.set(!newExclude())" [aria-describedby]="ids.help">
              {{ text.excludeLabel }}
            </mat-slide-toggle>
            <p class="help" [id]="ids.help">{{ text.excludeHelp }}</p>
          </div>
          <div class="create-row">
            <button matButton="filled" type="submit" class="create" [disabled]="busy()">{{ text.create }}</button>
          </div>
        </form>
      </section>

      <section class="list-section" [attr.aria-labelledby]="ids.listHeading">
        <h3 class="heading" [id]="ids.listHeading">{{ text.listHeading }}</h3>
        @if (rows().length === 0) {
          <p class="muted empty">{{ text.empty }}</p>
        } @else {
          <ul class="list">
            @for (row of rows(); track row.tag.id) {
              <li class="row" [attr.data-tag]="row.tag.id">
                @if (renaming() === row.tag.id) {
                  <form class="rename" (submit)="$event.preventDefault(); saveRename(row.tag)">
                    <label class="label" [for]="ids.rename">{{ text.nameLabel }}</label>
                    <input
                      #renameInput
                      class="input"
                      type="text"
                      autocomplete="off"
                      [id]="ids.rename"
                      [value]="renameText()"
                      [attr.aria-invalid]="renameError() ? 'true' : null"
                      [attr.aria-describedby]="renameError() ? ids.renameError : null"
                      (input)="renameText.set($any($event.target).value); renameError.set(null)"
                      (keydown.escape)="$event.stopPropagation(); cancelRename(row.tag)"
                    />
                    @if (renameError(); as e) {
                      <p class="error" role="alert" [id]="ids.renameError"><app-icon name="error" />{{ e }}</p>
                    }
                    <div class="rename-actions">
                      <button matButton type="button" (click)="cancelRename(row.tag)">{{ text.cancel }}</button>
                      <button matButton="filled" type="submit" [disabled]="busy()">{{ text.save }}</button>
                    </div>
                  </form>
                } @else {
                  <div class="row-main">
                    <span class="tag-label" [id]="ids.rowLabel + row.tag.id">{{ row.tag.label }}</span>
                    @if (row.tag.excludeFromDecks) {
                      <span class="marker"><app-icon name="block" />{{ text.excludedMarker }}</span>
                    }
                    <span class="copies muted">{{ row.copies }}</span>
                  </div>
                  <div class="row-tools">
                    <mat-slide-toggle
                      class="row-switch"
                      [checked]="row.tag.excludeFromDecks"
                      [disabled]="busy()"
                      [aria-describedby]="ids.rowLabel + row.tag.id"
                      (toggleChange)="flip(row.tag)"
                    >
                      {{ text.excludeLabel }}
                    </mat-slide-toggle>
                    <span class="row-buttons">
                      <button
                        matButton
                        type="button"
                        [attr.data-rename]="row.tag.id"
                        [attr.aria-label]="'Rename tag ' + row.tag.label"
                        (click)="startRename(row.tag)"
                      >
                        <app-icon matButtonIcon name="edit" />{{ text.rename }}
                      </button>
                      <button
                        matButton
                        type="button"
                        class="danger"
                        [attr.aria-label]="'Delete tag ' + row.tag.label"
                        (click)="remove(row.tag)"
                      >
                        <app-icon matButtonIcon name="delete" />{{ text.delete }}
                      </button>
                    </span>
                  </div>
                }
              </li>
            }
          </ul>
        }
      </section>
      <span class="visually-hidden" role="status" aria-live="polite">{{ status() }}</span>
      <ng-container dialogActions>
        <button matButton type="button" class="done" (click)="ref.close()">{{ text.done }}</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .heading {
      color: var(--color-text-muted);
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .new {
      padding-top: var(--space-1);
      padding-bottom: var(--space-4);
      border-bottom: 1px solid var(--color-border);
    }
    .form {
      display: grid;
      gap: var(--space-3);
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
      outline: 2px solid var(--color-focus);
      outline-offset: 1px;
    }
    .input[aria-invalid='true'] {
      border-color: var(--color-danger);
    }
    .error {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      margin: 0;
      font-size: var(--font-size-sm);
      color: var(--color-danger);
    }
    .error app-icon {
      font-size: 16px;
    }
    .help {
      margin: 0;
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
    .create-row {
      display: flex;
      justify-content: flex-end;
    }
    .list-section {
      padding-top: var(--space-4);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .empty {
      margin: 0;
    }
    .list {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3) 0;
      border-top: 1px solid var(--color-border);
    }
    .row:first-child {
      border-top: 0;
      padding-top: 0;
    }
    .row-main {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-3);
    }
    .tag-label {
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .marker {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      font-size: var(--font-size-sm);
      color: var(--color-text);
    }
    .marker app-icon {
      font-size: 16px;
    }
    .copies {
      font-size: var(--font-size-sm);
      font-variant-numeric: tabular-nums;
    }
    .row-tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .row-buttons {
      display: inline-flex;
      gap: var(--space-1);
    }
    .row-buttons button,
    .rename-actions button,
    .create {
      min-height: 44px;
    }
    .danger {
      color: var(--color-danger);
    }
    .rename {
      display: grid;
      gap: var(--space-2);
    }
    .rename-actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
    }
  `,
})
export class TagsDialog {
  protected readonly data = inject<TagsDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<TagsDialog>>(MatDialogRef);
  private readonly injector = inject(Injector);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly renameInput = viewChild<ElementRef<HTMLInputElement>>('renameInput');

  protected readonly text = TAG_TEXT;
  private readonly n = ++seq;
  protected readonly ids = {
    newHeading: `tags-new-${this.n}`,
    listHeading: `tags-list-${this.n}`,
    name: `tag-name-${this.n}`,
    nameError: `tag-name-error-${this.n}`,
    help: `tag-exclude-help-${this.n}`,
    rename: `tag-rename-${this.n}`,
    renameError: `tag-rename-error-${this.n}`,
    rowLabel: `tag-row-${this.n}-`,
  };

  protected readonly name = signal('');
  protected readonly newExclude = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly renaming = signal<TagId | null>(null);
  protected readonly renameText = signal('');
  protected readonly renameError = signal<string | null>(null);
  protected readonly status = signal('');
  /** One write at a time (a double press does nothing). */
  protected readonly busy = signal(false);

  /** COLL-127 (b): sorted by tag key, then id; COLL-129 (d): follows the store (a tag deleted elsewhere goes). */
  protected readonly rows = computed(() =>
    sortedTags(this.data.tags().tags).map((tag) => ({ tag, copies: copiesText(this.data.usage(tag.id).copies) })),
  );

  protected async create(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const err = await this.data.create(this.name(), this.newExclude());
      if (err) {
        this.createError.set(err);
        this.nameInput()?.nativeElement.focus();
        return;
      }
      const label = this.name();
      this.name.set('');
      this.newExclude.set(false);
      const el = this.nameInput()?.nativeElement;
      if (el) el.value = '';
      this.status.set(`Created tag “${label.trim().replace(/\s+/g, ' ')}”.`);
    } finally {
      this.busy.set(false);
    }
  }

  protected startRename(tag: Tag): void {
    this.renaming.set(tag.id);
    this.renameText.set(tag.label);
    this.renameError.set(null);
    afterNextRender(
      () => {
        const el = this.renameInput()?.nativeElement;
        el?.focus();
        el?.select();
      },
      { injector: this.injector },
    );
  }

  protected cancelRename(tag: Tag): void {
    this.renaming.set(null);
    this.renameError.set(null);
    this.focusRenameButton(tag.id);
  }

  protected async saveRename(tag: Tag): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const err = await this.data.rename(tag.id, this.renameText());
      if (err) {
        this.renameError.set(err);
        this.renameInput()?.nativeElement.focus();
        return;
      }
      this.renaming.set(null);
      this.focusRenameButton(tag.id);
    } finally {
      this.busy.set(false);
    }
  }

  private focusRenameButton(id: TagId): void {
    afterNextRender(
      () => (this.ref.componentRef?.location.nativeElement as HTMLElement | undefined)?.querySelector<HTMLElement>(`[data-rename="${id}"]`)?.focus(),
      { injector: this.injector },
    );
  }

  protected async flip(tag: Tag): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.data.setExclude(tag.id, !tag.excludeFromDecks);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(tag: Tag): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.data.remove(tag.id);
    } finally {
      this.busy.set(false);
    }
    // The row is gone after a delete: focus the New tag field rather than losing it to the body.
    if (!this.data.tags().tags.some((t) => t.id === tag.id)) this.nameInput()?.nativeElement.focus();
  }
}
