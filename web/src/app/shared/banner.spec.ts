import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Banner } from './banner';
import { Icon } from './icon';

@Component({
  imports: [Banner],
  template: `
    <app-banner class="a" kind="warning" role="alert" text="Couldn't load."><button type="button">Try again</button></app-banner>
    <app-banner class="b" kind="info" role="status" text="Some data is missing." />
    <app-banner class="c" kind="danger" role="alert" text="Refused." />
  `,
})
class Host {}

describe('app-banner (SPEC-018 FRND-074 (b), H-1887)', () => {
  it('FRND-074 (b) icon by kind, the text, the page’s role on the element and its one button', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const get = (c: string) => el.querySelector<HTMLElement>(`app-banner.${c}`)!;
    const icons = fixture.debugElement.queryAll(By.directive(Icon)).map((i) => (i.componentInstance as Icon).name());
    expect(icons).toEqual(['warning', 'info', 'error']);
    expect(['a', 'b', 'c'].map((c) => get(c).getAttribute('role'))).toEqual(['alert', 'status', 'alert']);
    expect(get('a').querySelector('p')!.textContent).toBe("Couldn't load.");
    expect(get('a').querySelector('.action button')!.textContent).toBe('Try again');
    expect(get('b').querySelector('button')).toBeNull();
    expect(get('a').classList).toContain('banner--warning');
    expect(get('c').classList).toContain('banner--danger');
  });
});
