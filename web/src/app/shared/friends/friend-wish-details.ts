import { Component, computed, inject, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { catalogId } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks/types';
import { CardFactsSection } from '../card-facts/card-facts-section';
import { STAND_IN_PICTURE_TEXT } from '../cards/stand-in-text';
import { landscapeFor } from '../collection/collection-view';
import { KEYWORD_INDEX, KeywordList, keywordRowsFor } from '../collection/keyword-list';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { CardPrice } from '../prices/card-price';
import { FRIEND_TEXT, TRADE_NEW_PATH } from './friend-view';

/** One card as `app-friend-wish-details` shows it: a friend's wishlist entry, or a line of a trade. */
export interface FriendCardRow {
  /** The row's own id on its page. */
  readonly id: string;
  readonly cardKey: string;
  readonly name: string;
  readonly imageUrl: string | null;
  readonly standInPicture: boolean;
  /** "Wants 2", or "× 2" on a trade. */
  readonly amount: string;
  /** The printing as shown: its label, or "Any printing". */
  readonly printing: string;
  /** The label and id of the printing priced (an Any entry: its default printing). */
  readonly printingLabel: string;
  readonly printingId: string | null;
  /** What the viewer has of it; null on a trade, which shows no ownership (TRADE-021 (b)). */
  readonly mine: FriendCardMine | null;
}

export interface FriendCardMine {
  /** "2 Owned by you", or "You don't own any yet". */
  readonly text: string;
  /** Every copy is in a locked deck. */
  readonly allLocked: boolean;
  /** The query and name of the Trade link; null without a sendable copy. */
  readonly offer: { readonly query: Record<string, string>; readonly label: string } | null;
}

/**
 * The read-only details of one card (H-1891; SPEC-018 FRND-071 (c), (g), (h); SPEC-019 TRADE-021 (b)): art, amount,
 * printing, price chip, what you own with Trade, Card facts and Keywords. The container shows the name. One content for
 * the dialog, the phone sheet and the side panel: beside the art where there is room, else under it.
 */
@Component({
  selector: 'app-friend-wish-details',
  imports: [CardArt, CardFactsSection, CardPrice, Icon, KeywordList, MatButton, RouterLink],
  template: `
    @let r = row();
    <div class="wish-details">
      <!-- OWN-171: the details art is always full colour. -->
      <div class="wish-art">
        <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="landscape()" decorative />
        @if (r.standInPicture) {
          <!-- FRND-072 / CARD-086 (b): worked out here from the printing id; the friend view has no field for it. -->
          <p class="muted stand-in-note">{{ standInPictureText }}</p>
        }
      </div>
      <div class="wish-info">
        <div class="section">
          <p class="strong">{{ r.amount }}</p>
          <p class="muted">{{ r.printing }}</p>
          <!-- FRND-071 (g) / PRICE-060: that printing's link chip, no marks. -->
          <app-card-price [cardName]="r.name" [printingLabel]="r.printingLabel" [printingId]="priceId()" />
          @if (r.mine; as mine) {
            <p>{{ mine.text }}</p>
            @if (mine.allLocked) {
              <p class="muted"><app-icon name="lock" class="inline-icon" />{{ text.allInLockedDecks }}</p>
            }
            @if (mine.offer; as offer) {
              <a matButton="filled" class="trade" [routerLink]="tradeNew" [queryParams]="offer.query" [attr.aria-label]="offer.label" (click)="navigated.emit()"
                ><app-icon matButtonIcon name="swap_horiz" />{{ text.trade }}</a
              >
            }
          }
        </div>
        @if (card(); as c) {
          <!-- FRND-071 (c) / OWN-014a: the one Card facts block every card dialog shows. -->
          <app-card-facts class="section" [card]="c" />
          @if (keywordRows().length > 0) {
            <section class="section">
              <h3>Keywords</h3>
              <app-keyword-list [rows]="keywordRows()" [asOf]="keywordIndex().asOf" [domains]="c.domains" />
            </section>
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .wish-details {
      display: grid;
      grid-template-columns: 12rem minmax(0, 1fr);
      gap: var(--space-5);
      align-items: start;
    }
    .wish-art {
      width: 100%;
    }
    p {
      margin: 0 0 var(--space-2);
    }
    .stand-in-note {
      margin: var(--space-2) 0 0;
      font-size: var(--font-size-sm);
    }
    .strong {
      font-weight: 600;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .inline-icon {
      margin-inline-end: var(--space-1);
      font-size: 16px;
      vertical-align: -3px;
    }
    .trade {
      margin-top: var(--space-2);
    }
    .wish-info > .section + .section {
      margin-top: var(--space-4);
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border);
    }
    h3 {
      margin: 0 0 var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    /* The side panel and the phone sheet: one column. */
    @container (max-width: 30rem) {
      .wish-details {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-4);
      }
      .wish-art {
        justify-self: center;
        width: min(65cqi, 15rem);
      }
    }
    @media (pointer: coarse) {
      .trade {
        --mat-button-filled-container-height: 44px;
      }
    }
  `,
})
export class FriendWishDetails {
  readonly row = input.required<FriendCardRow>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  /** The Trade link was followed. */
  readonly navigated = output<void>();

  protected readonly text = FRIEND_TEXT;
  protected readonly tradeNew = TRADE_NEW_PATH;
  protected readonly standInPictureText = STAND_IN_PICTURE_TEXT;
  protected readonly card = computed(() => this.catalog()?.cards[this.row().cardKey] ?? null);
  protected readonly landscape = computed(() => landscapeFor(this.card()?.category));
  /** SPEC-001 CARD-087 (d): the id the printing's price is under. */
  protected readonly priceId = computed(() => {
    const { cardKey, printingId } = this.row();
    const catalog = this.catalog();
    return printingId && catalog ? catalogId(catalog, cardKey, printingId) : printingId;
  });
  protected readonly keywordIndex = inject(KEYWORD_INDEX);
  protected readonly keywordRows = keywordRowsFor(this.keywordIndex, () => this.card());
}
