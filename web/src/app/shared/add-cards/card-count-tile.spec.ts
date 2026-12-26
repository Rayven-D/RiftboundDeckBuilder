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

@Component({
  imports: [CardCountTile],
  template: `
    <app-card-count-tile
      name="Ion Arc"
      [number]="number()"
      [nameShown]="nameShown()"
      [own]="own()"
      [said]="said()"
      [count]="count()"
      [minusFromOne]="true"
      [help]="help()"
      helpId="limit"
      [ringed]="ringed()"
      variant="alt-art"
      addLabel="Add 1 Ion Arc"
      removeLabel="Remove 1 Ion Arc"
      [removeDisabled]="locked()"
      (remove)="locked() || count.set(count() - 1)"
    />
  `,
})
class ChecklistHost {
  readonly number = signal('012');
  readonly nameShown = signal(false);
  readonly own = signal(0);
  readonly said = signal<string | null>(null);
  readonly count = signal(0);
  readonly help = signal<string | null>(null);
  readonly ringed = signal(false);
  readonly locked = signal(false);
}

describe('CardCountTile in the Set checklist (H-1101, SPEC-014 SEARCH-076, SEARCH-077, SEARCH-079)', () => {
  function checklist() {
    const f = TestBed.createComponent(ChecklistHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    document.body.append(el);
    return { f, host: f.componentInstance, el };
  }

  it('SEARCH-076 (b), (c): the number, "Own 3" only from 1, no name unless asked for; the variant chip above the tag', () => {
    const { f, host, el } = checklist();
    expect(el.querySelector('.number')!.textContent).toBe('012');
    expect(el.querySelector('.name')).toBeNull();
    expect(el.querySelector('.ribbon')!.textContent).toBe('AA');
    expect(el.querySelector('.ribbon')!.classList).toContain('ribbon--badge');
    host.own.set(3);
    host.said.set('2 on your list');
    f.detectChanges();
    expect(el.querySelector('.number')!.textContent).toBe('012, Own 3, 2 on your list');
    expect(Array.from(el.querySelectorAll('.number .visually-hidden')).every((e) => e.classList.contains('sr-zero'))).toBe(true);
    host.number.set('OGN 012');
    host.nameShown.set(true);
    f.detectChanges();
    expect([el.querySelector('.no')!.textContent, el.querySelector('.name')!.textContent]).toEqual(['OGN 012', 'Ion Arc']);
  });

  it('SEARCH-076 (e) / SEARCH-079 (c) AC 33: − only from 1; when it leaves, its focus goes to the card; a − that does nothing keeps its focus', () => {
    const { f, host, el } = checklist();
    const minus = () => el.querySelector<HTMLButtonElement>('.minus');
    expect(minus()).toBeNull();
    host.count.set(1);
    host.locked.set(true);
    f.detectChanges();
    minus()!.focus();
    minus()!.click();
    f.detectChanges();
    expect(document.activeElement).toBe(minus());
    host.locked.set(false);
    f.detectChanges();
    minus()!.click();
    f.detectChanges();
    expect(minus()).toBeNull();
    expect(document.activeElement).toBe(el.querySelector('.hit'));
  });

  it('SEARCH-076 (f), SEARCH-077 (c): the limit text describes the card button; the ring is on the picture only while asked for', () => {
    const { f, host, el } = checklist();
    const hit = el.querySelector('.hit')!;
    expect([hit.getAttribute('aria-describedby'), el.querySelector('.help'), el.querySelector('.face--ringed')]).toEqual([null, null, null]);
    host.help.set('Full');
    host.ringed.set(true);
    f.detectChanges();
    expect(hit.getAttribute('aria-describedby')).toBe('limit');
    expect(el.querySelector('#limit')!.textContent).toBe('Full');
    expect(el.querySelector('.face--ringed')).not.toBeNull();
  });
});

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
