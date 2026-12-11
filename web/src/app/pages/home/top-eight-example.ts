import { Component } from '@angular/core';
import { TopEightPanel } from './top-eight-panel';
import { MetaChip } from '../../shared/meta-chip';

/** HOME-040 / CAT-080: the panel's caption and the visually hidden sentence that stands in for its inert content. */
export const TOP_EIGHT_EXAMPLE_TEXT = {
  /** CAT-080 v0.9 / HOME-040 (H-1212): "Rift Builder / Tournaments" with the chip "Example". */
  caption: 'Rift Builder / Tournaments',
  chip: 'Example',
  alt: ". Example: an event's Top 8 with placings, players and Legends.",
} as const;

/**
 * The example Top 8 as a labelled picture: Home's band 7 (SPEC-017 HOME-024, HOME-040, HOME-041) and Tournaments until
 * real events load (SPEC-004 CAT-080; Brief H-786 §3.6). One wrapper for both so they can't drift: the frame, the
 * caption ending "example", a visually hidden sentence (outside the inert part), and `app-top-eight-panel` inside an
 * `inert` body (no tab stop, no pointer, not in the accessibility tree; nothing in it can be added).
 *
 * Use it on a `figure`: `<figure app-top-eight-example></figure>`. The class names are Home's panel names (`panel`,
 * `panel-bar`, `panel-caption`, `panel-body`), so Home's other panels and this one read the same.
 */
@Component({
  // An attribute on a <figure>, so the panel keeps native figure / figcaption semantics (Home's other panels are figures).
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'figure[app-top-eight-example]',
  imports: [TopEightPanel, MetaChip],
  host: { class: 'panel' },
  template: `
    <figcaption class="panel-bar">
      <span class="panel-caption chip-row">{{ text.caption }}<app-meta-chip [text]="text.chip" /></span><span class="visually-hidden sr-zero">{{ text.alt }}</span>
    </figcaption>
    <div class="panel-body" inert>
      <app-top-eight-panel />
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
      min-width: 0;
      margin: 0;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      box-shadow: var(--shadow-lift);
    }
    .panel-bar {
      padding: var(--space-2) var(--space-3);
      border-bottom: 1px solid var(--color-border);
      /* Redesign B round 6 (RB-12): the .eyebrow type (sans 11px / 700, 0.08em), not the old mono label. */
      font-family: var(--font-sans);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--color-accent-text);
    }
    /* The text alternative follows the caption in flow (.sr-zero, H-1219), outside it, in sentence case; the caption
     * is inline so Chrome reads no space before the alternative's ".". */
    .panel-bar > .panel-caption {
      display: inline;
    }
    .panel-bar > .sr-zero {
      text-transform: none;
      letter-spacing: normal;
    }
    .visually-hidden:not(.sr-zero) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .panel-body {
      padding: var(--space-4);
      pointer-events: none;
      user-select: none;
    }
    @media (max-width: 40rem) {
      .panel-body {
        padding: var(--space-3);
      }
    }
  `,
})
export class TopEightExample {
  protected readonly text = TOP_EIGHT_EXAMPLE_TEXT;
}
