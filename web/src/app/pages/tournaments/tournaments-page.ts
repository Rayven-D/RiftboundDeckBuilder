import { Component, inject } from '@angular/core';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { TopEightExample } from '../home/top-eight-example';

/**
 * Tournaments is public (SYNC-009). Its deck controls (SPEC-004 CAT-070 Add to your decks, CAT-074 In your
 * decks / Add another copy) are not built yet; when they are, they render only while `gate.deckControls()`
 * is true, and the CAT-074 "already added" check reads the local stores only then.
 *
 * SPEC-004 CAT-080 (R-27, RJ 2026-12-01 "yes"; Brief H-786 §3.6): while the catalog holds no event to list, the page
 * shows Home's example Top 8 panel (the shared `TopEightExample`: labelled "example", inert, no deck
 * controls signed in or out). No event data is loaded in this build yet (CAT-020 is not built), so the example always
 * shows; when the CAT-030 list arrives it replaces the panel, never beside real events. H-1420 H10 / H11: no lede and
 * no "Winning decks will appear here." line (the panel is captioned Example).
 */
@Component({
  selector: 'app-tournaments-page',
  imports: [TopEightExample],
  template: `
    <header class="page-header">
      <h1>Tournaments</h1>
    </header>
    <figure app-top-eight-example class="example"></figure>
  `,
  styles: `
    .example {
      max-width: 46rem;
    }
  `,
})
export class TournamentsPage {
  protected readonly gate = inject(SignInGate);
}
