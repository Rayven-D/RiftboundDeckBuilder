import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { chromium } = createRequire(resolve('package.json'))('@playwright/test');
const browser = await chromium.launch();
for (const [w, h] of [[320, 700], [375, 812], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.route((u) => /firebase|\/api(\/|$)/i.test(u.pathname) || ['9099', '8080'].includes(u.port), (r) => r.abort());
  const page = await context.newPage();
  await page.goto('http://localhost:4310/');
  await page.locator('app-home-page h1').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2000);
  const out = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth,
    past: [...document.querySelectorAll('body *')]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.right > innerWidth + 0.5)
      .slice(0, 25)
      .map(({ e, r }) => `${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').slice(0, 40)} right=${r.right.toFixed(1)} "${(e.textContent ?? '').trim().slice(0, 40)}"`),
  }));
  const cdp = await context.newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'app-home-page p' });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  console.log(process.argv[2], w, JSON.stringify({ fonts: fonts.map((f) => f.familyName), ...out }, null, 1));
  await context.close();
}
await browser.close();
