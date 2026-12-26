/** H-2122 to H-2132: the second press of a double press does nothing; every other press goes through. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { OnePress, SECOND_PRESS_MS, SECOND_PRESS_PX, armSecondPress, dialogClosing, pageDrawn, sinceDialogClosing, watchPresses } from './second-press';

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

  it('H-2143: a page that loads first: the 400 ms count from when it has drawn, for the place of the press that led there; not after 2 s, nor for a key', () => {
    const now = vi.spyOn(performance, 'now');
    /** A press at 0, the page drawn at `drawn`: whether a press arrives at `ms`. */
    const after = (drawn: number, ms: number, x = 100) => {
      base += 1e4;
      arrives(click(0));
      now.mockReturnValue(base + drawn);
      pageDrawn();
      return arrives(click(ms, x));
    };
    expect(after(500, 510)).toBe(false);
    expect(after(500, 500 + SECOND_PRESS_MS)).toBe(false);
    expect(after(500, 501 + SECOND_PRESS_MS)).toBe(true);
    expect(after(500, 510, 101 + SECOND_PRESS_PX)).toBe(true);
    expect(after(2000, 2010)).toBe(false);
    expect(after(2001, 2010)).toBe(true);
    base += 1e4;
    arrives(click(0));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    now.mockReturnValue(base + 500);
    pageDrawn();
    expect(arrives(click(510))).toBe(true);
  });

  describe('H-2151: a menu', () => {
    @Component({
      imports: [MatMenu, MatMenuItem, MatMenuTrigger],
      template: `
        <button type="button" id="more" [matMenuTriggerFor]="more">More</button>
        <mat-menu #more="matMenu"><button mat-menu-item type="button" (click)="chosen()"><span>Duplicate</span></button></mat-menu>
        <button type="button" id="type" [matMenuTriggerFor]="type">Type</button>
        <mat-menu #type="matMenu" class="search-menu"><button mat-menu-item type="button" (click)="keepOpen($event)"><span>Unit</span></button></mat-menu>
      `,
    })
    class Menus {
      readonly chosen = vi.fn();
      keepOpen(e: Event): void {
        e.stopPropagation();
        this.chosen();
      }
    }
    /** Opens the menu; the words of its item, which a finger lands on. */
    function open(id: 'more' | 'type'): { words: HTMLElement; chosen: Menus['chosen'] } {
      const f = TestBed.createComponent(Menus);
      f.detectChanges();
      (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`#${id}`)!.click();
      f.detectChanges();
      return { words: document.querySelector<HTMLElement>('.mat-mdc-menu-panel .mat-mdc-menu-item span')!, chosen: f.componentInstance.chosen };
    }

    it('its item gets its first press; the second one does nothing to what lies under it, a press elsewhere or later works', () => {
      const { words, chosen } = open('more');
      words.dispatchEvent(click(0));
      expect(chosen).toHaveBeenCalledTimes(1);
      expect(arrives(click(130))).toBe(false);
      expect(arrives(click(140, 101 + SECOND_PRESS_PX))).toBe(true);
      expect(arrives(click(SECOND_PRESS_MS + 1))).toBe(true);
    });

    it('an item chosen by keyboard or screen reader starts nothing', () => {
      const { words, chosen } = open('more');
      arrives(click(0));
      words.dispatchEvent(click(50, 100, 100, 0));
      expect(chosen).toHaveBeenCalledTimes(1);
      expect(arrives(click(130))).toBe(true);
    });

    it('a press beside it that only closes it starts nothing', () => {
      open('more');
      document.querySelector('.cdk-overlay-backdrop')!.dispatchEvent(click(0));
      expect(arrives(click(130))).toBe(true);
    });

    it('SEARCH-053: a card filter menu stays open, so each quick press on its item counts', () => {
      const { words, chosen } = open('type');
      for (let i = 0; i < 4; i++) words.dispatchEvent(click(i * 100));
      expect(chosen).toHaveBeenCalledTimes(4);
    });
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
