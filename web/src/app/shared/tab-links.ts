import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface TabLink {
  readonly label: string;
  /** Router commands of the page. */
  readonly link: string | readonly unknown[];
  readonly active: boolean;
  /** Things waiting on that page; 0 or left out shows nothing. */
  readonly count?: number;
}

/**
 * H-1885 (Brief H-1883 §2; SPEC-018 FRND-001, FRND-005 (c), FRND-025 (c)): route links in the segmented track of the
 * Card / List switch. Links in a `<nav>`, not a tablist, so Back and deep links work. Full width on phones.
 */
@Component({
  selector: 'app-tab-links',
  imports: [RouterLink],
  template: `
    <nav class="tab-links" [attr.aria-label]="label()">
      @for (t of tabs(); track t.label) {
        <a class="tab-link" [routerLink]="t.link" [class.active]="t.active" [attr.aria-current]="t.active ? 'page' : null"
          ><span>{{ t.label }}@if (t.count) {<span class="visually-hidden sr-zero">, {{ t.count }} waiting</span>}</span
          >@if (t.count) {<span class="tab-count" aria-hidden="true">{{ t.count }}</span>}</a
        >
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    .tab-links {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-control);
      background: var(--color-surface-raised);
    }
    .tab-link {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 36px;
      padding: 0 var(--space-4);
      border-radius: var(--radius-control-inner);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-weight: 500;
      text-decoration: none;
      transition:
        background-color var(--dur-fast) var(--ease-out),
        color var(--dur-fast) var(--ease-out);
    }
    .tab-link:hover {
      color: var(--color-text);
    }
    /* H-909: a 1px edge marks the active segment (WCAG 1.4.11), as in every segmented control. */
    .tab-link.active {
      background: var(--color-surface);
      box-shadow:
        inset 0 0 0 1px var(--color-border-strong),
        var(--shadow-rest);
      color: var(--color-text);
      font-weight: 600;
    }
    .tab-link:focus-visible {
      outline-offset: -2px;
    }
    .tab-count {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: var(--color-accent-text);
    }
    @media (pointer: coarse), (max-width: 40rem) {
      .tab-link {
        min-height: 44px;
      }
    }
    @media (max-width: 40rem) {
      .tab-links {
        display: flex;
      }
      .tab-link {
        flex: 1;
        justify-content: center;
      }
    }
  `,
})
export class TabLinks {
  /** The nav's accessible name. */
  readonly label = input.required<string>();
  readonly tabs = input.required<readonly TabLink[]>();
}
