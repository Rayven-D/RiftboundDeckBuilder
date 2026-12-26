import { type Injector, afterNextRender } from '@angular/core';

/**
 * H-2154: a press on Previous card or Next card that reaches the end switches that button off under its own focus, which
 * would then be lost. The focus goes to the other button of the pair. `press` is the click; a step by key passes none, so it
 * never moves the focus. With no button of the pair left to press nothing happens. An Enter still held down does nothing on
 * the other button until it is let go, else its repeats would step back and forth.
 */
export function keepStepFocus(press: Event | undefined, injector: Injector): void {
  const pressed = press?.currentTarget as HTMLButtonElement | null | undefined;
  if (!pressed || document.activeElement !== pressed) return;
  afterNextRender(
    () => {
      const at = document.activeElement;
      if (!pressed.disabled || (at !== pressed && at !== document.body)) return;
      const other = pressed.parentElement?.querySelector<HTMLButtonElement>(
        'button[aria-label="Previous card"]:enabled, button[aria-label="Next card"]:enabled',
      );
      if (!other) return;
      other.focus({ preventScroll: true });
      const held = (e: KeyboardEvent) => {
        if (!e.repeat) other.removeEventListener('keydown', held);
        else if (e.key === 'Enter') e.preventDefault();
      };
      other.addEventListener('keydown', held);
    },
    { injector },
  );
}
