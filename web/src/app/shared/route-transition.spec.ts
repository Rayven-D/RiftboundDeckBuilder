import { NavigationEnd, NavigationStart, type Event as RouterEvent } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { readyForDialog, routeSettled, trackRouteTransition } from './route-transition';

/** H-1322: a dialog the app opens on its own waits for the running navigation and its view transition. */
function fakeRouter(navigating: boolean) {
  const events = new Subject<RouterEvent>();
  const router = { nav: navigating, currentNavigation: () => (router.nav ? ({} as never) : null), events };
  return router;
}

const settledFlag = (p: Promise<void>) => {
  const s = { done: false };
  void p.then(() => (s.done = true));
  return s;
};
const tick = () => new Promise((r) => setTimeout(r, 10));

describe('routeSettled (H-1322)', () => {
  it('H-1322 resolves at once with no navigation and no transition running', async () => {
    const s = settledFlag(routeSettled(fakeRouter(false)));
    await tick();
    expect(s.done).toBe(true);
  });

  it('H-1322 waits for a running route view transition to finish', async () => {
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    const s = settledFlag(routeSettled(fakeRouter(false)));
    await tick();
    expect(s.done).toBe(false);
    finish();
    await tick();
    expect(s.done).toBe(true);
  });

  it('H-1322 a failed transition also settles', async () => {
    let fail!: (e: unknown) => void;
    trackRouteTransition(new Promise<void>((_, rej) => (fail = rej)));
    const s = settledFlag(routeSettled(fakeRouter(false)));
    await tick();
    expect(s.done).toBe(false);
    fail(new Error('skipped'));
    await tick();
    expect(s.done).toBe(true);
  });

  it('H-1322 waits for the running navigation to end, then for the transition it started', async () => {
    const router = fakeRouter(true);
    const s = settledFlag(routeSettled(router));
    router.events.next(new NavigationStart(1, '/'));
    await tick();
    expect(s.done).toBe(false);
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r))); // the router starts it before NavigationEnd
    router.nav = false;
    router.events.next(new NavigationEnd(1, '/?mode=signIn', '/'));
    await tick();
    expect(s.done).toBe(false);
    finish();
    await tick();
    expect(s.done).toBe(true);
  });
});

describe('readyForDialog (H-1505)', () => {
  it('H-1505 waits for the open dialog to close, then for a navigation started meanwhile', async () => {
    const router = fakeRouter(false);
    const afterAllClosed = new Subject<void>();
    const dialog = { openDialogs: [{}] as unknown[], afterAllClosed };
    let ready: boolean | null = null;
    void readyForDialog(dialog, router).then((r) => (ready = r));
    await tick();
    expect(ready).toBeNull();
    router.nav = true;
    dialog.openDialogs = [];
    afterAllClosed.next();
    await tick();
    expect(ready).toBeNull();
    router.nav = false;
    router.events.next(new NavigationEnd(1, '/decks', '/decks'));
    await tick();
    expect(ready).toBe(true);
  });

  it('H-1505 resolves false when the app is torn down while a dialog is open', async () => {
    const afterAllClosed = new Subject<void>();
    const p = readyForDialog({ openDialogs: [{}], afterAllClosed }, fakeRouter(false));
    afterAllClosed.complete();
    expect(await p).toBe(false);
  });
});
