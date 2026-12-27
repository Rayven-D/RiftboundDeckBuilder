/**
 * The errors a page logs or throws, for tests that expect none. H-1830: a second navigation during a page change's fade
 * makes the browser skip the first transition; Angular's router logs that in dev builds (app.config.ts,
 * `routeViewTransition`). Exactly that line is left out, every other error counts, other AbortErrors included.
 */
import type { Page } from '@playwright/test';

/** Newer Chromium adds the reason; only this one is expected. */
const SKIPPED = /^(?:AbortError: )?Transition was skipped(?:\.(?: New ViewTransition started\.?)?)?$/;
/** For `ignore`: the requests to blocked hosts, which the browser logs one by one. */
export const REFUSED = /ERR_|Failed to load resource/;

export function watchErrors(page: Page, ignore?: RegExp): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' && !SKIPPED.test(text.trim()) && !ignore?.test(text)) errors.push(text);
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
