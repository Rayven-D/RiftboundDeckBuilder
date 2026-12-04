/**
 * SPEC-005 OWN-162 (d), (e): which control a click made during an in-page fade may reach ("same control, same place").
 *
 * Just before the fade's DOM update, `recordControls` notes the viewport box of every control on screen (the before
 * box). At the click, `landingControl` takes C, the nearest control at or above the element hit in the live page, and
 * returns it only if C was recorded, and the point is inside both its before box and its box now. Otherwise the click
 * activates nothing: a control that moved or appeared under the point, or replaced another there, is a wrong control.
 */

/** A box in viewport coordinates. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** OWN-162 (d): elements that can be activated, besides those with a `tabindex` of 0 or more. */
const ACTIVATABLE =
  'a[href], button, input, select, textarea, summary, ' +
  '[role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"]';
const CONTROL = `${ACTIVATABLE}, [tabindex]`;

/** A non-disabled control (OWN-162 (d)). */
export function isControl(el: Element): boolean {
  if (el.matches(':disabled')) return false;
  return el.matches(ACTIVATABLE) || (el.hasAttribute('tabindex') && (el as HTMLElement).tabIndex >= 0);
}

/** The nearest control at or above `el`, or null. */
export function controlAt(el: Element | null): Element | null {
  for (let e = el; e; e = e.parentElement) if (isControl(e)) return e;
  return null;
}

export const inBox = (b: Box, x: number, y: number): boolean => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;

/**
 * The before box of every control whose box meets the viewport. Not recorded: a control that is inert or inside an
 * inert element, has `visibility: hidden` or `display: none`, or has no layout box (opacity is not looked at).
 */
export function recordControls(doc: Document): Map<Element, Box> {
  const view = doc.defaultView;
  const width = view?.innerWidth ?? 0;
  const height = view?.innerHeight ?? 0;
  const boxes = new Map<Element, Box>();
  for (const el of doc.querySelectorAll(CONTROL)) {
    if (!isControl(el) || el.closest('[inert]') || el.getClientRects().length === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.right < 0 || r.bottom < 0 || r.left > width || r.top > height) continue;
    if (view?.getComputedStyle(el).visibility === 'hidden') continue;
    boxes.set(el, { left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return boxes;
}

/** OWN-162 (d) (1) to (3): the control the click at (x, y) on `hit` may activate, or null when nothing is activated. */
export function landingControl(hit: Element | null, x: number, y: number, before: ReadonlyMap<Element, Box>): Element | null {
  const c = controlAt(hit);
  const was = c && before.get(c);
  return was && inBox(was, x, y) && inBox(c.getBoundingClientRect(), x, y) ? c : null;
}
