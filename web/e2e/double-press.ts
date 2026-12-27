/** H-2122 to H-2132: real presses one after another, and what lies where they land. */
import { expect, type Locator, type Page } from '@playwright/test';

export interface Spot {
  x: number;
  y: number;
}
export type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;

export async function middleOf(l: Locator): Promise<Spot> {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** The middle of the largest part of `first` that one of the others covers too, at least 4 px each way. */
export function overlap(first: Box, others: readonly Box[], what: string): Spot {
  const parts = others.map((o) => {
    const [x, y] = [Math.max(first.x, o.x), Math.max(first.y, o.y)];
    return { x, y, w: Math.min(first.x + first.width, o.x + o.width) - x, h: Math.min(first.y + first.height, o.y + o.height) - y };
  });
  const best = parts.sort((p, q) => Math.min(q.w, q.h) - Math.min(p.w, p.h))[0];
  expect(Math.min(best.w, best.h), `${what}: overlap of ${JSON.stringify(first)} and ${JSON.stringify(others)}`).toBeGreaterThanOrEqual(4);
  return { x: best.x + best.w / 2, y: best.y + best.h / 2 };
}

/** What a press at the spot would reach now. */
export const under = (page: Page, at: Spot) =>
  page.evaluate(({ x, y }) => {
    const e = document.elementFromPoint(x, y);
    if (e?.closest('.tab-bar')) return 'the tab bar';
    if (e?.closest('.cdk-overlay-backdrop')) return 'the backdrop';
    if (e?.closest('app-collection-tile')) return 'a tile';
    return e?.closest('button')?.textContent?.trim() ?? e?.tagName ?? '';
  }, at);

/**
 * Presses the places one after another, `gap` ms apart, as a hand does: nothing waits for the page in between, so a slow page
 * gets the presses at the same times.
 */
export async function pressEach(page: Page, spots: readonly Spot[], gap = 130, touch = false): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const press = ({ x, y }: Spot, clickCount: number) =>
    touch
      ? [
          cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
          cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
        ]
      : [
          cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
          cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount }),
          cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount }),
        ];
  const sent: Promise<unknown>[] = [];
  let count = 0;
  for (const [i, spot] of spots.entries()) {
    if (i) await new Promise((r) => setTimeout(r, gap));
    count = spot === spots[i - 1] ? count + 1 : 1;
    sent.push(...press(spot, count));
  }
  await Promise.all(sent);
  await cdp.detach();
}

export const pressBoth = (page: Page, first: Spot, second: Spot = first, gap = 130, touch = false): Promise<void> =>
  pressEach(page, [first, second], gap, touch);
