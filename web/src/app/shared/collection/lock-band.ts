import { Component, computed, input } from '@angular/core';
import { Icon, IconName } from '../icon';
import { lockBandText } from './collection-view';

/**
 * Card-level lock band over the bottom of the art (brief §4; Collection Components §4): copies of
 * the CARD (all printings) held by locked decks, the same on every printing tile of the card.
 * Hidden from assistive technology: the tile's accessible name carries the full text.
 * COLL-125 (b): content projected into the band (the tile's `app-count-badge`) is placed relative to it, so the badge
 * stacks 4 px above the band's top edge at any band height.
 */
@Component({
  selector: 'app-lock-band',
  imports: [Icon],
  template: `
    @if (copies() > 0) {
      <div class="band" [class.band--one-line]="oneLine()" aria-hidden="true">
        <app-icon [name]="icon()" />
        <span class="text">{{ shown() }}</span>
        <!-- COLL-125 (b): the tile's ×N badge, stacked 4 px above the band whatever its height (one or two lines). -->
        <ng-content />
      </div>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    .band {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 1;
      display: flex;
      align-items: flex-start;
      gap: var(--space-1);
      padding: var(--space-1) var(--space-2);
      border-radius: 0 0 var(--radius-md) var(--radius-md);
      background: var(--lock-scrim);
      color: #fff;
      font-size: var(--font-size-xs);
      font-weight: 600;
      line-height: 1.3;
      text-align: left;
      /* COLL-125 (b): a badge projected into the band sits 4 px above its top edge (100% = the band's height). */
      --count-badge-lift: 100%;
    }
    app-icon {
      margin-top: 1px;
      font-size: 14px;
    }
    /* Phones (~138px tiles at 320): tighter padding and icon so line 1 keeps the count and
       line 2 the start of the deck name (H-095 fix 5). */
    @media (max-width: 39.99rem) {
      .band {
        gap: 2px;
        padding: var(--space-1);
      }
      app-icon {
        font-size: 12px;
      }
    }
    .text {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow-wrap: anywhere;
    }
    /* SPEC-007 COLL-122 (R-21; Brief H-786 §3.4): the deck band is one line, cut with an ellipsis, never wrapped; the
       14 px deck icon never shrinks. 20 px tall at 12 px text, and it grows with the text (H-1842). */
    .band--one-line {
      align-items: center;
      padding-block: 2px;
      line-height: calc(4 / 3);
    }
    .band--one-line app-icon {
      flex: none;
      margin-top: 0;
      font-size: 14px;
    }
    .band--one-line .text {
      display: block;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow-wrap: normal;
    }
    @media (forced-colors: active) {
      .band {
        border-top: 1px solid CanvasText;
        background: Canvas;
        color: CanvasText;
      }
    }
  `,
})
export class LockBand {
  /** Σ hold over the card's locked uses. */
  readonly copies = input.required<number>();
  /** Locked deck names holding ≥ 1 copy, lock order. */
  readonly decks = input.required<readonly string[]>();
  /** H-723 (COLL-115): the deck band reuses this band with its own text and the deck icon. */
  readonly text = input<string | null>(null);
  readonly icon = input<IconName>('lock');
  /** COLL-122: one line with an ellipsis (the deck band) instead of up to two lines (the older lock band). */
  readonly oneLine = input(false);
  protected readonly shown = computed(() => this.text() ?? lockBandText(this.copies(), this.decks()));
}
