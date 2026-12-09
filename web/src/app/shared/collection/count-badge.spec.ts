import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CountBadge } from './count-badge';

@Component({
  imports: [CountBadge],
  template: `<app-count-badge [count]="count()" /><app-count-badge class="from1" [count]="count()" [min]="1" />`,
})
class Host {
  readonly count = signal(0);
}

describe('app-count-badge (SPEC-007 COLL-016; SPEC-016 WISH-024, H-978)', () => {
  const render = (n: number) => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.count.set(n);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    return {
      plain: el.querySelector('app-count-badge:not(.from1) .badge')?.textContent ?? null,
      from1: el.querySelector('app-count-badge.from1 .badge')?.textContent ?? null,
    };
  };

  it('COLL-016: Collection keeps hiding the badge below 2 (default min)', () => {
    expect(render(1).plain).toBeNull();
    expect(render(2).plain).toBe('×2');
  });

  it('WISH-024: with min 1 the badge shows from ×1 and stays hidden at 0', () => {
    expect(render(0).from1).toBeNull();
    expect(render(1).from1).toBe('×1');
    expect(render(3).from1).toBe('×3');
  });
});
