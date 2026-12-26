import { type Router } from '@angular/router';
import { dialogEntryRemoved } from './dialog-history';

/**
 * H-2177: call it from a closing sheet before writing filters to the address. The router never saw an earlier `replaceState`
 * (a search, a sort, a filter), so when the sheet's history entry goes it navigates, and the page reads its filters from the
 * address again: filters set before that has ended are lost. The caller checks whether its page is still there.
 */
export async function addressSettled(router: Pick<Router, 'currentNavigation' | 'events'>): Promise<void> {
  await dialogEntryRemoved();
  void router;
}
