async (page) => {
  // Copy into browser_run_code_unsafe and change the numbers. A finger drag through CDP (phone.js first).
  const from = [195, 300], to = [195, 760], steps = 12;
  page.__cdp ??= await page.context().newCDPSession(page);
  const send = (type, p) => page.__cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await send('touchStart', from);
  for (let i = 1; i <= steps; i++) { await send('touchMove', [from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]); await page.waitForTimeout(16); }
  await send('touchEnd'); await page.waitForTimeout(500);
  return await page.getByRole('dialog').count();
}
