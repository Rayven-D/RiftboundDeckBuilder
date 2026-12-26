import { Component, input } from '@angular/core';
import { CardThumb } from '../deck/card-thumb';

/** One picture of a friend's tile; `tilePictures` gives them. */
export interface FriendTilePicture {
  /** Unique on a tile. */
  readonly printingId: string;
  readonly name: string;
  /** Null = a blank box in its place. */
  readonly imageUrl: string | null;
  /** A Battlefield is turned a quarter clockwise. */
  readonly turned: boolean;
}

/**
 * `app-friend-tile-face` (SPEC-018 FRND-075, FRND-076; Brief H-1883 §1.2; Brief H-2000 §4): what a friend's tile looks
 * like: up to three pictures (else the initial), the name, the counts, then what the host adds (the trade chip, the
 * buttons). Plain data in, no services, so Home can show it too. The name is the `.name` slot: a link in the app, plain
 * text on Home. It has no box of its own (`display: contents`): its host is the tile, with the styles of
 * `friend-tile-frame` in `_tile.scss`.
 */
@Component({
  selector: 'app-friend-tile-face',
  imports: [CardThumb],
  template: `
    <div class="pictures" aria-hidden="true">
      @for (p of pictures(); track p.printingId) {
        <app-card-thumb [name]="p.name" [imageUrl]="p.imageUrl" [turned]="p.turned" />
      } @empty {
        <span class="letter">{{ initial() }}</span>
      }
    </div>
    <div class="body">
      <ng-content select=".name" />
      <p class="counts fact-row" [attr.id]="countsId()">
        @for (c of counts(); track $index; let last = $last) {
          <span>{{ c }}@if (!last) {<span class="visually-hidden sr-zero">, </span>}</span>
        }
      </p>
      <ng-content />
    </div>
  `,
  styleUrl: './friend-tile-face.scss',
})
export class FriendTileFace {
  /** At most three; the first is on top. */
  readonly pictures = input.required<readonly FriendTilePicture[]>();
  /** Shown while there is no picture. */
  readonly initial = input.required<string>();
  readonly counts = input.required<readonly string[]>();
  /** The id of the counts, for a link that is described by them. */
  readonly countsId = input<string | null>(null);
}
