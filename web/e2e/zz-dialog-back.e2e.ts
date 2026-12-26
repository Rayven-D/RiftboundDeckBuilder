/** Measuring only, never merge: what a navigation meets that starts while a closed dialog's history entry is being taken off. */
import { expect, test, type Page } from '@playwright/test';
import { READY, deckSeed, openSeeded } from './deck-seeds';

let seed: Awaited<ReturnType<typeof deckSeed>>;
test.beforeAll(async () => {
  seed = await deckSeed();
});

async function openRename(page: Page): Promise<void> {
  await openSeeded(page, seed, { width: 1440, height: 900 }, `/decks/${READY.id}`);
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Rename', exact: true }).click();
  await expect(page.locator('mat-dialog-container')).toBeVisible();
  await page.waitForTimeout(700);
}
const cancel = (page: Page) => page.locator('mat-dialog-container').getByRole('button', { name: 'Cancel', exact: true }).click();

// -1: in the same task as history.back(); otherwise ms after it.
for (const wait of [-1, 0, 2, 5, 10, 20, 50])
  test(`link pressed ${wait} ms after the app's own history.back()`, async ({ page }) => {
    test.setTimeout(120_000);
    for (let i = 0; i < 5; i++) {
      await openRename(page);
      await page.evaluate((ms) => {
        const w = window as unknown as { log: [string, number][] };
        w.log = [];
        const note = (what: string) => w.log.push([what, Math.round(performance.now() * 10) / 10]);
        const back = history.back.bind(history);
        addEventListener('popstate', () => note('popstate'));
        const push = history.pushState.bind(history);
        history.pushState = (...a) => {
          note(`push ${String(a[2])}`);
          push(...a);
        };
        history.back = () => {
          note('back');
          back();
          const press = () => {
            note('press');
            document.querySelector<HTMLElement>('#app-sidebar a[href="/collection"]')!.click();
          };
          if (ms < 0) press();
          else setTimeout(press, ms);
        };
      }, wait);
      await cancel(page);
      await page.waitForTimeout(2500);
      const log = await page.evaluate(() => (window as unknown as { log: [string, number][] }).log);
      const from = log[0]?.[1] ?? 0;
      console.log(`SOFT wait=${wait} ends=${new URL(page.url()).pathname} ${log.map(([w, t]) => `${w}@${(t - from).toFixed(1)}`).join(' ')}`);
    }
  });

for (const settled of [false, true])
  test(`page.goto right after the dialog has gone, waiting for its entry: ${settled}`, async ({ page }) => {
    test.setTimeout(300_000);
    let aborted = 0;
    for (let i = 0; i < 20; i++) {
      await openRename(page);
      await cancel(page);
      await expect(page.locator('mat-dialog-container')).toBeHidden();
      if (settled) await expect.poll(() => page.evaluate(() => 'riftDialog' in ((history.state as object | null) ?? {}))).toBe(false);
      await page.goto('/decks').catch((e: Error) => {
        aborted++;
        console.log(`HARD settled=${settled} ${e.message.split('\n')[0]}`);
      });
    }
    console.log(`HARD settled=${settled} aborted ${aborted} of 20`);
  });
