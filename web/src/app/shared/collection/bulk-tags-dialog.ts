import { Component, ElementRef, type Signal, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { DialogShell } from '../dialog/dialog-shell';
import { Icon } from '../icon';
import { LIMITS, type StoredTags, type TagId, type TagTarget } from '../storage/records';
import {
  BULK_TAG_TEXT,
  type BulkMode,
  type BulkPick,
  TAG_TEXT,
  bulkCount,
  bulkLine,
  bulkOnLine,
  bulkOnOption,
  bulkPrimary,
  bulkRemoveOptions,
  bulkSuggestions,
  bulkTitle,
  createOption,
  labelError,
  normalizeTagLabel,
  tagKeyOf,
} from './tag-edit';

/** What the Collection page gives the bulk Tags dialog (COLL-027). */
export interface BulkTagsDialogData {
  /** The stored tags as the page has them now (follows saves, other tabs and sync, COLL-073). */
  readonly tags: Signal<StoredTags>;
  /** COLL-027 (c): one tag target per selected tile (the tiles' entry ids). */
  readonly targets: readonly TagTarget[];
  /** The copies the selected tiles count (the line under the title). */
  readonly copies: number;
  /**
   * COLL-027 (e), (f), (i): asks first when an excluded tag changes Decks counts, then writes once. Resolves `true`
   * when written (the dialog closes), an inline error, or null when nothing happened (Cancel on the confirmation, or a
   * failed save whose notice the page showed): the dialog stays open with the mode and the pick kept.
   */
  apply(mode: BulkMode, pick: BulkPick): Promise<true | string | null>;
}

interface Option {
  readonly id: string;
  readonly label: string;
  readonly tagId: TagId | null;
}

/** The Add pick: an existing tag, or a label to create on the write. */
type AddPick = { id: TagId } | { label: string };

let seq = 0;

/**
 * SPEC-007 0.35 COLL-027 (H-1144; RJ 2026-12-10: "let's start the bulk tagging now"; everything below *default,
 * proposed*, Open question 24): add or remove one tag on every selected card. Add / Remove radios; Add picks or creates
 * the tag with the card dialog's type-ahead (COLL-128 (c) pattern, but over **all** tags), shown as a chip with
 * "On `<k>` of `<n>` selected cards."; Remove lists the tags the selection carries. Nothing is written until the
 * primary button. A `DialogShell`, medium; a bottom sheet on phones (AppDialog).
 */
@Component({
  selector: 'app-bulk-tags-dialog',
  imports: [DialogShell, MatButton, MatIconButton, MatDialogClose, Icon],
  template: `
    <app-dialog-shell [title]="title">
      <p class="lead">{{ line }}</p>
      <fieldset class="mode">
        <legend class="label">{{ text.whatToDo }}</legend>
        <div role="radiogroup" class="radios" [attr.aria-label]="text.whatToDo">
          @for (m of modes; track m.value) {
            <label class="radio">
              <input type="radio" [name]="ids.mode" [value]="m.value" [checked]="mode() === m.value" (change)="setMode(m.value)" />
              <span>{{ m.label }}</span>
            </label>
          }
        </div>
      </fieldset>

      @if (mode() === 'add') {
        <div class="combo">
          <label class="label" [for]="ids.input">{{ text.tagLabel }}</label>
          <div class="combo-box">
            <input
              #field
              class="input"
              type="text"
              role="combobox"
              autocomplete="off"
              aria-autocomplete="list"
              [id]="ids.input"
              [value]="typed()"
              [attr.aria-expanded]="expanded()"
              [attr.aria-controls]="ids.list"
              [attr.aria-activedescendant]="expanded() && active() >= 0 ? options()[active()]?.id : null"
              [attr.aria-invalid]="error() ? 'true' : null"
              [attr.aria-describedby]="error() ? ids.error : null"
              (input)="onInput($any($event.target).value)"
              (keydown)="onKey($event)"
              (click)="open.set(true)"
              (blur)="open.set(false)"
            />
            <ul class="listbox" role="listbox" [id]="ids.list" [attr.aria-label]="text.tagLabel" [hidden]="!expanded()">
              @for (o of options(); track o.id; let i = $index) {
                <li
                  role="option"
                  class="option"
                  [id]="o.id"
                  [class.option--active]="i === active()"
                  [attr.aria-selected]="i === active()"
                  tabindex="-1"
                  (mousedown)="$event.preventDefault()"
                  (click)="choose(o)"
                  (keydown.enter)="choose(o)"
                >
                  @if (!o.tagId) {
                    <app-icon name="add" />
                  }
                  {{ o.label }}
                </li>
              }
            </ul>
          </div>
          @if (error(); as e) {
            <p class="error" role="alert" [id]="ids.error"><app-icon name="error" />{{ e }}</p>
          }
        </div>
        @if (chip(); as c) {
          <div class="picked">
            <span class="chip">
              <span class="chip-label">{{ c.label }}</span>
              @if (c.excluded) {
                <span class="marker"><app-icon name="block" />{{ tagText.excludedMarker }}</span>
              }
              <button matIconButton type="button" class="chip-clear" [attr.aria-label]="text.clear" (click)="clearPick()">
                <app-icon name="close" />
              </button>
            </span>
            <span class="muted on">{{ c.on }}</span>
          </div>
        }
      } @else {
        @if (removeOptions().length === 0) {
          <p class="muted none" [id]="ids.none">{{ text.noneHas }}</p>
        } @else {
          <fieldset class="mode">
            <legend class="label">{{ text.tagLabel }}</legend>
            <div role="radiogroup" class="radios" [attr.aria-label]="text.tagLabel">
              @for (o of removeOptions(); track o.tag.id) {
                <label class="radio" [attr.data-tag]="o.tag.id">
                  <input
                    type="radio"
                    [name]="ids.remove"
                    [value]="o.tag.id"
                    [checked]="removeId() === o.tag.id"
                    (change)="pickRemove(o.tag.id)"
                  />
                  <span class="option-text">
                    <span class="chip-label">{{ o.tag.label }}@if (!o.tag.excludeFromDecks) {<span class="visually-hidden sr-zero">, </span>}</span>
                    @if (o.tag.excludeFromDecks) {
                      <span class="marker"><app-icon name="block" /><span>{{ tagText.excludedMarker }}<span class="visually-hidden sr-zero">, </span></span></span>
                    }
                    <!-- COLL-027 v0.40 (H-1212, B3): "On 2 of 2 cards" muted at the right; its hidden ", " ends the text
                         before it, in flow (.sr-zero), so Chrome adds no space before the comma (H-1219). -->
                    <span class="muted on-count" aria-hidden="true">{{ onText(o.on) }}</span><span class="visually-hidden">{{ o.on }}</span>
                  </span>
                </label>
              }
            </div>
          </fieldset>
        }
        @if (error(); as e) {
          <p class="error" role="alert" [id]="ids.error"><app-icon name="error" />{{ e }}</p>
        }
      }
      @if (reason(); as r) {
        <p class="muted reason" [id]="ids.reason">{{ r }}</p>
      }

      <ng-container dialogActions>
        <button matButton type="button" [mat-dialog-close]="false">{{ text.cancel }}</button>
        <button
          matButton="filled"
          type="button"
          class="primary"
          [disabled]="!!reason() || busy()"
          disabledInteractive
          [attr.aria-describedby]="reason() ? ids.reason : null"
          (click)="submit()"
        >
          {{ primary() }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .lead {
      margin: 0 0 var(--space-3);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
    .mode {
      margin: 0 0 var(--space-3);
      padding: 0;
      border: 0;
      min-width: 0;
    }
    .label {
      display: block;
      margin-bottom: var(--space-2);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .radios {
      display: grid;
    }
    .radio {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
      padding: 0 var(--space-1);
      border-radius: var(--radius-md);
      cursor: pointer;
    }
    .radio:hover {
      background: var(--color-surface-raised);
    }
    .radio input {
      flex: none;
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--color-accent);
    }
    .option-text {
      display: inline-flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--space-2);
      min-width: 0;
    }
    .on-count {
      margin-left: auto;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .combo {
      display: grid;
      gap: var(--space-2);
      margin-bottom: var(--space-3);
    }
    .combo .label {
      margin-bottom: 0;
    }
    .combo-box {
      position: relative;
    }
    .input {
      box-sizing: border-box;
      width: 100%;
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
    .listbox {
      position: absolute;
      z-index: 2;
      left: 0;
      right: 0;
      top: calc(100% + 4px);
      max-height: 14rem;
      overflow-y: auto;
      margin: 0;
      padding: var(--space-1) 0;
      list-style: none;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-dialog, var(--color-surface));
      box-shadow: var(--shadow-raised, 0 4px 16px rgb(0 0 0 / 0.25));
    }
    .listbox[hidden] {
      display: none;
    }
    .option {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
      padding: 0 var(--space-3);
      cursor: pointer;
      overflow-wrap: anywhere;
    }
    .option app-icon {
      font-size: 18px;
    }
    .option--active {
      background: var(--color-surface-raised);
      outline: 2px solid var(--color-focus);
      outline-offset: -2px;
    }
    .picked {
      display: grid;
      justify-items: start;
      gap: var(--space-1);
      margin-bottom: var(--space-3);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      max-width: 100%;
      min-height: 32px;
      padding-left: var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: 999px;
      background: var(--color-surface);
      color: var(--color-text);
      font-size: var(--font-size-sm);
    }
    .chip-label {
      overflow-wrap: anywhere;
    }
    .marker {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .marker app-icon {
      font-size: 14px;
    }
    .chip-clear {
      --mat-icon-button-state-layer-size: 32px;
      width: 32px;
      height: 32px;
      padding: 4px;
    }
    .chip-clear app-icon {
      font-size: 18px;
    }
    @media (pointer: coarse) {
      .chip-clear {
        --mat-icon-button-state-layer-size: 44px;
        width: 44px;
        height: 44px;
        padding: 10px;
      }
    }
    .muted {
      color: var(--color-text-muted);
    }
    .on,
    .reason {
      font-size: var(--font-size-sm);
    }
    .none,
    .reason {
      margin: 0 0 var(--space-2);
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
    .primary {
      min-height: 44px;
    }
    @media (forced-colors: active) {
      .chip,
      .listbox {
        border-color: CanvasText;
      }
      .option--active {
        outline-color: Highlight;
      }
    }
  `,
})
export class BulkTagsDialog {
  protected readonly data = inject<BulkTagsDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<BulkTagsDialog, boolean>>(MatDialogRef);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  protected readonly text = BULK_TAG_TEXT;
  protected readonly tagText = TAG_TEXT;
  private readonly targets = [...new Set(this.data.targets)];
  private readonly n = this.targets.length;
  protected readonly title = bulkTitle(this.n);
  protected readonly line = bulkLine(this.n, this.data.copies);
  protected readonly modes: { value: BulkMode; label: string }[] = [
    { value: 'add', label: BULK_TAG_TEXT.add },
    { value: 'remove', label: BULK_TAG_TEXT.remove },
  ];
  private readonly uid = ++seq;
  protected readonly ids = {
    mode: `bulk-tags-mode-${this.uid}`,
    remove: `bulk-tags-remove-${this.uid}`,
    input: `bulk-tags-input-${this.uid}`,
    list: `bulk-tags-list-${this.uid}`,
    error: `bulk-tags-error-${this.uid}`,
    reason: `bulk-tags-reason-${this.uid}`,
    none: `bulk-tags-none-${this.uid}`,
  };

  protected readonly mode = signal<BulkMode>('add');
  protected readonly typed = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  protected readonly error = signal<string | null>(null);
  protected readonly addPick = signal<AddPick | null>(null);
  protected readonly removeId = signal<TagId | null>(null);
  protected readonly busy = signal(false);

  private readonly stored = computed(() => this.data.tags());

  /** COLL-027 (d) Add: all tags by key prefix, then "Create “…”" when the text matches no tag's key. */
  protected readonly options = computed((): Option[] => {
    const s = this.stored();
    const text = this.typed();
    const out: Option[] = bulkSuggestions(s, text).map((t) => ({ id: `${this.ids.list}-${t.id}`, label: t.label, tagId: t.id }));
    const label = normalizeTagLabel(text);
    if (label && !s.tags.some((t) => t.key === tagKeyOf(label))) out.push({ id: `${this.ids.list}-create`, label: createOption(label), tagId: null });
    return out;
  });
  protected readonly expanded = computed(() => this.open() && this.options().length > 0);

  /** The Add pick as a chip: label, the excluded marker and "On `<k>` of `<n>` selected cards." (0 for a new tag). */
  protected readonly chip = computed(() => {
    const p = this.addPick();
    if (!p) return null;
    if ('label' in p) return { label: p.label, excluded: false, k: 0, on: bulkOnLine(0, this.n) };
    const tag = this.stored().tags.find((t) => t.id === p.id);
    if (!tag) return null;
    const k = bulkCount(this.stored(), this.targets, tag.id);
    return { label: tag.label, excluded: tag.excludeFromDecks, k, on: bulkOnLine(k, this.n) };
  });

  /** COLL-027 / AC 85 (H-1212): the visible attribute starts with a capital ("On 2 of 2 cards"). */
  protected onText(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  protected readonly removeOptions = computed(() =>
    bulkRemoveOptions(this.stored(), this.targets).map((o) => ({ ...o, on: bulkOnOption(o.k, this.n) })),
  );

  protected readonly primary = computed(() => bulkPrimary(this.mode(), this.n));

  /** COLL-027 (d): why the primary is `aria-disabled` (null = it works). Never silent. */
  protected readonly reason = computed((): string | null => {
    if (this.mode() === 'add') {
      const c = this.chip();
      if (!c) return BULK_TAG_TEXT.pickTag;
      return c.k >= this.n ? BULK_TAG_TEXT.allHave : null;
    }
    if (this.removeOptions().length === 0) return BULK_TAG_TEXT.noneHas;
    return this.removeId() && this.removeOptions().some((o) => o.tag.id === this.removeId()) ? null : BULK_TAG_TEXT.pickTag;
  });

  constructor() {
    // COLL-027 (i) / COLL-073: a picked tag deleted elsewhere clears the pick with "That tag no longer exists."
    effect(() => {
      const s = this.stored();
      untracked(() => {
        const p = this.addPick();
        const r = this.removeId();
        const gone = (id: TagId) => !s.tags.some((t) => t.id === id);
        if ((p && 'id' in p && gone(p.id)) || (r && gone(r))) {
          if (p && 'id' in p && gone(p.id)) this.addPick.set(null);
          if (r && gone(r)) this.removeId.set(null);
          this.error.set(BULK_TAG_TEXT.gone);
        }
      });
    });
  }

  protected setMode(m: BulkMode): void {
    this.mode.set(m);
    this.error.set(null);
  }

  protected onInput(value: string): void {
    this.typed.set(value);
    this.error.set(null);
    this.open.set(true);
    this.active.set(-1);
  }

  protected onKey(e: KeyboardEvent): void {
    const n = this.options().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.open()) {
        this.open.set(true);
        this.active.set(e.key === 'ArrowDown' ? 0 : n - 1);
        return;
      }
      if (n === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      this.active.set((this.active() + step + n) % n);
      document.getElementById(this.options()[this.active()]?.id ?? '')?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = this.expanded() ? this.options()[this.active()] : undefined;
      if (o) this.choose(o);
      else if (normalizeTagLabel(this.typed())) {
        // An exact key reuses that tag (COLL-021); other text is the "Create" option.
        const hit = this.stored().tags.find((t) => t.key === tagKeyOf(this.typed()));
        this.choose(hit ? { id: '', label: hit.label, tagId: hit.id } : { id: '', label: '', tagId: null });
      }
    } else if (e.key === 'Escape' && this.expanded()) {
      // As COLL-128 (c): Escape closes the list; a second Escape reaches the dialog and closes it.
      e.preventDefault();
      e.stopPropagation();
      this.open.set(false);
      this.active.set(-1);
    }
  }

  /** Choosing an option does not write (COLL-027 (d)): it becomes the pick. A new label is checked first (COLL-127 (a)). */
  protected choose(o: Option): void {
    if (o.tagId) this.addPick.set({ id: o.tagId });
    else {
      const err = labelError(this.typed()) ?? (this.stored().tags.length >= LIMITS.maxTags ? TAG_TEXT.tooMany : null);
      if (err) {
        this.addPick.set(null);
        this.error.set(err);
        this.open.set(false);
        return;
      }
      this.addPick.set({ label: normalizeTagLabel(this.typed()) });
    }
    this.error.set(null);
    this.typed.set('');
    const el = this.field()?.nativeElement;
    if (el) el.value = '';
    this.open.set(false);
    this.active.set(-1);
  }

  protected clearPick(): void {
    this.addPick.set(null);
    this.error.set(null);
    this.field()?.nativeElement.focus();
  }

  protected pickRemove(id: TagId): void {
    this.removeId.set(id);
    this.error.set(null);
  }

  protected async submit(): Promise<void> {
    if (this.reason() || this.busy()) return;
    const mode = this.mode();
    const p = this.addPick();
    const id = this.removeId();
    const pick: BulkPick | null = mode === 'add' ? p && ('id' in p ? { id: p.id } : { text: p.label }) : id ? { id } : null;
    if (!pick) return;
    this.busy.set(true);
    try {
      const r = await this.data.apply(mode, pick);
      if (r === true) {
        this.ref.close(true);
        return;
      }
      if (r) this.error.set(r);
    } finally {
      this.busy.set(false);
    }
  }
}
