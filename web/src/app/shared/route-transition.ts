import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped } from '@angular/router';
import { filter, firstValueFrom, type Observable } from 'rxjs';

/**
 * The route change's view transition (app.config.ts `routeViewTransition`), so code can wait for it to finish.
 * H-699: a card dialog reopened from history (Back) must not open while the transition still runs: an overlay
 * added to the DOM mid-transition crashed Chromium's renderer in the browser tests.
 */
let current: Promise<void> = Promise.resolve();
/** Route view transitions that have not finished yet (Brief H-733: a scoped transition never starts on top of one). */
let running = 0;

export function trackRouteTransition(finished: Promise<unknown>): void {
  running++;
  current = finished.then(
    () => undefined,
    () => undefined,
  );
  void current.then(() => running--);
}

/** Resolves once the latest route view transition has finished (at once when none ran). */
export function routeTransitionDone(): Promise<void> {
  return current;
}

/** True while a route view transition is still running. */
export function routeTransitionRunning(): boolean {
  return running > 0;
}

/**
 * H-1322: resolves once the navigation that is running (if any) has ended and its view transition has finished. For a
 * dialog the app opens on its own: the email link return replaces its URL (a same-route, `vt-instant` transition), and
 * the required Set a password dialog opened in that transition crashed Chromium's renderer (STATUS_BREAKPOINT) at
 * widths where Home shows the patterned Deck stats bar.
 */
export async function routeSettled(router: { currentNavigation(): unknown; events: Observable<unknown> }): Promise<void> {
  if (router.currentNavigation() !== null) {
    await firstValueFrom(
      router.events.pipe(
        filter(
          (e) =>
            e instanceof NavigationEnd ||
            e instanceof NavigationCancel ||
            e instanceof NavigationError ||
            e instanceof NavigationSkipped,
        ),
      ),
    ).catch(() => undefined);
  }
  await current;
}
