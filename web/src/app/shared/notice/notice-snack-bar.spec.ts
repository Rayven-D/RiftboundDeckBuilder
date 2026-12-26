/**
 * H-680 (SPEC-010 SYNC-162, AC 89; RJ 2026-11-26): every notice can be dismissed at once. A notice without an action
 * shows OK (44 px), one with an action shows only that action, and on touch any notice can be swiped away (past 30 %
 * of its width or a fast flick; a short slow drag snaps back). A swipe never runs the action.
 */
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { noticeOptions } from '../sync/notice';
import { NOTICE_OK, NOTICE_SETTLE_MS, injectNotices, markCommitNotice, openAfterCommitNotice } from './notice-snack-bar';
import { dialogClosing } from '../second-press';
import { SWIPE_SLOP_PX, swipeAxis, swipeRelease } from './swipe';

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const container = () => document.querySelector<HTMLElement>('mat-snack-bar-container');
const notice = () => document.querySelector<HTMLElement>('app-notice');
const buttons = () => Array.from(container()?.querySelectorAll('button') ?? []).map((b) => clean(b.textContent));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

let snackBar: MatSnackBar;
/** A key ends the double press (second-press.ts), so no test's press is taken for the second one of the test before it. */
const forgetPress = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));

beforeEach(() => {
  forgetPress();
  TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  snackBar = TestBed.runInInjectionContext(() => injectNotices());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  snackBar.dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

async function opened<T>(ref: MatSnackBarRef<T>): Promise<MatSnackBarRef<T>> {
  await vi.waitFor(() => expect(notice()).not.toBeNull());
  return ref;
}

function pointer(type: string, x: number, y = 0, pointerType = 'touch'): PointerEvent {
  return new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 7, pointerType });
}

/** SYNC-162 (c) v0.29: the viewport is a phone (`max-width: 40rem` matches) or not; `reduced` adds reduced motion. */
function viewport(phoneWidth: boolean, reduced = false): void {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: (q.includes('max-width: 40rem') && phoneWidth) || (q.includes('reduced-motion') && reduced) }) as MediaQueryList);
}

/** A touch drag of `dx` px on the notice, released after `ms`. */
async function swipe(dx: number, ms: number, dy = 0): Promise<void> {
  const el = notice()!;
  el.dispatchEvent(pointer('pointerdown', 100, 50));
  for (let i = 1; i <= 4; i++) el.dispatchEvent(pointer('pointermove', 100 + (dx * i) / 4, 50 + (dy * i) / 4));
  await tick(ms);
  el.dispatchEvent(pointer('pointerup', 100 + dx, 50 + dy));
  await tick(200); // the slide-out
}

describe('H-680 swipe thresholds (pure)', () => {
  it('H-680 a drag is a swipe only when mostly horizontal past the slop; vertical is left to scrolling', () => {
    expect(swipeAxis(SWIPE_SLOP_PX - 1, 2)).toBe('pending');
    expect(swipeAxis(20, 4)).toBe('swipe');
    expect(swipeAxis(-20, 4)).toBe('swipe');
    expect(swipeAxis(6, 20)).toBe('scroll');
    expect(swipeAxis(12, 10)).toBe('scroll');
  });

  it('H-680 release: 30 % of the width or a fast flick dismisses; a short slow drag snaps back', () => {
    expect(swipeRelease(90, 300, 1000)).toBe('dismiss');
    expect(swipeRelease(-90, 300, 1000)).toBe('dismiss');
    expect(swipeRelease(89, 300, 1000)).toBe('snap');
    expect(swipeRelease(60, 300, 50)).toBe('dismiss'); // 1.2 px/ms flick
    expect(swipeRelease(20, 300, 10)).toBe('snap'); // too short to be a flick
  });
});

