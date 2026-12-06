import { TestBed } from '@angular/core/testing';
import { AttentionBadge } from './attention-badge';

describe('AttentionBadge (SPEC-018 FRND-003, H-832)', () => {
  async function render(count: number) {
    const fixture = TestBed.createComponent(AttentionBadge);
    fixture.componentRef.setInput('count', count);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('FRND-003 (a) renders no element at 0 (no empty dot)', async () => {
    const el = await render(0);
    expect(el.querySelector('.attention-badge')).toBeNull();
  });

  it('FRND-003 (a) shows 1 to 9, then 9+, hidden from assistive tech', async () => {
    expect((await render(3)).querySelector('.attention-badge')?.textContent?.trim()).toBe('3');
    const el = await render(12);
    const badge = el.querySelector('.attention-badge');
    expect(badge?.textContent?.trim()).toBe('9+');
    expect(badge?.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
