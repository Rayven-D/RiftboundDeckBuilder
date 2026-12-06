import { Component } from '@angular/core';
import { Icon } from '../icon';

/**
 * SPEC-018 FRND-041 / FRND-042 (H-833): the owner's "Hidden from friends" mark, a sibling of `app-lock-badge` (brief
 * H-830 §6.1): `visibility_off` + the label, outlined, muted, never dimming anything. Plain text read in order; hide
 * and lock are separate marks (FRND-044). Sizes follow the lock badge's custom properties.
 */
@Component({
  selector: 'app-hidden-badge',
  imports: [Icon],
  template: `<span class="badge"><app-icon name="visibility_off" /><span class="label">Hidden from friends</span></span>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      font-size: var(--lock-badge-font-size, var(--font-size-sm));
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-height: 24px;
      padding: 1px var(--space-2) 1px var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      color: var(--color-text-muted);
      font-weight: 600;
      white-space: nowrap;
    }
    app-icon {
      font-size: var(--lock-badge-icon-size, 16px);
    }
    @media (forced-colors: active) {
      .badge {
        border-color: CanvasText;
      }
    }
  `,
})
export class HiddenBadge {}
