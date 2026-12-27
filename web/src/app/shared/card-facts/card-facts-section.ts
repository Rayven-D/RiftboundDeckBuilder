import { Component, computed, inject, input } from '@angular/core';
import { CardSymbolIcon } from '../card-text/card-symbol';
import { CARD_SYMBOLS } from '../card-text/card-symbols';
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
  imports: [CardSymbolIcon, CardText],
  template: `
    <h3>Card</h3>
    @if (symbols()) {
      <!-- SPEC-022 SYM-021: the same words with symbols; the energy number is in the circle, its text hidden. Written
           tight: a space here would be shown and copied. -->
      @for (line of facts().parts; track $index) {
        <p class="fact">@for (part of line; track $index) {@if (part.symbol !== undefined && part.symbol !== null) {<span class="value"><app-card-symbol [draw]="part.symbol" /><span [class]="isNumber(part.symbol) ? 'visually-hidden sr-zero' : 'name'">{{ part.text }}</span></span>} @else {<span>{{ part.text }}</span>}}</p>
      }
    } @else {
      @for (line of facts().lines; track $index) {
        <p class="fact">{{ line }}</p>
      }
    }
    @if (facts().text) {
      <p class="rules"><app-card-text [text]="facts().text" [domains]="card().domains" /></p>
    }
    <!-- OWN-014b (H-1799): what the unit has while this gear is attached. -->
    @if (facts().effect) {
      <p class="rules"><app-card-text [text]="facts().effect" [domains]="card().domains" /></p>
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
    /* A symbol and its name stay together; 18 px and a 4 px gap at 14 px text (Brief H-1791 §5). */
    .value {
      --symbol-h: 1.286;
      white-space: nowrap;
    }
    .name {
      margin-inline-start: 0.286em;
    }
    .rules {
      margin-top: var(--space-2);
    }
  `,
})
export class CardFactsSection {
  readonly card = input.required<CardFactsInput>();
  protected readonly facts = computed(() => cardFacts(this.card()));
  /** Null = today's look (switch off, still loading, or not loaded). */
  protected readonly symbols = inject(CARD_SYMBOLS);
  protected readonly isNumber = (symbol: unknown) => typeof symbol === 'number';
}
