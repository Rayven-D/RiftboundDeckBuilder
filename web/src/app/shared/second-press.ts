import { Directive } from '@angular/core';

/** A double press is over by now (H-2122). Both presses count from the pointer, so a slow page changes nothing. */
export const SECOND_PRESS_MS = 400;
/** How far from the first press the second one may land and still be the same double press. */
export const SECOND_PRESS_PX = 24;

/** A page that comes later than this after the press doesn't belong to it any more (H-2143). */
const PAGE_LOAD_MS = 2000;

type Press = Pick<MouseEvent, 'timeStamp' | 'clientX' | 'clientY'>;

/** The last pointer click that got through. */
let last: Press | null = null;
/** The click that opened, closed or changed something: its second press does nothing. */
let armed: Press | null = null;
/** When a dialog last began to close, on the clock of an event's `timeStamp`. */
let closingAt = -Infinity;

function onPress(e: MouseEvent): void {
  if (e.detail === 0) return; // Enter, Space, a screen reader
  if (armed && e.timeStamp - armed.timeStamp <= SECOND_PRESS_MS && Math.hypot(e.clientX - armed.clientX, e.clientY - armed.clientY) <= SECOND_PRESS_PX) {
    e.preventDefault();
    e.stopImmediatePropagation();
  } else if (e.type === 'click') {
    last = { timeStamp: e.timeStamp, clientX: e.clientX, clientY: e.clientY };
    // H-2151: an item closes its menu, and the page lies under it. The card filters stay open for one press after another.
    const item = e.target instanceof Element ? e.target.closest('.mat-mdc-menu-item') : null;
    if (item && !item.closest('.search-menu')) armed = last;
  }
}

/** Listens for the page's life, before everything else. Called again it adds nothing: a window has a listener once. */
export function watchPresses(): void {
  window.addEventListener('mousedown', onPress, true);
  window.addEventListener('click', onPress, true);
  window.addEventListener('keydown', forgetPress, true);
}

/**
 * H-2122 to H-2132: the second press of a double press on something that opens, closes or changes a step does nothing.
 * It would land on what stands there now: a question's Delete, the backdrop, the tab bar under a closed sheet. For
 * `SECOND_PRESS_MS` after the last click, a pointer press within `SECOND_PRESS_PX` of it is taken off before anything else
 * sees it (its mousedown too, so focus stays). Elsewhere, later, or by keyboard or screen reader: untouched.
 * `AppDialog` calls it for every dialog, sheet and question; within one dialog or without any, `appOnePress` does; a menu's
 * item needs neither (`onPress`).
 */
export function armSecondPress(): void {
  armed = last;
}

/**
 * H-2143: a page that has to load first has drawn what can be pressed, so the double press that led to it may land there only
 * now: the `SECOND_PRESS_MS` count from here, for the place of that press only.
 */
export function pageDrawn(): void {
  const now = performance.now();
  if (last && now - last.timeStamp <= PAGE_LOAD_MS) armed = { ...last, timeStamp: now };
}

/**
 * H-2128: a key, or a Back by the user (dialog-history.ts), ends the double press: the next press answers what it did. The last
 * press goes too, or the close that follows would take it as its own.
 */
export function forgetPress(): void {
  last = armed = null;
}

/** A dialog begins to close: before a sheet slides out, and when Material closes one. */
export function dialogClosing(): void {
  armSecondPress();
  closingAt = performance.now();
}

/** How long before `time` a dialog last began to close (H-2128); negative when it began later. */
export function sinceDialogClosing(time: number): number {
  return time - closingAt;
}

/** `appOnePress` on a button whose press changes the step in its dialog, takes the button away without a dialog, or turns it into its opposite (Select all). */
@Directive({ selector: '[appOnePress]', host: { '(click)': 'pressed()' } })
export class OnePress {
  protected readonly pressed = armSecondPress;

  constructor() {
    watchPresses();
  }
}
