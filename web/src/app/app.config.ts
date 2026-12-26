import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  withInMemoryScrolling,
  withPreloading,
  Router,
  ViewTransitionInfo,
  withComponentInputBinding,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { dialogReopenPending } from './shared/dialog-history';
import { PreloadPages } from './shared/preload-pages';
import { watchRefusedBack } from './shared/refused-back';
import { trackRouteTransition } from './shared/route-transition';
import { skipIfStalled } from './shared/stalled-transition';
import { MatDialog } from '@angular/material/dialog';
import { AppDialog } from './shared/app-dialog';

/** The matched path of a route snapshot tree (query params left out), e.g. `collection`. */
function routePath(root: ActivatedRouteSnapshot): string {
  const parts: string[] = [];
  for (let s: ActivatedRouteSnapshot | null = root; s; s = s.firstChild) {
    parts.push(...s.url.map((u) => u.path));
  }
  return parts.join('/');
}

/** The router, when called in an injection context (the router calls `onViewTransitionCreated` in one). */
function currentRouter(): Router | null {
  try {
    return inject(Router);
  } catch {
    return null;
  }
}

/**
 * Route changes cross-fade with a slight rise of <main> (styles.scss), except on the first load.
 * A normal transition is never skipped: skipping makes Angular log an AbortError in dev builds (H-095 fix 1). Only one
 * that keeps the page frozen is (H-799, shared/stalled-transition.ts).
 * H-1830: a second navigation during the fade (a quick Back or Forward) makes the browser skip the first transition, and
 * Angular's router logs that as "AbortError: Transition was skipped" in dev builds only. Nothing is wrong then: the page
 * is already the new one. The browser tests leave out exactly that line (e2e/console-errors.ts).
 * Under reduced motion the global CSS sets every view-transition animation to none, so the change
 * is instant. A navigation that stays on the same route (only the query changes) gets the
 * `vt-instant` class on <html> for the length of the transition, which does the same.
 * Brief H-733 S2: so does a Back / Forward to an entry whose card dialog opens again (the page is under the dialog,
 * so animating it is wasted motion; the dialog fades in place once the transition is over).
 */
export function routeViewTransition({ transition, from, to }: ViewTransitionInfo): void {
  trackRouteTransition(transition.finished);
  skipIfStalled(transition);
  const router = currentRouter();
  const instant =
    routePath(from) === routePath(to) || (router !== null && dialogReopenPending(router));
  if (!instant) return;
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.classList.add('vt-instant');
  transition.finished.finally(() => root.classList.remove('vt-instant')).catch(() => undefined);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // RJ 2026-12-01: every dialog closes on Back; phones get the bottom sheet (shared/app-dialog.ts).
    { provide: MatDialog, useClass: AppDialog },
    provideRouter(
      routes,
      withComponentInputBinding(),
      // H-1187: the footer's /privacy#who-we-are link scrolls to the heading (the offset under the header is set in App).
      withInMemoryScrolling({ anchorScrolling: 'enabled' }),
      withPreloading(PreloadPages), // H-2160: only the routes marked `preload`
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: routeViewTransition,
      }),
    ),
    // H-1970: "Keep editing" after a browser Back keeps the history as it was.
    provideAppInitializer(() => watchRefusedBack()),
  ],
};
