import { Component, computed, input } from '@angular/core';
import { Icon, type IconName } from './icon';

export type BannerKind = 'danger' | 'warning' | 'info';

/**
 * H-1887 (Brief H-1883 §6): the one bordered banner for a failed load, being offline, a live change or partial data. An
 * icon and the text at the left, the projected button or link at the right (under the text on phones).
 *
 * The page puts the live-region role on the element itself: `role="alert"` for a failure, `role="status"` for offline
 * and live changes.
 *
 * ```html
 * <app-banner kind="warning" role="alert" [text]="text.loadFailed">
 *   <button matButton="outlined" type="button" (click)="retry()">Try again</button>
 * </app-banner>
 * ```
 */
@Component({
  selector: 'app-banner',
  imports: [Icon],
  host: { '[class.banner--danger]': "kind() === 'danger'", '[class.banner--warning]': "kind() === 'warning'" },
  template: `
    <app-icon [name]="icon()" />
    <p>{{ text() }}</p>
    <span class="action"><ng-content /></span>
  `,
  styles: `
    :host {
      --banner-color: var(--color-text-muted);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-4);
      padding: var(--space-3);
      border: 1px solid var(--banner-color);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
    }
    :host(.banner--danger) {
      --banner-color: var(--color-danger);
    }
    :host(.banner--warning) {
      --banner-color: var(--color-warning);
    }
    /* Focused only from script (a failed accept, TRADE-099). */
    :host(:focus) {
      outline: 2px solid var(--color-focus, var(--color-accent));
      outline-offset: 2px;
    }
    app-icon {
      flex: none;
      font-size: 20px;
      color: var(--banner-color);
    }
    p {
      flex: 1 1 12rem;
      min-width: 0;
      margin: 0;
      overflow-wrap: anywhere;
    }
    .action {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .action:empty {
      display: none;
    }
    @media (max-width: 40rem) {
      .action {
        flex-basis: 100%;
        padding-inline-start: calc(20px + var(--space-3));
      }
    }
  `,
})
export class Banner {
  readonly kind = input.required<BannerKind>();
  readonly text = input.required<string>();
  protected readonly icon = computed<IconName>(() => (this.kind() === 'danger' ? 'error' : this.kind() === 'info' ? 'info' : 'warning'));
}
