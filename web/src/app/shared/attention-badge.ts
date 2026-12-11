import { Component, computed, input } from '@angular/core';
import { badgeText } from '@shared/friends';

/**
 * SPEC-018 FRND-003 / Brief H-830 §2.3 (H-832): the attention badge. A red pill (danger fill, its contrast text) with
 * `1` to `9`, then `9+`; nothing at all at 0 (no empty dot). A 2 px ring in the colour behind it (`--badge-ring`,
 * the sidebar colour by default) keeps it apart from the teal avatar. `aria-hidden`: its meaning goes in the owner's
 * accessible name (FRND-003 (c)). Appears with a 120 ms fade (none under reduced motion: the global block).
 */
@Component({
  selector: 'app-attention-badge',
  template: `
    @if (text(); as t) {
      <span class="attention-badge" aria-hidden="true">{{ t }}</span>
    }
  `,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host { display: contents; }
    .attention-badge {
      display: inline-grid;
      place-items: center;
      box-sizing: border-box;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: var(--color-danger);
      color: var(--color-danger-contrast);
      box-shadow: 0 0 0 2px var(--badge-ring, var(--color-sidebar));
      font-size: var(--font-size-xs);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 18px;
      white-space: nowrap;
      animation: fade-in var(--dur-fast) var(--ease-out);
    }
    @media (forced-colors: active) {
      .attention-badge {
        border: 1px solid CanvasText;
        background: Canvas;
        color: CanvasText;
        forced-color-adjust: none;
      }
    }
  `,
})
export class AttentionBadge {
  readonly count = input(0);
  protected readonly text = computed(() => badgeText(this.count()));
}
