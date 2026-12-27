async (page) => {
  page.__cdp ??= await page.context().newCDPSession(page);
  await page.__cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.__cdp.send('Emulation.setScrollbarsHidden', { hidden: false });
  await page.reload(); await page.waitForTimeout(1200);
  return await page.evaluate(() => ({ url: location.href, w: innerWidth, touch: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches }));
}
