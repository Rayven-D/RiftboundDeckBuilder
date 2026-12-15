import { Component, inject } from '@angular/core';
import { ChangelogEntries } from '../../shared/changelog/changelog-entries';
import { CHANGELOG_DATA } from '../../core/changelog/changelog-data';
import { showableEntries } from '../../shared/changelog/changelog';

/**
 * SPEC-012 "What's new" (`/changelog`). Public and never gated (LOG-001): it injects nothing from sync, so it loads no
 * Firebase, makes no request and reads or writes no storage (LOG-003). Entries show in the file's order; a bad one is
 * skipped (LOG-024). Text is bound as text, never as HTML (LOG-022). H-1420 H12: no lede under the h1.
 */
@Component({
  selector: 'app-changelog-page',
  imports: [ChangelogEntries],
  template: `
    <header class="page-header">
      <h1>What's new</h1>
    </header>
    @if (entries.length) {
      <!-- SPEC-012 LOG-086 (c) (H-1507): the entry renderer the What's new dialog shares. -->
      <ol app-changelog-entries [entries]="entries"></ol>
    } @else {
      <p class="empty">Nothing to show yet.</p>
    }
  `,
  styles: `
    /* H-788 (R-01): a reading page: the text column is --reading-max-width (44rem), left-aligned to the content edge. */
    :host {
      display: block;
      max-width: var(--reading-max-width);
    }
    /* H-1420 Home finding 8 / LOG-072: the thin rule between the header and the first entry shows on phones too (the
     * shared .page-header rules it off from 40rem only). This page only. */
    @media (max-width: 40rem) {
      .page-header {
        padding-bottom: var(--space-4);
        border-bottom: 1px solid var(--color-border);
      }
    }
    .empty {
      margin: 0;
      color: var(--color-text-muted);
    }
  `,
})
export class ChangelogPage {
  protected readonly entries = showableEntries(inject(CHANGELOG_DATA));
}
