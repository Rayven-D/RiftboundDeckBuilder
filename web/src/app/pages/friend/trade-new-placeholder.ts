import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackLink } from '../../shared/back-link';
import { EmptyState } from '../../shared/empty-state';

/**
 * H-860 placeholder for `/friends/trades/new` (SPEC-019, built by H-834). The friend pages already link here with the
 * query parameters the trade screen will read (`with`, and `card` + `ask` or `card` + `printing` + `count`; see
 * API Contracts "Friend view"). H-834 replaces this route with the real trade screen.
 */
@Component({
  selector: 'app-trade-new-placeholder',
  imports: [BackLink, EmptyState, RouterLink],
  template: `
    <header class="page-header">
      <app-back-link to="/friends" label="Friends" />
      <div class="page-title-row"><h1>New trade</h1></div>
    </header>
    <app-empty-state heading="Trades aren't ready yet" message="Soon you'll be able to offer and ask for cards here.">
      <a class="button button--outlined" routerLink="/friends">Back to Friends</a>
    </app-empty-state>
  `,
})
export class TradeNewPlaceholder {}
