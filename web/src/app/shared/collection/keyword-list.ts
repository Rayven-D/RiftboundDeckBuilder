import { Component, InjectionToken, Signal, computed, inject, input, signal } from '@angular/core';
import { CARD_SNAPSHOT } from '../../core/cards/card-data';
import {
  CardKeyword,
  EMPTY_REMINDER_INDEX,
  ReminderIndex,
  buildReminderIndex,
  cardKeywords,
  type KeywordCard,
} from '../../core/cards/keywords';

/**
 * SPEC-011 KW-010: the reminder index, derived **once, when the card snapshot loads** in the browser (not by a build
 * script), from the same bundled `data/cards.json` the catalog reads. Empty until then, and empty for good when the
 * snapshot fails to load, so the Keywords section is hidden and nothing else changes (KW-056). Tests provide a
 * fixture index.
 */
export const KEYWORD_INDEX = new InjectionToken<Signal<ReminderIndex>>('KEYWORD_INDEX', {
  providedIn: 'root',
  factory: () => {
    const index = signal(EMPTY_REMINDER_INDEX);
    inject(CARD_SNAPSHOT)()
      .then((snapshot) => index.set(buildReminderIndex(snapshot)))
      .catch(() => undefined);
    return index.asReadonly();
  },
});

/** The shown rows for one card against the loaded index (KW-030…036): what a host dialog binds. */
export function keywordRowsFor(index: Signal<ReminderIndex>, card: () => KeywordCard | null | undefined) {
  return computed(() => cardKeywords(card(), index()));
}

/**
 * The rows of a card dialog's Keywords section (SPEC-011 KW-050…058; Collection Components §6.5): per keyword an
 * outlined chip and the reminder text as visible text (verbatim, symbol tokens as the rules text shows them); no source
 * line (v0.4.0, H-1421, K1). Chips are text, not controls. The host owns the "Keywords" heading and hides the
 * section when there are no rows (KW-053).
 */
@Component({
  selector: 'app-keyword-list',
  template: `
    <ul class="keywords">
      @for (row of view(); track row.keywordId) {
        <li>
          <span class="chip">{{ row.label }}</span>
          <p class="definition">{{ row.reminder }}</p>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    .keywords {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .chip {
      display: inline-block;
      margin-bottom: var(--space-1);
      padding: 2px var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    p {
      margin: 0;
    }
    .definition {
      font-size: var(--font-size-sm);
      overflow-wrap: anywhere;
    }
  `,
})
export class KeywordList {
  readonly rows = input.required<readonly CardKeyword[]>();
  /** No longer shown (K1); hosts may still pass the index date. */
  readonly asOf = input<string>('');

  protected readonly view = computed(() =>
    this.rows().map((row) => ({
      keywordId: row.keywordId,
      label: row.label,
      reminder: row.reminder,
    })),
  );
}
