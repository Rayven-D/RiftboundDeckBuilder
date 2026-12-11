/**
 * H-1217 (H-1212 idea B, no middle dot), in a real browser because jsdom has no layout or accessibility tree:
 * - SPEC-005 AC 36: the deck tile's completion % is 16 px, weight 600, the same as the deck name; its spoken text is
 *   "<p> percent of copies available" (the visible % is aria-hidden).
 * - SPEC-005 OWN-170 / SPEC-007 COLL-113: a heading plus its meta chip reads "Missing, 11 copies" (no space before the
 *   comma) in Chrome's accessibility tree, and the place tab title is "<place> | Collection | Rift Builder".
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

async function open(page: Page, path: string, width: number): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize({ width, height: 900 });
  await seedStorage(page, seed);
  await page.goto(path);
}

/** Chrome's computed accessible name of the element matching `selector`. */
async function accessibleName(page: Page, selector: string): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  return (nodes[0].name?.value as string) ?? '';
}

/** The text Chrome's accessibility tree exposes under `selector` (its StaticText nodes joined as they are), for a plain element that has no name of its own. */
async function accessibleText(page: Page, selector: string): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { node } = await cdp.send('DOM.describeNode', { nodeId });
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const walk = (id: string): string => {
    const n = byId.get(id);
    if (!n) return '';
    if (n.role?.value === 'StaticText') return (n.name?.value as string) ?? '';
    return (n.childIds ?? []).map(walk).join('');
  };
  const start = nodes.find((n) => n.backendDOMNodeId === node.backendNodeId)!;
  return walk(start.nodeId);
}

for (const width of [1440, 390]) {
  test(`SPEC-005 AC 36 (${width}): the deck tile's completion % is 16px weight 600 like the deck name, and its spoken text is "<p> percent of copies available"`, async ({ page }) => {
    await open(page, '/decks', width);
    const tile = page.locator('a.deck-tile').first();
    await expect(tile).toBeVisible();
    const pct = tile.locator('.percent');
    await expect(pct).toHaveText(/^\d+%$/);
    const style = (l: ReturnType<Page['locator']>) => l.evaluate((e) => ({ size: getComputedStyle(e).fontSize, weight: getComputedStyle(e).fontWeight }));
    const p = await style(pct);
    expect(p).toEqual({ size: '16px', weight: '600' });
    expect(p).toEqual(await style(tile.locator('.name-text')));
    await expect(tile.locator('.percent-text')).toHaveText(/^\d+ percent of copies (available|locked in)$/);
    await expect(pct).toHaveAttribute('aria-hidden', 'true');
  });

  test(`SPEC-005 OWN-170 (c) / H-1215 polish (${width}): "Missing" with its chip reads "Missing, <n> copies" in the accessibility tree`, async ({ page }) => {
    await open(page, `/decks/${OPEN_DECK_ID}`, width);
    if (width >= 1024) await page.getByRole('tab', { name: 'Missing' }).click(); // a tab beside the card
    else {
      await page.locator('[data-test="missing-toggle"]').click(); // collapsed on open (OWN-161)
      await page.waitForTimeout(400);
    }
    await expect(page.locator('.missing-title.chip-row').first()).toBeVisible();
    const name = await accessibleName(page, '.missing-title.chip-row');
    expect(name).toMatch(/^Missing, \d+ cop(y|ies)$/);
  });
}

test('SPEC-007 COLL-113 (H-1211, idea B): a place tab reads "<place> | Collection | Rift Builder", Master reads "Collection | Rift Builder", and the place header has chips with no dot', async ({ page }) => {
  await open(page, '/collection?in=f_test01', 1440);
  await expect(page).toHaveTitle('Generated Binder | Collection | Rift Builder');
  await expect(page.locator('#count-line app-meta-chip').first()).toBeVisible();
  expect(await page.locator('#count-line').textContent()).not.toContain('·');
  await page.goto('/collection');
  await expect(page).toHaveTitle('Collection | Rift Builder');
});

for (const width of [1440, 390]) {
  test(`SPEC-005 OWN-170 (d) (H-1219, ${width}): a chip that wraps starts at the label's left edge (0 px), and the accessible name has no space before the comma`, async ({ page }) => {
    await open(page, `/decks/${OPEN_DECK_ID}`, width);
    if (width >= 1024) await page.getByRole('tab', { name: 'Missing' }).click();
    else {
      await page.locator('[data-test="missing-toggle"]').click();
      await page.waitForTimeout(400);
    }
    const title = page.locator('.missing-title.chip-row').first();
    await expect(title).toBeVisible();
    // Narrow the heading until the chip drops under the label.
    const offset = await title.evaluate((h) => {
      const el = h as HTMLElement;
      el.style.width = '1px'; // narrower than the label, so the chip drops under it
      el.style.paddingInline = '0';
      const chip = el.querySelector('.mc') as HTMLElement;
      const hr = el.getBoundingClientRect();
      const cr = chip.getBoundingClientRect();
      return { wrapped: cr.top > hr.top + 4, left: Math.round((cr.left - hr.left) * 100) / 100 };
    });
    expect(offset.wrapped).toBe(true);
    expect(offset.left).toBe(0);
    const name = await accessibleName(page, '.missing-title.chip-row');
    expect(name).toMatch(/^Missing, \d+ cop(y|ies)$/);
  });
}

for (const width of [1440, 390]) {
  test(`SPEC-005 OWN-011 (H-1219, ${width}): a zone heading with its chip reads "<zone>, <n> cards, <n> available" in Chrome (no space before a comma), and the label-to-chip gap is about 8 px`, async ({ page }) => {
    await open(page, `/decks/${OPEN_DECK_ID}`, width);
    const title = page.locator('.zone-title.chip-row').first();
    await expect(title).toBeVisible();
    const snap = await title.ariaSnapshot();
    expect(snap).not.toMatch(/\s,/);
    expect(snap).toMatch(/^- heading "[A-Za-z ]+, \d+ cards?(, \d+ available)?" \[level=2\]/);
    const gap = await title.evaluate((h) => {
      const chip = h.querySelector('.mc') as HTMLElement;
      const range = document.createRange();
      range.selectNodeContents(h.firstChild!.nodeType === 3 ? h.firstChild! : h);
      const text = h.firstChild as Text;
      range.setStart(text, 0);
      range.setEnd(text, text.length);
      const rects = range.getClientRects();
      const last = rects[rects.length - 1];
      return chip.getBoundingClientRect().left - last.right;
    });
    expect(gap).toBeGreaterThan(6.5);
    expect(gap).toBeLessThan(10);
  });

  test(`SPEC-005 OWN-010 (f) (H-1219, ${width}): the header copies line reads "x of y copies available, n percent" in Chrome (no space before the comma)`, async ({ page }) => {
    await open(page, `/decks/${OPEN_DECK_ID}`, width);
    await expect(page.locator('.copies.chip-row').first()).toBeVisible();
    const text = await accessibleText(page, '.summary .copies.chip-row');
    expect(text).toMatch(/^\d+ of \d+ copies (available|locked in), \d+ percent$/);
  });
}
