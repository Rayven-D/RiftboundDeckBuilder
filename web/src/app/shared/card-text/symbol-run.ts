import { Component, computed, inject, input } from '@angular/core';
import { CardSymbolIcon } from './card-symbol';
import { CARD_SYMBOLS } from './card-symbols';
import type { CardSymbol } from './card-text-pieces';

/**
 * Symbols with nothing between them, on one line (Brief H-1791 §6). Each is drawn with its hidden word, a comma and
 * space between words (SYM-010, SYM-011): `[1][C]` reads and copies "1 energy, 1 Chaos Power". Without symbols it is
 * the plain token text, with no hidden words (SYM-013, SYM-031). The template is written tight: a space in it would be
 * shown and copied.
 */
@Component({
  selector: 'app-symbol-run',
  imports: [CardSymbolIcon],
  template: `@if (drawn()) {@for (s of symbols(); track $index; let last = $last) {@if (s.draw !== null) {<app-card-symbol [draw]="s.draw" [plain]="plain()" /><span class="visually-hidden sr-zero">{{ s.word }}{{ last ? '' : ', ' }}</span>} @else {<span>{{ s.raw }}</span>@if (!last) {<span class="visually-hidden sr-zero">{{ ', ' }}</span>}}}} @else {<span>{{ raw() }}</span>}`,
  host: { '[class.drawn]': 'drawn()' },
  styles: `
    :host {
      white-space: nowrap;
    }
    app-card-symbol:not(:last-of-type) {
      margin-right: 0.16em;
    }
    /* A bracket or punctuation mark right beside a drawn symbol (set by app-card-text). */
    :host(.drawn.touch-start) {
      margin-left: 0.08em;
    }
    :host(.drawn.touch-end) {
      margin-right: 0.08em;
    }
  `,
})
export class SymbolRun {
  readonly symbols = input.required<readonly CardSymbol[]>();
  /** One color, the text's: inside a tag. */
  readonly plain = input(false);

  private readonly set = inject(CARD_SYMBOLS);
  protected readonly drawn = computed(() => this.set() !== null);
  protected readonly raw = computed(() => this.symbols().map((s) => s.raw).join(''));
}
