import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon';
import { productUrl } from './prices';

/**
 * SPEC-021 PRICE-050 to PRICE-055 (H-1513, Brief H-1511 §1): the one price chip. Outlined pill, 24 px, a leading `sell`
 * icon; three kinds: `link` (a single card, opens TCGplayer in a new tab, trailing `open_in_new`), `plain` (totals and
 * "No Price Info" with no link; not focusable) and `button` (Deck detail's cycling chip, trailing cycle icon).
 * `loading` draws the reserved-width skeleton. Not `app-meta-chip` (OWN-170: no prices there).
 */
@Component({
  selector: 'app-price-chip',
  imports: [Icon],
  template: `
    @if (loading()) {
      <span class="chip chip--skeleton" aria-hidden="true"></span>
    } @else if (kind() === 'link' && productId() !== null) {
      <a
        class="chip chip--action"
        [href]="href()"
        target="_blank"
        rel="noopener noreferrer"
        [attr.aria-label]="label()"
        [attr.title]="tooltip()"
        [attr.tabindex]="tabStop() ? null : -1"
        >@if (icon()) {<app-icon name="sell" class="lead" />}{{ text() }}<app-icon name="open_in_new" class="trail"
      /></a>
    } @else if (kind() === 'button') {
      <button type="button" class="chip chip--action" [attr.aria-label]="label()" [attr.title]="tooltip()" (click)="pressed.emit()">
        <app-icon name="sell" class="lead" /><span class="swap"
          ><span>{{ text() }}</span>@for (r of reserve(); track $index) {<span class="reserve" aria-hidden="true">{{ r }}</span>}</span
        ><app-icon name="refresh" class="trail" />
      </button>
    } @else {
      <span class="chip" [class.chip--muted]="muted()" [class.chip--quiet]="quiet()" [attr.title]="tooltip()"
        >@if (icon()) {<app-icon name="sell" class="lead" />}{{ text() }}</span
      >
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    .chip {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      box-sizing: border-box;
      /* A host may set the height and fill (the Collection tile's chip, Brief H-1733 §4). */
      height: var(--price-chip-height, 24px);
      padding: 0 var(--price-chip-pad, var(--space-2));
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-pill);
      background: var(--price-chip-bg, transparent);
      color: var(--color-text);
      font: inherit;
      font-size: var(--price-chip-size, var(--font-size-sm));
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      white-space: nowrap;
      text-decoration: none;
    }
    /* Brief H-1511 §3.1: every text the deck chip can show sits in one grid cell, so the chip is as wide as the
       widest and the row never shifts on a press. */
    .swap {
      display: inline-grid;
      text-align: start;
    }
    .swap > span {
      grid-area: 1 / 1;
    }
    .swap > .reserve {
      visibility: hidden;
    }
    .chip--muted {
      color: var(--color-text-muted);
    }
    /* Brief H-1511 §3.2: the rail's chips use the lighter border so a column of them does not shout. */
    .chip--quiet {
      border-color: var(--color-border);
    }
    .lead,
    .trail {
      /* A host may hide both (the scan list, and the scan strip on a narrow phone, SCAN-108 (f)). */
      display: var(--price-chip-icon, inline-flex);
      font-size: 14px;
      color: var(--color-text-muted);
    }
    .trail {
      font-size: var(--price-chip-trail-size, 14px);
    }
    .chip--action {
      pointer-events: auto; /* also in a host that takes no taps itself (the scan strip, SCAN-118 (c)) */
      cursor: pointer;
      transition:
        border-color var(--dur-fast) var(--ease-out),
        background-color var(--dur-fast) var(--ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .chip--action:hover {
        border-color: var(--color-text);
        background: var(--price-chip-hover-bg, var(--color-chip-bg));
      }
    }
    .chip--action:active {
      background: var(--price-chip-active-bg, color-mix(in srgb, var(--color-text) 16%, transparent));
    }
    .chip--action:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }
    /* PRICE-055: at least 44 x 44 px to touch, without changing the layout (the inset counts from inside the 1 px border). */
    @media (pointer: coarse) {
      .chip--action::before {
        content: '';
        position: absolute;
        inset: var(--price-chip-hit, -11px -5px);
        min-width: 44px;
      }
    }
    .chip--skeleton {
      width: 4.5rem;
      border-color: transparent;
      background: var(--color-skeleton, var(--color-chip-bg));
    }
    @media (forced-colors: active) {
      .chip {
        border: 1px solid CanvasText;
        color: CanvasText;
      }
      .chip--action:focus-visible {
        outline-color: Highlight;
      }
    }
  `,
})
export class PriceChip {
  readonly kind = input<'link' | 'plain' | 'button'>('plain');
  readonly text = input.required<string>();
  /** `link`: the TCGplayer product; null = no link (PRICE-040: a plain, muted "No Price Info"). */
  readonly productId = input<number | null>(null);
  /** The accessible name (link and button kinds, PRICE-053, PRICE-062 (d)). */
  readonly label = input<string | null>(null);
  /** PRICE-071: "2 copies with no price info" (never the only carrier). */
  readonly tooltip = input<string | null>(null);
  readonly loading = input(false);
  /** The leading `sell` icon (`link` and `plain` kinds). */
  readonly icon = input(true);
  /** `link`: false takes it out of the Tab order (a Collection tile that isn't the grid's current one, PRICE-131 (c)). */
  readonly tabStop = input(true);
  /** Brief H-1511 §3.2: the rail's lighter border. */
  readonly quiet = input(false);
  /** Brief H-1511 §3.1: the button's other texts; the chip reserves the widest so the row never shifts. */
  readonly reserve = input<readonly string[]>([]);
  readonly pressed = output<void>();
  protected readonly href = computed(() => {
    const id = this.productId();
    return id === null ? null : productUrl(id);
  });
  /** PRICE-040: "No Price Info" with no link is muted. */
  protected readonly muted = computed(() => this.kind() === 'link' && this.productId() === null);
}
