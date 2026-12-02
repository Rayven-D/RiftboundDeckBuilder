import { Component, input } from '@angular/core';
import { HISTORY_TEXT } from './deck-history';

/**
 * One version as Version history lists it (SPEC-006 DECK-131; Brief H-706 Part C): "Version n" with its Current /
 * Oldest kept chips, the date and time, the label and the change lines, in a bordered row. Presentational only: the
 * page projects its own controls ("and n more", View, New deck from this version) into the content slot.
 * Extracted for Home (SPEC-017 HOME-023, HOME-040; Brief H-786 §1.4) so the example there is the real row.
 */
@Component({
  selector: 'app-version-row',
  host: { class: 'version-row', '[class.version-row--open]': 'open()' },
  template: `
    <div class="version-head">
      <h2 class="version-title">{{ text.version(n()) }}</h2>
      @if (current()) {
        <span class="chip">{{ text.current }}</span>
      }
      @if (oldestKept()) {
        <span class="chip chip--muted">{{ text.oldestKept }}</span>
      }
    </div>
    <p class="when">{{ when() }}</p>
    @if (label()) {
      <p class="label">{{ label() }}</p>
    }
    @if (lines().length > 0) {
      <ul class="lines" [attr.id]="linesId()">
        @for (line of lines(); track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: block;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
    }
    :host(.version-row--open) {
      border-color: var(--color-accent);
    }
    .version-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .version-title {
      margin: 0;
      font-size: var(--font-size-md);
      font-weight: 600;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
      line-height: 1.6;
      white-space: nowrap;
    }
    .chip--muted {
      color: var(--color-text-muted);
    }
    .when {
      margin: var(--space-1) 0 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-variant-numeric: tabular-nums;
    }
    .label {
      margin: var(--space-1) 0 0;
      font-size: var(--font-size-sm);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .lines {
      margin: var(--space-2) 0 0;
      padding-inline-start: var(--space-4);
      font-size: var(--font-size-sm);
    }
    .lines li + li {
      margin-top: 2px;
    }
  `,
})
export class DeckVersionRow {
  /** The version number (DECK-131). */
  readonly n = input.required<number>();
  readonly current = input(false);
  /** DECK-137 (a). */
  readonly oldestKept = input(false);
  /** Date and time as the page formats it (DECK-131, `versionWhen`). */
  readonly when = input.required<string>();
  /** DECK-136 label ("Imported", "Restored version 3", …); null for a plain edit. */
  readonly label = input<string | null>(null);
  /** DECK-130 change lines as shown (the page decides how many). */
  readonly lines = input<readonly string[]>([]);
  /** Id of the lines list, for the page's "and n more" `aria-controls`. */
  readonly linesId = input<string | null>(null);
  /** Desktop: this version is open in the side panel. */
  readonly open = input(false);

  protected readonly text = HISTORY_TEXT;
}
