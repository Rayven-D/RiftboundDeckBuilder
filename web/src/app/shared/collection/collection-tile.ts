import { Component, computed, input, output } from '@angular/core';
import { StandInChip } from '../cards/stand-in-chip';
import { standInNameSuffix } from '../cards/stand-in-text';
import { CardArt } from '../deck/card-art';
import {
  CollectionTile as TileModel,
  CardSummary,
  landscapeFor,
  markNameSuffix,
  tileAccessibleName,
} from './collection-view';
import { CountBadge } from './count-badge';
import { LockBand } from './lock-band';
import { Icon } from '../icon';
import { type DeckBand, deckBandText } from './places-view';
import { PriceChip } from '../prices/price-chip';
import { type CopyPrice, NO_PRICE_INFO, chipText, linkChipName } from '../prices/prices';

/**
 * One Collection tile = one entry (brief §4; Collection Components §5): image only, always full
 * color, `×N` badge for this printing (bottom right, stacked above the band: COLL-125), card-level lock band. The host is the list item; the
 * button inside carries the accessible name and opens the card dialog. With a `price` (a price sort, PRICE-131) the
 * price chip lies over the bottom left of the art as the button's **sibling**: a link to TCGplayer is never inside a
 * button.
 */
@Component({
  selector: 'app-collection-tile',
  imports: [CardArt, CountBadge, LockBand, Icon, PriceChip, StandInChip],
  host: {
    role: 'listitem',
    '[attr.aria-setsize]': 'setSize()',
    '[attr.aria-posinset]': 'posInSet()',
  },
  template: `
    <div class="box lift">
    <button
      type="button"
      class="tile"
      [class.tile--stand-in]="tile().standIn"
      [class.tile--selected]="selecting() && selected()"
      [class.tile--disabled]="selecting() && disabled()"
      [attr.role]="selecting() ? 'checkbox' : null"
      [attr.aria-checked]="selecting() ? selected() : null"
      [attr.aria-disabled]="selecting() && disabled() ? 'true' : null"
      [attr.aria-describedby]="describedBy()"
      [attr.aria-label]="selecting() ? selectLabel() : label()"
      [attr.data-entry]="tile().entryId"
      [tabIndex]="focusable() ? 0 : -1"
      (click)="open.emit()"
      (keydown.space)="onSpace($event)"
      (keyup.space)="onSpaceUp($event)"
    >
      <div class="frame" [style.--count-badge-lift]="price() ? '24px' : null">
        <app-card-art
          [name]="tile().name"
          state="full"
          [fill]="1"
          [imageUrl]="tile().thumbnailUrl"
          [landscape]="landscape()"
          [eager]="eager()"
          [variant]="ribbon() ? tile().variantKind : null"
          [recordTypes]="ribbon() ? tile().variantRecordTypes : null"
          [mark]="ribbon() ? (tile().mark ?? null) : null"
          [badge]="tile().count >= 2"
          decorative
        />
        @if (tile().standInPicture) {
          <!-- COLL-145 / CARD-086 (c): top right of the art, in Select mode too. Not the dashed frame ("tile--stand-in"),
               which marks unassigned and missing-printing entries. -->
          <app-stand-in-chip />
        }
        @if (!bandShown()) {
          <!-- COLL-125: bottom right of the art; with a band it is projected into the band and stacks above it. -->
          <app-count-badge [count]="tile().count" />
        }
        @if (hiddenMark()) {
          <!-- H-833 FRND-043 (brief H-830 §6.4): every printing of a hidden card; the check takes this corner in Select
               mode (COLL-118 (b)), unless the tile can't be picked (FRND-079 (d)). Never dims the art (dimmed art means
               "missing"). -->
          <span class="hidden-dot" aria-hidden="true"><app-icon name="visibility_off" /></span>
        }
        @if (selecting() && !hiddenMark()) {
          <!-- COLL-118 (Brief H-707 §10): 24 px check on a scrim circle; the whole tile toggles. -->
          <span class="check" [class.check--on]="selected()" aria-hidden="true">
            @if (selected()) {
              <app-icon name="check" />
            }
          </span>
        }
        @if (band() !== undefined) {
          <!-- H-1402 COLL-115: showBand off on Collection (no band, the badge stays alone at the bottom right). -->
          <!-- COLL-115 / COPY-076: the deck band replaces the lock band (Master and In decks only); COLL-122: one line. -->
          @if (band(); as b) {
            @if (showBand()) {
            <app-lock-band [copies]="b.copies" [decks]="b.decks" [text]="bandText()" icon="playing_cards" [oneLine]="true"
              ><app-count-badge [count]="tile().count"
            /></app-lock-band>
            }
          }
        } @else {
          <app-lock-band [copies]="card()?.lockedCopies ?? 0" [decks]="deckNames()"
            ><app-count-badge [count]="tile().count"
          /></app-lock-band>
        }
      </div>
    </button>
    @if (price(); as p) {
      <!-- PRICE-131 (a), (e): a link (no product: plain, muted); in Select mode plain, and a press selects the tile. -->
      <app-price-chip
        class="tile-price"
        [class.tile-price--plain]="!linked()"
        [class.tile-price--none]="p.cents === null"
        [attr.aria-hidden]="linked() ? null : 'true'"
        [kind]="selecting() && p.productId !== null ? 'plain' : 'link'"
        [icon]="false"
        [text]="priceText()"
        [productId]="p.productId"
        [label]="priceName()"
        [tabStop]="focusable()"
      />
    }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    /* The box lifts and presses, so the chip travels with the tile (Brief H-1733 §4). */
    .box {
      position: relative;
      border-radius: var(--radius-md);
    }
    .box:has(> .tile:active) {
      transform: translateY(1px) scale(0.98);
    }
    /* Pressing the chip moves nothing: the tile stays raised. */
    @media (hover: hover) and (pointer: fine) {
      .box:has(> .tile-price:active):hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-lift);
      }
    }
    /* Brief H-1733 §4: 20 px, at the bottom left of the art, 4 px in, on the count badge's fill. */
    .tile-price {
      --price-chip-height: 20px;
      --price-chip-size: var(--font-size-xs);
      --price-chip-pad: 6px;
      --price-chip-bg: var(--color-surface-raised);
      --price-chip-hover-bg: color-mix(in srgb, var(--color-text) 8%, var(--color-surface-raised));
      --price-chip-active-bg: color-mix(in srgb, var(--color-text) 16%, var(--color-surface-raised));
      --price-chip-trail-size: 12px;
      /* 44 px up from the art's bottom edge, from its left edge to 4 px past the chip. */
      --price-chip-hit: -21px -5px -5px;
      position: absolute;
      bottom: 4px;
      left: 4px;
      z-index: 3;
      max-width: calc(100% - 2 * var(--space-1));
    }
    /* A plain chip takes no presses: a press on it is a press on the tile. */
    .tile-price--plain {
      pointer-events: none;
    }
    @media (max-width: 40rem) {
      .tile-price {
        --price-chip-size: 0.6875rem;
        --price-chip-pad: 5px;
        --price-chip-trail-size: 10px;
      }
      /* "No Price Info" fits the narrowest tile without its icon. */
      .tile-price--none {
        --price-chip-icon: none;
      }
    }
    .tile {
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      box-shadow: var(--shadow-rest);
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    /* H-1898: raised 2 px, the tile keeps the rows it left; on the button, so a press there opens the card. */
    @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
      .box:hover:not(:active) > .tile::after {
        content: '';
        position: absolute;
        inset: 100% 0 -2px;
      }
    }
    .tile--stand-in:focus-visible {
      outline-offset: 4px;
    }
    .frame {
      position: relative;
      border-radius: var(--radius-md);
    }
    .tile--selected .frame {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
    }
    .tile--disabled {
      cursor: not-allowed;
    }
    .tile--disabled app-card-art {
      opacity: 0.45;
    }
    .check {
      position: absolute;
      top: 6px;
      left: 6px;
      z-index: 2;
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border: 2px solid #fff;
      border-radius: 50%;
      background: var(--lock-scrim);
      color: #fff;
      font-size: 18px;
    }
    .hidden-dot {
      position: absolute;
      top: 6px;
      left: 6px;
      z-index: 2;
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--lock-scrim);
      color: #fff;
      font-size: 16px;
    }
    .check--on {
      border-color: var(--color-accent);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
    }
    .tile--stand-in .frame {
      outline: 1px dashed var(--color-border-strong);
      outline-offset: 2px;
    }
  `,
})
export class CollectionTile {
  readonly tile = input.required<TileModel>();
  readonly card = input<CardSummary | undefined>();
  readonly setSize = input<number | null>(null);
  readonly posInSet = input<number | null>(null);
  /** Roving tabindex: true for the grid's one Tab stop. */
  readonly focusable = input(true);
  /** First row: load the image eagerly (LCP, NG0913). */
  readonly eager = input(false);
  readonly open = output<void>();
  /** H-723: the deck band of this printing (null = none here); undefined = the older lock band (styleguide). */
  readonly band = input<DeckBand | null | undefined>(undefined);
  /** H-1402 COLL-115: draw the deck band; off on Collection (the accessible name keeps ", n in <deck>"), on in a friend's collection and the Home sample. */
  readonly showBand = input(true);
  /** H-1401 COLL-135: draw the AA / ON variant ribbon; on in Collection only (COLL-135 (d)). */
  readonly ribbon = input(false);
  /** COLL-118 Select mode: the tile toggles instead of opening, and shows its check. */
  readonly selecting = input(false);
  readonly selected = input(false);
  /** Select mode only (H-1892 FRND-079 (d), FRND-080 (d)): `aria-disabled` and dimmed; a press still emits `open`, the host does nothing. */
  readonly disabled = input(false);
  /** Id of the text that says why (`aria-describedby`). */
  readonly describedBy = input<string | null>(null);
  /** H-833 SPEC-018 FRND-043: the card (every printing) is hidden from friends. */
  readonly hiddenFromFriends = input(false);
  /** SPEC-021 PRICE-130 / PRICE-131 (H-1733): the tile's one-copy price while a price sort is on; null = no chip. */
  readonly price = input<CopyPrice | null>(null);

