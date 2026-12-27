import { type Injector, afterNextRender } from '@angular/core';

/**
 * Runs a change that redraws a list in a new order (H-1776: the catalog swapped under an open page). The browser drops the
 * focus of a control that is moved, so it gets it back, without scrolling. A card tile that moved to another row of
 * `app-tile-rows` is a new element: its focus goes to the one with the same `data-entry`.
 */
export function keepingFocus(injector: Injector, change: () => void): void {
  const held = document.activeElement;
  change();
  afterNextRender(
    () => {
      if (!(held instanceof HTMLElement) || document.activeElement !== document.body) return;
      const entry = held.dataset['entry'];
      const now = held.isConnected || !entry ? held : document.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entry)}"]`);
      now?.focus({ preventScroll: true });
    },
    { injector },
  );
}
