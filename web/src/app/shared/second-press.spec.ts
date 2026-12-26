/** H-2122 to H-2132: the second press of a double press does nothing; every other press goes through. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OnePress, SECOND_PRESS_MS, SECOND_PRESS_PX, armSecondPress, dialogClosing, sinceDialogClosing, watchPresses } from './second-press';

/** Far past any press of another test: the rule lives as long as the page, and spec files share one. */
let base = 1e7;
/** A click as a browser sends it: `detail` 1 for a pointer, 0 for Enter, Space and screen readers. */
function click(ms: number, x = 100, y = 100, detail = 1, type = 'click'): MouseEvent {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail });
  Object.defineProperty(e, 'timeStamp', { value: base + ms });
  return e;
}

describe('the second press of a double press', () => {
  let button: HTMLButtonElement;
  const pressed = vi.fn();
  beforeEach(() => {
    base += 1e5;
    watchPresses();
    pressed.mockClear();
    button = document.createElement('button');
    button.addEventListener('click', pressed);
    button.addEventListener('mousedown', pressed);
    document.body.appendChild(button);
  });
  afterEach(() => {
    // Leave a reference that no press of another test can be near.
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: -1e6, clientY: -1e6 }));
    armSecondPress();
    vi.restoreAllMocks();
    button.remove();
  });
  /** Whether a press on the button standing there arrives. */
  const arrives = (e: MouseEvent) => {
    pressed.mockClear();
    button.dispatchEvent(e);
    return pressed.mock.calls.length === 1;
  };

  it('H-2126: after a press that opened something, a press in the same place within 400 ms does nothing, its mousedown neither; the one after that works', () => {
    expect(arrives(click(0))).toBe(true);
    armSecondPress();
    const second = click(130);
    expect(arrives(click(125, 100, 100, 1, 'mousedown'))).toBe(false);
    expect([arrives(second), second.defaultPrevented]).toEqual([false, true]);
    expect(arrives(click(SECOND_PRESS_MS))).toBe(false);
    expect(arrives(click(SECOND_PRESS_MS + 1))).toBe(true);
  });

  it('H-2126: a press taken off never starts the 400 ms again, not even when something opens or closes after it', () => {
    arrives(click(0));
    armSecondPress();
    expect(arrives(click(300))).toBe(false);
    armSecondPress();
    expect(arrives(click(SECOND_PRESS_MS + 1))).toBe(true);
  });

  it('H-2128: a close that begins counts from the last press too, and is remembered for the notices', () => {
    vi.spyOn(performance, 'now').mockReturnValue(base + 20);
    arrives(click(0));
    dialogClosing();
    expect(arrives(click(250))).toBe(false);
    expect([sinceDialogClosing(base + 320), sinceDialogClosing(base)]).toEqual([300, -20]);
  });

  it('H-2122: a press farther away works at once', () => {
    arrives(click(0));
    armSecondPress();
    expect(arrives(click(130, 100 + SECOND_PRESS_PX, 100))).toBe(false);
    expect(arrives(click(130, 100 + SECOND_PRESS_PX + 1, 100))).toBe(true);
    expect(arrives(click(130, 100, 100 - SECOND_PRESS_PX - 1))).toBe(true);
  });

  it('H-2122: Enter, Space and screen readers (detail 0) work at once, as the second press and as the first', () => {
    arrives(click(0));
    armSecondPress();
    expect(arrives(click(10, 100, 100, 0))).toBe(true);
    base += 1000;
    arrives(click(0, 100, 100, 0));
    armSecondPress();
    expect(arrives(click(10))).toBe(true);
  });

  it('H-2126: presses that open or close nothing all count, however quick', () => {
    for (let i = 0; i < 4; i++) expect(arrives(click(i * 60))).toBe(true);
  });

  it('H-2128: a key ends the double press, also for a close that follows; presses beside it all count', () => {
    const key = () => button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    arrives(click(0));
    armSecondPress();
    key();
    dialogClosing();
    expect(arrives(click(300))).toBe(true);
    for (let i = 1; i < 5; i++) {
      key();
      expect(arrives(click(300 + i * 60))).toBe(true);
    }
  });

  it('H-2132: appOnePress: the button gets its first press, what comes in its place not the second', () => {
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
