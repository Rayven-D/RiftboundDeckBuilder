import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GuideChain, type GuideChainStep } from './guide-chain';

const step = (id: string, number: number, look: GuideChainStep['look']): GuideChainStep => ({
  id,
  number,
  name: id,
  look,
  done: look === 'done',
  off: look === 'off',
  current: look === 'current',
  label: `Step ${number}, ${id}`,
});

@Component({
  selector: 'app-chain-host',
  imports: [GuideChain],
  template: `<nav app-guide-chain aria-label="Steps" [steps]="steps" offReasonId="why" (open)="opened.push($event)"></nav>`,
})
class Host {
  steps = [step('Legend', 1, 'done'), step('Main Deck', 2, 'current'), step('Review', 3, 'next'), step('Later', 4, 'off')];
  opened: string[] = [];
}

describe('app-guide-chain (H-2000, DECK-154)', () => {
  it('shows each step from plain data and says which one was pressed, an unavailable one too', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const tags = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    expect(tags.map((t) => t.className)).toEqual(['tag tag--done', 'tag tag--current', 'tag tag--next', 'tag tag--off']);
    expect(tags.map((t) => t.getAttribute('aria-current'))).toEqual([null, 'step', null, null]);
    expect(tags.map((t) => t.getAttribute('aria-describedby'))).toEqual([null, null, null, 'why']);
    tags.forEach((t) => t.click());
    expect(fixture.componentInstance.opened).toEqual(['Legend', 'Main Deck', 'Review', 'Later']);
  });
});
