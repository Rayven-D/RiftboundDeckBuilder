import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { type TabLink, TabLinks } from './tab-links';

@Component({ imports: [TabLinks], template: `<app-tab-links label="Friend sections" [tabs]="tabs()" />` })
class Host {
  readonly tabs = signal<TabLink[]>([
    { label: 'Friends', link: '/friends', active: true, count: 0 },
    { label: 'Trades', link: ['/friends', 'trades'], active: false, count: 3 },
  ]);
}

describe('app-tab-links (H-1885)', () => {
  it('FRND-001, FRND-005 (c), FRND-025 (c): links in a named nav, the open page marked, a count shown and spoken only above 0', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const e = f.nativeElement as HTMLElement;
    expect(e.querySelector('nav')!.getAttribute('aria-label')).toBe('Friend sections');
    const links = Array.from(e.querySelectorAll('a'));
    expect(links.map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([['/friends', 'page'], ['/friends/trades', null]]);
    expect(links.map((a) => a.firstElementChild!.textContent)).toEqual(['Friends', 'Trades, 3 waiting']);
    expect(links.map((a) => a.querySelector('[aria-hidden]')?.textContent ?? null)).toEqual([null, '3']);
  });
});