describe('H-680 notice buttons and swipe', () => {
  // SYNC-162 (c) v0.29 (H-972): the swipe is phones only, so these run at a phone width unless a test says otherwise.
  beforeEach(() => viewport(true));

  it('H-680 a plain notice (no action) shows OK, 44 px, with the name "OK"; OK closes it at once', async () => {
    const ref = await opened(snackBar.open('Test data loaded.', undefined, noticeOptions('success')));
    expect(clean(container()!.textContent)).toContain('Test data loaded.');
    expect(buttons()).toEqual([NOTICE_OK]);
    const ok = container()!.querySelector<HTMLButtonElement>('button')!;
    expect(ok.classList).toContain('notice-button');
    expect(document.activeElement).not.toBe(ok); // opening never moves focus (SYNC-087)
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    ok.click();
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
  });

  it('H-680 an action passed as "OK" is the same single OK button', async () => {
    await opened(snackBar.open("Couldn't save.", 'OK', noticeOptions('error')));
    expect(buttons()).toEqual([NOTICE_OK]);
  });

  it('H-680 a notice with an action (Undo) shows only the action, no OK; the action runs it', async () => {
    const ref = await opened(snackBar.open('Deck deleted.', 'Undo', { duration: 10_000, politeness: 'polite' }));
    expect(buttons()).toEqual(['Undo']);
    const action = vi.fn();
    ref.onAction().subscribe(action);
    container()!.querySelector<HTMLButtonElement>('button')!.click();
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  describe('SYNC-162: what lies under a notice, pressed in the same place right after its button', () => {
    let below: HTMLButtonElement;
    let pressed = 0;
    const press = (el: Element) => {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 340, clientY: 30 });
      // As in a browser; jsdom stamps events with the time of day, and the notice counts from `performance.now()`.
      Object.defineProperty(click, 'timeStamp', { value: performance.now() });
      el.dispatchEvent(click);
    };
    beforeEach(() => {
      pressed = 0;
      below = document.createElement('button');
      below.addEventListener('click', () => pressed++);
      document.body.appendChild(below);
    });
    afterEach(() => {
      forgetPress(); // for the spec files after this one in the same window
      below.remove();
    });

    it('Undo takes the first press; the second one does nothing there', async () => {
      const ref = await opened(snackBar.open('Removed Alpha', 'Undo'));
      let undone = 0;
      ref.onAction().subscribe(() => undone++);
      press(notice()!.querySelector('button')!);
      press(below);
      await vi.waitFor(() => expect(undone).toBe(1));
      expect(pressed).toBe(0);
    });

    it('a press the notice itself swallows (H-2124) counts as none: the next one arrives', async () => {
      const ref = await opened(snackBar.open('Added Alpha', 'Undo'));
      markCommitNotice(ref);
      let undone = 0;
      ref.onAction().subscribe(() => undone++);
      press(notice()!.querySelector('button')!);
      press(below);
      expect([undone, pressed]).toEqual([0, 1]);
    });
  });

  it('H-680 OK gives focus back to where it was (a dialog keeps its focus)', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    const ok = container()!.querySelector<HTMLButtonElement>('button')!;
    ok.focus();
    expect(document.activeElement).toBe(ok);
    ok.click();
    await vi.waitFor(() => expect(notice()).toBeNull());
    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it('H-680 a swipe past 30 % of the width dismisses the notice, left or right', async () => {
    for (const dx of [140, -140]) {
      const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
      vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
      const dismissed = vi.fn();
      ref.afterDismissed().subscribe(dismissed);
      await swipe(dx, 400);
      await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
    }
  });

  it('H-680 a short slow drag snaps back and the notice stays', async () => {
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    await swipe(40, 400);
    expect(dismissed).not.toHaveBeenCalled();
    expect(notice()).not.toBeNull();
    expect(container()!.style.transform).toBe('');
  });

  it('H-680 a vertical drag is a scroll: the notice does not move or close', async () => {
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    await swipe(10, 400, 160);
    expect(dismissed).not.toHaveBeenCalled();
    expect(container()!.style.transform).toBe('');
  });

  it('H-680 swiping an Undo notice closes it without undoing', async () => {
    const ref = await opened(snackBar.open('Deck deleted.', 'Undo', { duration: 10_000, politeness: 'polite' }));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const action = vi.fn();
    const dismissed = vi.fn();
    ref.onAction().subscribe(action);
    ref.afterDismissed().subscribe(dismissed);
    await swipe(-150, 400);
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
    expect(action).not.toHaveBeenCalled();
  });

  it('H-680 with reduced motion a swipe closes without the slide', async () => {
    viewport(true, true);
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    const el = notice()!;
    el.dispatchEvent(pointer('pointerdown', 100));
    el.dispatchEvent(pointer('pointermove', 250));
    await tick(300);
    el.dispatchEvent(pointer('pointerup', 250));
    expect(container()!.style.transform).not.toContain('120%');
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalled());
  });

  it('H-680 a mouse drag does nothing (swipe is for touch)', async () => {
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    const el = notice()!;
    const mouse = (type: string, x: number) =>
      new PointerEvent(type, { bubbles: true, clientX: x, pointerId: 1, pointerType: 'mouse' });
    el.dispatchEvent(mouse('pointerdown', 0));
    el.dispatchEvent(mouse('pointermove', 200));
    el.dispatchEvent(mouse('pointerup', 200));
    await tick(200);
    expect(dismissed).not.toHaveBeenCalled();
  });
  it('SYNC-162 (c) / Brief H-972 AC 11: at 1024 and 1440 (not a phone) a touch drag of 60 % of the width does nothing; OK still closes it', async () => {
    viewport(false);
    const ref = await opened(snackBar.open('Test data loaded.', undefined, noticeOptions('success')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    for (const dx of [180, -180]) {
      await swipe(dx, 400);
      expect(container()!.style.transform).toBe('');
      expect(dismissed).not.toHaveBeenCalled();
    }
    container()!.querySelector<HTMLButtonElement>('button')!.click();
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
  });

  it('SYNC-162 (c) / Brief H-972 AC 11: on a phone a mouse drag never swipes; a pen does', async () => {
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    const el = notice()!;
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) el.dispatchEvent(pointer(type, type === 'pointerdown' ? 0 : 200, 0, 'mouse'));
    await tick(200);
    expect(dismissed).not.toHaveBeenCalled();
    el.dispatchEvent(pointer('pointerdown', 0, 0, 'pen'));
    el.dispatchEvent(pointer('pointermove', 60, 0, 'pen'));
    el.dispatchEvent(pointer('pointermove', 150, 0, 'pen'));
    el.dispatchEvent(pointer('pointerup', 150, 0, 'pen'));
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
  });

  it('SYNC-162 (c) / Brief H-972 AC 8: while dragging the surface follows the finger 1:1 and fades with distance to a floor of 0.4', async () => {
    await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const el = notice()!;
    el.dispatchEvent(pointer('pointerdown', 100));
    const seen: number[] = [];
    for (const x of [130, 160, 220, 400, 500]) {
      el.dispatchEvent(pointer('pointermove', x));
      expect(container()!.style.transform).toBe(`translateX(${x - 100}px)`);
      seen.push(Number(container()!.style.opacity));
    }
    expect(seen.every((o) => o >= 0.4 && o <= 1)).toBe(true);
    expect([...seen].sort((a, b) => b - a)).toEqual(seen); // falls (or stays at the floor) with distance
    expect(seen[seen.length - 1]).toBe(0.4);
    el.dispatchEvent(pointer('pointercancel', 500));
    expect([container()!.style.transform, container()!.style.opacity]).toEqual(['', '1']);
  });

  it('SYNC-162 (c) / Brief H-972 AC 9: the slide-out and the snap-back use --dur-fast and --ease-out', async () => {
    document.documentElement.style.setProperty('--dur-fast', '120ms');
    document.documentElement.style.setProperty('--ease-out', 'cubic-bezier(0.2, 0.8, 0.2, 1)');
    try {
      await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
      vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
      const el = notice()!;
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 130));
      await tick(400);
      el.dispatchEvent(pointer('pointerup', 130)); // 30 px slowly: snap back
      expect(container()!.style.transition).toBe('transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 120ms cubic-bezier(0.2, 0.8, 0.2, 1)');
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 140));
      el.dispatchEvent(pointer('pointermove', 250));
      el.dispatchEvent(pointer('pointerup', 250)); // past 30 %: slide out
      expect(container()!.style.transition).toBe('transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 120ms cubic-bezier(0.2, 0.8, 0.2, 1)');
      expect(container()!.style.transform).toBe('translateX(120%)');
    } finally {
      document.documentElement.style.removeProperty('--dur-fast');
      document.documentElement.style.removeProperty('--ease-out');
    }
  });

  it('SYNC-162 (c) / Brief H-972 AC 10: with reduced motion a short drag returns with no transition', async () => {
    viewport(true, true);
    await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    await swipe(40, 400);
    expect([container()!.style.transition, container()!.style.transform]).toEqual(['none', '']);
  });

  it('SYNC-162 (c) / Brief H-972 AC 13: a swipe that closes the notice gives focus back to the control that had it (the press blurred it)', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const el = notice()!;
    el.dispatchEvent(pointer('pointerdown', 100));
    input.blur(); // what a real press on the notice's text does
    el.dispatchEvent(pointer('pointermove', 150));
    el.dispatchEvent(pointer('pointermove', 250));
    el.dispatchEvent(pointer('pointerup', 250));
    await firstValueFrom(ref.afterDismissed());
    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it('SYNC-162 (c) / Brief H-972 AC 6: a 30 px flick in under 40 ms closes it; the same 30 px over 500 ms does not', async () => {
    const ref = await opened(snackBar.open('Saved.', undefined, noticeOptions('info')));
    vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const dismissed = vi.fn();
    ref.afterDismissed().subscribe(dismissed);
    await swipe(30, 500);
    expect(dismissed).not.toHaveBeenCalled();
    expect(swipeRelease(30, 300, 39)).toBe('dismiss');
    expect(swipeRelease(30, 300, 500)).toBe('snap');
    await swipe(30, 0); // the same 30 px with no wait between the moves and the release: a flick
    await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
  });

  // H-1901 (RJ 2026-12-25): "when the user swipes, the notice should follow the swipe." The browser part (CSS animations)
  // is in e2e/notice-dialog.e2e.ts; jsdom has no animations, so here `getAnimations` is a stub.
  describe('H-1901 the notice follows the finger', () => {
    const cancelled = vi.fn();
    async function openedWithEntrance(action?: string) {
      const ref = await opened(snackBar.open('Saved.', action, noticeOptions('info')));
      vi.spyOn(container()!, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
      cancelled.mockClear();
      Object.assign(container()!, { getAnimations: () => [{ cancel: cancelled }] });
      const dismissed = vi.fn();
      const run = vi.fn();
      ref.afterDismissed().subscribe(dismissed);
      ref.onAction().subscribe(run);
      return { dismissed, run, button: container()!.querySelector<HTMLButtonElement>('button')! };
    }
    /** The click a browser makes of a touch (`detail` 1); `button.click()` is a keyboard's or screen reader's (0). */
    const touchClick = (el: HTMLElement) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    /** A slow drag from `el` by 60 px and back to where it started. */
    async function thereAndBack(el: HTMLElement): Promise<void> {
      el.dispatchEvent(pointer('pointerdown', 100));
      for (const x of [130, 160, 130, 100]) el.dispatchEvent(pointer('pointermove', x));
      await tick(50);
      el.dispatchEvent(pointer('pointerup', 100));
    }

    it('SYNC-162 (c): a swipe cancels the entrance animation once; a tap or a vertical drag leaves it alone', async () => {
      await openedWithEntrance();
      const el = notice()!;
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 103));
      el.dispatchEvent(pointer('pointerup', 103));
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 105, 60));
      el.dispatchEvent(pointer('pointercancel', 105, 60));
      expect(cancelled).not.toHaveBeenCalled();
      expect(container()!.style.opacity).toBe('');
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 130));
      el.dispatchEvent(pointer('pointermove', 140));
      expect(cancelled).toHaveBeenCalledTimes(1);
    });

    it('SYNC-162 (c): after a spring back the notice stays visible (opacity 1) and keeps its exit animation', async () => {
      const { dismissed, button } = await openedWithEntrance();
      await swipe(40, 400);
      expect(container()!.style.opacity).toBe('1');
      expect(container()!.style.animation).not.toBe('none');
      expect(dismissed).not.toHaveBeenCalled();
      button.dispatchEvent(pointer('pointerdown', 0));
      button.dispatchEvent(pointer('pointerup', 0));
      touchClick(button);
      await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: false }));
    });

    it.each([
      ['the slide', false],
      ['reduced motion', true],
    ])('SYNC-162 (c): a swipe that dismisses plays no exit animation and ends out of sight (%s)', async (_, reduced) => {
      viewport(true, reduced);
      const { dismissed } = await openedWithEntrance();
      const surface = container()!;
      const el = notice()!;
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 250));
      await tick(20);
      el.dispatchEvent(pointer('pointerup', 250));
      expect([surface.style.animation, surface.style.opacity]).toEqual(['none', '0']);
      await vi.waitFor(() => expect(dismissed).toHaveBeenCalledTimes(1));
    });

    it('SYNC-162 (c): another finger lifted or cancelled during the swipe changes nothing', async () => {
      await openedWithEntrance();
      const el = notice()!;
      el.dispatchEvent(pointer('pointerdown', 100));
      el.dispatchEvent(pointer('pointermove', 140));
      el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 8, pointerType: 'touch' }));
      expect(container()!.style.transform).toBe('translateX(40px)');
      el.dispatchEvent(pointer('pointermove', 150));
      expect(container()!.style.transform).toBe('translateX(50px)');
    });

    it.each(['OK', 'Undo'])('SYNC-162 (c) / AC 148: a slow drag from %s and back to the start presses nothing; the next real tap does', async (label) => {
      const { dismissed, run, button } = await openedWithEntrance(label);
      await thereAndBack(button);
      touchClick(button);
      await tick(20);
      expect([run.mock.calls.length, dismissed.mock.calls.length]).toEqual([0, 0]);
      button.dispatchEvent(pointer('pointerdown', 100));
      button.dispatchEvent(pointer('pointerup', 100));
      touchClick(button);
      await vi.waitFor(() => expect(dismissed).toHaveBeenCalledWith({ dismissedByAction: label === 'Undo' }));
      expect(run).toHaveBeenCalledTimes(label === 'Undo' ? 1 : 0);
    });

    it('SYNC-162 (c) / AC 148, AC 149: right after a drag back, a keyboard or screen reader click still runs the action', async () => {
      const { run, button } = await openedWithEntrance('Undo');
      await thereAndBack(button);
      button.click();
      await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    });

    it('SYNC-162 (c): only one click is taken, and none long after the release', async () => {
      const { run, button } = await openedWithEntrance('Undo');
      await thereAndBack(button);
      await tick(350);
      touchClick(button);
      await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    });
  });
});

