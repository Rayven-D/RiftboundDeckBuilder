import { Injector, afterNextRender, effect, inject } from '@angular/core';

/**
 * H-1889 (Brief H-830 §7.4, §10 (4); WCAG 2.4.3): when the control that had focus leaves the page, focus goes to the
 * page's h1, never to `<body>`.
 */

/** Nothing on the page has focus (the focused control was removed). */
export function focusLost(): boolean {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
}

/** Focuses the h1 in `root`; false when there is none (yet). */
export function focusHeading(root: ParentNode = document): boolean {
  const h1 = root.querySelector<HTMLElement>('main h1') ?? root.querySelector<HTMLElement>('h1');
  if (!h1) return false;
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  h1.focus();
  return true;
}

/**
 * FRND-074 (c): Try again keeps focus while the load runs. Once its banner leaves (`showing` turns false) with the
 * focused button in it, focus goes to the page's h1. Call it in the page's constructor.
 *
 * The effect runs before the page's template is checked, so the button is still there to ask about.
 */
export function headingAfterBanner(selector: string, showing: () => boolean): void {
  const injector = inject(Injector);
  effect(() => {
    if (showing() || !document.activeElement?.closest(selector)) return;
    afterNextRender(
      () => {
        if (focusLost()) focusHeading();
      },
      { injector },
    );
  });
}

/** About 2 s at 60 frames a second. */
const LANDING_FRAMES = 120;

/**
 * After a navigation: focuses the h1 of the page you land on. The router reports the navigation before that page has
 * rendered (its code may still load, and the route transition runs), so this waits until the page being left (`leaving`)
 * is gone and the new h1 is there. It stops when the user has focused something in the meantime.
 */
export function focusLandedHeading(leaving: HTMLElement): void {
  let left = LANDING_FRAMES;
  const step = () => {
    if (!leaving.isConnected && (!focusLost() || focusHeading())) return;
    if (--left > 0) requestAnimationFrame(step);
  };
  step();
}
