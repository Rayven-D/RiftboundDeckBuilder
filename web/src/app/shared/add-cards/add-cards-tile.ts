import { Component, input, output } from '@angular/core';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon, type IconName } from '../icon';
import { MetaChip } from '../meta-chip';
import { StatusLabel } from '../status-label';

/** One line under a result's name (SEARCH-069 (b)): muted by default; `strong` stays in the text colour, weight 600. */
export interface AddCardsLine {
  readonly text: string;
  readonly kind?: 'muted' | 'strong' | 'banned';
  /** A class for the host's tests and hooks ("printing", "owned"); no styles hang on it. */
  readonly cls?: string;
  /** H-1212 (idea B B2): a meta chip after the text ("4 of 5 can be sent" [1 in locked decks]). */
  readonly chip?: string | null;
}

/**
 * The result tile of the shared Add cards element (SPEC-014 SEARCH-069; H-1191). RJ 2026-12-10: "i thought we would use
 * the same reusable elemtn for both and for decks too"; "the deck editor add cards will look the same. if you're
 * searching for any card to add it somewhere, that will look the same no matter where you're searching it from";
 * "tap to add overlay"; then "actually just keep the deck editor the same as it is now". Every host (Wishlist Add
 * cards, Collection Search for a card, the trade pickers) shows this one tile: the art in full colour (lazy, the card's shape), under it the name and the host's lines
 * 4 px apart, a limit or help text on the art's bottom edge (never in the flow, so a grid row keeps one height), the
 * shared ×N count at the middle right, and the one tap-to-add overlay: "Add 1" over the face, split into "Add 1" /
 * "Remove 1" from a count of 1 when the host can remove (hover / focus on a hover pointer; on touch revealed by a tap,
 * `revealed`, Note H-977, WISH-025). Only what the buttons do, the lines and the limits are the host's.
 */
@Component({
  selector: 'app-add-cards-tile',
  imports: [CardArt, CountBadge, Icon, MetaChip, StatusLabel],
  host: {
    class: 'add-cards-tile',
    '[class.add-cards-tile--revealed]': 'revealed()',
    '[class.add-cards-tile--split]': 'count() > 0 && removeLabel() !== null',
  },
  template: `
    <span class="face">
      <app-card-art [name]="name()" state="full" [fill]="1" [imageUrl]="imageUrl()" [landscape]="landscape()" decorative />
      <span class="overlay">
        <button
          type="button"
          class="half half--add"
          [attr.data-add]="addKey()"
          [attr.aria-label]="addLabel()"
          [attr.aria-disabled]="addDisabled() ? 'true' : null"
          [attr.aria-describedby]="addDescribedBy()"
          (click)="add.emit()"
        >
          <span class="label"><app-icon [name]="addDisabled() ? 'info' : 'add'" />Add 1</span>
        </button>
        @if (count() > 0 && removeLabel(); as removeText) {
          <button
            type="button"
            class="half half--remove"
            [attr.aria-label]="removeText"
            [attr.aria-disabled]="removeDisabled() ? 'true' : null"
            (click)="remove.emit($event)"
          >
            <span class="label"><app-icon name="remove" />Remove 1</span>
          </button>
        }
      </span>
      <span class="badge-slot">
        <app-count-badge [count]="count()" [from]="1" [middle]="true" />
      </span>
      @if (help(); as h) {
        <span class="help" [id]="helpId()">
          @if (helpIcon(); as icon) {
            <app-icon [name]="icon" />
          }
          {{ h }}
        </span>
      }
    </span>
    <span class="name">{{ name() }}</span>
    @for (l of lines(); track $index) {
      @if (l.kind === 'banned') {
        <app-status-label class="line" variant="banned" [text]="l.text" />
      } @else {
        <span [class]="'line ' + (l.cls ?? '')" [class.line--strong]="l.kind === 'strong'" [class.chip-row]="!!l.chip"
          >{{ l.text }}@if (l.chip) {<app-meta-chip [text]="l.chip" />}</span
        >
      }
    }
  `,
  styleUrl: './add-cards-tile.scss',
})
export class AddCardsTile {
  readonly name = input.required<string>();
  readonly imageUrl = input<string | null>(null);
  readonly landscape = input(false);
  /** The host's lines under the name (SEARCH-066 (d) "Lines under the art"). */
  readonly lines = input<readonly AddCardsLine[]>([]);

  /** The ×N count (SEARCH-069 (d)), middle right, from 1: on the wishlist, on the list, on the trade. */
  readonly count = input(0);

  /** SEARCH-069 (c): a limit or help text on the art's bottom edge; `helpId` is the target of `aria-describedby`. */
  readonly help = input<string | null>(null);
  readonly helpId = input<string | null>(null);
  readonly helpIcon = input<IconName | null>(null);

  /** The overlay's "Add 1" accessible name ("Add 1 Ion Arc to wishlist"). */
  readonly addLabel = input.required<string>();
  /** "Remove 1" accessible name; null = this host has no Remove 1 (the trade pickers). */
  readonly removeLabel = input<string | null>(null);
  readonly addDisabled = input(false);
  readonly removeDisabled = input(false);
  readonly addDescribedBy = input<string | null>(null);
  /** `data-add` on "Add 1", so a host can move focus there when the split closes (Note H-977 §3). */
  readonly addKey = input<string | null>(null);
  /** WISH-025 (touch): this result's overlay was revealed by a tap. */
  readonly revealed = input(false);
  readonly add = output<void>();
  readonly remove = output<Event>();
}
