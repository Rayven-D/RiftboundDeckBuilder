/** H-2160 (SPEC-012 LOG-001, SPEC-010 SYNC-104 (a)): What's new and Privacy notice are loaded in the background, and only they. */
import type { Route } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { PreloadPages } from './preload-pages';

describe('PreloadPages (H-2160)', () => {
  const marked: Route = { path: 'a', data: { preload: true } };
  let online = true;
  let loads: number;
  const load = (): Observable<unknown> => {
    loads++;
    return of(null);
  };

  beforeEach(() => {
    loads = 0;
    online = true;
    vi.useFakeTimers();
    vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
    vi.stubGlobal('requestIdleCallback', undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("LOG-001, SYNC-104 (a) / H-2160: exactly What's new and Privacy notice are marked", () => {
    expect(routes.filter((r) => r.data?.['preload']).map((r) => r.path)).toEqual(['changelog', 'privacy']);
  });

  it('H-2160: a marked page is loaded once the first page had its time and the browser is idle; another page never', () => {
    const whenIdle: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (done: () => void) => {
      return whenIdle.push(done);
    });
    new PreloadPages().preload({ path: 'b' }, load).subscribe();
    new PreloadPages().preload(marked, load).subscribe();
    vi.advanceTimersByTime(1000);
    expect(whenIdle).toHaveLength(0);
    vi.advanceTimersByTime(60_000);
    expect(loads).toBe(0);
    expect(whenIdle).toHaveLength(1);
    whenIdle[0]();
    expect(loads).toBe(1);
  });

  it('H-2160: without requestIdleCallback (Safari) the time alone decides', () => {
    new PreloadPages().preload(marked, load).subscribe();
    expect(loads).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(loads).toBe(1);
  });

  it('H-2160: offline nothing is tried; back online the page is loaded once', () => {
    online = false;
    new PreloadPages().preload(marked, load).subscribe();
    vi.advanceTimersByTime(60_000);
    expect(loads).toBe(0);
    online = true;
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
    expect(loads).toBe(1);
  });

  it('H-2160: a failed load is no error, and the router can ask again', () => {
    const ended = vi.fn();
    const failed = vi.fn();
    new PreloadPages().preload(marked, () => throwError(() => new TypeError('Failed to fetch'))).subscribe({ complete: ended, error: failed });
    vi.advanceTimersByTime(5000);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(failed).not.toHaveBeenCalled();
  });
});
