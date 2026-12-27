import { Component, input } from '@angular/core';
import { CardArt } from './card-art';

/**
 * H-1883 (Brief H-1883 §1.7): a small card picture on a friend or trade tile. Always full color and decorative (the
 * names are in the tile's text); without an image it is a plain box, never the name. The host sets the width with
 * `--thumb-w`; the height follows the card's shape.
 */
@Component({
  selector: 'app-card-thumb',
  imports: [CardArt],
  host: { '[class.quarter]': 'turned()' },
  template: `<app-card-art [name]="name()" [imageUrl]="imageUrl()" [landscape]="turned() ? false : landscape()" state="full" [fill]="1" decorative />`,
  styles: `
    :host {
      display: block;
      flex: none;
      width: var(--thumb-w);
      aspect-ratio: var(--card-aspect-ratio);
      overflow: hidden;
      border-radius: var(--radius-sm);
      /* So dark art separates from the tile and from the next card. */
      outline: 1px solid var(--color-border);
    }
    /* The shared art writes the name in its placeholder; here the box stays blank. */
    :host ::ng-deep .placeholder {
      overflow: hidden;
      border: 0;
      color: transparent;
      font-size: 0;
    }
    :host ::ng-deep .card-image {
      border-radius: 0;
    }
    /* FRND-076: a Battlefield lies on its side, so its art fills the upright frame. */
    :host(.quarter) {
      position: relative;
    }
    :host(.quarter) ::ng-deep .art {
      position: static;
    }
    :host(.quarter) ::ng-deep .card-image {
      position: absolute;
      top: 50%;
      left: 50%;
      width: calc(100% * 88 / 63);
      height: auto;
      aspect-ratio: 88 / 63;
      transform: translate(-50%, -50%) rotate(90deg);
    }
    @media (forced-colors: active) {
      :host {
        outline-color: CanvasText;
      }
    }
  `,
})
export class CardThumb {
  readonly name = input.required<string>();
  readonly imageUrl = input<string | null>(null);
  /** A Battlefield is shown whole inside the upright frame; null = measured from the image. */
  readonly landscape = input<boolean | null>(null);
  /** The art is turned a quarter clockwise and fills the frame (a Battlefield; FRND-076). */
  readonly turned = input(false);
}
