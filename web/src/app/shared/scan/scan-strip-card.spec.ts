import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ScanStripCard, type ScanStripPrinting } from './scan-strip-card';

const RAY: ScanStripPrinting = { printingId: 'OGN-009/298', name: 'Hextech Ray', code: 'OGN-009', variantLabel: null, imageUrl: null, landscape: false, variant: 'base', recordTypes: null };

@Component({
  selector: 'app-strip-host',
  imports: [ScanStripCard],
  template: `
    <div class="empty" app-scan-strip-card [card]="card" [count]="2"></div>
    <div class="full" app-scan-strip-card [card]="card" [count]="2"><i class="strip-price">price</i><b class="not-right-box">button</b><i class="drain"></i></div>
  `,
})
class Host {
  card = RAY;
}

describe('app-scan-strip-card (H-2000)', () => {
  it('shows art, name, code and count from plain data; the slots stay empty or go to their places', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const kids = (sel: string) => [...(fixture.nativeElement as HTMLElement).querySelector(sel)!.children].map((e) => e.className || e.localName);
    expect(kids('.empty')).toEqual(['strip-art', 'strip-text', 'app-count-badge']);
    expect(kids('.full')).toEqual(['strip-art', 'strip-text', 'app-count-badge', 'not-right-box', 'drain']);
    expect(kids('.full .strip-text')).toEqual(['strip-name', 'strip-code', 'strip-price']);
    expect(fixture.nativeElement.querySelector('.empty .strip-text').textContent.trim()).toBe('Hextech RayOGN-009');
    expect(fixture.nativeElement.querySelector('.empty .badge').textContent).toContain('×2');
  });
});
