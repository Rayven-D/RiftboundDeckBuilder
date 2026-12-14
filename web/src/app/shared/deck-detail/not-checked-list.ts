import { Component, computed, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import type { NotEvaluatedItem } from '../../core/legality/types';

/** One line of the "Not checked" list. `names` is set for a reason that lists cards. */
export interface NotCheckedLine {
  readonly text: string;
  readonly names: readonly string[] | null;
}

/**
 * H-676 / SPEC-002 LEGAL-R09 (b), DECK-107: a reason that lists cards is one count line with its names behind a
 * disclosure; "Unknown cards not checked" reads "{n} unknown cards not checked"; a "… not checked" label reads
 * "<label>: {n}" ("Signature cards not checked: 20"); any other label "<label> {n} cards" ("1 card"). A reason with no
 * list shows its text. Built from `notEvaluatedItems`, never from the reason text.
 *
 * H-1422 (Decks finding 2, Copy Review DECK-C11): one line per rule: items with the same label (the three Signature
 * rules) merge into one line, n = the distinct cards across them, in first-seen order.
 */
export function notCheckedLines(items: readonly NotEvaluatedItem[]): NotCheckedLine[] {
  const out: { label: string | null; text: string; names: string[] | null }[] = [];
  for (const item of items) {
    const names = item.cardNames;
    if (!item.label || !names) {
      if (!out.some((o) => o.label === null && o.text === item.text)) out.push({ label: null, text: item.text, names: null });
      continue;
    }
    const same = out.find((o) => o.label === item.label);
    if (same?.names) for (const n of names) if (!same.names.includes(n)) same.names.push(n);
    if (!same) out.push({ label: item.label, text: '', names: [...new Set(names)] });
  }
  return out.map((o) => {
    if (o.label === null || !o.names) return { text: o.text, names: null };
    const n = o.names.length;
    const cards = `${n} ${n === 1 ? 'card' : 'cards'}`;
    const text =
      o.label === 'Unknown cards not checked'
        ? `${n} unknown ${n === 1 ? 'card' : 'cards'} not checked`
        : o.label.endsWith('not checked')
          ? `${o.label}: ${n}`
          : `${o.label} ${cards}`;
    return { text, names: o.names };
  });
}

let nextId = 0;

/** H-676: the "Not checked" list (collapsed when it appears, never stored) for the Deck Import review and the Deck detail Rule check dialog. */
@Component({
  selector: 'app-not-checked-list',
  imports: [MatButton],
  template: `
    <ul [class]="listClass()">
      @for (line of lines(); track $index) {
        <li>
          {{ line.text }}
          @if (line.names; as names) {
            <!-- H-1422 (Decks finding 8): each button is named for its line ("Show cards, Set legality not checked: 31"). -->
            <button
              matButton
              type="button"
              class="toggle"
              [attr.aria-label]="(isOpen($index) ? 'Hide cards, ' : 'Show cards, ') + line.text"
              [attr.aria-expanded]="isOpen($index)"
              [attr.aria-controls]="id + '-' + $index"
              (click)="toggle($index)"
            >
              {{ isOpen($index) ? 'Hide cards' : 'Show cards' }}
            </button>
            @if (isOpen($index)) {
              <ul class="names" [id]="id + '-' + $index">
                @for (n of names; track $index) {
                  <li>{{ n }}</li>
                }
              </ul>
            }
          }
        </li>
      }
    </ul>
  `,
  styles: `
    /* H-1422 (Editor finding 8): the list is styled here (a host's list styles don't reach inside), like the "Rules not
       met" list next to it: the same indent and row spacing. The toggle keeps a 44 px target but takes 28 px of the
       row, so its rows sit as close as the plain ones. */
    ul:not(.names) {
      margin: 0 0 var(--space-2);
      padding-inline-start: var(--space-5);
    }
    li + li {
      margin-top: var(--space-1);
    }
    .toggle {
      min-height: 44px;
      min-width: 44px;
      margin-block: -8px;
    }
    .names {
      margin: var(--space-1) 0 0;
      padding-inline-start: var(--space-4);
    }
  `,
})
export class NotCheckedList {
  readonly items = input.required<readonly NotEvaluatedItem[]>();
  readonly listClass = input('');

  protected readonly id = `not-checked-${++nextId}`;
  protected readonly lines = computed(() => notCheckedLines(this.items()));
  private readonly open = signal<ReadonlySet<number>>(new Set());

  protected isOpen(i: number): boolean {
    return this.open().has(i);
  }
  protected toggle(i: number): void {
    const next = new Set(this.open());
    if (!next.delete(i)) next.add(i);
    this.open.set(next);
  }
}
