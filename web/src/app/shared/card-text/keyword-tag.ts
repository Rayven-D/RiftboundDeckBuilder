import { Component, computed, input } from '@angular/core';
import type { CardSymbol } from './card-text-pieces';
import { KEYWORD_FILLS, keywordGroup } from './keyword-colors';
import { SymbolRun } from './symbol-run';

/**
 * SPEC-022 SYM-040 to SYM-043 / Brief H-1790: a keyword as a slanted colored tag, white text in both themes. Text, not
 * a control: no role, not focusable. Our own shape and shades, not a copy of Riot's. The height comes from `::before`
 * (`--tag-h`), so the text's middle line, half the height of the capitals, is the tag's middle (Brief H-1791 §6).
 */
@Component({
  selector: 'app-keyword-tag',
  imports: [SymbolRun],
  template: `{{ text() }}@if (costs().length) {<app-symbol-run class="costs" [symbols]="costs()" [plain]="true" />}`,
  host: {
    '[style.background-color]': 'fill()',
    '[class.point]': 'point()',
    '[class.joined]': 'joined()',
    '[class.after]': 'after()',
  },
  styles: `
    :host {
      --symbol-h: 1.14;
      display: inline-block;
      box-sizing: border-box;
      padding: 0 0.95em;
      color: #ffffff;
      font-size: 0.95em;
      font-weight: 700;
      line-height: 0;
      vertical-align: 0.018em;
      vertical-align: 0.0263cap;
      white-space: nowrap;
      /* Printed with its fill: a white cost would vanish on paper. */
      print-color-adjust: exact;
      clip-path: polygon(0.5em 0, 100% 0, calc(100% - 0.5em) 100%, 0 100%);
    }
    :host::before {
      content: '';
      display: inline-block;
      height: var(--tag-h, 1.5em);
      vertical-align: calc(0.35em - var(--tag-h, 1.5em) / 2);
      vertical-align: calc(0.5cap - var(--tag-h, 1.5em) / 2);
    }
    /* [>]: a pointed end. */
    :host(.point) {
      padding-right: 1.2em;
      clip-path: polygon(0.5em 0, calc(100% - 0.7em) 0, 100% 50%, calc(100% - 0.7em) 100%, 0 100%);
    }
    /* [>>]: the next tag's notch follows this tag's point, 2 px apart. */
    :host(.joined) {
      margin-right: calc(-0.7em + 2px);
    }
    :host(.after) {
      padding-left: 1.2em;
      clip-path: polygon(0 0, 100% 0, calc(100% - 0.5em) 100%, 0 100%, 0.7em 50%);
    }
    :host(.after.point) {
      clip-path: polygon(0 0, calc(100% - 0.7em) 0, 100% 50%, calc(100% - 0.7em) 100%, 0 100%, 0.7em 50%);
    }
    /* With the space before it, 0.3em after the keyword. */
    .costs {
      margin-left: 0.05em;
    }
    @media (forced-colors: active) {
      :host,
      :host(.point),
      :host(.after),
      :host(.after.point) {
        clip-path: none;
        border: 1px solid CanvasText;
      }
      :host(.joined) {
        margin-right: 2px;
      }
    }
  `,
})
export class KeywordTag {
  /** The term as printed, value included, no brackets. */
  readonly label = input.required<string>();
  readonly keywordId = input.required<string>();
  readonly costs = input<readonly CardSymbol[]>([]);
  readonly point = input(false);
  readonly joined = input(false);
  readonly after = input(false);

  protected readonly fill = computed(() => KEYWORD_FILLS[keywordGroup(this.keywordId())]);
  /** The space before a cost is real text, so it is copied too. */
  protected readonly text = computed(() => (this.costs().length ? `${this.label()} ` : this.label()));
}
