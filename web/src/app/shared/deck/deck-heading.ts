import { Component, input } from '@angular/core';

/**
 * Deck name with its source line underneath (SPEC-005 OWN-003), e.g. "1st, Riftbound Regional Championship: Europe"
 * over "Nov 6, 2026 – Nov 8, 2026" (v0.42, H-1212: the dates on their own line). The source line is supporting
 * description, so it is set small and muted (RJ, 2026-11-23). The hidden ", " is `.sr-zero` (in flow, zero size, right after
 * the source text), so Chrome reads "…Europe, Nov 6, 2026 – Nov 8, 2026" with no space before the comma (H-1219).
 */
@Component({
  selector: 'app-deck-heading',
  template: `
    <h1 class="name">{{ name() }}</h1>
    @if (source()) {
      <p class="source">{{ source() }}@if (dates()) {<span class="visually-hidden sr-zero">, </span><span class="dates">{{ dates() }}</span>}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .name {
      margin: 0;
      font-size: var(--font-size-xl);
      line-height: 1.2;
    }
    .source {
      margin: var(--space-1) 0 0;
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .dates {
      display: block;
    }
  `,
})
export class DeckHeading {
  readonly name = input.required<string>();
  readonly source = input<string | null>(null);
  readonly dates = input<string | null>(null);
}
