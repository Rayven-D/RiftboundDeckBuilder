/**
 * H-2182 (RJ: "add a "select all" functionality when selecting multiple cards in one's collection"): Select all in Select
 * mode at 1440 and 390, then Hide, Move and Delete with a whole collection selected: every copy ends where it should be and
 * locked decks keep theirs. Invented cards only, Firebase blocked. Lines starting with MEASURE say how long each took; nothing
 * is asserted on them. SELECT_ALL_TILES sets how many tiles there are (1200, or e.g. 5000).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredFolders, StoredSharing } from '../src/app/shared/storage/records';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { readStored } from './deck-seeds';
import { middleOf, pressBoth } from './double-press';
import { SEEN_RELEASE, blockFirebase, dismissNotice, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { BOX, LOCKED_A, LOCKED_B, OPEN, TILES, boxedOf, inLockedDeck, only, placesNow, printings, selectAllPlan, spaced, startOf, sum, type Places } from './select-all-seed';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

/** The plan as the app would have stored it. */
async function bigSeed(): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({
    ...emptySyncLog(),
    uid: 'e2e-local-only-user',
    sessionExpected: true,
    lastFullSyncAt: now,
    lastSyncAt: now,
    lastSeenRelease: SEEN_RELEASE,
  });
  const plan = selectAllPlan(new Date(now).toISOString());
  for (const d of plan.decks) await stores.decks.create(d);
  await stores.collection.save(plan.collection, { replace: true });
  await stores.locks.save(plan.locks);
  await stores.folders.save(plan.folders);
  return { entries: Object.fromEntries(backend.data), collection: plan.collection, decks: await stores.decks.list() };
}

let seed: Seed;
/** Where every copy is before anything is pressed. */
let start: Places;
let total: number;
/** The copies Move and Delete may take: all but the locked decks'. */
let free: number;
test.beforeAll(async () => {
  seed = await bigSeed();
  start = startOf({ collection: seed.collection, folders: JSON.parse(seed.entries[STORAGE_KEYS.folders]) as StoredFolders, decks: seed.decks });
  total = sum(start);
  free = total - sum(only(start, inLockedDeck));
});

interface Counting {
  __writes: Record<string, number>;
  __measured: Promise<{ ms: number; stall: number; task: number }>;
}

/** Collection with the seed, every write to storage counted from here on. */
async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Counting;
    w.__writes = {};
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      w.__writes[key] = (w.__writes[key] ?? 0) + 1;
      return set.call(this, key, value);
    };
  });
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('mat-snack-bar-container')).toContainText("Couldn't sync."); // Firebase is blocked
  await dismissNotice(page);
}
const forgetWrites = (page: Page) => page.evaluate(() => void ((window as unknown as Counting).__writes = {}));
/** How often each record was written since `forgetWrites`. */
async function writes(page: Page) {
  const w = await page.evaluate(() => (window as unknown as Counting).__writes);
  const deck = (id: string) => w[`${STORAGE_KEYS.deckPrefix}${id}`] ?? 0;
  return {
    collection: w[STORAGE_KEYS.collection] ?? 0,
    folders: w[STORAGE_KEYS.folders] ?? 0,
    openDeck: deck(OPEN),
    lockedDecks: deck(LOCKED_A) + deck(LOCKED_B),
    locks: w[STORAGE_KEYS.locks] ?? 0,
    sharing: w[STORAGE_KEYS.sharing] ?? 0,
  };
}
const NO_WRITES = { collection: 0, folders: 0, openDeck: 0, lockedDecks: 0, locks: 0, sharing: 0 };

const selectAll = (page: Page) => page.locator('button.select-all');
const count = (page: Page) => page.locator('.selection-count');
const bar = (page: Page) => page.locator('.selection-bar');
const dialogs = (page: Page) => page.locator('mat-dialog-container');
const isPhone = (page: Page) => page.viewportSize()!.width < 640;

async function startSelecting(page: Page): Promise<void> {
  await page.getByRole('button', { name: isPhone(page) ? 'Select cards' : 'Select', exact: true }).click();
  await expect(bar(page)).toBeVisible();
}

const countText = (page: Page, tiles: number, copies: number) =>
  isPhone(page) ? `${tiles} selected, ${copies} copies` : `${tiles} cards selected, ${copies} copies`;

/** What ends a measurement: the focus is in `focusIn`, an element of `text[0]` holds the text `text[1]`, or the record `written` was written. */
type Until = { focusIn: string } | { text: readonly [string, string] } | { written: string };

