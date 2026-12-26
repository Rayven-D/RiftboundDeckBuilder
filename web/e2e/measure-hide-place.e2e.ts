/** Measuring only, never merge (H-2184): where Hide from friends stands in a card's details before and after, and what a second press reaches. */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredSharing } from '../src/app/shared/storage/records';
import { W, WATER, binderSeed, openBinder } from './binder-seed';
import { readStored } from './deck-seeds';
import { pressBoth } from './double-press';
import type { Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await binderSeed();
});
const card = (page: Page) => page.locator('app-card-dialog');
const button = (page: Page) => card(page).getByRole('button', { name: /^(Hide from|Show to) friends$/ });

async function say(page: Page, what: string): Promise<void> {
  const s = await page.evaluate(() => {
    const r = (e: Element | null | undefined) => {
      const b = e?.getBoundingClientRect();
      return b ? `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}` : '-';
    };
    const root = document.querySelector('app-card-dialog')!;
    const b = [...root.querySelectorAll('button')].find((x) => /^(Hide from|Show to) friends$/.test(x.textContent!.trim().replace(/\s+/g, ' ')));
    const scrolls: string[] = [];
    for (let e: Element | null = b ?? root; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible') scrolls.push(`${e.className.toString().split(' ')[0] || e.tagName} ${Math.round(e.scrollTop)}/${e.scrollHeight - e.clientHeight}`);
    return `button ${r(b)}; dialog ${r(root.closest('mat-dialog-container'))}; scroll ${scrolls.join(', ') || 'none'}; focus ${document.activeElement?.textContent?.trim().slice(0, 20) || document.activeElement?.tagName}`;
  });
  const h = (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))?.hiddenCards[WATER]?.h ?? false;
  console.log(`MEASURE ${page.viewportSize()!.width}x${page.viewportSize()!.height} ${what}: hidden ${h}; ${s}`);
}

for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 390, height: 844 }])
  for (const by of ['Enter', 'mouse'] as const)
    test(`measure ${size.width} ${by}`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __hits: string[] };
        w.__hits = [];
        for (const t of ['mousedown', 'click'] as const)
          window.addEventListener(t, (e) => w.__hits.push(`${t} ${Math.round(e.timeStamp)} ${Math.round(e.clientX)},${Math.round(e.clientY)} on ${((e.target as Element).closest('button,a,input,label') ?? (e.target as Element)).textContent!.trim().slice(0, 40) || (e.target as Element).tagName}`), true);
      });
      await openBinder(page, seed, size, '/collection?q=wielder');
      await page.locator(`button.tile[data-entry="p:${W}"]`).click();
      await expect(button(page)).toBeAttached();
      await page.waitForTimeout(800);
      await say(page, `${by} opened`);
      await button(page).scrollIntoViewIfNeeded();
      if (by === 'Enter') await button(page).focus();
      await page.waitForTimeout(400);
      await say(page, `${by} in view`);
      if (by === 'Enter') await page.keyboard.press('Enter');
      else {
        const b = (await button(page).boundingBox())!;
        await page.evaluate(() => void ((window as unknown as { __hits: string[] }).__hits = []));
        await pressBoth(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
      }
      for (const ms of [50, 250, 700, 7000]) {
        await page.waitForTimeout(ms);
        await say(page, `${by} after pressing, +${ms} ms`);
      }
      if (by === 'mouse') console.log(`MEASURE ${size.width} hits: ${(await page.evaluate(() => (window as unknown as { __hits: string[] }).__hits)).join(' | ')}`);
      await button(page).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      await say(page, `${by} then Enter`);
    });
