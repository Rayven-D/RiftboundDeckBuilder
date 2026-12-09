import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** SEARCH-056 (b): the domains that have a colour token (`--chart-<domain>` in styles.scss). */
const SWATCH_DOMAINS: ReadonlySet<string> = new Set(['fury', 'mind', 'body', 'calm', 'chaos', 'order']);

/**
 * SEARCH-056 (b): the CSS colour for a domain name from the data, matched case-insensitively. A name with no token
 * (No domain, Unknown, a new domain) gets null, never a guessed colour.
 */
export function domainSwatchColor(name: string | null | undefined): string | null {
  const key = name?.trim().toLowerCase() ?? '';
  return SWATCH_DOMAINS.has(key) ? `var(--chart-${key})` : null;
}

/**
 * SEARCH-056 (e, f): a 10 px decorative circle in a domain's colour. It is `aria-hidden`, not focusable and has no
 * text alternative; the label next to it carries the meaning. With no colour it keeps its space (options line up).
 */
@Component({
  selector: 'app-domain-swatch',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.background-color]': 'color()', '[class.has-color]': 'color() !== null' },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }
    /* Forced colors drops the fill; the swatch may disappear and nothing depends on it (SEARCH-056 (f)). */
    @media (forced-colors: active) {
      :host {
        forced-color-adjust: none;
      }
    }
  `,
})
export class DomainSwatch {
  readonly domain = input<string | null | undefined>(null);
  protected readonly color = computed(() => domainSwatchColor(this.domain()));
}