/**
 * Presses `button` and prints the time from the press until `until` holds and that frame is drawn, and the longest time the page
 * stood still from the press until 1.5 s after that (what the action still does then counts too).
 */
async function measure(page: Page, what: string, button: Locator, until: Until): Promise<void> {
  await page.evaluate((u: Until) => {
    const w = window as unknown as Counting;
    w.__measured = new Promise((resolve, reject) => {
      let [from, last, stall, task, ms] = [0, performance.now(), 0, 0, 0];
      const tasks = new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (from && e.startTime + e.duration > from) task = Math.max(task, e.duration);
      });
      tasks.observe({ entryTypes: ['longtask'] });
      addEventListener('click', (e) => (from ||= e.timeStamp), { capture: true, once: true });
      const done = () =>
        'focusIn' in u
          ? !!document.activeElement?.closest(u.focusIn)
          : 'written' in u
            ? (w.__writes[u.written] ?? 0) > 0
            : [...document.querySelectorAll(u.text[0])].some((e) => e.textContent!.includes(u.text[1]));
      let seen = false;
      const frame = () => {
        const now = performance.now();
        if (from) stall = Math.max(stall, now - Math.max(last, from));
        last = now;
        if (seen && !ms) ms = now - from; // the frame after the one that found it: that one is drawn
        if (from && !seen) seen = done();
        if (ms && now - from - ms > 1500) {
          tasks.disconnect();
          return resolve({ ms, stall, task });
        }
        if (from && now - from > 120_000) return reject(new Error('not done after 120 s'));
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    w.__measured.catch(() => undefined);
  }, until);
  await button.click();
  const m = await page.evaluate(() => (window as unknown as Counting).__measured);
  console.log(
    `MEASURE ${page.viewportSize()!.width} px, ${TILES} tiles, ${what}: ${Math.round(m.ms)} ms; longest stall ${Math.round(m.stall)} ms (long task ${Math.round(m.task)} ms)`,
  );
}

/** Select mode with every tile selected. */
async function selectEverything(page: Page): Promise<void> {
  await startSelecting(page);
  await selectAll(page).click();
  await expect(count(page)).toHaveText(countText(page, TILES, total));
  await forgetWrites(page);
}

const question = (page: Page) => page.locator('app-confirm-dialog');
const answer = (page: Page) => question(page).locator('button.confirm');
const moveDialog = (page: Page) => page.locator('app-move-dialog');
const moveAction = (page: Page) => moveDialog(page).locator('mat-dialog-actions button').last();
const notice = (text: string): Until => ({ text: ['mat-snack-bar-container', text] });
const deleteButton = (page: Page) => bar(page).getByRole('button', { name: 'Delete from collection…', exact: true });

/** After Delete: only the locked decks' copies are left, all in their decks. */
async function expectDeleted(page: Page): Promise<void> {
  expect(await placesNow(page)).toEqual(only(start, inLockedDeck));
  expect(await writes(page)).toEqual({ ...NO_WRITES, collection: 1, folders: 1, openDeck: 1 });
}

/** After Move to Generated Box: every copy that isn't in a locked deck is in it, and as many of each printing as before. */
async function expectMoved(page: Page): Promise<void> {
  const now = await placesNow(page);
  expect(now).toEqual(boxedOf(start));
  expect(printings(now)).toEqual(printings(start));
  // A move changes no owned count, so the collection isn't written at all.
  expect(await writes(page)).toEqual({ ...NO_WRITES, folders: 1, openDeck: 1 });
}
/** What the notice counts: the copies already in the box stay there. */
const moved = () => free - sum(only(start, (k) => k.startsWith(BOX)));

for (const size of SIZES) {
  test(`COLL-118 (k) / SPEC-007 AC 119 / H-2182 (${size.width}): Select all is ${size.width < 640 ? "at the right end of the selection bar's first row" : 'beside Done'}, 44 px high, named by its text`, async ({ page }) => {
    await open(page, size);
    await expect(selectAll(page)).toHaveCount(0);
    await startSelecting(page);
    await expect(selectAll(page)).toHaveCount(1);
    await expect(selectAll(page)).toHaveAccessibleName('Select all');
    expect(await selectAll(page).getAttribute('aria-pressed')).toBeNull();
    const b = (await selectAll(page).boundingBox())!;
    expect(Math.round(b.height)).toBeGreaterThanOrEqual(44);
    if (isPhone(page)) {
      const c = (await count(page).boundingBox())!;
      const a = (await bar(page).locator('.selection-actions').boundingBox())!;
      expect(Math.abs(b.y + b.height / 2 - (c.y + c.height / 2)), 'in one row with the count').toBeLessThanOrEqual(2);
      expect(b.x).toBeGreaterThanOrEqual(c.x + c.width);
      expect(Math.abs(b.x + b.width - (a.x + a.width)), "right edge of the actions' row").toBeLessThanOrEqual(1);
      expect(a.y).toBeGreaterThanOrEqual(b.y + b.height);
    } else {
      const d = (await page.getByRole('button', { name: 'Done', exact: true }).boundingBox())!;
      expect(Math.abs(b.y + b.height / 2 - (d.y + d.height / 2)), 'in one row with Done').toBeLessThanOrEqual(2);
      expect(d.x - (b.x + b.width)).toBeGreaterThanOrEqual(0);
      expect(d.x - (b.x + b.width)).toBeLessThanOrEqual(16);
    }
  });

  test(`COLL-118 / SPEC-007 AC 119 / H-2182 (${size.width}): pressed, it selects every card, also those drawn later; focus stays on it while its text changes`, async ({ page }) => {
    await open(page, size);
    await startSelecting(page);
    const button = (await selectAll(page).elementHandle())!;
    const focused = () => button.evaluate((e) => [e === document.activeElement, e.textContent!.trim()]);
    await button.click();
    await expect(count(page)).toHaveText(countText(page, TILES, total));
    expect(await focused()).toEqual([true, 'Deselect all']);
    await expect(selectAll(page)).toHaveAccessibleName('Deselect all');

    // The last card isn't drawn yet.
    const last = page.locator(`app-collection-tile[aria-posinset="${TILES}"] button.tile`);
    await expect(last).toHaveCount(0);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(last).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('app-collection-tile button.tile[aria-checked="false"]')).toHaveCount(0);

    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('app-collection-tile[aria-posinset="1"]')).toBeVisible();
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(count(page)).toHaveText(countText(page, 0, 0));
    expect(await focused()).toEqual([true, 'Select all']);
    await page.keyboard.press('Space');
    await expect(count(page)).toHaveText(countText(page, TILES, total));
    expect(await focused()).toEqual([true, 'Deselect all']);
  });

  test(`COLL-118 / SPEC-007 AC 121 / H-2182 (${size.width}): Select all pressed twice selects everything, Deselect all pressed twice nothing; Enter twice still does both`, async ({ page }) => {
    await open(page, size);
    await startSelecting(page);
    const expectAll = async (on: boolean) => {
      await expect(selectAll(page)).toHaveText(on ? 'Deselect all' : 'Select all');
      await expect(count(page)).toHaveText(on ? countText(page, TILES, total) : countText(page, 0, 0));
    };
    await pressBoth(page, await middleOf(selectAll(page)));
    await pressPauseOver(page);
    await expectAll(true);
    // One more press, after the pause, is a press of its own.
    await selectAll(page).click();
    await expectAll(false);
    await pressPauseOver(page);
    await selectAll(page).click();
    await expectAll(true);
    await pressPauseOver(page);
    await pressBoth(page, await middleOf(selectAll(page)));
    await pressPauseOver(page);
    await expectAll(false);

    // Both Enters reach the button, so it ends as it was.
    await selectAll(page).focus();
    await page.evaluate(() => {
      const w = window as unknown as { __presses: number };
      w.__presses = 0;
      document.querySelector('button.select-all')!.addEventListener('click', () => w.__presses++);
    });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => (window as unknown as { __presses: number }).__presses)).toBe(2);
    await expectAll(false);
  });

  test(`COLL-118 (i) / SPEC-007 AC 121 / H-2182 (${size.width}): "Delete <c> copies?" for everything opens on Cancel; Enter there writes nothing and keeps the selection; a double press on Delete from collection… doesn't answer it`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, size);
    await selectEverything(page);
    const at = await middleOf(deleteButton(page));
    await pressBoth(page, at);
    await expect(question(page).getByRole('heading')).toHaveText(`Delete ${free} copies?`);
    await expect(question(page)).toContainText("Can't be undone. Locked copies are skipped; some decks lose cards.");
    await expect(question(page).getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    await pressPauseOver(page);
    await expect(question(page)).toBeVisible();
    expect(await placesNow(page)).toEqual(start);

    await page.keyboard.press('Enter');
    await expect(dialogs(page)).toHaveCount(0);
    await pressPauseOver(page); // time enough for a write
    await expect(count(page)).toHaveText(countText(page, TILES, total));
    expect(await placesNow(page)).toEqual(start);
    expect(await writes(page)).toEqual(NO_WRITES);
  });

  test(`FRND-047 / SPEC-018 AC 51 / H-2182 (${size.width}): Hide from friends with every card selected hides each card once and moves no copy`, async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, size);
    await selectEverything(page);
    const cards = Object.keys(seed.collection.cards);
    const button = bar(page).getByRole('button', { name: 'Hide from friends', exact: true });
    await measure(page, 'Hide: press to notice', button, notice(`${cards.length} cards hidden from friends.`));
    const hidden = (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))!.hiddenCards;
    expect(Object.keys(hidden).sort()).toEqual([...cards].sort());
    expect(Object.values(hidden).every((e) => e.h === true)).toBe(true);
    expect(await writes(page)).toEqual({ ...NO_WRITES, sharing: 1 });
    expect(await placesNow(page)).toEqual(start);
    // Select mode stays on with the same selection (FRND-047 (g)).
    await expect(bar(page).getByRole('button', { name: 'Show to friends', exact: true })).toBeVisible();
    await expect(count(page)).toHaveText(countText(page, TILES, total));
  });

  test(`FRND-047 / SPEC-018 AC 51 / H-2182 / H-2184 (${size.width}): Hide from friends pressed twice with every card selected hides them; the second press doesn't show them again, one after the pause does`, async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, size);
    await selectEverything(page);
    await pressBoth(page, await middleOf(bar(page).getByRole('button', { name: 'Hide from friends', exact: true })));
    await expect(bar(page).getByRole('button', { name: 'Show to friends', exact: true })).toBeVisible();
    await page.waitForTimeout(1500);
    const hidden = (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))!.hiddenCards;
    expect(Object.values(hidden).filter((e) => e.h === true)).toHaveLength(Object.keys(seed.collection.cards).length);
    expect(await writes(page)).toEqual({ ...NO_WRITES, sharing: 1 });

    await pressPauseOver(page);
    await bar(page).getByRole('button', { name: 'Show to friends', exact: true }).click();
    await expect(bar(page).getByRole('button', { name: 'Hide from friends', exact: true })).toBeVisible();
    const after = (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))!.hiddenCards;
    expect(Object.values(after).filter((e) => e.h === true)).toEqual([]);
    expect(await writes(page)).toEqual({ ...NO_WRITES, sharing: 2 });
  });

  test(`COPY-024 / SPEC-007 AC 121 / H-2182 (${size.width}): Move to… a folder with every card selected takes every copy there but the locked decks'`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, size);
    await selectEverything(page);
    await measure(page, 'Move: press to dialog', bar(page).getByRole('button', { name: 'Move to…', exact: true }), { focusIn: 'app-move-dialog' });
    await expect(moveDialog(page).getByRole('heading')).toHaveText(`Move ${TILES} cards`);
    // The first card with two copies or more: one fewer, then back.
    const nums = await moveDialog(page).locator('.items .num').allTextContents();
    const i = nums.findIndex((n) => Number(n) > 1);
    const step = moveDialog(page).locator('.items .stepper').nth(i);
    await measure(page, 'Move: one press on Fewer copies', step.locator('button[aria-label="Fewer copies"]'), { text: ['app-move-dialog mat-dialog-actions', `Move ${spaced(total - 1)} copies`] });
    await expect(step.locator('.num')).toHaveText(String(Number(nums[i]) - 1));
    await measure(page, 'Move: one press on More copies', step.locator('button[aria-label="More copies"]'), { text: ['app-move-dialog mat-dialog-actions', `Move ${spaced(total)} copies`] });
    await moveDialog(page).locator('.dest', { hasText: 'Generated Box' }).click();
    await expect(moveAction(page)).not.toHaveAttribute('aria-disabled', 'true');
    // No pause between the presses is needed: each measurement goes on for 1.5 s.
    await measure(page, 'Move: press on Move to question', moveAction(page), { focusIn: 'app-confirm-dialog' });
    await expect(question(page)).toContainText('Some cards are in locked decks and will be ignored.');
    expect(await writes(page), 'before the answer').toEqual(NO_WRITES);
    await measure(page, 'Move: confirm to notice', answer(page), notice(`Moved ${spaced(moved())} copies to Generated Box.`));
    await expect(bar(page)).toHaveCount(0);
    await expectMoved(page);
  });

  test(`COPY-023 / COPY-035 / SPEC-007 AC 121 / H-2182 (${size.width}): Undo after a Move with every card selected puts every copy back where it was`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, size);
    await selectEverything(page);
    await bar(page).getByRole('button', { name: 'Move to…', exact: true }).click();
    await moveDialog(page).locator('.dest', { hasText: 'Generated Box' }).click({ timeout: 60_000 });
    await expect(moveAction(page)).not.toHaveAttribute('aria-disabled', 'true');
    await moveAction(page).click();
    await expect(answer(page)).toBeVisible({ timeout: 60_000 });
    await pressPauseOver(page);
    // The measurement goes on for 1.5 s after the notice, so Undo takes a press by then; it stays for 10 s.
    await measure(page, 'Move: confirm to notice', answer(page), notice(`Moved ${spaced(moved())} copies to Generated Box.`));
    await expectMoved(page);

    await forgetWrites(page);
    const undo = page.locator('mat-snack-bar-container').getByRole('button', { name: 'Undo', exact: true });
    // The folders are the last record an Undo writes.
    await measure(page, 'Undo of Move: press to stored', undo, { written: STORAGE_KEYS.folders });
    expect(await placesNow(page)).toEqual(start);
    expect(await writes(page)).toEqual({ ...NO_WRITES, folders: 1, openDeck: 1 });
    await expect(page.locator('mat-snack-bar-container')).toHaveCount(0); // no "Partly undone."
  });

  test(`COPY-024 (b) / SPEC-007 AC 121 / H-2182 (${size.width}): Delete from collection… with every card selected leaves exactly the locked decks' copies`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, size);
    await selectEverything(page);
    await measure(page, 'Delete: press to question', deleteButton(page), { focusIn: 'app-confirm-dialog' });
    await expect(answer(page)).toHaveText(`Delete ${free} copies`);
    await measure(page, 'Delete: confirm to notice', answer(page), notice(`Deleted ${free} copies.`));
    await expect(bar(page)).toHaveCount(0);
    await expectDeleted(page);
  });

  test(`COPY-024 (b) / H-2182 (${size.width}): the question's Delete pressed twice deletes once and opens no card`, async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, size);
    await selectEverything(page);
    await deleteButton(page).click();
    await expect(answer(page)).toBeVisible();
    await pressPauseOver(page); // on phones it lies where Delete from collection… was pressed
    await pressBoth(page, await middleOf(answer(page)));
    await expect(bar(page)).toHaveCount(0, { timeout: 60_000 });
    await pressPauseOver(page);
    await expect(dialogs(page)).toHaveCount(0);
    await expectDeleted(page);
  });

  test(`COPY-024 / H-2182 (${size.width}): Move pressed twice doesn't answer the question that follows; its Move pressed twice moves once`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, size);
    await selectEverything(page);
    await bar(page).getByRole('button', { name: 'Move to…', exact: true }).click();
    await moveDialog(page).locator('.dest', { hasText: 'Generated Box' }).click({ timeout: 60_000 });
    await expect(moveAction(page)).not.toHaveAttribute('aria-disabled', 'true');
    await pressPauseOver(page);
    await pressBoth(page, await middleOf(moveAction(page)));
    await expect(answer(page)).toBeVisible({ timeout: 60_000 });
    await pressPauseOver(page);
    await expect(answer(page)).toBeVisible();
    expect(await writes(page), 'before the answer').toEqual(NO_WRITES);
    await pressBoth(page, await middleOf(answer(page)));
    await expect(bar(page)).toHaveCount(0, { timeout: 60_000 });
    await pressPauseOver(page);
    await expect(dialogs(page)).toHaveCount(0);
    await expectMoved(page);
  });
}

