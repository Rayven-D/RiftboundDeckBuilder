import { InjectionToken, type Signal, signal } from '@angular/core';

/**
 * SPEC-007 COLL-143 (H-1765): the Riot printing ids that have a promo version, for `hasPromoVersion`; null while no list
 * is held, so no printing has one. The list is field `promo` of `prices/standins`; nothing reads that document yet.
 */
export const PROMO_PRINTINGS = new InjectionToken<Signal<readonly string[] | null>>('PROMO_PRINTINGS', {
  providedIn: 'root',
  factory: () => signal(null),
});
