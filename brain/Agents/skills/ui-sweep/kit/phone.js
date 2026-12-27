async (page) => {
  // 390x844 with touch (pointer: coarse). Playwright's page.touchscreen needs a touch context: use kit/swipe.js or .tap via CDP instead.
  await page.setViewportSize({ width: 390, height: 844 });
  page.__cdp ??= await page.context().newCDPSession(page);
  await page.__cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await page.__cdp.send('Emulation.setScrollbarsHidden', { hidden: true });
  await page.reload(); await page.waitForTimeout(1200);
  return await page.evaluate(() => ({ url: location.href, w: innerWidth, touch: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches }));
}
