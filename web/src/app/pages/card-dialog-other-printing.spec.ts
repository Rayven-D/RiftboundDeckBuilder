/**
 * SPEC-007 COLL-139 (d), COLL-144 (e), COLL-104 (H-1812): a typed number not yet committed when another printing is pressed
 * under "You own N across all printings", on the rendered Collection page with the app's own stores.
 */
import { STAND_IN_READER } from '../core/prices/stand-in-reader';
import { ALT, P, clearOverlays, markPage } from './collection/testing/mark-page';

afterEach(() => clearOverlays());

it('COLL-139 (d), COLL-144 (e), COLL-104 (H-1812): the typed number is saved to the printing left; the one pressed shows its own', async () => {
  const promo = { schemaVersion: 1, enabled: true, s: {}, was: {}, promo: [P, ALT] };
  const t = await markPage({
    card: { quantity: 7, byPrinting: { [P]: 3, [ALT]: 4 }, marks: { [ALT]: { p: 1 } } },
    signedIn: { showPrices: true },
    providers: [{ provide: STAND_IN_READER, useValue: async () => promo }],
  });
  await t.open(`p:${P}`);
  expect(t.reads('promo')).toBe('0 of 3');
  const box = t.q<HTMLInputElement>('.promo-box')!;
  box.focus();
  box.value = '2';
  box.dispatchEvent(new Event('input'));
  const others = document.querySelectorAll<HTMLButtonElement>('mat-dialog-container .printings button');
  expect(Array.from(others, (b) => b.textContent!.trim())).toEqual([expect.stringContaining(ALT)]);
  others[0].click();
  await t.settle();
  expect(t.heading()).toContain(ALT);
  expect(t.reads('promo')).toBe('1 of 4');
  expect(await t.marks()).toEqual({ [P]: { p: 2 }, [ALT]: { p: 1 } });
  await t.close();
  await t.open(`p:${P}`);
  expect(t.reads('promo')).toBe('2 of 3');
});