for (const width of [390, 320])
  for (const text of ['100%', '200%'])
    test(`COLL-118 (e) / SPEC-007 AC 119 / H-2182 (${width}, ${text} text): the selection bar with Select all fits: nothing scrolls sideways, is cut or lies over another`, async ({ page }) => {
      await open(page, { width, height: 844 });
      await startSelecting(page);
      await page.addStyleTag({ content: `html { font-size: ${text} !important; }` });
      for (const name of ['Select all', 'Deselect all']) {
        await expect(selectAll(page)).toHaveText(name);
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${name}: sideways scroll` })
          .toBeLessThanOrEqual(0);
        const m = await bar(page).evaluate((b) => {
          const box = (e: Element) => {
            const r = e.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
          };
          const all = b.querySelector<HTMLElement>('.select-all')!;
          const parts = [b.querySelector('.selection-count')!, all, ...b.querySelectorAll('.selection-actions button')];
          const range = document.createRange();
          range.selectNodeContents(all.querySelector('.mdc-button__label')!); // not Material's touch target, 48 px high
          return { bar: box(b), parts: parts.map(box), text: box(range as unknown as Element), all: box(all) };
        });
        for (const p of m.parts) {
          expect(p.left).toBeGreaterThanOrEqual(m.bar.left);
          expect(p.right).toBeLessThanOrEqual(m.bar.right);
        }
        expect(m.all.bottom - m.all.top).toBeGreaterThanOrEqual(43.5);
        expect(m.text.left, `${name}: its text inside the button`).toBeGreaterThanOrEqual(m.all.left);
        expect(m.text.right).toBeLessThanOrEqual(m.all.right);
        expect(m.text.top).toBeGreaterThanOrEqual(m.all.top - 1);
        expect(m.text.bottom).toBeLessThanOrEqual(m.all.bottom + 1);
        const over = m.parts.flatMap((p, i) => m.parts.slice(i + 1).filter((q) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1));
        expect(over, `${name}: parts over each other`).toEqual([]);
        if (name === 'Select all') await selectAll(page).click();
      }
    });

/** Measuring only, never merge: which parts of the selection bar are free at each scroll position, with Select all and as before it. */
for (const [width, height, text] of [[390, 844, '200%'], [320, 844, '200%'], [390, 664, '200%'], [320, 568, '200%'], [320, 568, '100%'], [390, 844, '100%']] as const)
  for (const before of [false, true])
    test(`REACH ${width}x${height} ${text} ${before ? 'before' : 'now'}`, async ({ page }) => {
      await open(page, { width, height });
      await startSelecting(page);
      await selectAll(page).click();
      const css = before ? ' .selection-bar .select-all { display: none !important; } .selection-bar--phone .selection-count { flex: 1 0 100% !important; }' : '';
      await page.addStyleTag({ content: `html { font-size: ${text} !important; }${css}` });
      await page.waitForTimeout(500);
      const free: Record<string, number> = {};
      const say = async (where: string) => {
        await page.waitForTimeout(300);
        const m = await page.evaluate(() => {
          const b = document.querySelector('.selection-bar')!;
          const at = (e: Element) => e.getBoundingClientRect();
          const parts: [string, Element][] = [['count', b.querySelector('.selection-count')!], ['chip', b.querySelector('app-meta-chip')!]];
          for (const x of b.querySelectorAll('button')) if (at(x).height) parts.push([x.getAttribute('aria-label') ?? x.textContent!.trim(), x]);
          const shown = parts.map(([n, e]) => {
            const r = at(e);
            let hit = 0;
            for (let i = 0; i < 20; i++) {
              const y = r.top + ((i + 0.5) * r.height) / 20;
              const top = document.elementFromPoint(r.left + Math.min(20, r.width / 2), y);
              if (top && b.contains(top)) hit++;
            }
            return [n, hit * 5, Math.round(r.top)] as const;
          });
          const s = document.querySelector('app-card-search')!;
          return { y: Math.round(scrollY), max: document.documentElement.scrollHeight - innerHeight, bar: [Math.round(at(b).top), Math.round(at(b).height)], search: Math.round(at(s).bottom), shown };
        });
        for (const [n, p] of m.shown) free[n] = Math.max(free[n] ?? 0, p);
        console.log(`REACH ${width}x${height} ${text} ${before ? 'before' : 'now'} ${where}: scroll ${m.y}/${m.max}; bar top ${m.bar[0]} height ${m.bar[1]}; search ends ${m.search}; ${m.shown.map(([n, p, y]) => `${n} ${p}% (${y})`).join(', ')}`);
      };
      await page.evaluate(() => scrollTo(0, 0));
      await say('top');
      for (const y of [100, 200, 300, 400, 500, 700, 1000, 3000]) {
        await page.evaluate((to) => scrollTo(0, to), y);
        await say(`at ${y}`);
      }
      for (let i = 0; i < 4; i++) {
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(400);
      }
      await say('end');
      console.log(`REACH ${width}x${height} ${text} ${before ? 'before' : 'now'} BEST: ${Object.entries(free).map(([n, p]) => `${n} ${p}%`).join(', ')}`);
    });
