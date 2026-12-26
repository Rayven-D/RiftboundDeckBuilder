import { Location } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationError, NavigationSkipped, Router } from '@angular/router';

/** The part of the browser's Navigation API used here. */
export type NavigationLike = Pick<Navigation, 'currentEntry' | 'addEventListener' | 'removeEventListener'>;

/** The last Back or Forward: where it came from, and the entry it landed on as it was then. */
interface Moved {
  readonly from: number;
  readonly path: string;
  readonly state: unknown;
}

/**
 * H-1970 (SPEC-006 DECK-120, AC 90): a browser Back or Forward that is refused ("Keep editing") leaves the history as it was.
 *
 * The browser has already moved when the router asks the page's guard, and on a refusal the router writes the page's
 * address over the entry the browser moved to, so that page is lost. Here that entry gets its own address and state
 * back, and the browser goes back to the entry it came from. The router skips that last move: it is to the page shown.
 *
 * Two quick Backs: the second one closes the first question (a refusal) and asks again. Nothing moves until the last one is
 * answered, and then the browser goes to where the first one started.
 *
 * Needs the browser's Navigation API to know the place in the history; without it nothing changes. Started from
 * app.config.ts, so it hears a refusal before any page does.
 */
export function watchRefusedBack(navigation: NavigationLike | undefined = globalThis.navigation): void {
  if (typeof navigation?.addEventListener !== 'function') return;
  const router = inject(Router);
  const location = inject(Location);
  /** The entry the user started from, while a Back or Forward is not settled. */
  let origin: number | null = null;
  let last: Moved | null = null;

  const clear = () => {
    origin = null;
    last = null;
  };
  const shown = (path: string) => router.serializeUrl(router.parseUrl(path)) === router.url;

  const onEntryChange = (e: NavigationCurrentEntryChangeEvent) => {
    if (e.navigationType !== 'traverse') return;
    origin ??= e.from.index;
    last = { from: e.from.index, path: location.path(true), state: location.getState() };
  };

  const refused = () => {
    const moved = last;
    if (!moved) return;
    location.replaceState(moved.path, '', moved.state);
    // The router takes a Back in a task of its own: a second one may be waiting, and then its own end decides.
    setTimeout(() => {
      if (last !== moved || router.currentNavigation()) return;
      const by = (origin ?? 0) - (navigation.currentEntry?.index ?? 0);
      const home = shown(moved.path);
      clear();
      if (by !== 0 && !home) location.historyGo(by);
      setTimeout(() => scrollTo(0, 0), 100);
    }, 0);
  };

  /** The page shown and the address agree again; if not, a newer Back is waiting, and it started at `last.from`. */
  const settled = () => {
    if (last && !shown(location.path(true))) origin = last.from;
    else clear();
  };

  navigation.addEventListener('currententrychange', onEntryChange);
  const events = router.events.subscribe((e) => {
    if (e instanceof NavigationCancel) {
      if (e.code === NavigationCancellationCode.GuardRejected) refused();
      else if (e.code !== NavigationCancellationCode.SupersededByNewNavigation && e.code !== NavigationCancellationCode.Redirect) clear();
    } else if (e instanceof NavigationEnd || e instanceof NavigationSkipped) settled();
    else if (e instanceof NavigationError) clear();
  });
  inject(DestroyRef).onDestroy(() => {
    navigation.removeEventListener('currententrychange', onEntryChange);
    events.unsubscribe();
  });
}
