import { Directive } from '@angular/core';

/** A double press is over by now (H-2122). Both presses count from the pointer, so a slow save changes nothing. */
export const SECOND_PRESS_MS = 400;
/** How far from the first press the second one may land and still be the same double press. */
export const SECOND_PRESS_PX = 24;
/** When the listener goes: later than the window, for a press that waited while the page was busy. */
const LISTEN_MS = 1000;

let stop: (() => void) | undefined;

/**
 * H-2122, H-2123: the second press of a double press on a button that opens the next step or closes its dialog does
 * nothing. It would land on what stands there now: the next step's button, the backdrop, the tab bar under a closed
 * sheet. For `SECOND_PRESS_MS` after `press`, a pointer press within `SECOND_PRESS_PX` of it is taken off before anything
 * else sees it (its mousedown too, so focus stays). Elsewhere, later, or by keyboard or screen reader (`detail` 0): untouched.
 */
export function ignoreSecondPress(press: MouseEvent): void {
  if (press.detail === 0) return;
  stop?.();
  const swallow = (e: MouseEvent) => {
    if (e.detail === 0 || e.timeStamp - press.timeStamp > SECOND_PRESS_MS) return;
    if (Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > SECOND_PRESS_PX) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('mousedown', swallow, true);
  window.addEventListener('click', swallow, true);
  const timer = setTimeout(() => stop?.(), LISTEN_MS);
  stop = () => {
    clearTimeout(timer);
    window.removeEventListener('mousedown', swallow, true);
    window.removeEventListener('click', swallow, true);
    stop = undefined;
  };
}

/** `appOnePress` on a button: `ignoreSecondPress` for each press on it. */
@Directive({ selector: '[appOnePress]', host: { '(click)': 'pressed($event)' } })
export class OnePress {
  protected readonly pressed = ignoreSecondPress;
}