describe("H-2124 an add's notice with Undo takes no pointer press for its first 600 ms (SPEC-003 IMP-073, SPEC-010 SYNC-162)", () => {
  /**
   * A press on Undo `ms` after the notice was made; `detail` 0 is Enter, Space or a screen reader. Returns whether it undid.
   * `closing`: when a dialog last began to close, from the moment the notice was made; the default is long before.
   */
  let place = 0; // each press somewhere else, so the double press rule (second-press.ts) never takes it for the last test's second
  const undoes = async (marked: boolean, ms: number, detail = 1, closing = -5000): Promise<boolean> => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000 + closing);
    dialogClosing();
    now.mockReturnValue(1000);
    const ref = await opened(snackBar.open('Added 1 copy of 1 card.', 'Undo'));
    now.mockRestore();
    if (marked) markCommitNotice(ref);
    const undo = vi.fn();
    ref.onAction().subscribe(undo);
    const button = notice()!.querySelector('button')!;
    expect(button.disabled || button.getAttribute('aria-disabled') === 'true').toBe(false);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail, clientX: (place += 100) });
    Object.defineProperty(click, 'timeStamp', { value: 1000 + ms });
    button.dispatchEvent(click);
    await tick(20);
    return undo.mock.calls.length === 1;
  };

  it.each([
    ['a press at once', true, 0, 1, false],
    ['a press at the end of the 600 ms', true, NOTICE_SETTLE_MS, 1, false],
    ['a press after them', true, NOTICE_SETTLE_MS + 1, 1, true],
    ['Enter at once', true, 0, 0, true],
    ['a press at once on any other notice with Undo', false, 0, 1, true],
  ])('H-2124 / IMP-073 %s: Undo runs %s', async (_what, marked, ms, detail, runs) => {
    expect(await undoes(marked, ms, detail)).toBe(runs);
  });

  it.each([
    ['opened while a dialog closes, pressed at once', -10, 0, 1, false],
    ['opened 600 ms after a dialog began to close, pressed at the end of its own 600 ms', -NOTICE_SETTLE_MS, NOTICE_SETTLE_MS, 1, false],
    ['opened just before a dialog closed, pressed after that', 100, 200, 1, false],
    ['opened while a dialog closes, Enter at once', -10, 0, 0, true],
    ['opened while a dialog closes, pressed after 600 ms', -10, NOTICE_SETTLE_MS + 1, 1, true],
    ['opened with no dialog closing in the last 600 ms, pressed at once', -NOTICE_SETTLE_MS - 1, 0, 1, true],
  ])('H-2128 / SYNC-162 any other notice with Undo, %s', async (_what, closing, ms, detail, runs) => {
    expect(await undoes(false, ms, detail, closing)).toBe(runs);
  });
});

