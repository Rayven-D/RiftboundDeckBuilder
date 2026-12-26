import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { keepingFocus } from './keep-focus';

describe('keepingFocus (H-1776)', () => {
  let list: HTMLElement;
  let first: HTMLButtonElement;
  beforeEach(() => {
    list = document.createElement('div');
    list.innerHTML = '<button>a</button><button>b</button>';
    document.body.append(list);
    first = list.querySelector('button')!;
    first.focus();
  });
  afterEach(() => list.remove());

  it('a focused control that is moved gets its focus back after the render', () => {
    keepingFocus(TestBed.inject(Injector), () => list.append(first));
    TestBed.tick();
    expect(list.lastElementChild).toBe(first);
    expect(document.activeElement).toBe(first);
  });

  it('a control the user went to meanwhile keeps the focus; one that left the page gets none', () => {
    const second = list.querySelectorAll('button')[1];
    keepingFocus(TestBed.inject(Injector), () => second.focus());
    TestBed.tick();
    expect(document.activeElement).toBe(second);
    keepingFocus(TestBed.inject(Injector), () => second.remove());
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
  });

  it('PRICE-145 (H-2060): a tile that is drawn anew in another row passes its focus to the new one with the same entry', () => {
    first.dataset['entry'] = 'p:SFD-R01/221';
    const anew = first.cloneNode(true) as HTMLButtonElement;
    keepingFocus(TestBed.inject(Injector), () => {
      first.remove();
      list.append(anew);
    });
    TestBed.tick();
    expect(document.activeElement).toBe(anew);
  });
});
