import { Component, ElementRef, computed, effect, input, signal, untracked, viewChild } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { Icon } from '../icon';
import { tagTargetOf } from './collection-view';
import type { StoredTags, TagId, TagTarget } from '../storage/records';
import { type OwnedTargets, TAG_TEXT, addedStatus, createOption, normalizeTagLabel, removedStatus, tagKeyOf, tagSuggestions, tagsOn } from './tag-edit';

/** The outcome of one card-dialog tag edit: the label, or an inline error (null = the page showed the save notice). */
export type CardTagResult = { ok: true; label: string } | { ok: false; error: string | null };

/** What the Collection page gives the card dialog's Tags section (COLL-128). Absent everywhere else (COLL-126 (b)). */
export interface CardDialogTags {
  /** The stored tags; null while the tag store can't be read or saved (COLL-128 (f): the section is hidden). */
  tags(): StoredTags | null;
  /** The owned entries, so that tags under another id of the printing show too (CARD-088). */
  owned?(): OwnedTargets;
  /** COLL-128 (c): put a tag on the target: an existing one by id, or typed text (reused by key, else created). */
  add(target: TagTarget, pick: { id: TagId } | { text: string }): Promise<CardTagResult>;
  /** COLL-128 (b): take it off. */
  remove(target: TagTarget, id: TagId): Promise<CardTagResult>;
}

interface Option {
  readonly id: string;
  readonly label: string;
  /** An existing tag id, or null for "Create “…”". */
  readonly tagId: TagId | null;
}

let seq = 0;

/**
 * SPEC-007 0.28 COLL-128 (H-1029; *default, proposed*): the Tags section of the Collection card dialog for one tag
 * target (`p:<printingId>` or `u:<cardKey>`, never the whole card). Chips with a remove button, and an "Add a tag"
 * combobox (ARIA combobox + listbox, COLL-130 (f)) that suggests tags by key prefix and offers "Create “…”".
 */
@Component({
  selector: 'app-card-tags',
  imports: [Icon, MatIconButton],
  template: `
    <section class="tags" [attr.aria-labelledby]="ids.heading">
      <h3 [id]="ids.heading">Tags</h3>
      @if (chips().length > 0) {
        <ul class="chips">
          @for (t of chips(); track t.id) {
            <li class="chip" [attr.data-tag]="t.id">
              <span class="chip-label">{{ t.label }}</span>
              @if (t.excludeFromDecks) {
                <span class="marker"><app-icon name="block" />{{ text.excludedMarker }}</span>
              }
              <button
                matIconButton
                type="button"
                class="chip-remove"
                [attr.aria-label]="'Remove tag ' + t.label"
                [disabled]="busy()"
                (click)="remove(t.id)"
              >
                <app-icon name="close" />
              </button>
            </li>
          }
        </ul>
      }
      <div class="combo">
        <label class="label" [for]="ids.input">{{ text.addLabel }}</label>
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
          <ul class="listbox" role="listbox" [id]="ids.list" [attr.aria-label]="text.addLabel" [hidden]="!expanded()">
            @for (o of options(); track o.id; let i = $index) {
              <li
                role="option"
                class="option"
                [id]="o.id"
                [class.option--active]="i === active()"
                [class.option--create]="!o.tagId"
                [attr.aria-selected]="i === active()"
                tabindex="-1"
                (mousedown)="$event.preventDefault()"
                (click)="pick(o)"
                (keydown.enter)="pick(o)"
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
      <span class="visually-hidden" role="status" aria-live="polite">{{ status() }}</span>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    /* The heading matches the card dialog's other section headings (card-dialog.scss h3). */
    h3 {
      margin: 0 0 var(--space-2);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: 600;
      letter-spacing: 0;
      color: var(--color-text-muted);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0 0 var(--space-3);
      padding: 0;
      list-style: none;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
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
    .chip-remove {
      --mat-icon-button-state-layer-size: 32px;
      width: 32px;
      height: 32px;
      padding: 4px;
    }
    .chip-remove app-icon {
      font-size: 18px;
    }
    @media (pointer: coarse) {
      .chip-remove {
        --mat-icon-button-state-layer-size: 44px;
        width: 44px;
        height: 44px;
        padding: 10px;
      }
    }
    .combo {
      display: grid;
      gap: var(--space-2);
    }
    .label {
      font-size: var(--font-size-sm);
      font-weight: 600;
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
export class CardTagsSection {
  /** The clicked entry's tag target (`p:<printingId>` or `u:<cardKey>`), from its tile id. */
  readonly target = input.required<TagTarget, string>({ transform: tagTargetOf });
  readonly api = input.required<CardDialogTags>();
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  protected readonly text = TAG_TEXT;
  private readonly n = ++seq;
  protected readonly ids = {
    heading: `card-tags-heading-${this.n}`,
    input: `card-tags-input-${this.n}`,
    list: `card-tags-list-${this.n}`,
    error: `card-tags-error-${this.n}`,
  };

  protected readonly typed = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  protected readonly error = signal<string | null>(null);
  protected readonly status = signal('');
  protected readonly busy = signal(false);

  private readonly stored = computed(() => this.api().tags());
  protected readonly chips = computed(() => {
    const s = this.stored();
    return s ? tagsOn(s, this.target(), this.api().owned?.()) : [];
  });
  /** COLL-128 (c): tags not on the target by key prefix, then "Create “…”" when the text matches no tag. */
  protected readonly options = computed((): Option[] => {
    const s = this.stored();
    if (!s) return [];
    const text = this.typed();
    const out: Option[] = tagSuggestions(s, this.target(), text, this.api().owned?.()).map((t) => ({ id: `${this.ids.list}-${t.id}`, label: t.label, tagId: t.id }));
    const label = normalizeTagLabel(text);
    if (label && !s.tags.some((t) => t.key === tagKeyOf(label))) out.push({ id: `${this.ids.list}-create`, label: createOption(label), tagId: null });
    return out;
  });
  protected readonly expanded = computed(() => this.open() && this.options().length > 0);

  constructor() {
    // The section follows the dialog's printing switch (COLL-128 (a)): a new target starts clean.
    effect(() => {
      this.target();
      untracked(() => {
        this.typed.set('');
        this.open.set(false);
        this.active.set(-1);
        this.error.set(null);
        const el = this.field()?.nativeElement;
        if (el) el.value = '';
      });
    });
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
      if (o) void this.pick(o);
      else if (normalizeTagLabel(this.typed())) void this.commit({ text: this.typed() });
    } else if (e.key === 'Escape' && this.expanded()) {
      // COLL-128 (c): Escape closes the list; a second Escape reaches the dialog and closes it.
      e.preventDefault();
      e.stopPropagation();
      this.open.set(false);
      this.active.set(-1);
    }
  }

  protected pick(o: Option): void {
    void this.commit(o.tagId ? { id: o.tagId } : { text: this.typed() });
  }

  private async commit(pick: { id: TagId } | { text: string }): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const r = await this.api().add(this.target(), pick);
      if (!r.ok) {
        if (r.error) this.error.set(r.error);
        return;
      }
      this.typed.set('');
      const el = this.field()?.nativeElement;
      if (el) el.value = '';
      this.open.set(false);
      this.active.set(-1);
      this.error.set(null);
      this.status.set(addedStatus(r.label));
      el?.focus();
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(id: TagId): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const r = await this.api().remove(this.target(), id);
      if (r.ok) {
        this.error.set(null);
        this.status.set(removedStatus(r.label));
        this.field()?.nativeElement.focus();
      }
    } finally {
      this.busy.set(false);
    }
  }
}
