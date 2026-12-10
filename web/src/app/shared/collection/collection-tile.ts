import { Component, computed, input, output } from '@angular/core';
import { CardArt } from '../deck/card-art';
import {
  CollectionTile as TileModel,
  CardSummary,
  landscapeFor,
  tileAccessibleName,
} from './collection-view';
import { CountBadge } from './count-badge';
import { LockBand } from './lock-band';
import { Icon } from '../icon';
import { type DeckBand, deckBandText } from './places-view';

/**
 * One Collection tile = one entry (brief §4; Collection Components §5): image only, always full
 * color, `×N` badge for this printing (bottom right, stacked above the band: COLL-125), card-level lock band. The host is the list item; the
 * button inside carries the accessible name and opens the card dialog.
 */
@Component({
  selector: 'app-collection-tile',
  imports: [CardArt, CountBadge, LockBand, Icon],
  host: {
    role: 'listitem',
    '[attr.aria-setsize]': 'setSize()',
    '[attr.aria-posinset]': 'posInSet()',
  },
  template: `
    <button
      type="button"
      class="tile lift"
      [class.tile--stand-in]="tile().standIn"
      [class.tile--selected]="selecting() && selected()"
      [attr.role]="selecting() ? 'checkbox' : null"
      [attr.aria-checked]="selecting() ? selected() : null"
      [attr.aria-label]="selecting() ? selectLabel() : label()"
      [attr.data-entry]="tile().entryId"
      [tabIndex]="focusable() ? 0 : -1"
      (click)="open.emit()"
      (keydown.space)="onSpace($event)"
      (keyup.space)="onSpaceUp($event)"
    >
      <div class="frame" [class.frame--shift-check]="selecting()" [class.frame--shift-dot]="hiddenFromFriends() && !selecting()">
        <app-card-art
          [name]="tile().name"
          state="full"
          [fill]="1"
          [imageUrl]="tile().thumbnailUrl"
          [landscape]="landscape()"
          [eager]="eager()"
          [variant]="ribbon() ? tile().variantKind : null"
          decorative
        />
        @if (!bandShown()) {
          <!-- COLL-125: bottom right of the art; with a band it is projected into the band and stacks above it. -->
          <app-count-badge [count]="tile().count" />
        }
        @if (hiddenFromFriends() && !selecting()) {
          <!-- H-833 FRND-043 (brief H-830 §6.4): every printing of a hidden card; the check takes this corner in Select
               mode (COLL-118 (b)). Never dims the art (dimmed art means "missing"). -->
          <span class="hidden-dot" aria-hidden="true"><app-icon name="visibility_off" /></span>
        }
        @if (selecting()) {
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
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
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
    .tile:active {
      transform: translateY(1px) scale(0.98);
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
    /* COLL-131 (f): the variant ribbon sits 4 px below a top-left overlay (check 6 + 28; hidden dot 6 + 24). */
    .frame--shift-check {
      --ribbon-shift: 34px;
    }
    .frame--shift-dot {
      --ribbon-shift: 30px;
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
  /** H-1401 COLL-131: draw the AA / ON variant ribbon; on in Collection only (COLL-131 (d)). */
  readonly ribbon = input(false);
  /** COLL-118 Select mode: the tile toggles instead of opening, and shows its check. */
  readonly selecting = input(false);
  readonly selected = input(false);
  /** H-833 SPEC-018 FRND-043: the card (every printing) is hidden from friends. */
  readonly hiddenFromFriends = input(false);

  protected readonly label = computed(
    () => tileAccessibleName(this.tile(), this.card(), this.band()) + (this.hiddenFromFriends() ? ', hidden from friends' : ''),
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
  protected readonly selectLabel = computed(() => `Select ${this.tile().name}, ${this.tile().printingLabel}`);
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
