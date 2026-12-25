import { Component } from '@angular/core';
import { STAND_IN_CHIP_TEXT } from './stand-in-text';

/**
 * `app-stand-in-chip` (SPEC-001 CARD-086 (c), H-1810): the "Stand-in" chip at the top right of a stand-in's picture on
 * the Collection and Wishlist tiles, your own and a friend's. The host tile places it inside its positioned art frame,
 * so it moves with the art and takes no room. It is a part of its own, not a kind of the variant ribbon in `app-card-art`,
 * because decks use that art and never show this chip. Decorative: the tile's name says ", stand-in picture". A press on it
 * is a press on the tile.
 */
@Component({
  selector: 'app-stand-in-chip',
  template: `{{ text }}`,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      position: absolute;
      top: var(--space-1);
      right: var(--space-1);
      z-index: 2;
      display: flex;
      align-items: center;
      height: 20px;
      padding: 0 5px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
      color: var(--color-text);
      font-size: var(--font-size-xs);
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      pointer-events: none;
    }
    /* Narrower than any phone the specs name (360): three tiles across leave too little room beside the Select check. */
    @media (max-width: 22rem) {
      :host {
        padding: 0 3px;
        font-size: 0.625rem;
      }
    }
    @media (forced-colors: active) {
      :host {
        border-color: CanvasText;
        background: Canvas;
        color: CanvasText;
      }
    }
  `,
})
export class StandInChip {
  protected readonly text = STAND_IN_CHIP_TEXT;
}
