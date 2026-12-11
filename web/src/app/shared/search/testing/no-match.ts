import { getDebugNode } from '@angular/core';
import { CardFilters, emptyFilters } from '../card-search';
import type { CardSearchBar } from '../card-search-bar';

/** The `app-card-search` component inside `scope` (tests set its text and filters models as a user would). */
export function searchBarIn(scope: ParentNode): CardSearchBar {
  const el = scope.querySelector('app-card-search');
  if (!el) throw new Error('no app-card-search');
  return getDebugNode(el)!.componentInstance as CardSearchBar;
}

/**
 * SEARCH-052 (c), SPEC-014 AC 24 (H-1080): the settings that are not filters for the no-match state. With text that
 * matches nothing, each must show the host's text message with Clear search (never Clear all), and stay after it.
 */
export const NOT_FILTERS: readonly { readonly name: string; readonly filters: CardFilters }[] = [
  { name: 'Include rules text', filters: { ...emptyFilters(), includeRulesText: true } },
  { name: 'Domain mode Fits, no domain', filters: { ...emptyFilters(), domain: { values: [], mode: 'fits' } } },
  { name: 'Keywords mode Has all, no keyword', filters: { ...emptyFilters(), kw: { values: [], mode: 'all' } } },
];

/** The empty state's heading and button labels inside `scope`. */
export function noMatchState(scope: ParentNode): { heading: string; buttons: string[] } {
  const t = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    heading: t(scope.querySelector('app-empty-state h2')),
    buttons: Array.from(scope.querySelectorAll('app-empty-state button')).map(t),
  };
}

/** Presses the empty state's button labelled `label`. */
export function pressNoMatch(scope: ParentNode, label: string): void {
  const b = Array.from(scope.querySelectorAll<HTMLButtonElement>('app-empty-state button')).find(
    (x) => (x.textContent ?? '').trim() === label,
  );
  if (!b) throw new Error(`no ${label} button`);
  b.click();
}
