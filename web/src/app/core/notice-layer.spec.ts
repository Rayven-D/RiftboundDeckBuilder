/** H-189 finding 9 (RJ 2026-11-25): notices show above a dialog opened after them, without taking focus. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NOTICE_CLEAR_CLASS, NOTICE_CLEAR_VAR, NoticeLayer, isRoomTransition, noticeClearance, placeNotices, raiseNotices } from './notice-layer';

@Component({ template: '<input aria-label="Field" />' })
class FieldDialog {}

const container = () => document.querySelector('.cdk-overlay-container')!;
const hostOf = (selector: string) =>
  Array.from(container().children).find((c) => c.querySelector(selector)) as HTMLElement | undefined;

describe('H-189 notices above dialogs (raiseNotices, NoticeLayer)', () => {
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => (el.innerHTML = ''));
    document.body.querySelectorAll(':scope > .fixture').forEach((el) => el.remove());
  });

  function overlayDom(): { overlays: HTMLElement; notice: HTMLElement; dialog: HTMLElement } {
    const overlays = document.createElement('div');
    overlays.className = 'cdk-overlay-container fixture';
    const notice = document.createElement('div');
    notice.innerHTML = '<div class="cdk-overlay-pane"><mat-snack-bar-container><button>OK</button></mat-snack-bar-container></div>';
    const dialog = document.createElement('div');
    dialog.innerHTML = '<div class="cdk-overlay-pane"><mat-dialog-container></mat-dialog-container></div>';
    overlays.append(notice, dialog);
    document.body.appendChild(overlays);
    return { overlays, notice, dialog };
  }

  it('H-189 without popover support: the notice host moves after the dialog in the overlay container', () => {
    const { overlays, notice } = overlayDom();
    expect(raiseNotices(document)).toBe(1);
    expect(overlays.lastElementChild).toBe(notice);
  });

  it('H-189 with popover (top layer): the notice is hidden and shown again, which puts it on top', () => {
    const { notice } = overlayDom();
    notice.setAttribute('popover', 'manual');
    const calls: string[] = [];
    Object.assign(notice, { hidePopover: () => calls.push('hide'), showPopover: () => calls.push('show') });
    expect(raiseNotices(document)).toBe(1);
    expect(calls).toEqual(['hide', 'show']);
  });

  it('H-189 a notice with focus inside (its OK button) is left alone, so its focus is never dropped', () => {
    const { overlays, notice } = overlayDom();
    notice.querySelector('button')!.focus();
    expect(raiseNotices(document)).toBe(0);
    expect(overlays.firstElementChild).toBe(notice);
    expect(document.activeElement).toBe(notice.querySelector('button'));
  });

  it('H-189 / SYNC-159 "You\'re signed in." then a dialog: the notice ends up above it and focus stays in the dialog', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    TestBed.inject(NoticeLayer);
    TestBed.inject(MatSnackBar).open("You're signed in.", 'OK', { duration: 6000, politeness: 'polite' });
    await new Promise((r) => setTimeout(r));
    const ref = TestBed.inject(MatDialog).open(FieldDialog, { autoFocus: 'input' });
    await new Promise((r) => setTimeout(r));
    const hosts = Array.from(container().children);
    expect(hosts.indexOf(hostOf('mat-snack-bar-container')!)).toBeGreaterThan(hosts.indexOf(hostOf('mat-dialog-container')!));
    expect(ref.componentRef!.location.nativeElement.closest('mat-dialog-container')!.contains(document.activeElement)).toBe(true);
    expect(hostOf('mat-snack-bar-container')!.contains(document.activeElement)).toBe(false);
  });

  it('H-198 pressing OK on a notice while a dialog is open keeps focus in the dialog', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    TestBed.inject(NoticeLayer);
    TestBed.inject(MatSnackBar).open("You're signed in.", 'OK', { politeness: 'polite' });
    await new Promise((r) => setTimeout(r));
    TestBed.inject(MatDialog).open(FieldDialog, { autoFocus: 'input' });
    await new Promise((r) => setTimeout(r));
    const input = document.querySelector<HTMLInputElement>('mat-dialog-container input')!;
    expect(document.activeElement).toBe(input);
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    (document.activeElement as HTMLElement | null)?.blur(); // the notice closing drops focus to the page
    await new Promise((r) => setTimeout(r, 20));
    expect(document.activeElement).toBe(input);
  });
});

describe('SYNC-161 (c) / H-901 / H-933 / H-936 a notice never covers any control of an open dialog (noticeClearance, placeNotices)', () => {
  const rect = (top: number, height: number, left = 0, width = 400) =>
    ({ top, bottom: top + height, height, left, right: left + width, width, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
  afterEach(() => {
    document.querySelectorAll('.h901').forEach((n) => n.remove());
    placeNotices(document);
  });

  /** A dialog in its overlay wrapper; the surface's box is (surfaceTop, height). */
  function dialog(surfaceTop: number, height = 600): { wrapper: HTMLElement; container: HTMLElement } {
    const wrapper = document.createElement('div');
    wrapper.className = 'h901 cdk-global-overlay-wrapper';
    wrapper.innerHTML = '<div class="cdk-overlay-pane"><mat-dialog-container><div class="mat-mdc-dialog-surface"><div class="head"><button aria-label="Close"></button></div><button>Move…</button></div></mat-dialog-container></div>';
    document.body.appendChild(wrapper);
    wrapper.querySelector<HTMLElement>('.mat-mdc-dialog-surface')!.getBoundingClientRect = () => rect(surfaceTop, height);
    return { wrapper, container: wrapper.querySelector<HTMLElement>('mat-dialog-container')! };
  }

  /** A notice at its usual place: top 64, 70 px tall (390: "Couldn't sync."). */
  function notice(top = 64, height = 70): void {
    const host = document.createElement('div');
    host.className = 'h901';
    host.innerHTML = '<mat-snack-bar-container></mat-snack-bar-container>';
    document.body.appendChild(host);
    (host.firstElementChild as HTMLElement).getBoundingClientRect = () => rect(top, height);
  }

  it('SYNC-161 (c) no dialog open: nothing changes (no class, no custom property anywhere)', () => {
    notice();
    placeNotices(document);
    expect(document.querySelector('.notice-clear')).toBeNull();
  });

  it('SYNC-161 (c) a full-height sheet under the notice (390: surface 12–844, notice 64–134): the dialog starts below the notice (142 px), so no control of its head or scrolling body can sit under it', () => {
    const { wrapper } = dialog(12, 832);
    notice();
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(true);
    expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('142px');
  });

  it('SYNC-161 (h) (H-971) on a phone (max-width: 40rem) the same full-height sheet gets no room: no class, no --notice-clear, its box is the same with or without the notice', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width: 40rem') }) as MediaQueryList);
    try {
      const { wrapper } = dialog(12, 832);
      placeNotices(document);
      const without = [wrapper.className, wrapper.getAttribute('style')];
      notice();
      placeNotices(document);
      expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
      expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('');
      expect([wrapper.className, wrapper.getAttribute('style')]).toEqual(without);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('SCAN-010 (H-1229) the full-screen scan view gets no room at any width: the notice overlays it', () => {
    const { wrapper } = dialog(0, 900);
    wrapper.querySelector('.cdk-overlay-pane')!.classList.add('scan-screen-panel');
    notice();
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
    expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('');
  });

  it('SYNC-161 (h) (H-971) a stale room from the desktop width is cleared once the viewport is a phone', () => {
    const { wrapper } = dialog(12, 832);
    notice();
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(true); // desktop: SYNC-161 (c) as built
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width: 40rem') }) as MediaQueryList);
    try {
      placeNotices(document);
      expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
      expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('SYNC-161 (c) / H-933 a centred confirm well below the notice: nothing moves', () => {
    const { wrapper } = dialog(380, 200);
    notice();
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
    expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('');
  });

  it('SYNC-161 (c) noticeClearance: below the lowest overlapping notice plus the 8 px gap; a notice off to one side or none: null', () => {
    expect(noticeClearance(rect(37, 800), [rect(64, 56), rect(124, 40)])).toBe(172);
    expect(noticeClearance(rect(37, 800), [rect(64, 56, 500, 300)])).toBeNull();
    expect(noticeClearance(rect(37, 800), [])).toBeNull();
  });

  it('SYNC-161 (c) a dialog still running its open animation is not measured; once open it is', () => {
    const { wrapper, container } = dialog(12, 832);
    notice();
    container.classList.add('mdc-dialog--opening');
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
    container.classList.remove('mdc-dialog--opening');
    placeNotices(document);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(true);
  });

  it('H-982 / SYNC-161 (c) the room is measured and made with no transition (reduced motion: the dialog held still), and transitions come back after', () => {
    const { wrapper, container } = dialog(12, 832);
    const pane = wrapper.querySelector<HTMLElement>('.cdk-overlay-pane')!;
    container.style.setProperty('transition', 'opacity 1s');
    notice();
    const seen: string[][] = [];
    const surface = wrapper.querySelector<HTMLElement>('.mat-mdc-dialog-surface')!;
    const box = surface.getBoundingClientRect;
    surface.getBoundingClientRect = () => {
      seen.push([wrapper, pane, container].map((e) => e.style.getPropertyValue('transition')));
      return box();
    };
    placeNotices(document); // makes room
    placeNotices(document); // measures again: takes the room away and gives it back
    expect(seen.length).toBe(2);
    for (const s of seen) expect(s).toEqual(['none', 'none', 'none']);
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(true);
    expect(wrapper.style.getPropertyValue(NOTICE_CLEAR_VAR)).toBe('142px');
    expect([wrapper, pane].map((e) => e.style.getPropertyValue('transition'))).toEqual(['', '']);
    expect(container.style.getPropertyValue('transition')).toBe('opacity 1s');
  });

  it('H-982 / SYNC-161 (c) a transitionend of the room itself (padding-top, max-height) is not a cue to measure again; the dialog motion itself still is', () => {
    const end = (propertyName: string) => Object.assign(new Event('transitionend'), { propertyName });
    expect(isRoomTransition(end('padding-top'))).toBe(true);
    expect(isRoomTransition(end('max-height'))).toBe(true);
    expect(isRoomTransition(end('transform'))).toBe(false);
    expect(isRoomTransition(new Event('animationend'))).toBe(false);
  });

  it('SYNC-161 (c) two dialogs: only the topmost one makes room; when the notice goes, the room goes too', () => {
    const below = dialog(12, 832);
    const top = dialog(12, 832);
    notice();
    placeNotices(document);
    expect(top.wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(true);
    expect(below.wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false);
    document.querySelectorAll('mat-snack-bar-container').forEach((n) => n.parentElement!.remove());
    placeNotices(document);
    expect(document.querySelector('.notice-clear')).toBeNull();
  });

  it('SYNC-161 (c) NoticeLayer measures after a real dialog opens and leaves nothing behind after it closes', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
    TestBed.inject(NoticeLayer);
    const ref = TestBed.inject(MatDialog).open(FieldDialog);
    await new Promise((r) => setTimeout(r));
    const wrapper = document.querySelector<HTMLElement>('mat-dialog-container')!.closest<HTMLElement>('.cdk-global-overlay-wrapper')!;
    expect(wrapper.classList.contains(NOTICE_CLEAR_CLASS)).toBe(false); // jsdom: no notice, no layout
    wrapper.classList.add(NOTICE_CLEAR_CLASS); // stale: measured again when it closes
    ref.close();
    await new Promise((r) => setTimeout(r, 20));
    expect(document.querySelector('.notice-clear')).toBeNull();
  });
});
