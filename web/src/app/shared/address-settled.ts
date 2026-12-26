import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, type Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { dialogEntryRemoved } from './dialog-history';

type Ended = NavigationEnd | NavigationCancel | NavigationError | NavigationSkipped;
const hasEnded = (e: unknown): e is Ended =>
  e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError || e instanceof NavigationSkipped;

/**
 * H-2177: call it from a closing sheet before writing filters to the address. The router never saw an earlier `replaceState`
 * (a search, a sort, a filter), so when the sheet's history entry goes it navigates, and the page reads its filters from the
 * address again: filters set before that has ended are lost. The caller checks whether its page is still there.
 */
export async function addressSettled(router: Pick<Router, 'currentNavigation' | 'events'>): Promise<void> {
  await dialogEntryRemoved();
  let running = router.currentNavigation();
  while (running) {
    // In the same step as the check, so no end is missed. Null: the app is gone. Replaced by a newer one: wait for that.
    const end = await firstValueFrom(router.events.pipe(filter(hasEnded)), { defaultValue: null });
    running = router.currentNavigation();
    if (!end || running?.id === end.id) return;
  }
}
