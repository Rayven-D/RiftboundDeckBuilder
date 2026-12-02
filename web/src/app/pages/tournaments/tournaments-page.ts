import { Component, inject } from '@angular/core';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { TopEightExample } from '../home/top-eight-example';

/** CAT-080: the line above the example panel (*default, proposed*). */
export const TOURNAMENTS_EXAMPLE_LINE = 'Winning decks will appear here.';

/**
 * Tournaments is public (SYNC-009). Its deck controls (SPEC-004 CAT-070 Add to your decks, CAT-074 In your
 * decks / Add another copy) are not built yet; when they are, they render only while `gate.deckControls()`
 * is true, and the CAT-074 "already added" check reads the local stores only then.
 *
 * SPEC-004 CAT-080 (R-27, RJ 2026-12-01 "yes"; Brief H-786 §3.6): while the catalog holds no event to list, the page
 * shows one line and Home's example Top 8 panel (the shared `TopEightExample`: labelled "example", inert, no deck
 * controls signed in or out). No event data is loaded in this build yet (CAT-020 is not built), so the example always
 * shows; when the CAT-030 list arrives it replaces the line and the panel together, never beside real events.
 */
@Component({
  selector: 'app-tournaments-page',
  imports: [TopEightExample],
  template: `
    <header class="page-header">
      <h1>Tournaments</h1>
      <p class="page-lede">Recent events and their Top 8 decks.</p>
    </header>
    <p class="example-line">{{ exampleLine }}</p>
    <figure app-top-eight-example class="example"></figure>
  `,
  styles: `
    .example-line {
      margin: 0 0 var(--space-4);
      font-size: var(--font-size-md);
      color: var(--color-text-muted);
    }
    .example {
      max-width: 46rem;
    }
  `,
})
export class TournamentsPage {
  protected readonly gate = inject(SignInGate);
  protected readonly exampleLine = TOURNAMENTS_EXAMPLE_LINE;
}
