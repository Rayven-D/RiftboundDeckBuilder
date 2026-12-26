import { booleanAttribute, Component, computed, DestroyRef, DOCUMENT, inject, input, signal, afterNextRender } from '@angular/core';
import { DeckMark } from '../../shared/deck-mark';
import { CardArt } from '../../shared/deck/card-art';
import { tileOwnership } from '../../shared/deck/ownership';
import { OwnershipChip } from '../../shared/deck/ownership-chip';
import { EXAMPLE_COUNTS, FALLING_STAR, HERO_PICTURES, HEXTECH_RAY, WATCHER } from './home-cards';
import { HomePictures } from './home-pictures';

/** When the entrance is over (ownership-fan.scss). */
export const ENTRANCE_MS = 780;

/**
 * Home page hero visual (SPEC-017 HOME-010): three fanned real cards showing the ownership states, with the deck-stack
 * mark faded behind.
 *
 * With `deal` set (first home visit, RJ 2026-11-24) the cards are dealt once from a stacked pile into the fan, then the
 * 1-of-3 card fills to a third and the 3-of-3 card fills fully, then the chips appear. CSS only: the resting style is the
 * end state, and reduced motion skips it. A picture makes new elements in `app-card-art`, which would play the fill
 * again (HOME-070), so the pictures wait for the end of the entrance and then show with the fill at rest.
 */
@Component({
  selector: 'app-ownership-fan',
  imports: [CardArt, OwnershipChip, DeckMark],
  host: {
    role: 'img',
    'aria-label':
      'Three cards showing ownership: one missing, one with 1 of 3 copies available, one fully available',
    '[class.fan--deal]': 'deal()',
  },
  template: `
    <app-deck-mark class="hero-mark" />
    <div class="fan">
      @for (card of cards; track card.name; let i = $index) {
        <div [class]="'fan-card fan-card--' + i">
          <app-card-art
            class="fan-art"
            [name]="card.name"
            [state]="card.own.state"
            [fill]="card.own.fill"
            [imageUrl]="entering() ? null : pictures.url(card.imageUrl)"
            [animateFill]="entering()"
            decorative
            eager
          />
          <app-ownership-chip class="fan-chip" [state]="card.own.state" [label]="card.own.label" />
        </div>
      }
    </div>
  `,
  styleUrl: './ownership-fan.scss',
})
export class OwnershipFan {
  /** Play the one-time deal-in and ownership fill. */
  readonly deal = input(false, { transform: booleanAttribute });

  protected readonly pictures = inject(HomePictures);
  private readonly entered = signal(false);
  protected readonly entering = computed(() => this.deal() && !this.entered());

  /** Back to front: missing, partly owned (1 of 3), fully owned. */
  protected readonly cards = [
    { ...FALLING_STAR, own: ownership(EXAMPLE_COUNTS.fan.fallingStar) },
    { ...WATCHER, own: ownership(EXAMPLE_COUNTS.fan.watcher) },
    { ...HEXTECH_RAY, own: ownership(EXAMPLE_COUNTS.fan.hextechRay) },
  ];

  constructor() {
    this.pictures.loadFirst(HERO_PICTURES);
    // With reduced motion there is no entrance to wait for.
    const still = inject(DOCUMENT).defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (still) this.entered.set(true);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!this.entering()) return;
      const timer = setTimeout(() => this.entered.set(true), ENTRANCE_MS);
      destroyRef.onDestroy(() => clearTimeout(timer));
    });
  }
}

const ownership = (c: { readonly owned: number; readonly required: number }) => tileOwnership(c.owned, c.required);
