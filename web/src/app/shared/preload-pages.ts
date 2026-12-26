import { Injectable } from '@angular/core';
import type { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, catchError, fromEvent, of, switchMap, take, timer } from 'rxjs';

/** The first page has this long for itself; then the browser says when it is idle (Safari can't, so there the time is all). */
const FIRST_PAGE_MS = 2000;

/** Emits once when the browser is idle, or after 5 s on a page that never is. */
const idle = new Observable<void>((o) => {
  const done = () => {
    o.next();
    o.complete();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(done, { timeout: 5000 });
  else done();
});

/**
 * H-2160 (SPEC-012 LOG-001, SPEC-010 SYNC-104 (a)): loads the code of the routes with `data: { preload: true }` in the
 * background, so they open offline too. Never tried while offline, since some browsers keep a failed load: it then waits for
 * the connection. The router asks again after each page change for a page whose code isn't there yet.
 */
@Injectable({ providedIn: 'root' })
export class PreloadPages implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (!route.data?.['preload']) return EMPTY;
    return timer(FIRST_PAGE_MS).pipe(
      switchMap(() => idle),
      switchMap(() => (navigator.onLine ? of(null) : fromEvent(window, 'online').pipe(take(1)))),
      switchMap(load),
      catchError(() => EMPTY),
    );
  }
}
