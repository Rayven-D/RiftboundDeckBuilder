/** How long a view transition may keep the page frozen once its DOM update is done (ready came after 3 to 180 ms). */
export const STALLED_AFTER_MS = 1000;

/**
 * H-799: while a view transition waits for the frame of its new state, the page draws nothing. When the viewport
 * changes in that wait (a phone turned, a window resized), Chromium sometimes never produces that frame and the page
 * stays frozen until its own 4 s limit. Skipping the transition draws the new page at once; the DOM update has
 * already run, so nothing is lost but the animation. An update that fails or is still running is left alone.
 */
export function skipIfStalled(transition: Pick<ViewTransition, 'ready' | 'updateCallbackDone' | 'skipTransition'>): void {
  let settled = false;
  const settle = () => {
    settled = true;
  };
  transition.ready.then(settle, settle);
  transition.updateCallbackDone.then(
    () => setTimeout(() => !settled && transition.skipTransition(), STALLED_AFTER_MS),
    () => undefined, // reported by whoever started the transition
  );
}
