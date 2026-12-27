import { focusHeading, focusLandedHeading, focusLost } from './focus-heading';

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe('focus on the h1 (SPEC-019 TRADE-015, H-1889)', () => {
  let page: HTMLElement;

  beforeEach(() => {
    page = document.body.appendChild(document.createElement('main'));
  });
  afterEach(() => page.remove());

  it('H-1889 focusHeading makes the h1 focusable and focuses it; false with no h1', () => {
    expect(focusHeading(page)).toBe(false);
    page.innerHTML = '<h1>Friends</h1>';
    expect(focusHeading(page)).toBe(true);
    expect(document.activeElement).toBe(page.querySelector('h1'));
    expect(page.querySelector('h1')!.getAttribute('tabindex')).toBe('-1');
  });

  it('TRADE-015 / AC 34 after sending: waits until the page being left is gone and the landed h1 is there', async () => {
    page.innerHTML = '<section><h1>Trade with Bea</h1><button>Review trade</button></section>';
    const leaving = page.querySelector('section')!;
    leaving.querySelector('button')!.focus();
    focusLandedHeading(leaving);
    await frame();
    expect(document.activeElement).toBe(leaving.querySelector('button'));
    leaving.remove();
    await frame();
    await frame();
    expect(focusLost()).toBe(true); // the new page has no h1 yet
    page.innerHTML = '<h1>Friends</h1>';
    await frame();
    await frame();
    expect(document.activeElement).toBe(page.querySelector('h1'));
  });

  it('H-1889 leaves focus alone when the user has moved it on the new page', async () => {
    page.innerHTML = '<section></section>';
    const leaving = page.querySelector('section')!;
    focusLandedHeading(leaving);
    page.innerHTML = '<h1>Friends</h1><button>Copy</button>';
    page.querySelector('button')!.focus();
    await frame();
    await frame();
    expect(document.activeElement).toBe(page.querySelector('button'));
  });
});
