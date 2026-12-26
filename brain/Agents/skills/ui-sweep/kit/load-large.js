async (page) => {
  await page.goto('http://localhost:4330/collection');
  await page.getByRole('button', { name: 'Load test data' }).click();
  const d = page.getByRole('dialog');
  await d.getByText(/^Large: /).click();
  await d.getByRole('button', { name: 'Load' }).click();
  await d.waitFor({ state: 'hidden', timeout: 60000 });
  await page.waitForTimeout(8000);
  return (await page.locator('main').innerText()).slice(0, 300);
}
