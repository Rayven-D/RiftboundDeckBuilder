/**
 * R-06 (H-798), COLL-066, FRND-093 (H-2060): `app-tile-rows` before and after its first layout. jsdom has no layout, so
 * the first test looks for the reads that would force one. In a browser: e2e/skeleton-scroll.e2e.ts and the R-06 tests of
 * e2e/friend-collection-h2060.emu.ts.
 */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CollectionTile } from './collection-view';
import { TileRows, TileRowsTile } from './tile-rows';

@Component({
  imports: [TileRows, TileRowsTile],
  template: `
    <app-tile-rows [tiles]="tiles" label="Cards" describedBy="count" size="desktop">
      <ng-template appTileRowsTile let-tile>
        <button type="button">{{ tile.entryId }}</button>
      </ng-template>
    </app-tile-rows>
  `,
})
class Host {
  readonly tiles = Array.from({ length: 200 }, (_, i) => ({ entryId: `t${i}` }) as CollectionTile);
}

describe('app-tile-rows (R-06, H-798, H-2060)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.documentElement.style.removeProperty('font-size');
  });

  it('R-06 (H-798): measures and scrolls nothing while it is created and first rendered, and has the full height of its list right then', () => {
    const reads = {
      getComputedStyle: vi.spyOn(window, 'getComputedStyle'),
      getBoundingClientRect: vi.spyOn(Element.prototype, 'getBoundingClientRect'),
      scrollTo: vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined),
    };
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    for (const [name, read] of Object.entries(reads)) expect(read, name).not.toHaveBeenCalled();
    // 1152 px wide until measured: 7 columns, so 29 rows of 227 px.
    const host = (f.nativeElement as HTMLElement).querySelector<HTMLElement>('app-tile-rows')!;
    expect(host.style.getPropertyValue('--cols')).toBe('7');
    expect(host.style.minHeight).toBe(`${29 * 227}px`);
  });

  it.each([
    { font: 16, cols: 6, height: 34 * 230 },
    { font: 20, cols: 5, height: 40 * 277 },
    { font: 24, cols: 4, height: 50 * 348 },
  ])('COLL-066 (H-2060): in a list 1,000 px wide with a browser font of $font px the columns are at least 9rem: $cols', ({ font, cols, height }) => {
    let report!: (width: number) => void;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entries: { contentRect: { width: number } }[]) => void) {
          report = (width) => cb([{ contentRect: { width } }]);
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    document.documentElement.style.fontSize = `${font}px`;
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const host = (f.nativeElement as HTMLElement).querySelector<HTMLElement>('app-tile-rows')!;
    expect(host.style.getPropertyValue('--cols')).toBe('7'); // the guess
    report(1000);
    f.detectChanges();
    expect(host.style.getPropertyValue('--cols')).toBe(String(cols));
    expect(host.style.minHeight).toBe(`${height}px`);
  });
});
