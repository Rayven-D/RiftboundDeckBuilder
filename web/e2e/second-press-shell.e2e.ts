/**
 * Double presses found in the Shell sweep of 2026-12-26, at 390, the second press 250 ms after the first in the same place: Undo
 * in a notice, which lies over the theme button, and Sign in. Firebase and pictures blocked. The signed-in ones are in
 * second-press-shell.emu.ts; the rule itself: second-press.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { READY, deckCount, deckSeed, openSeeded } from './deck-seeds';
import { middleOf, overlap, pressBoth, under, type Spot } from './double-press';
import { blockFirebase, noticeSettled, pressPauseOver } from './fixtures';

const PHONE = { width: 390, height: 844 };

let seed: Awaited<ReturnType<typeof deckSeed>>;
test.beforeAll(async () => {
  seed = await deckSeed();
});

const notice = (page: Page) => page.locator('mat-snack-bar-container');
const themeButton = (page: Page) => page.getByRole('button', { name: 'Dark theme' });
const dark = (page: Page) => themeButton(page).getAttribute('aria-pressed');

/** Deletes a deck by keyboard, so no press is remembered, and gives the part of its notice's Undo over the theme button. */
async function deletedDeck(page: Page): Promise<{ at: Spot; decks: number; theme: string | null }> {
  await openSeeded(page, seed, PHONE, `/decks/${READY.id}`);
  const decks = await deckCount(page);
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).press('Enter');
  await page.locator('mat-dialog-container').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/decks$/);
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  const undo = notice(page).getByRole('button', { name: 'Undo', exact: true });
  await expect(undo).toBeVisible();
  await noticeSettled(page);
  expect(await deckCount(page), 'the deck is gone').toBe(decks - 1);
  const at = overlap((await undo.boundingBox())!, [(await themeButton(page).boundingBox())!], 'Undo and the theme button');
  return { at, decks, theme: await dark(page) };
}

test('SYNC-162 (390): Undo in a notice pressed twice, 250 ms apart: the deck is back and the theme stays; a press there after the pause switches it', async ({ page }) => {
  const { at, decks, theme } = await deletedDeck(page);
  await pressBoth(page, at, at, 250);
  await pressPauseOver(page);
  await expect.poll(() => deckCount(page)).toBe(decks);
  expect(await dark(page)).toBe(theme);
  await expect(notice(page)).toHaveCount(0);
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => dark(page)).not.toBe(theme);
});

test('SYNC-162 (390): one press on Undo brings the deck back and leaves the theme', async ({ page }) => {
  const { at, decks, theme } = await deletedDeck(page);
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => deckCount(page)).toBe(decks);
  await pressPauseOver(page);
  expect(await dark(page)).toBe(theme);
});

test('SYNC-162 (390): a second press 600 ms after Undo is a press of its own: the deck is back and the theme switches', async ({ page }) => {
  const { at, decks, theme } = await deletedDeck(page);
  await pressBoth(page, at, at, 600);
  await expect.poll(() => deckCount(page)).toBe(decks);
  await expect.poll(() => dark(page)).not.toBe(theme);
});

test('SYNC-150 (390): Sign in in the tab bar pressed twice, 250 ms apart: the dialog stays open', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(PHONE);
  await page.goto('/decks');
  const tab = page.locator('.tab-bar .account-tab');
  await expect(tab).toHaveText(/Sign in/);
  await page.waitForTimeout(400);
  const at = await middleOf(tab);
  await pressBoth(page, at, at, 250);
  await pressPauseOver(page);
  await expect(page.locator('app-sign-in-dialog')).toHaveCount(1);
  await expect(page.locator('app-sign-in-dialog')).toBeVisible();
  expect(await under(page, at), 'the second press lay on the dialog, not on the tab bar').not.toBe('the tab bar');
});
