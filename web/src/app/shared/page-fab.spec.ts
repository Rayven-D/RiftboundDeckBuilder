import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageFab } from './page-fab';

/** The app shell's pieces the button reads: <main class="site-main"> and <footer class="site-footer">. */
@Component({
  imports: [PageFab],
  template: `
    <main class="site-main">
      @if (show()) {
        <app-page-fab label="Add to your collection" />
      }
    </main>
    <footer class="site-footer">Footer</footer>
  `,
})
class Host {
  readonly show = signal(true);
}

const html = document.documentElement;
const dockValue = () => html.style.getPropertyValue('--fab-dock');
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

describe('PageFab docking (SPEC-007 COLL-094, SPEC-005 OWN-094, Brief H-245 D1…D3)', () => {
  let footerTop = 5000;
  /** The button's bottom edge at rest, in viewport px (a 900 px viewport, 24 px offset). */
  let restBottom = 876;

  beforeEach(() => {
    footerTop = 5000;
    restBottom = 876;
    // The button is drawn `--fab-dock` px above its rest place (the translate property), as in a browser.
    const realRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (!this.classList.contains('page-fab')) return realRect.call(this);
      return { bottom: restBottom - (parseFloat(dockValue()) || 0) } as DOMRect;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    html.classList.remove('has-fab');
    html.style.removeProperty('--fab-dock');
  });

  async function render() {
    const fixture = TestBed.createComponent(Host);
    const footer = (fixture.nativeElement as HTMLElement).querySelector('.site-footer')!;
    // An own method on the footer (not a spy on the prototype, which the button's rect already uses).
    const rect = vi.fn(() => ({ top: footerTop }) as DOMRect);
    footer.getBoundingClientRect = rect;
    await fixture.whenStable();
    await nextFrame();
    return { fixture, rect };
  }

  async function scroll() {
    window.dispatchEvent(new Event('scroll'));
    await nextFrame();
  }

  it('COLL-094 / OWN-094 H-245 Accept 3: footer off screen, --fab-dock is 0px (the button stays at rest); has-fab is set', async () => {
    await render();
    expect(html.classList.contains('has-fab')).toBe(true);
    expect(dockValue()).toBe('0px');
  });

  it('COLL-094 / OWN-094 H-245 Accept 1: as the footer scrolls up the dock keeps the button bottom 16px above it', async () => {
    await render();
    footerTop = 876; // = the rest bottom (900 - 24)
    await scroll();
    expect(dockValue()).toBe('16px');
    footerTop = 700;
    await scroll();
    expect(dockValue()).toBe('192px'); // 876 - 192 = 684 = 700 - 16
    footerTop = 2000;
    await scroll();
    expect(dockValue()).toBe('0px');
  });

  it('COLL-094 (a) H-245 D1: the phone rest offset (above the tab bar) is read from the button, so docking uses it', async () => {
    restBottom = 819; // 900 - 81: above the tab bar
    await render();
    footerTop = 819;
    window.dispatchEvent(new Event('resize'));
    await nextFrame();
    expect(dockValue()).toBe('16px');
  });

  it('H-1004: the rest bottom is read from where the button is drawn, not <html>.clientHeight (phone URL bar hidden)', async () => {
    // Phone browsers keep <html>.clientHeight at the small viewport while fixed elements sit at the visible bottom.
    vi.spyOn(html, 'clientHeight', 'get').mockReturnValue(844);
    restBottom = 876;
    await render();
    footerTop = 700;
    await scroll();
    expect(dockValue()).toBe('192px'); // 876 - 192 = 684 = 700 - 16, as with no URL bar
    footerTop = 650; // a second scroll step measures the docked button and adds its dock back
    await scroll();
    expect(dockValue()).toBe('242px');
  });

  it('COLL-094 / OWN-094 H-245 D1: several scroll events in one frame measure the footer once (rAF throttle)', async () => {
    const { rect } = await render();
    rect.mockClear();
    for (let i = 0; i < 5; i++) window.dispatchEvent(new Event('scroll'));
    await nextFrame();
    expect(rect).toHaveBeenCalledTimes(1);
  });

  it('COLL-094 / OWN-094 H-245 D1: removing the button removes has-fab and --fab-dock from <html>', async () => {
    const { fixture } = await render();
    footerTop = 700;
    await scroll();
    expect(dockValue()).toBe('192px');
    fixture.componentInstance.show.set(false);
    await fixture.whenStable();
    expect(html.classList.contains('has-fab')).toBe(false);
    expect(dockValue()).toBe('');
  });

  it('COLL-094 / OWN-094 H-245 D1, Accept 5: the dock uses the translate property, and translate has no transition', async () => {
    const { fixture } = await render();
    const css = Array.from(document.querySelectorAll('style'))
      .map((s) => s.textContent ?? '')
      .join('\n');
    expect(css).toMatch(/translate:\s*0 calc\(-1 \* var\(--fab-dock, 0px\)\)/);
    const transition = /\.page-fab[^{]*\{[^}]*?transition:([^;]*);/.exec(css)?.[1] ?? '';
    expect(transition).toContain('transform');
    expect(transition).not.toContain('translate');
    expect(transition).not.toContain('all');
    expect((fixture.nativeElement as HTMLElement).querySelector('button.page-fab')).not.toBeNull();
  });
});

@Component({
  imports: [PageFab],
  template: `<app-page-fab label="Add to your collection" popup="menu" [expanded]="open()" (pressed)="presses.push($event)" />`,
})
class MenuHost {
  readonly open = signal(false);
  readonly presses: boolean[] = [];
}

describe('PageFab as a menu button (SPEC-007 COLL-094 (f), COLL-131 (b), COLL-133 (b), (c); H-1106)', () => {
  afterEach(() => html.classList.remove('has-fab'));

  it('COLL-094 (f) / COLL-133 (c): aria-haspopup="menu" with aria-expanded; open, the button steps out of sight (the menu draws the x in its place); the default stays "dialog"', async () => {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.classList).not.toContain('menu-open');
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.classList).toContain('menu-open');
    expect(button.textContent?.trim()).toBe('Add to your collection'); // the name never changes

    const plain = TestBed.createComponent(Host);
    await plain.whenStable();
    const b = (plain.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('app-page-fab button')!;
    expect(b.getAttribute('aria-haspopup')).toBe('dialog');
    expect(b.hasAttribute('aria-expanded')).toBe(false);
  });

  it('COLL-133 (b): the press says whether it came from the keyboard (Enter or Space: a click with detail 0) or a pointer', async () => {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
    button.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(fixture.componentInstance.presses).toEqual([true, false]);
  });
});
