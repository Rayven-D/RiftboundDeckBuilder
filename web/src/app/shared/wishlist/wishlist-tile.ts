import { Component, ElementRef, computed, inject, input, output } from '@angular/core';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { StandInChip } from '../cards/stand-in-chip';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { entryName, tileAccessibleName, tilePrintingLine } from './wishlist-page-view';

/** WISH-060: the lead-in that narrow tiles hide so the deck name shows (H-1052). */
const CHIP_LEAD = 'Needed for ';

/**
 * `app-needed-for-chip` (WISH-060; Brief H-708 §3.3): text plus a deck icon, outlined, not interactive. The full deck
 * name is in the tooltip (the tile's accessible name carries it for screen readers, and the details' Needed for rows
 * show it in full on every size). H-1052: on a tile narrower than 12rem (6 columns at 1440, phones) the lead-in
 * "Needed for" is hidden, so the icon and the deck name show. Wishlist finding 2 (H-1423): there the name wraps to a
 * second line (cut with an ellipsis only past two lines), so a 14-character name like "Generated Open" is never cut on
 * the 112 px tiles at 1440.
 */
@Component({
  selector: 'app-needed-for-chip',
  imports: [Icon],
  template: `<span class="chip"><app-icon name="playing_cards" /><span class="text"
    >@if (lead()) {<span class="lead">{{ lead() }}</span>}<span class="rest">{{ rest() }}</span></span
  ></span>`,
  host: { '[attr.title]': 'title()', 'aria-hidden': 'true' },
  styles: `
    :host {
      display: flex;
      width: 100%;
      min-width: 0;
      container-type: inline-size;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-width: 0;
      max-width: 100%;
      min-height: 24px;
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      color: var(--color-text);
      font-size: var(--font-size-xs);
      font-weight: 500;
      line-height: 1.2;
    }
    app-icon {
      flex: none;
      font-size: 14px;
    }
    .text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @container (max-width: 12rem) {
      .lead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .chip {
        padding-block: 2px;
      }
      .text {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: break-word;
      }
    }
    /* H-1842: narrower than any tile at normal text: large text needs the whole width for the name. */
    @container (max-width: 6.5rem) {
      .chip {
        padding-inline: 2px;
      }
      app-icon {
        display: none;
      }
    }
    @media (forced-colors: active) {
      .chip {
        border-color: CanvasText;
      }
    }
  `,
})
export class NeededForChip {
  readonly text = input.required<string>();
  /** The full text, deck name untruncated (WISH-060 tooltip). */
  readonly title = input<string | null>(null);
  protected readonly lead = computed(() => (this.text().startsWith(CHIP_LEAD) ? CHIP_LEAD : ''));
  protected readonly rest = computed(() => this.text().slice(this.lead().length));
}

/**
 * `app-wishlist-tile` (WISH-005; Brief H-708 §3.2): full-colour art (never the ownership fill), the wanted
 * count as the `×N` tag on it (from 2, H-1843), the name, a specific entry's printing and the "Needed for" chip. The whole tile is one button.
 */
@Component({
  selector: 'app-wishlist-tile',
  imports: [CardArt, CountBadge, NeededForChip, StandInChip],
  template: `
    @let v = view();
    <button
      type="button"
      class="tile"
      [attr.aria-label]="label()"
      [attr.aria-current]="selected() ? 'true' : null"
      [class.selected]="selected()"
      [attr.tabindex]="tabStop() ? 0 : -1"
      (click)="pressed.emit({ keyboard: $event.detail === 0 })"
    >
      <span class="art">
        @if (v.cardName === null) {
          <!-- FRND-C5 (H-1423): the placeholder name shows once, under the art; the box keeps only the card key. -->
          <span class="gone"><span class="key">{{ v.entry.cardKey }}</span></span>
        } @else {
          <app-card-art [name]="name()" state="full" [fill]="1" [imageUrl]="v.imageUrl" [variant]="v.variantKind" [recordTypes]="v.variantRecordTypes" [badge]="v.entry.want >= 2" decorative />
          @if (v.standInPicture) {
            <!-- WISH-086 / CARD-086 (c): inside the art, so it moves with it on hover. -->
            <app-stand-in-chip />
          }
        }
        <app-count-badge [count]="v.entry.want" />
      </span>
      <span class="name">{{ name() }}</span>
      @if (printing(); as p) {
        <span class="printing">{{ p }}</span>
      }
      @if (v.chipText; as chip) {
        <app-needed-for-chip [text]="chip" [title]="chip" />
      }
    </button>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-1);
      width: 100%;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .art {
      position: relative;
      display: block;
      width: 100%;
      border-radius: var(--radius-md);
      transition: transform var(--dur-fast) var(--ease-out);
    }
    .tile.selected .art {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
    }
    .tile:focus-visible {
      outline: none;
    }
    .tile:focus-visible .art {
      box-shadow: 0 0 0 6px var(--color-focus);
    }
    @media (hover: hover) and (pointer: fine) {
      .tile:hover .art {
        transform: translateY(-2px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .art {
        transition: none;
      }
      .tile:hover .art {
        transform: none;
      }
    }
    @media (forced-colors: active) {
      .tile.selected .art {
        outline-color: Highlight;
      }
    }
    .gone {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      aspect-ratio: 63 / 88;
      padding: var(--space-2);
      border-radius: var(--radius-md);
      background: var(--color-art-placeholder);
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
      text-align: center;
      overflow-wrap: anywhere;
    }
    .key {
      font-family: var(--font-mono, monospace);
    }
    .name {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      font-size: var(--font-size-sm);
      font-weight: 600;
      line-height: 1.3;
    }
    .printing {
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class WishlistTile {
  readonly view = input.required<WishlistEntryView>();
  /** Desktop only: the sidebar shows this entry (ring and `aria-current`, WISH-032 (c)). */
  readonly selected = input(false);
  /** Roving tab stop: only one tile in the grid is in the tab order. */
  readonly tabStop = input(true);
  /** `keyboard`: Enter or Space (a click event with no pointer detail), WISH-032 (c). */
  readonly pressed = output<{ keyboard: boolean }>();
  readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly name = computed(() => entryName(this.view()));
  protected readonly printing = computed(() => tilePrintingLine(this.view()));
  protected readonly label = computed(() => tileAccessibleName(this.view()));

  focus(): void {
    this.host.querySelector<HTMLElement>('.tile')?.focus();
  }
}
