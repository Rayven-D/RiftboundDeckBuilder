import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { SORTS } from '../../shared/collection/collection-view';
import { DeckToolbar } from '../../shared/deck/deck-toolbar';
import { FRIEND_DECK_QUERY, FRIEND_DECK_SORTS, FRIEND_WISH_SORTS } from '../../shared/friends/friend-queries';
import type { FriendSection } from '../../shared/friends/friend-view';
import { CardSearchBar } from '../../shared/search/card-search-bar';
import { skeletonSlots } from '../../shared/skeleton';

/**
 * FRND-025 (d) (H-1885): a friend's Collection, Decks or Wishlist while the view or the card data loads, in the
 * section's own layout: the place rail's frame, the switched-off bar and card tiles; deck tiles; the grid with an
 * empty panel. Shown after 200 ms. A deck page has its own (FRND-073).
 */
@Component({
  selector: 'app-friend-skeleton',
  imports: [CardSearchBar, DeckToolbar],
  template: `
    <div class="friend-skeleton skeleton-delayed" aria-busy="true">
      <span class="visually-hidden">@if (name(); as n) {Loading {{ n }}'s cards…} @else {Loading cards…}</span>
      @switch (section()) {
        @case ('collection') {
          <div class="loading-layout loading-layout--rail">
            <div class="rail rail-frame" aria-hidden="true"></div>
            <div class="main">
              <div class="heading-space"></div>
              <app-card-search [disabled]="true" [phone]="phone()" [sorts]="sorts" />
              <div class="grid" aria-hidden="true">@for (i of cards; track i) {<div class="card-block skeleton-block"></div>}</div>
            </div>
          </div>
        }
        @case ('decks') {
          <app-deck-toolbar [disabled]="true" [query]="deckQuery" [change]="noChange" [entries]="[]" formatName="Standard" [phone]="phone()" [sorts]="deckSorts" [showSource]="false" />
          <div class="deck-grid" aria-hidden="true">
            @for (i of decks; track i) {
              <div class="deck-block">
                <div class="card-block skeleton-block"></div>
                <div class="bars"><span></span><span></span><span></span></div>
              </div>
            }
          </div>
        }
        @case ('wishlist') {
          <div class="loading-layout loading-layout--panel">
            <div class="main">
              <app-card-search [disabled]="true" [phone]="phone()" [sorts]="wishSorts" />
              <div class="grid wish-space" aria-hidden="true">@for (i of cards; track i) {<div class="card-block skeleton-block"></div>}</div>
            </div>
            <div class="panel-frame" aria-hidden="true"></div>
          </div>
        }
      }
    </div>
  `,
  styleUrls: ['./friend-sections.scss', './friend-skeleton.scss'],
})
export class FriendSkeleton {
  readonly section = input.required<FriendSection>();
  readonly name = input<string | null>(null);

  protected readonly cards = skeletonSlots(6);
  protected readonly decks = skeletonSlots(3);
  protected readonly sorts = SORTS;
  protected readonly wishSorts = FRIEND_WISH_SORTS;
  protected readonly deckSorts = FRIEND_DECK_SORTS;
  protected readonly deckQuery = FRIEND_DECK_QUERY.parse(() => null);
  protected readonly noChange = () => Promise.resolve(false);
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
}
