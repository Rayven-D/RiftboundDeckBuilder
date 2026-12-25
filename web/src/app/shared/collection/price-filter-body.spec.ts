/**
 * COLL-142 (a), (b), (f) (H-1733): quick changes to the price filter. The host's new range reaches the filter only with the
 * next change detection, so on a slow device several keys come before it; none may start from the old range. No change
 * detection runs between the events here, as in one long frame.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NO_PRICE_RANGE, type PriceRange } from './price-filter';
import { PriceFilterBody } from './price-filter-body';

@Component({
  imports: [PriceFilterBody],
  template: `<app-price-filter [range]="range()" (rangeChange)="set($event)" />`,
})
class Host {
  readonly range = signal<PriceRange>(NO_PRICE_RANGE);
  readonly emitted: PriceRange[] = [];
  refuse = false;
  set(r: PriceRange): void {
    this.emitted.push(r);
    if (!this.refuse) this.range.set(r);
  }
}

async function setup() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  await vi.waitFor(async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelectorAll('input[type="range"]')).toHaveLength(2);
  });
  const handle = (h: 'low' | 'high') => root.querySelector<HTMLInputElement>(`input[data-handle="${h}"]`)!;
  /** One key press as the browser does it: `keydown`, the new value inside the input's own min and max, then both events. */
  const press = (h: 'low' | 'high', to: number) => {
    const el = handle(h);
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
    el.value = String(Math.max(Number(el.min), Math.min(Number(el.max), to)));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const values = () => [Number(handle('low').value), Number(handle('high').value)];
  const toggle = () => root.querySelector<HTMLButtonElement>('.toggle')!.click();
  return { fixture, host: fixture.componentInstance, press, handle, values, toggle };
}

describe('COLL-142 (H-1733): quick changes to the price filter', () => {
  it('COLL-142 (f): the low handle by four keys, then Home on the high one: no move is lost', async () => {
    const { fixture, host, press, values } = await setup();
    for (let i = 1; i <= 4; i++) press('low', i);
    press('high', 0); // Home: the stop next to the low handle
    expect(host.range()).toEqual({ min: 100, max: 200, noPrice: false });
    fixture.detectChanges();
    expect(values()).toEqual([4, 5]);
  });

  it('COLL-142 (f): a handle moved away frees the other at once', async () => {
    const { fixture, host, press, values } = await setup();
    press('high', 3);
    fixture.detectChanges(); // drawn: the low input's max is now 2, and only the slider's own redraw at the next key lifts it
    press('high', 13); // End
    press('low', 13); // End: the stop next to the high handle
    expect(host.range()).toEqual({ min: 50000, max: null, noPrice: false });
    fixture.detectChanges();
    expect(values()).toEqual([12, 13]);
  });

  it('COLL-142 (f): one step and back in one frame ends where it began', async () => {
    const { fixture, host, press, values } = await setup();
    press('low', 1);
    press('low', 0); // the old code took this for "unchanged" and sent nothing
    expect(host.range()).toEqual(NO_PRICE_RANGE);
    fixture.detectChanges();
    expect(values()).toEqual([0, 13]);
  });

  it('COLL-142 (b): the toggle and a handle in one frame keep each other, in both orders', async () => {
    const { host, press, toggle } = await setup();
    press('low', 4);
    toggle();
    expect(host.range()).toEqual({ min: 100, max: null, noPrice: true });
    toggle();
    press('high', 6);
    expect(host.range()).toEqual({ min: 100, max: 500, noPrice: false });
  });

  it('COLL-142 (c): Clear all in the same frame as a move, or a host that refuses the move: the filter follows the host', async () => {
    const { fixture, host, press, values, toggle } = await setup();
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    press('low', 4);
    host.range.set(NO_PRICE_RANGE);
    await settle();
    expect(values()).toEqual([0, 13]);
    host.refuse = true;
    press('low', 4);
    toggle();
    await settle();
    expect(values()).toEqual([0, 13]);
    expect(fixture.nativeElement.querySelector('.toggle').getAttribute('aria-checked')).toBe('false');
    expect(fixture.nativeElement.querySelector('.text').textContent).toBe('Any price');
  });

  it('COLL-142 (e), (f) / H-1747: both handles moved at once by the host (browser Back) keep their values, up and down, and the next key starts from there', async () => {
    const { fixture, host, press, handle, values } = await setup();
    const show = (min: number, max: number) => {
      host.range.set({ min, max, noPrice: false });
      fixture.detectChanges();
      return values();
    };
    expect(show(10, 50)).toEqual([1, 3]);
    expect(show(1000, 5000)).toEqual([7, 9]); // each past the other handle's old place
    expect(show(10, 50)).toEqual([1, 3]);
    expect([handle('low').min, handle('low').max, handle('high').min, handle('high').max]).toEqual(['0', '2', '2', '13']);
    press('high', Number(handle('high').value) + 1);
    expect(host.range()).toEqual({ min: 10, max: 100, noPrice: false });
  });

  it('COLL-142 (c): a range the host sets afterwards wins (Clear all), and an unchanged one is not sent', async () => {
    const { fixture, host, press, values } = await setup();
    press('low', 4);
    fixture.detectChanges();
    host.range.set(NO_PRICE_RANGE);
    fixture.detectChanges();
    expect(values()).toEqual([0, 13]);
    const sent = host.emitted.length;
    press('low', 0);
    expect(host.emitted).toHaveLength(sent);
  });
});
