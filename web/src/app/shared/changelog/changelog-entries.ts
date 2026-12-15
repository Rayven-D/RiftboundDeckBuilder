import { Component, input } from '@angular/core';
import { formatReleaseDate, type ChangelogEntry } from './changelog';

/**
 * SPEC-012 LOG-086 (c) (H-1507): the one entry renderer the `/changelog` page and the What's new dialog share, so a
 * change to one changes both. Each entry: its title (an `<h2>` on the page, an `<h3>` in the dialog under its `<h2>`
 * title, LOG-092 (e)), the date-only meta line (H-1420 H13), then its bullets. Entries are separated by a rule
 * (LOG-072). Text is bound as text, never as HTML (LOG-022).
 *
 * An attribute component on the page's own `<ol>`, so the page's DOM is what it was before the renderer was shared.
 */
@Component({
  // An attribute on the page's own <ol> (keeps its DOM as it was), so the element-selector rule does not fit.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'ol[app-changelog-entries]',
  host: { class: 'entries' },
  template: `
    @for (entry of entries(); track $index) {
      <li class="entry">
        @if (headingLevel() === 3) {
          <h3 class="entry-title">{{ entry.title }}</h3>
        } @else {
          <h2 class="entry-title">{{ entry.title }}</h2>
        }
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
  `,
  styles: `
    :host {
      display: block;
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
    /* In the dialog the last entry ends at the content's own bottom padding (the page keeps its spacing). */
    :host(.in-dialog) .entry:last-child {
      padding-bottom: 0;
    }
    .entry-title {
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
  `,
})
export class ChangelogEntries {
  readonly entries = input.required<readonly ChangelogEntry[]>();
  /** 2 on the `/changelog` page (under its `<h1>`), 3 in the What's new dialog (under its `<h2>` title). */
  readonly headingLevel = input<2 | 3>(2);
  protected readonly formatDate = formatReleaseDate;
}
