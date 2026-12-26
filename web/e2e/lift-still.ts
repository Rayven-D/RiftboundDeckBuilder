/** H-1898: a raised card or button keeps the pointer on the rows it left. Used by lift-still-h1898.e2e.ts and .emu.ts. */
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The pointer on each of the `rise` lowest rows of `raised`: it rises once by `rise` px, stays there hovered for 60
 * frames while the pointer moves along the row, and a press there lands on `press`. The row under it is not its own, and
 * it drops when the pointer leaves.
 * `edge`: rows at the bottom that no press reaches at rest either (the tile's own border around its link).
 */
export async function expectStill(page: Page, kind: string, raised: Locator, press: Locator, rise: number, edge = 0): Promise<void> {
  await raised.scrollIntoViewIfNeeded();
  // The kept rows are drawn with its ::after: it must have none of its own.
  await page.mouse.move(2, 2);
  expect(await raised.evaluate((el) => getComputedStyle(el, '::after').content), `${kind}: no ::after of its own`).toBe('none');
  // Its bottom edge on a whole pixel: at a fraction an element keeps the pointer by itself (H-1897).
  await raised.evaluate((el) => {
    const { bottom } = el.getBoundingClientRect();
    if (getComputedStyle(el).position !== 'fixed') Object.assign(el.parentElement!.style, { position: 'relative', top: `${Math.round(bottom) - bottom}px` });
  });
  await page.waitForTimeout(500);
  const rest = (await raised.boundingBox())!;
  const bottom = Math.round(rest.y + rest.height);
  const x = Math.round(rest.x + rest.width / 2);
  const holds = (el: Locator, y: number) => el.evaluate((e, at) => e.contains(document.elementFromPoint(at.x, at.y)), { x, y: y + 0.5 });

  for (let row = 1; row <= rise; row++) {
    const y = bottom - row;
    expect(await holds(raised, y), `${kind}, row ${row}: under the pointer at rest`).toBe(true);
    await page.mouse.move(x, y + 0.5);
    await page.waitForTimeout(500); // the lift itself: at most --dur-med
    // A hand is never quite still: with a pointer that does not move at all Chrome may not notice that the card has left
    // it, so it goes one pixel to and fro along the row while the frames are watched.
    const watched = raised.evaluate(async (el) => {
      const frames = new Set<string>();
      for (let n = 0; n < 60; n++) {
        await new Promise((r) => requestAnimationFrame(r));
        frames.add(`${Math.round(el.getBoundingClientRect().bottom * 100) / 100} ${el.matches(':hover')}`);
      }
      return [...frames];
    });
    for (let n = 1; n <= 12; n++) {
      await page.mouse.move(x + (n % 2), y + 0.5);
      await page.waitForTimeout(60);
    }
    const seen = await watched;
    expect.soft(seen, `${kind}, row ${row}`).toEqual([`${bottom - rise} true`]);
    if (row > edge) expect.soft(await holds(press, y), `${kind}, row ${row}: a press there`).toBe(true);
    expect.soft(await holds(raised, bottom), `${kind}: the row under it`).toBe(false);
    await page.mouse.move(2, 2);
    await expect.poll(async () => Math.round((await raised.boundingBox())!.y - rest.y), kind).toBe(0);
  }
}
