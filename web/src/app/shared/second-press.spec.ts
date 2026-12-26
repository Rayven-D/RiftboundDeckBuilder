/** H-2122, H-2123: the second press of a double press does nothing; every other press goes through. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OnePress, SECOND_PRESS_MS, SECOND_PRESS_PX, ignoreSecondPress } from './second-press';

const T = 5000;
/** A click as a browser sends it: `detail` 1 for a pointer, 0 for Enter, Space and screen readers. */
function click(ms: number, x = 100, y = 100, detail = 1, type = 'click'): MouseEvent {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail });
  Object.defineProperty(e, 'timeStamp', { value: T + ms });
  return e;
}

describe('ignoreSecondPress', () => {
  let next: HTMLButtonElement;
  const pressed = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    pressed.mockClear();
    next = document.createElement('button');
    next.addEventListener('click', pressed);
    next.addEventListener('mousedown', pressed);
    document.body.appendChild(next);
  });
  afterEach(() => {
    vi.advanceTimersByTime(2000); // the listeners are gone for the next test
    vi.useRealTimers();
    vi.restoreAllMocks();
    next.remove();
  });
  /** Whether a press on the button now standing there arrives. */
  const arrives = (e: MouseEvent) => {
    pressed.mockClear();
    next.dispatchEvent(e);
    return pressed.mock.calls.length === 1;
  };

  it('H-2122: a second and a third press in the same place within 400 ms do nothing; the one after that works', () => {
    ignoreSecondPress(click(0));
    const second = click(130);
    expect([arrives(second), second.defaultPrevented]).toEqual([false, true]);
    expect(arrives(click(130, 100, 100, 1, 'mousedown'))).toBe(false);
    expect(arrives(click(SECOND_PRESS_MS))).toBe(false);
    expect(arrives(click(SECOND_PRESS_MS + 1))).toBe(true);
  });

  it('H-2122: a press farther away works at once', () => {
    ignoreSecondPress(click(0));
    expect(arrives(click(130, 100 + SECOND_PRESS_PX, 100))).toBe(false);
    expect(arrives(click(130, 100 + SECOND_PRESS_PX + 1, 100))).toBe(true);
    expect(arrives(click(130, 100, 100 - SECOND_PRESS_PX - 1))).toBe(true);
  });

  it('H-2122: Enter, Space and screen readers (detail 0) work at once, as the first press and as the second', () => {
    ignoreSecondPress(click(0));
    expect(arrives(click(10, 100, 100, 0))).toBe(true);
    vi.advanceTimersByTime(2000);
    ignoreSecondPress(click(0, 100, 100, 0));
    expect(arrives(click(10))).toBe(true);
  });

  it('H-2122: the listeners go by themselves, and a new press replaces the ones of the press before', () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const count = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([type]) => type === 'click' || type === 'mousedown').length;
    ignoreSecondPress(click(0));
    ignoreSecondPress(click(600));
    expect([count(added), count(removed)]).toEqual([4, 2]);
    expect(arrives(click(700))).toBe(false);
    vi.advanceTimersByTime(1000);
    expect([count(added), count(removed)]).toEqual([4, 4]);
    expect(arrives(click(700))).toBe(true);
  });

  it('H-2122: appOnePress: the button gets its first press, what comes in its place not the second', () => {
    @Component({ imports: [OnePress], template: `<button type="button" appOnePress (click)="add()">Add</button>` })
    class Host {
      add = vi.fn();
    }
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    document.body.appendChild(f.nativeElement);
    (f.nativeElement as HTMLElement).querySelector('button')!.dispatchEvent(click(0));
    expect(f.componentInstance.add).toHaveBeenCalledTimes(1);
    expect(arrives(click(130))).toBe(false);
    expect(arrives(click(130, 300, 300))).toBe(true);
  });
});
