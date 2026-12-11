import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackRouteTransition } from './route-transition';
import { startScopedTransition } from './scoped-transition';

/** H-734 (Brief H-733 helper, §5, §6.3, check 18 / check 20): when a scoped view transition may animate. */
interface FakeTransition {
  finish(): void;
}

function fakeDoc(opts: { api?: boolean; reduce?: boolean; overlay?: string } = {}) {
  const root = document.createElement('html');
  const body = document.createElement('body');
  root.appendChild(body);
  if (opts.overlay) body.innerHTML = opts.overlay;
  const started: FakeTransition[] = [];
  const doc = {
    documentElement: root,
    defaultView: {
      matchMedia: () => ({ matches: !!opts.reduce }),
      innerWidth: 1000,
      innerHeight: 800,
      getComputedStyle: () => ({ visibility: 'visible' }),
    },
    querySelector: (s: string) => root.querySelector(s),
    querySelectorAll: (s: string) => root.querySelectorAll(s),
    elementFromPoint: (): Element | null => null,
    startViewTransition: undefined as unknown,
  };
  if (opts.api !== false) {
    doc.startViewTransition = vi.fn((update: () => void) => {
      let finish!: () => void;
      const finished = new Promise<void>((r) => (finish = r));
      const updateCallbackDone = Promise.resolve().then(update);
      started.push({ finish });
      return { finished, ready: Promise.resolve(), updateCallbackDone, skipTransition: vi.fn() };
    });
  }
  return { doc: doc as unknown as Document, root, started };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('H-733 startScopedTransition', () => {
  afterEach(async () => {
    await flush();
  });

  it('runs the update inside a view transition with its class on <html> for the transition only', async () => {
    const { doc, root, started } = fakeDoc();
    const update = vi.fn(() => expect(root.classList).toContain('vt-view-swap'));
    const done = startScopedTransition(update, 'vt-view-swap', doc);
    expect(root.classList).toContain('vt-view-swap');
    await done;
    expect(update).toHaveBeenCalledTimes(1);
    started[0].finish();
    await flush();
    expect(root.classList).not.toContain('vt-view-swap');
  });

  it('check 18: under reduced motion the update runs at once and no view transition starts', () => {
    const { doc, root } = fakeDoc({ reduce: true });
    const update = vi.fn();
    void startScopedTransition(update, 'vt-theme', doc);
    expect(update).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).not.toHaveBeenCalled();
    expect(root.classList).not.toContain('vt-theme');
  });

  /** A button with a layout box (jsdom has none), as the control under (5, 5). */
  function button(root: HTMLElement, box = { left: 0, top: 0, right: 100, bottom: 40 }): HTMLButtonElement {
    const b = document.createElement('button');
    root.querySelector('body')!.append(b);
    b.getBoundingClientRect = () => box as DOMRect;
    b.getClientRects = () => [box] as unknown as DOMRectList;
    return b;
  }

  /** Starts a transition whose update runs `update`; returns its skipTransition mock and a click on <html>. */
  async function fade(doc: Document, root: HTMLElement, update: () => void = vi.fn()) {
    void startScopedTransition(update, 'vt-view-swap', doc);
    const skip = vi.mocked(doc.startViewTransition!).mock.results[0].value.skipTransition;
    await flush(); // the update has run, as it has once the picture covers the page
    const click = (clientX = 5, clientY = 5) =>
      root.dispatchEvent(new MouseEvent('click', { clientX, clientY, ctrlKey: true, bubbles: true }));
    return { skip, click };
  }

  it('OWN-162 (c), (d), H-806: a click on <html> ends the fade and reaches the same control in the same place once, with its modifiers and focus', async () => {
    const { doc, root, started } = fakeDoc();
    const b = button(root);
    Object.assign(doc, { elementFromPoint: () => b });
    const clicked = vi.fn();
    b.addEventListener('click', (e) => clicked(e.ctrlKey, e.clientX));
    const focus = vi.spyOn(b, 'focus');
    const { skip, click } = await fade(doc, root);
    click();
    expect(skip).toHaveBeenCalledTimes(1);
    expect(clicked.mock.calls).toEqual([[true, 5]]);
    expect(focus).toHaveBeenCalledTimes(1);
    click(); // nothing is sent twice
    expect(clicked).toHaveBeenCalledTimes(1);
    started[0].finish();
    await flush();
    click(); // over: clicks are the page's own again
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('OWN-162 (d) (1), (e): a click over a control that replaced another in the update ends the fade and activates neither', async () => {
    const { doc, root, started } = fakeDoc();
    const old = button(root);
    let now: HTMLButtonElement | null = null;
    Object.assign(doc, { elementFromPoint: () => now });
    const clicked = vi.fn();
    old.addEventListener('click', clicked);
    const { skip, click } = await fade(doc, root, () => {
      old.remove();
      now = button(root);
      now.addEventListener('click', clicked);
    });
    const focus = vi.spyOn(now!, 'focus');
    click();
    expect(skip).toHaveBeenCalledTimes(1);
    expect(clicked).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
    started[0].finish();
  });

  it('OWN-162 (c): a drag is not a click and does not end the fade; a press on the picture does not move focus', async () => {
    const { doc, root, started } = fakeDoc();
    const { skip, click } = await fade(doc, root);
    const down = new MouseEvent('mousedown', { clientX: 5, clientY: 5, cancelable: true });
    root.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    click(60, 5);
    expect(skip).not.toHaveBeenCalled();
    started[0].finish();
  });

  it('without the API the update runs at once', () => {
    const { doc } = fakeDoc({ api: false });
    const update = vi.fn();
    void startScopedTransition(update, 'vt-list', doc);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('check 20: never two at once: a second change while one runs is applied without its own animation', async () => {
    const { doc, started } = fakeDoc();
    void startScopedTransition(vi.fn(), 'vt-view-swap', doc);
    const second = vi.fn();
    void startScopedTransition(second, 'vt-view-swap', doc);
    expect(second).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
    started[0].finish();
    await flush();
  });

  it('check 20: not during a route view transition', async () => {
    const { doc, started } = fakeDoc();
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    const update = vi.fn();
    void startScopedTransition(update, 'vt-list', doc);
    expect(update).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).not.toHaveBeenCalled();
    finish();
    await flush();
    void startScopedTransition(vi.fn(), 'vt-list', doc);
    expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
    started[0].finish();
    await flush();
  });

  it('H-699: not while a dialog or menu overlay is open; tooltips and notices do not block', () => {
    const blocked = fakeDoc({ overlay: '<div class="cdk-overlay-pane"><mat-dialog-container></mat-dialog-container></div>' });
    void startScopedTransition(vi.fn(), 'vt-theme', blocked.doc);
    expect(blocked.doc.startViewTransition).not.toHaveBeenCalled();
    const tip = fakeDoc({
      overlay:
        '<div class="cdk-overlay-pane mat-mdc-tooltip-panel"></div><div class="cdk-overlay-pane"><div class="mat-mdc-snack-bar-container"></div></div>',
    });
    void startScopedTransition(vi.fn(), 'vt-theme', tip.doc);
    expect(tip.doc.startViewTransition).toHaveBeenCalledTimes(1);
    tip.started[0].finish();
  });
});
