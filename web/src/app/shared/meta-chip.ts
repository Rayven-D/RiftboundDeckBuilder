import { Component, input } from '@angular/core';
import { Icon, IconName } from './icon';

/**
 * SPEC-005 OWN-170 (b), (c) / Brief No Middle Dot §2 (H-1212): the meta chip. A small, non-interactive, neutral-tint
 * label for a count or a short qualifier after a label ("Missing" [32 copies], "Main Deck" [37 / 40]). It replaced the
 * `·` separator (RJ 2026-12-11, idea B). Muted 12 px text, weight 600, fully round, never on card art.
 *
 * Screen readers: a visually hidden ", " leads the text (input `lead`, default on), so "Missing" + chip is read
 * "Missing, 32 copies". Turn it off when the chip comes first or a spoken text already exists (then set
 * `aria-hidden` on the chip). Contrast of the muted text on the chip (Brief §2, measured 2026-12-11): at least 4.58
 * on bg, surface, raised and dialog in both themes. Forced colours: a CanvasText border.
 */
@Component({
  selector: 'app-meta-chip',
  imports: [Icon],
  template: `@if (lead()) {<span class="visually-hidden">, </span>}@if (icon(); as i) {<app-icon [name]="i" />}<span class="t">{{ text() }}</span>`,
  host: { class: 'meta-chip' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 1px var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-chip-bg);
      color: var(--color-text-muted);
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: 600;
      font-stretch: normal;
      letter-spacing: normal;
      text-transform: none;
      line-height: 1.4;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      vertical-align: baseline;
    }
    app-icon {
      font-size: 14px;
    }
    @media (forced-colors: active) {
      :host {
        border: 1px solid CanvasText;
      }
    }
  `,
})
export class MetaChip {
  readonly text = input.required<string>();
  readonly icon = input<IconName | null>(null);
  readonly lead = input(true);
}
