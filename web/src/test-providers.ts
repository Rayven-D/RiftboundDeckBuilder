/**
 * Providers every `ng test` TestBed starts with (angular.json `test.options.providersFile`). H-1513: a page that shows
 * prices asks for the price document; without this each page spec would load the Firebase SDK and try a network read.
 * The default answer is "no price document" (SPEC-021 PRICE-101: prices off). A spec's own provider wins.
 */
import type { Provider } from '@angular/core';
import { PRICE_READER } from './app/core/prices/price-notice';

const providers: Provider[] = [{ provide: PRICE_READER, useValue: async () => null }];
export default providers;
