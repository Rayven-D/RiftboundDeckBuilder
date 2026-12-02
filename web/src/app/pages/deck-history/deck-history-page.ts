import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { GuestLoad } from '../collection/guest-load';
import { DeckHistory } from './deck-history';

/**
 * `/decks/:id/history` (SPEC-005 OWN-127, SPEC-006 DECK-131; Brief H-706 Part C, route *default, proposed*). Behind the
 * SYNC-009 gate like Deck detail: while the gate is not open it shows the header and the sign-in panel and reads nothing.
 */
@Component({
  selector: 'app-deck-history-page',
  imports: [DeckHistory, GuestLoad, RouterLink, SignInPanel],
  template: `
    @if (gate.content()) {
      <app-deck-history [deckId]="id()" />
    } @else {
      <header class="page-header">
        <p class="page-eyebrow"><a routerLink="/decks">&larr; Decks</a></p>
        <h1>Version history</h1>
      </header>
      <app-sign-in-panel><app-guest-load /></app-sign-in-panel>
    }
  `,
})
export class DeckHistoryPage {
  /** Bound from the `:id` route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();
  protected readonly gate = inject(SignInGate);
}
