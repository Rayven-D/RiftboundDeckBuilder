import { Component, computed, inject, input } from '@angular/core';
import type { PlaceMark } from '@shared/marks';
import { PriceData } from '../../core/prices/price-data';
import { PriceChip } from './price-chip';
import { TCGPLAYER_NOTICE, attributionLine, chipText, copyPrice, linkChipName } from './prices';

/**
 * SPEC-021 PRICE-060 / PRICE-061 (H-1513, Brief H-1511 §2): a single card's price chip: a link to TCGplayer in every card
 * details view (the host's printing heading block), plain text in the scan strip and list (`link` false). Asks for the
 * price document on first show (PRICE-112); renders nothing while prices are not shown (PRICE-081, PRICE-100, PRICE-101)
 * and the skeleton while the first read runs. `mark` is the kind of a Collection mark tile or a marked scan row
 * (PRICE-031, SCAN-164); decks, the Wishlist and a friend's pages pass none (PRICE-033).
 */
@Component({
  selector: 'app-card-price',
  imports: [PriceChip],
  template: `
    @if (prices.shown()) {
      <app-price-chip [kind]="link() ? 'link' : 'plain'" [text]="text()" [productId]="price().productId" [label]="name()" [muted]="price().cents === null" />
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
  /** False: only the text, no link and no name of its own (the scan screen, SCAN-108). */
  readonly link = input(true);

  constructor() {
    this.prices.want();
  }

  protected readonly price = computed(() => copyPrice(this.prices.doc(), this.printingId(), this.mark()));
  protected readonly text = computed(() => chipText(this.price()));
  protected readonly name = computed(() => linkChipName(this.cardName(), this.printingLabel(), this.price()));
}

/**
 * PRICE-090 (H-1513, Brief H-1511 §6): at the foot of a page that shows prices, "Prices from TCGplayer, updated <date>"
 * and TCGplayer's notice; nothing (no gap either, PRICE-101) when prices are not shown.
 */
@Component({
  selector: 'app-price-attribution',
  template: `
    @if (prices.shown() && prices.doc(); as doc) {
      <p class="line">{{ line(doc.buildAt) }}</p>
      <p class="line">{{ notice }}</p>
    }
  `,
  host: { '[class.attribution-host]': 'prices.shown()' },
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
  `,
})
export class PriceAttribution {
  protected readonly prices = inject(PriceData);
  protected readonly notice = TCGPLAYER_NOTICE;
  protected readonly line = attributionLine;
}
