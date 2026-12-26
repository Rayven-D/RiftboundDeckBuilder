import { PlatformNavigation } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { watchRefusedBack } from '../refused-back';

/**
 * H-1970: starts `watchRefusedBack` as app.config.ts does, on the fake Navigation API that Angular's test module puts behind
 * `Location` (a push drops the forward entries, a Back arrives in a task of its own). Call it before the first page is made.
 */
export function startRefusedBack(): Navigation {
  const navigation = TestBed.inject(PlatformNavigation) as unknown as Navigation;
  TestBed.runInInjectionContext(() => watchRefusedBack(navigation));
  return navigation;
}
