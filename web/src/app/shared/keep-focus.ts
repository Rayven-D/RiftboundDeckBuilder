import { type Injector, afterNextRender } from '@angular/core';

/**
 * Runs a change that redraws a list in a new order (H-1776: the catalog swapped under an open page). The browser drops the
 * focus of a control that is moved, so it gets it back, without scrolling.
 */
export function keepingFocus(injector: Injector, change: () => void): void {
  const held = document.activeElement;
  change();
  afterNextRender(
    () => {
      if (held instanceof HTMLElement && held.isConnected && document.activeElement === document.body) held.focus({ preventScroll: true });
    },
    { injector },
  );
}
