import { Component } from '@angular/core';
import { skeletonSlots } from '../skeleton';

/**
 * OWN-119 (a), FRND-073 (f): what a deck page shows under its back link while it loads: a title bar placeholder and two
 * skeleton sections, no shimmer. R-06 (H-788): rendered while loading and revealed by CSS after 200 ms (shared/skeleton.ts).
 */
@Component({
  selector: 'app-deck-skeleton',
  host: { class: 'skeleton-delayed' },
  template: `
    <span class="visually-hidden">Loading this deck…</span>
    <div class="skeleton-title skeleton-block" aria-hidden="true"></div>
    @for (s of [0, 1]; track s) {
      <div class="skeleton-heading skeleton-block" aria-hidden="true"></div>
      <div class="grid" aria-hidden="true">
        @for (t of tiles; track t) {
          <div class="skeleton-tile skeleton-block"></div>
        }
      </div>
    }
  `,
  styleUrl: './deck-skeleton.scss',
})
export class DeckSkeleton {
  protected readonly tiles = skeletonSlots(5);
}
