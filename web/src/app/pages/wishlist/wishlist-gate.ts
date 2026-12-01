import { Component, inject } from '@angular/core';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { WishlistPage } from './wishlist-page';

/**
 * SPEC-016 WISH-003 / SPEC-010 SYNC-009: the `/wishlist` route. Signed in, the page; otherwise the heading and the
 * shared sign-in panel, and `WishlistPage` is not created, so nothing is read. Signed-out guest test data has no
 * wishlist (SPEC-013 section G): the gate follows `open()`, not Collection's guest exception.
 */
@Component({
  selector: 'app-wishlist-gate',
  imports: [WishlistPage, SignInPanel],
  template: `
    @if (gate.open()) {
      <app-wishlist-page />
    } @else {
      <header class="page-header">
        <h1>Wishlist</h1>
      </header>
      <app-sign-in-panel />
    }
  `,
})
export class WishlistGate {
  protected readonly gate = inject(SignInGate);
}
