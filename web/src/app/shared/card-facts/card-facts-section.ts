import { Component, computed, input } from '@angular/core';
import { CardText } from '../card-text/card-text';
import { type CardFactsInput, cardFacts } from './card-facts';

/**
 * SPEC-005 OWN-014a: the **Card** block every card dialog shows (Deck detail card dialog and panel, OWN-112 (g); the
 * deck editor card sheet, DECK-149; the Wishlist details, WISH-033 (g); the Collection dialog, COLL-103 (i)). The
 * heading, one `Label: value` line each, then the rules text (keywords as tags, SPEC-022). The host keeps its own
 * section wrapper (spacing and dividers); everything inside is this component, so every dialog reads and looks the same.
 */
@Component({
  selector: 'app-card-facts',
  imports: [CardText],
  template: `
    <h3>Card</h3>
    @for (line of facts().lines; track $index) {
      <p class="fact">{{ line }}</p>
    }
    @if (facts().text) {
      <p class="rules"><app-card-text [text]="facts().text" [domains]="card().domains" /></p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    /* The heading matches its host dialog's other section headings (the host may set these two). */
    h3 {
      margin: 0 0 var(--card-facts-heading-gap, var(--space-1));
      font-family: var(--font-sans);
      font-size: var(--card-facts-heading-size, var(--font-size-xs));
      font-weight: 600;
      letter-spacing: 0;
      color: var(--color-text-muted);
    }
    p {
      margin: 0;
      font-size: var(--font-size-sm);
    }
    .rules {
      margin-top: var(--space-2);
    }
  `,
})
export class CardFactsSection {
  readonly card = input.required<CardFactsInput>();
  protected readonly facts = computed(() => cardFacts(this.card()));
}
