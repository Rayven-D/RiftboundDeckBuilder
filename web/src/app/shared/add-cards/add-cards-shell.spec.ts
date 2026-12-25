/** The shared Add cards shell's `[addCardsTop]` part and `top` input (SPEC-018 FRND-079 (a), H-1892), and that a use without them is unchanged. */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { CardSheet } from '../card-sheet/card-sheet';
import { AddCardsShell } from './add-cards-shell';

/** Only what the template reads. */
const scrolledSheet = () => ({ scrolled: signal(true), onPointerDown: () => undefined, onBodyScroll: () => undefined }) as unknown as CardSheet;

@Component({
  imports: [AddCardsShell],
  template: `<app-add-cards-shell heading="Add cards" headingId="t" [sheet]="sheet"><p class="body">Body</p></app-add-cards-shell>`,
})
class Plain {
  readonly sheet = scrolledSheet();
}

@Component({
  imports: [AddCardsShell],
  template: `<app-add-cards-shell heading="Add cards" headingId="t" [sheet]="sheet" [top]="top()">
    <div addCardsTop class="top">Top</div>
    <p class="body">Body</p>
  </app-add-cards-shell>`,
})
class WithTop {
  readonly sheet = scrolledSheet();
  readonly top = signal(true);
}

const parts = (el: HTMLElement) => Array.from(el.querySelector('app-add-cards-shell')!.children).map((c) => c.classList[0]);

describe('Add cards shell: the part that stays in view (H-1892)', () => {
  it('a use without it is unchanged: head and body only, and the head has its divider while scrolled (SEARCH-067 (b))', () => {
    const f = TestBed.createComponent(Plain);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(parts(el)).toEqual(['head', 'sheet-body']);
    expect(el.querySelector('.head')!.classList).toContain('head--scrolled');
  });

  it('FRND-079 (a) the part is between the head and the scrolling body; with `top` the head draws no divider of its own', () => {
    const f = TestBed.createComponent(WithTop);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(parts(el)).toEqual(['head', 'top', 'sheet-body']);
    expect(el.querySelector('.sheet-body .top')).toBeNull();
    expect(el.querySelector('.sheet-body .body')).not.toBeNull();
    expect(el.querySelector('.head')!.classList).not.toContain('head--scrolled');
    f.componentInstance.top.set(false);
    f.detectChanges();
    expect(el.querySelector('.head')!.classList).toContain('head--scrolled');
  });
});
