import { Component, inject } from '@angular/core';
import { CHANGELOG_DATA } from '../../core/changelog/changelog-data';
import { formatReleaseDate, showableEntries } from '../../shared/changelog/changelog';

/**
 * SPEC-012 "What's new" (`/changelog`). Public and never gated (LOG-001): it injects nothing from sync, so it loads no
 * Firebase, makes no request and reads or writes no storage (LOG-003). Entries show in the file's order; a bad one is
 * skipped (LOG-024). Text is bound as text, never as HTML (LOG-022). H-1420 H12: no lede under the h1.
 */
@Component({
  selector: 'app-changelog-page',
  template: `
    <header class="page-header">
      <h1>What's new</h1>
    </header>
    @if (entries.length) {
      <ol class="entries">
        @for (entry of entries; track $index) {
          <li class="entry">
            <h2>{{ entry.title }}</h2>
            <p class="meta">
              <!-- H-1420 H13 (RJ 2026-12-13): the date only; no version number, no "Version", no glyph. -->
              @if (entry.date; as date) {
                <time [attr.datetime]="date">{{ formatDate(date) }}</time>
              } @else {
                <span>Coming soon</span>
              }
            </p>
            <ul class="bullets">
              @for (bullet of entry.bullets; track $index) {
                <li>{{ bullet }}</li>
              }
            </ul>
          </li>
        }
      </ol>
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
    .entries {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .entry {
      padding-block: var(--space-5);
      border-top: 1px solid var(--color-border);
    }
    .entry:first-child {
      padding-top: 0;
      border-top: 0;
    }
    h2 {
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-lg);
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-3);
      margin: 0 0 var(--space-3);
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
    /* H-222: the nested list would get the second-level hollow circle; use a filled, muted dot. */
    .bullets {
      margin: 0;
      padding-left: 1.25rem;
      list-style-type: disc;
    }
    .bullets li::marker {
      color: var(--color-text-muted);
    }
    .bullets li {
      overflow-wrap: anywhere;
    }
    .bullets li + li {
      margin-top: var(--space-1);
    }
    .empty {
      margin: 0;
      color: var(--color-text-muted);
    }
  `,
})
export class ChangelogPage {
  protected readonly entries = showableEntries(inject(CHANGELOG_DATA));
  protected readonly formatDate = formatReleaseDate;
}