describe('openAfterCommitNotice (SPEC-015 COPY-094 vs SPEC-003 IMP-073; H-1251, H-1257)', () => {
  const text = () => clean(container()?.textContent);
  const copiesNotice = () => openAfterCommitNotice(snackBar, () => snackBar.open('Copies line', undefined, noticeOptions('info')));
  const commitNotice = (message: string) => {
    const ref = snackBar.open(message, 'Undo');
    markCommitNotice(ref);
    return ref;
  };

  it('SPEC-020 AC 38 / H-1251 the add notice with Undo stays; the COPY-094 line shows only after it is dismissed', async () => {
    const add = commitNotice('Added 1 copy of 1 card.');
    await tick();
    copiesNotice();
    await tick(20);
    expect(text()).toContain('Added 1 copy of 1 card.');
    expect(buttons()).toEqual(['Undo']);
    add.dismiss();
    await vi.waitFor(() => expect(text()).toContain('Copies line'));
  });

  it('H-1251 a second add in between: the COPY-094 line waits for that notice too', async () => {
    commitNotice('Added 1 copy of 1 card.');
    await tick();
    copiesNotice();
    const second = commitNotice('Added 2 copies of 2 cards.');
    await tick(20);
    expect(text()).toContain('Added 2 copies of 2 cards.');
    second.dismiss();
    await vi.waitFor(() => expect(text()).toContain('Copies line'));
  });

  it.each([
    ["Couldn't sync.", NOTICE_OK],
    ['Folder deleted.', 'Undo'],
  ])('H-1257 / COPY-094 "%s" with %s open (not an add): the line shows at once and never queues behind it', async (message, action) => {
    const other = snackBar.open(message, action);
    await tick();
    const show = vi.fn();
    openAfterCommitNotice(snackBar, show);
    expect(show).toHaveBeenCalledTimes(1);
    other.dismissWithAction();
    await tick(20);
    expect(show).toHaveBeenCalledTimes(1);
  });

  it('H-1251 with nothing open it shows at once', async () => {
    copiesNotice();
    await vi.waitFor(() => expect(text()).toContain('Copies line'));
  });
});
