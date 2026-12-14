import { Component, inject, input } from '@angular/core';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { BackLink } from '../../shared/back-link';
import { GuestLoad } from '../collection/guest-load';
import { DeckDetail } from './deck-detail';

/**
 * `/decks/:id` (SPEC-005 OWN-066, SPEC-010 SYNC-009). While the gate is not open it shows the page header and the
 * sign-in panel and does not create `DeckDetail` at all, so nothing is read from the browser cache (D1). Once the gate
 * opens the deck shows without a reload.
 */
@Component({
  selector: 'app-deck-detail-page',
  imports: [BackLink, DeckDetail, GuestLoad, SignInPanel],
  template: `
    @if (gate.content()) {
      <app-deck-detail [deckId]="id()" />
    } @else {
      <!-- H-1422: the same back link as signed in (Decks finding 11), no subheader (Copy Review E1); phone width only,
           since the breadcrumb links to Decks from 40rem (SHELL-C7, Shell finding 8). -->
      <header class="page-header">
        <app-back-link class="phone-only" to="/decks" label="Decks" />
        <h1>Deck detail</h1>
      </header>
      <!-- SPEC-013 v0.2 TEST-060: a signed-out deck URL with no guest data shows the panel with Load test data. -->
      <app-sign-in-panel><app-guest-load /></app-sign-in-panel>
    }
  `,
  styles: `
    @media (min-width: 40rem) {
      .phone-only {
        display: none !important; /* over BackLink's inline host display */
      }
    }
  `,
})
export class DeckDetailPage {
  /** Bound from the `:id` route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();
  protected readonly gate = inject(SignInGate);
}
