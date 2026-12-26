import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon';
import { OTHER_SMALL_THINGS, formatReleaseDate, type ChangelogEntry, type ChangelogFeature } from './changelog';

/**
 * SPEC-012 LOG-086 (c) (H-1507): the one entry renderer the `/changelog` page and the What's new dialog share, so a
 * change to one changes both. Each entry: its title (an `<h2>` on the page, an `<h3>` in the dialog under its `<h2>`
 * title, LOG-092 (e)), the date-only meta line (H-1420 H13), then its features or, without features, its bullets.
 * Entries are separated by a rule (LOG-072). Text is bound as text, never as HTML (LOG-022).
 *
 * Features (H-1980, LOG-026 to LOG-029): native details/summary, as in Home's top-eight-panel. Closed: headline and
 * short line. Open: headline and all lines. The bullets of such an entry are one more row, the last: "Other small
 * things" (RJ 2026-12-25). An entry without features keeps the DOM and look it had before.
 *
 * An attribute component on the page's own `<ol>`, so the page's DOM is what it was before the renderer was shared.
 */
@Component({
  // An attribute on the page's own <ol> (keeps its DOM as it was), so the element-selector rule does not fit.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'ol[app-changelog-entries]',
  imports: [Icon],
  host: { class: 'entries' },
  template: `
    @for (entry of entries(); track $index) {
      <li class="entry">
        @if (headingLevel() === 3) {
          <h3 class="entry-title" [class.quiet]="!!quietTitleId()" [attr.id]="quietTitleId()">{{ entry.title }}</h3>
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
        @if (rows()[$index]; as features) {
          <ul class="features" role="list">
            @for (feature of features; track $index) {
              <li class="feature">
                <details class="feature-details">
                  <!-- tabindex: a summary is a tab stop anyway, but the dialog's focus trap only counts it with one. -->
                  <summary class="feature-summary" tabindex="0">
                    @if (headingLevel() === 3) {
                      <h4 class="feature-title">{{ feature.title }}</h4>
                    } @else {
                      <h3 class="feature-title">{{ feature.title }}</h3>
                    }
                    @if (feature.short) {
                      <span class="feature-short">{{ feature.short }}</span>
                    }
                    <app-icon class="feature-chevron" name="chevron_right" />
                  </summary>
                  <ul class="feature-lines" role="list">
                    @for (line of feature.lines; track $index) {
                      <li>{{ line }}</li>
                    }
                  </ul>
                </details>
              </li>
            }
          </ul>
        } @else {
          <ul class="bullets">
            @for (bullet of entry.bullets; track $index) {
              <li>{{ bullet }}</li>
            }
          </ul>
        }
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
    /* LOG-095: a lone entry's title in the dialog is quiet subtext. */
    .entry-title.quiet {
      font-size: var(--font-size-md);
      font-weight: 400;
      line-height: 1.4;
      color: var(--color-text-muted);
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

    /* ---- Features (LOG-026 to LOG-029) ---- */
    .features,
    .feature-lines {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .features {
      border-top: 1px solid var(--color-border);
    }
    .feature:not(:last-child) {
      border-bottom: 1px solid var(--color-border);
    }
    .feature-summary {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-content: center;
      column-gap: var(--space-3);
      box-sizing: border-box;
      min-height: 44px;
      padding-block: var(--space-2);
      border-radius: var(--radius-sm);
      cursor: pointer;
      list-style: none;
    }
    .feature-summary::-webkit-details-marker {
      display: none;
    }
    .feature-title,
    .feature-short {
      grid-column: 1;
      overflow-wrap: anywhere;
    }
    .feature-title {
      max-width: 60ch;
      margin: 0;
      font-size: var(--font-size-md);
      font-weight: 600;
      line-height: 1.4;
    }
    .feature-summary:hover .feature-title {
      color: var(--color-accent-text);
    }
    .feature-short,
    .feature-lines li {
      max-width: 60ch;
      font-size: var(--font-size-sm);
      line-height: 1.45;
      color: var(--color-text-muted);
    }
    .feature-details[open] .feature-short {
      display: none;
    }
    .feature-chevron {
      grid-row: 1 / span 2;
      grid-column: 2;
      align-self: center;
      font-size: var(--font-size-lg);
      color: var(--color-text-muted);
      transition: transform var(--dur-med) var(--ease-out);
    }
    .feature-details[open] .feature-chevron {
      transform: rotate(90deg);
    }
    .feature-lines {
      padding-bottom: var(--space-3);
    }
    .feature-lines li {
      overflow-wrap: anywhere;
    }
    .feature-lines li + li {
      margin-top: var(--space-1);
    }
    /* Open and close as in top-eight-panel: eased where the browser can animate to the auto height, at once elsewhere. */
    .feature-details {
      interpolate-size: allow-keywords;
    }
    .feature-details::details-content {
      block-size: 0;
      overflow: hidden;
      transition:
        block-size var(--dur-med) var(--ease-out),
        content-visibility var(--dur-med) allow-discrete;
    }
    .feature-details[open]::details-content {
      block-size: auto;
    }
    /* LOG-027: no motion at all. The app-wide block does not reach ::details-content. */
    @media (prefers-reduced-motion: reduce) {
      .feature-chevron,
      .feature-details::details-content {
        transition: none;
      }
    }
  `,
})
export class ChangelogEntries {
  readonly entries = input.required<readonly ChangelogEntry[]>();
  /** 2 on the `/changelog` page (under its `<h1>`), 3 in the What's new dialog (under its `<h2>` title). */
  readonly headingLevel = input<2 | 3>(2);
  /**
   * LOG-095, the dialog with one entry only: the id for that entry's title (part of the dialog's description), which
   * then shows as quiet subtext. Null = normal titles.
   */
  readonly quietTitleId = input<string | null>(null);
  /** Per entry, its rows: the features, then its bullets as the last one. Null for an entry without features. */
  protected readonly rows = computed(() =>
    this.entries().map(({ features, bullets }): ChangelogFeature[] | null =>
      features ? [...features, { title: OTHER_SMALL_THINGS, lines: bullets }] : null,
    ),
  );
  protected readonly formatDate = formatReleaseDate;
}
