import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CardCountTile } from './card-count-tile';

/** H-1104 / Brief H-1101 §3: the card picture with a count (SPEC-005 OWN-175 (c) to (e), OWN-177 (c)). */
@Component({
  imports: [CardCountTile],
  template: `
    <app-card-count-tile
      [name]="name"
      [count]="count()"
      [note]="note()"
      [dimmed]="count() === 0"
      [addLabel]="'Add 1 ' + name"
      [removeLabel]="'Remove 1 ' + name"
      [addDisabled]="count() >= 2"
      [removeDisabled]="count() === 0"
      (add)="presses.push('add')"
      (remove)="presses.push('remove')"
    />
  `,
})
class Host {
  readonly name = 'Ion Arc';
  readonly count = signal(2);
  readonly note = signal<string | null>('3 in other decks');
  readonly presses: string[] = [];
}

function setup() {
  const f = TestBed.createComponent(Host);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, host: f.componentInstance, el, hit: el.querySelector<HTMLButtonElement>('.hit')!, minus: el.querySelector<HTMLButtonElement>('.minus')! };
}

describe('CardCountTile (H-1104)', () => {
  it('OWN-175 (c), (d), (e) / OWN-177 (c) AC 105: the name with its copies, the count tag and one muted line', () => {
    const { el, host, f } = setup();
    expect(el.querySelector('.name')!.textContent).toBe('Ion Arc, 2 copies');
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×2');
    expect(el.querySelector('.note')!.textContent).toBe('3 in other decks');
    host.count.set(1);
    host.note.set(null);
    f.detectChanges();
    expect(el.querySelector('.name')!.textContent).toBe('Ion Arc, 1 copy');
    expect(el.querySelector('.badge')!.textContent!.trim()).toBe('×1');
    expect(el.querySelector('.note')).toBeNull();
  });

  it('OWN-177 (b), (c) AC 105: the card button, then −, both named; a disabled one keeps its focus and says so', () => {
    const { el, hit, minus, host, f } = setup();
    expect(Array.from(el.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'))).toEqual(['Add 1 Ion Arc', 'Remove 1 Ion Arc']);
    expect([hit.getAttribute('aria-disabled'), minus.getAttribute('aria-disabled')]).toEqual(['true', null]);
    expect([hit.disabled, minus.disabled]).toEqual([false, false]);
    host.count.set(0);
    f.detectChanges();
    expect([hit.getAttribute('aria-disabled'), minus.getAttribute('aria-disabled')]).toEqual([null, 'true']);
  });

  it('OWN-175 (d) AC 102: at 0 the picture is dimmed and the tag is a slate +, never ×0; the presses go to the host', () => {
    const { el, hit, minus, host, f } = setup();
    minus.click();
    hit.click();
    expect(host.presses).toEqual(['remove', 'add']);
    host.count.set(0);
    f.detectChanges();
    expect(el.querySelector('.art--none')).not.toBeNull();
    expect(el.querySelectorAll('.badge')).toHaveLength(1);
    expect(el.querySelector('.badge')!.classList).toContain('slate');
    expect(el.querySelector('.badge app-icon')).not.toBeNull();
    expect(el.querySelector('.badge')!.textContent).not.toContain('×');
    host.count.set(1);
    f.detectChanges();
    expect(el.querySelector('.art--full')).not.toBeNull();
    expect(el.querySelector('.badge.slate')).toBeNull();
  });
});
