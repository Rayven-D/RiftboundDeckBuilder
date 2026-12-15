import { Component, computed, inject, input } from '@angular/core';
import type { PlaceMark } from '@shared/marks';
import { PriceData } from '../../core/prices/price-data';
import { PriceChip } from './price-chip';
import { TCGPLAYER_NOTICE, attributionLine, chipText, copyPrice, linkChipName } from './prices';

/**
 * SPEC-021 PRICE-060 / PRICE-061 (H-1513, Brief H-1511 §2): a single card's price link chip for a host's printing
 * heading block. Asks for the price document on first show (PRICE-112); renders nothing while prices are not shown
 * (PRICE-081, PRICE-100, PRICE-101) and the skeleton while the first read runs. `mark` is a Collection mark tile's kind
 * (PRICE-031); decks, the Wishlist, the scan and a friend's pages pass none (PRICE-033).
 */
@Component({
  selector: 'app-card-price',
  imports: [PriceChip],
  template: `
    @if (prices.shown()) {
      <app-price-chip kind="link" [text]="text()" [productId]="price().productId" [label]="name()" />
    } @else if (prices.pending()) {
      <app-price-chip text="" [loading]="true" />
    }
  `,
  host: { '[class.price-host]': 'prices.shown() || prices.pending()' },
  // Brief H-1511 §2: its own line under the printing label, 8 px above; nothing (no gap) when prices are not shown.
  styles: `
    :host {
      display: none;
    }
    :host(.price-host) {
      display: flex;
      margin: var(--space-2) 0 var(--space-3);
    }
  `,
})
export class CardPrice {
  protected readonly prices = inject(PriceData);
  /** The card's display name (PRICE-053). */
  readonly cardName = input.required<string>();
  /** The printing label as the host shows it ("OGN-012 Showcase"; a mark tile adds ", foil", COLL-137 (c)). */
  readonly printingLabel = input.required<string>();
  /** The printing priced (`u` copies: the default printing, PRICE-032). */
  readonly printingId = input.required<string | null>();
  readonly mark = input<PlaceMark | null>(null);

  constructor() {
    this.prices.want();
  }

  protected readonly price = computed(() => copyPrice(this.prices.doc(), this.printingId(), this.mark()));
  protected readonly text = computed(() => chipText(this.price()));
  protected readonly name = computed(() => linkChipName(this.cardName(), this.printingLabel(), this.price()));
}

/**
 * PRICE-090 (H-1513, Brief H-1511 §6): at the foot of a page that shows prices, "Prices from TCGplayer, updated <date>"
 * and TCGplayer's notice; nothing (no gap either, PRICE-101) when prices are not shown. `reserve` (the scan list) keeps
 * the two lines' room, unseen, so prices that arrive or go do not move the page around it (H-1541).
 */
@Component({
  selector: 'app-price-attribution',
  template: `
    @if (prices.shown() && prices.doc(); as doc) {
      <p class="line">{{ line(doc.buildAt) }}</p>
      <p class="line">{{ notice }}</p>
    } @else if (reserve()) {
      <p class="line line--unseen" aria-hidden="true">{{ line(today) }}</p>
      <p class="line line--unseen" aria-hidden="true">{{ notice }}</p>
    }
  `,
  host: { '[class.attribution-host]': 'prices.shown() || reserve()' },
  styles: `
    :host {
      display: none;
    }
    :host(.attribution-host) {
      display: block;
    }
    .line {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
      overflow-wrap: anywhere;
    }
    .line--unseen {
      visibility: hidden;
    }
  `,
})
export class PriceAttribution {
  protected readonly prices = inject(PriceData);
  readonly reserve = input(false);
  protected readonly today = new Date().toISOString();
  protected readonly notice = TCGPLAYER_NOTICE;
  protected readonly line = attributionLine;
}