  protected readonly hiddenMark = computed(() => this.hiddenFromFriends() && (!this.selecting() || this.disabled()));
  /** The chip is a link: the tile has a TCGplayer product and Select mode is off. */
  protected readonly linked = computed(() => !this.selecting() && this.price()?.productId != null);
  protected readonly priceText = computed(() => {
    const p = this.price();
    return p ? chipText(p) : NO_PRICE_INFO;
  });
  /** PRICE-053: the same name as this tile's dialog chip. */
  protected readonly priceName = computed(() => {
    const p = this.price();
    const t = this.tile();
    return p ? linkChipName(t.name, t.printingLabel + markNameSuffix(t.mark), p) : null;
  });
  /** COLL-141 (e): where the chip is not a link, the tile's own name says the price (the chip is hidden). */
  private readonly priceSuffix = computed(() => {
    const p = this.price();
    if (!p || this.linked()) return '';
    return p.cents === null ? ', no price info' : `, price ${chipText(p)}`;
  });

  protected readonly label = computed(
    () =>
      tileAccessibleName(this.tile(), this.card(), this.band()) +
      (this.hiddenFromFriends() ? ', hidden from friends' : '') +
      this.priceSuffix(),
  );
  /** COLL-118 (b): in Select mode the tile is the check box "Select Ion Arc, OGN-012". */
  /**
   * COLL-118 (b) / SPEC-007 AC 54 (H-870): in Select mode Space toggles the focused tile on key down, like a check box;
   * the button's own Space click (on key up) is cancelled so it never toggles twice. Outside Select mode the button
   * behaves as before.
   */
  protected onSpace(e: Event): void {
    if (!this.selecting()) return;
    e.preventDefault();
    if (!(e as KeyboardEvent).repeat) this.open.emit();
  }
  /**
   * H-872: cancels the button's own Space click only in Select mode. Returns nothing: a listener that returns `false`
   * makes Angular cancel the event, which stopped Space opening the card dialog outside Select mode.
   */
  protected onSpaceUp(e: Event): void {
    if (this.selecting()) e.preventDefault();
  }
  protected readonly selectLabel = computed(
    () => `Select ${this.tile().name}, ${this.tile().printingLabel}${markNameSuffix(this.tile().mark)}${standInNameSuffix(this.tile().standInPicture)}${this.disabled() && this.hiddenFromFriends() ? ', hidden from friends' : ''}${this.priceSuffix()}`,
  );
  protected readonly bandText = computed(() => {
    const b = this.band();
    return b ? deckBandText(b) : null;
  });
  /** The band the tile shows (LockBand renders nothing at 0 copies); COLL-125 (b): the badge then stacks above it. */
  protected readonly bandShown = computed(() => {
    const b = this.band();
    if (b !== undefined && !this.showBand()) return false;
    return b === undefined ? (this.card()?.lockedCopies ?? 0) > 0 : !!b && b.copies > 0;
  });
  protected readonly landscape = computed(() => landscapeFor(this.card()?.card.category));
  protected readonly deckNames = computed(() => this.card()?.locked.map((u) => u.deckName) ?? []);
}
