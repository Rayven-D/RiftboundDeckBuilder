import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon';
import { copiesText } from './collection-view';

/**
 * `×N` count badge (SPEC-007 COLL-016; Collection Components §3), the one copy-count badge of every host (Collection,
 * a friend's collection, Home, Deck detail, the deck editor's results; COLL-125). Renders nothing below `from` copies
 * (2, RJ decision 3; the editor shows it from 1, DECK-125). The visible `×N` is hidden from assistive technology;
 * outside a tile that already names the count, set `announce` to add a visually hidden "3 copies".
 *
 * COLL-125 (H-1200, RJ 2026-12-09: "slightly bigger", then "Move it to the bottom right"; numbers *default,
 * proposed*): at the bottom right of the art, its right edge 4 px in, 24 px tall (26 px at 40rem and below), 14 px bold tabular figures.
 * H-1843 (RJ 2026-12-25): a slanted green tag like the keywords on the cards. Its height is in rem, so it grows with large text; the variant
 * ribbon above it (`card-art.ts`) counts with the same height. It sits 4 px above the art's
 * bottom edge, or 4 px above a bottom overlay: the host sets `--count-badge-lift` to the overlay's top edge (px above
 * the art's bottom edge). Placed with `right` / `bottom`, never a transform, so the editor's count-up bump (scale,
 * `bump`) plays in place (COLL-125 (e)); at 1.15 it grows about 3 px a side, inside the 4 px inset.
 * `topLeft` (SPEC-020 SCAN-123, H-1569, the scan screen's card strip) puts it in the host's top left corner, 4 px in.
 * `middle` puts it at the middle right for Wishlist Add cards (SPEC-016 WISH-024, RJ 2026-12-09: "Put it on the middle
 * right"), vertically centred on the art at the same right inset, where it shows from 1 (`from` 1). Centred with
 * `top: 0; bottom: 0; margin: auto`, not a transform, so the bump still plays in place.
 * `plus` (SPEC-005 OWN-175 (d), H-1104) shows a + on slate instead of ×0, in the same tag and place.
 */
@Component({
  selector: 'app-count-badge',
  imports: [Icon],
  template: `
    @if (plus() && count() === 0) {
      <span class="badge slate" [class.bump]="bump()" aria-hidden="true"><app-icon name="add" /></span>
    } @else if (count() >= from()) {
      <span class="badge" [class.bump]="bump()" [class.middle]="middle()" [class.top-left]="topLeft()" aria-hidden="true">{{ text() }}@if (note()) {<small>{{ note() }}</small>}</span>
      @if (announce()) {
        <span class="visually-hidden">{{ spoken() }}</span>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    .badge {
      position: absolute;
      /* 4 px, not --space-1: the gaps stay the same with large text, as those of the chips below it. */
      right: 4px;
      bottom: calc(var(--count-badge-lift, 0px) + 4px);
      z-index: 1;
      --slant: 7px;
      display: flex;
      gap: 4px;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      height: 1.5rem;
      min-width: 36px;
      /* Short of room (large text on a small card), the sides get narrower; the figures stay centered. */
      max-width: calc(100% - 8px);
      padding: 0 11px;
      /* The white edge; the green is ::before, 1.5 px in. The same in both themes, as the keyword tags. */
      background: #ffffff;
      clip-path: polygon(var(--slant) 0, 100% 0, calc(100% - var(--slant)) 100%, 0 100%);
      print-color-adjust: exact;
      color: #ffffff;
      font-family: var(--font-display);
      font-size: var(--font-size-sm);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      white-space: nowrap;
    }
    .badge::before {
      content: '';
      position: absolute;
      inset: 1.5px;
      z-index: -1;
      background: #0b836b;
      clip-path: inherit;
    }
    .badge.slate::before {
      background: #1d2126;
    }
    .badge.slate app-icon {
      margin: 0 -1px;
      font-size: 16px;
    }
    small {
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: 600;
    }
    .badge.middle {
      top: 0;
      bottom: 0;
      margin-block: auto;
    }
    .badge.top-left {
      --slant: 6px;
      inset: 4px auto auto 4px;
      /* px, as the strip's picture, name and code: at every text size it stays clear of the variant chip below it. */
      height: 24px;
      padding: 0 8px;
      /* H-1844: the number alone grows with large text, as far as ×99 and ×999 stay clear of the card's name. */
      font-size: clamp(14px, 0.875rem, 17px);
    }
    @media (max-width: 40rem) {
      .badge {
        height: 1.625rem;
      }
      .badge.top-left {
        height: 26px;
      }
    }
    /* Brief H-706 B5 / SPEC-006 AC 68: the editor's count-up bump. */
    .badge.bump {
      animation: count-bump var(--dur-fast) var(--ease-out);
    }
    @keyframes count-bump {
      50% {
        transform: scale(1.15);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .badge.bump {
        animation: none;
      }
    }
    @media (forced-colors: active) {
      .badge {
        border: 1px solid CanvasText;
        background: Canvas;
        clip-path: none;
        color: CanvasText;
      }
      .badge::before {
        display: none;
      }
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class CountBadge {
  readonly count = input.required<number>();
  readonly announce = input(false);
  /** The smallest count that shows the badge: 2 (COLL-016, OWN-040), 1 in the deck editor's results (DECK-125). */
  readonly from = input(2);
  /** The editor's count-up bump (Brief H-706 B5): the host sets it again each time the count goes up. */
  readonly bump = input(false);
  /** Middle right instead of bottom right (SPEC-016 WISH-024, Wishlist Add cards only). */
  readonly middle = input(false);
  /** Top left instead of bottom right (SPEC-020 SCAN-123, the scan screen's card strip only). */
  readonly topLeft = input(false);
  /** A short word after the number in the same tag, smaller ("×3 Max", the new deck builder). */
  readonly note = input('');
  /** At 0, a slate + (pressing the card adds one) instead of nothing ("I own this deck", the set checklist). */
  readonly plus = input(false);
  protected readonly text = computed(() => `×${this.count().toLocaleString('en-US')}`);
  protected readonly spoken = computed(() => copiesText(this.count()));
}
