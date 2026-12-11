import { routeTransitionRunning } from './route-transition';
import { type Box, landingControl, recordControls } from './fade-click';
import { skipIfStalled } from './stalled-transition';

/**
 * Brief H-733 (helper for S1, S3, S5): a view transition for one in-page change, styled by `className`.
 *
 * Runs `update` directly (and synchronously) when the browser has no `document.startViewTransition`, under
 * `prefers-reduced-motion: reduce` (no frozen-input window either, §5), while another view transition runs (a route
 * change or another scoped one: the animation is dropped, never the update, §6.3), or while a CDK overlay (a dialog,
 * a menu, a notice) is open (adding or animating an overlay during a view transition crashed Chromium in the H-699
 * e2e, so overlays and view transitions never mix). Otherwise `className` is on <html> for the transition's lifetime
 * (like `vt-instant`), which picks the CSS for that kind of transition, and `update` runs inside it. `update` must
 * leave the DOM in its new state when it returns (render with `ApplicationRef.tick()`).
 *
 * Returns a promise that resolves once `update` has run. `onFinished` runs once the transition is over (at once
 * after `update` when nothing animated), e.g. to take temporary `view-transition-name`s off again.
 *
 * SPEC-005 OWN-162 (H-806, H-814): while the transition runs its picture covers the page and every click lands on
 * <html>. The first such click ends the transition and reaches the element under it in the live page, as one `click`
 * with the same point, button and modifiers (focus moves to the control, as a real click would), but only when the
 * control there is the same node, in the same place, as just before the update (`landingControl`); otherwise nothing
 * is activated. A drag is not a click, and keys never end the transition. (`pointer-events: none` on the picture was
 * tried and did not let the click through in Chromium.)
 */
export function startScopedTransition(
  update: () => void,
  className: string,
  doc: Document | undefined = globalThis.document,
  onFinished?: () => void,
): Promise<void> {
  if (!canAnimate(doc)) {
    update();
    onFinished?.();
    return Promise.resolve();
  }
  const root = doc!.documentElement;
  scoped++;
  root.classList.add(className);
  let ran = false;
  let before: Map<Element, Box> | null = null;
  const run = () => {
    if (ran) return;
    ran = true;
    before = recordControls(doc!);
    update();
  };
  try {
    const t = doc!.startViewTransition!(run);
    let down: { x: number; y: number } | null = null;
    const onDown = (e: MouseEvent) => {
      if (e.target !== root) return;
      down = { x: e.clientX, y: e.clientY };
      e.preventDefault(); // a press on the picture must not move focus (OWN-162 (d): no focus change)
    };
    const onClick = (e: MouseEvent) => {
      if (e.target !== root || (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > DRAG_PX)) return;
      stop();
      t.skipTransition();
      const hit = doc!.elementFromPoint(e.clientX, e.clientY);
      const control = before && landingControl(hit, e.clientX, e.clientY, before);
      if (!control) return;
      (control as HTMLElement).focus?.({ preventScroll: true });
      hit!.dispatchEvent(new MouseEvent('click', e));
    };
    root.addEventListener('mousedown', onDown);
    root.addEventListener('click', onClick);
    const stop = () => {
      root.removeEventListener('mousedown', onDown);
      root.removeEventListener('click', onClick);
    };
    const done = () => {
      scoped--;
      stop();
      root.classList.remove(className);
      onFinished?.();
    };
    t.finished.then(done, done);
    // A skipped transition (e.g. the tab was hidden) still runs the update; swallow its rejections.
    t.ready.catch(() => undefined);
    skipIfStalled(t);
    return t.updateCallbackDone.then(
      () => undefined,
      () => run(),
    );
  } catch {
    scoped--;
    root.classList.remove(className);
    run();
    onFinished?.();
    return Promise.resolve();
  }
}

/** A press that moved farther than this before it was let go is a drag, not a click (OWN-162 (c)). */
const DRAG_PX = 10;

/** Scoped transitions that have not finished yet. */
let scoped = 0;

/** Whether a scoped transition may animate now (see `startScopedTransition`). */
export function canAnimate(doc: Document | undefined = globalThis.document): boolean {
  if (!doc || typeof doc.startViewTransition !== 'function') return false;
  if (doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true) return false;
  if (scoped > 0 || routeTransitionRunning()) return false;
  if ((doc as Document & { activeViewTransition?: unknown }).activeViewTransition) return false;
  // Tooltips and notices are overlays too, but they never block: the theme toggle's own tooltip is usually up when it
  // is clicked, and an info notice can stay for minutes. Dialogs, menus and select panels do.
  return !doc.querySelector('.cdk-overlay-pane:not(.mat-mdc-tooltip-panel):not(:has(> .mat-mdc-snack-bar-container))');
}

/** True when reduced motion is asked for (or nothing can say: then nothing moves). */
export function reducedMotion(doc: Document | undefined = globalThis.document): boolean {
  return doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
}
