import { InjectionToken } from '@angular/core';

/** Tests only: replaces the read of `prices/standins` (`src/test-providers.ts`); not provided in the app. */
export const STAND_IN_READER = new InjectionToken<() => Promise<unknown>>('STAND_IN_READER');
