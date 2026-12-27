import { Component, inject } from '@angular/core';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { HomePictures } from '../home/home-pictures';
import { TopEightFigure } from '../home/top-eight-figure';

/**
 * Tournaments is public (SYNC-009). Its deck controls (SPEC-004 CAT-070 Add to your decks, CAT-074 In your
 * decks / Add another copy) are not built yet; when they are, they render only while `gate.deckControls()`
 * is true, and the CAT-074 "already added" check reads the local stores only then.
 *
 * SPEC-004 CAT-080 (R-27, RJ 2026-12-01 "yes"; H-2000): while the catalog holds no event to list, the page shows Home's
 * Top 8 panel of one real event (the shared `TopEightFigure`: labelled "Real results", inert, no deck controls signed in
 * or out). No event data is loaded in this build yet (CAT-020 is not built), so the panel always shows; when the CAT-030
 * list arrives it replaces the panel, never beside it. H-1420 H10 / H11: no lede and no line above the panel.
 */
@Component({
  selector: 'app-tournaments-page',
  imports: [TopEightFigure],
  providers: [HomePictures],
  template: `
    <header class="page-header">
      <h1>Tournaments</h1>
    </header>
    <figure app-top-eight-figure class="top-eight"></figure>
  `,
  styles: `
    .top-eight {
      max-width: 46rem;
    }
  `,
})
export class TournamentsPage {
  protected readonly gate = inject(SignInGate);
}
