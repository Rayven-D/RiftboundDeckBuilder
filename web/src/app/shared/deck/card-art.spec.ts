import { TestBed } from '@angular/core/testing';
import { CardArt } from './card-art';

function render(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(CardArt);
  fixture.componentRef.setInput('state', 'full');
  fixture.componentRef.setInput('fill', 1);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function loadAs(img: HTMLImageElement, width: number, height: number) {
  Object.defineProperty(img, 'naturalWidth', { value: width, configurable: true });
  Object.defineProperty(img, 'naturalHeight', { value: height, configurable: true });
  img.dispatchEvent(new Event('load'));
}

describe('CardArt', () => {
  it('H-095 fix 2: a landscape image (battlefield) is shown whole; a portrait one is unchanged', () => {
    const fixture = TestBed.createComponent(CardArt);
    fixture.componentRef.setInput('state', 'full');
    fixture.componentRef.setInput('fill', 1);
    fixture.componentRef.setInput('name', 'Gallows Market');
    fixture.componentRef.setInput('imageUrl', 'battlefield.png');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const art = () => el.querySelector('.art')!.classList;
    expect(art()).not.toContain('art--landscape');
    loadAs(el.querySelector('img')!, 670, 480);
    fixture.detectChanges();
    expect(art()).toContain('art--landscape');

    // Another card: starts as cover, then follows its own image.
    fixture.componentRef.setInput('name', 'Rally Banner');
    fixture.componentRef.setInput('imageUrl', 'portrait.png');
    fixture.detectChanges();
    expect(art()).not.toContain('art--landscape');
    loadAs(el.querySelector('img')!, 630, 880);
    fixture.detectChanges();
    expect(art()).not.toContain('art--landscape');
  });

  it('H-086 review 5: the same card keeps its orientation across a URL change (thumbnail → full)', () => {
    const fixture = TestBed.createComponent(CardArt);
    fixture.componentRef.setInput('state', 'full');
    fixture.componentRef.setInput('fill', 1);
    fixture.componentRef.setInput('name', 'Gallows Market');
    fixture.componentRef.setInput('imageUrl', 'thumb.png');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    loadAs(el.querySelector('img')!, 335, 240);
    fixture.detectChanges();

    fixture.componentRef.setInput('imageUrl', 'full.png');
    fixture.detectChanges();
    expect(el.querySelector('.art')!.classList).toContain('art--landscape');
    loadAs(el.querySelector('img')!, 670, 480);
    fixture.detectChanges();
    expect(el.querySelector('.art')!.classList).toContain('art--landscape');
  });

  it('H-086 review 5: a known `landscape` input applies before any image loads and wins over measuring', () => {
    let el = render({ name: 'Gallows Market', imageUrl: 'bf.png', landscape: true });
    expect(el.querySelector('.art')!.classList).toContain('art--landscape');

    const fixture = TestBed.createComponent(CardArt);
    fixture.componentRef.setInput('state', 'full');
    fixture.componentRef.setInput('fill', 1);
    fixture.componentRef.setInput('name', 'Rally Banner');
    fixture.componentRef.setInput('imageUrl', 'odd.png');
    fixture.componentRef.setInput('landscape', false);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
    loadAs(el.querySelector('img')!, 670, 480);
    fixture.detectChanges();
    expect(el.querySelector('.art')!.classList).not.toContain('art--landscape');
  });

  it('H-095 fix 9: images are lazy by default and eager with `eager`', () => {
    expect(
      render({ name: 'A', imageUrl: 'a.png' }).querySelector('img')!.getAttribute('loading'),
    ).toBe('lazy');
    const eager = render({ name: 'A', imageUrl: 'a.png', eager: true }).querySelector('img')!;
    expect(eager.getAttribute('loading')).toBe('eager');
    expect(eager.getAttribute('fetchpriority')).toBe('high');
  });

  it('CARD-005/055: the image is a lazy, async-decoded <img> link to the snapshot URL', () => {
    const url = 'https://map.rgpub.io/public/riftbound/latest/media/en/ogn281298card_image_mockup.png';
    const img = render({ name: "Kai'Sa", imageUrl: url }).querySelector<HTMLImageElement>('img.card-image')!;
    expect(img.getAttribute('src')).toBe(url);
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.alt).toBe("Kai'Sa");
  });

  it('CARD-055: an image that fails to load falls back to the missing-image placeholder; a new URL tries again', () => {
    const fixture = TestBed.createComponent(CardArt);
    fixture.componentRef.setInput('state', 'full');
    fixture.componentRef.setInput('fill', 1);
    fixture.componentRef.setInput('name', 'Altar to Unity');
    fixture.componentRef.setInput('imageUrl', 'https://example.test/broken.png');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector('img.card-image')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.placeholder')!.textContent!.trim()).toBe('Altar to Unity');
    fixture.componentRef.setInput('imageUrl', 'https://example.test/other.png');
    fixture.detectChanges();
    expect(el.querySelector('img.card-image')!.getAttribute('src')).toBe('https://example.test/other.png');
  });

  it('uses the card name as alt text by default', () => {
    const el = render({ name: 'Rally Banner', imageUrl: 'card.png' });
    const imgs = el.querySelectorAll('img');
    expect(imgs[0].getAttribute('alt')).toBe('Rally Banner');
    // The dimmed overlay copy is always decorative.
    expect(imgs[1].getAttribute('alt')).toBe('');
    expect(imgs[1].getAttribute('aria-hidden')).toBe('true');
  });

  it('uses an explicit alt when given', () => {
    const el = render({ name: 'Rally Banner', imageUrl: 'card.png', alt: 'Rally Banner, alt art' });
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Rally Banner, alt art');
  });

  it('renders alt="" when decorative', () => {
    const el = render({ name: 'Rally Banner', imageUrl: 'card.png', decorative: true });
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('shows the name in the placeholder and hides it only when decorative', () => {
    let el = render({ name: 'Void Gate' });
    const placeholder = el.querySelector('.placeholder:not(.dimmed)')!;
    expect(placeholder.textContent?.trim()).toBe('Void Gate');
    expect(placeholder.hasAttribute('aria-hidden')).toBe(false);

    el = render({ name: 'Void Gate', decorative: true });
    expect(el.querySelector('.placeholder:not(.dimmed)')?.getAttribute('aria-hidden')).toBe('true');
  });

  describe('H-733 check 10 (S8): art that arrives after the page fades in', () => {
    const proto = HTMLImageElement.prototype;
    const original = Object.getOwnPropertyDescriptor(proto, 'complete');
    const origMatch = window.matchMedia;
    const setup = (complete: boolean, reduce = false) => {
      Object.defineProperty(proto, 'complete', { configurable: true, get: () => complete });
      window.matchMedia = ((q: string) => ({ matches: reduce && q.includes('reduce') })) as typeof window.matchMedia;
    };
    afterEach(() => {
      if (original) Object.defineProperty(proto, 'complete', original);
      window.matchMedia = origMatch;
    });

    function renderAfterFrame(): { el: HTMLElement; fixture: ReturnType<typeof TestBed.createComponent<CardArt>> } {
      const fixture = TestBed.createComponent(CardArt);
      fixture.componentRef.setInput('name', 'Rally Banner');
      fixture.componentRef.setInput('imageUrl', 'card.png');
      fixture.componentRef.setInput('state', 'full');
      fixture.componentRef.setInput('fill', 1);
      fixture.detectChanges();
      fixture.detectChanges();
      return { el: fixture.nativeElement as HTMLElement, fixture };
    }

    it('H-733 check 10: art still loading at first render starts hidden (reserved placeholder), then shows on load', () => {
      setup(false);
      const { el, fixture } = renderAfterFrame();
      const art = el.querySelector('.art')!;
      expect(art.classList).toContain('art--pending');
      expect(art.classList).toContain('art--arriving');
      el.querySelector('img.card-image')!.dispatchEvent(new Event('load'));
      fixture.detectChanges();
      expect(art.classList).not.toContain('art--pending');
    });

    it('H-733 check 10: cached art (complete at render) shows at once, with no fade', () => {
      setup(true);
      const { el } = renderAfterFrame();
      const art = el.querySelector('.art')!;
      expect(art.classList).not.toContain('art--pending');
      expect(art.classList).not.toContain('art--arriving');
    });

    it('H-733 check 10: a failed image shows the fallback at once; reduced motion never hides the art', () => {
      setup(false);
      const { el, fixture } = renderAfterFrame();
      el.querySelector('img.card-image')!.dispatchEvent(new Event('error'));
      fixture.detectChanges();
      expect(el.querySelector('.art')!.classList).not.toContain('art--pending');

      TestBed.resetTestingModule();
      setup(false, true);
      expect(renderAfterFrame().el.querySelector('.art')!.classList).not.toContain('art--pending');
    });
  });
});
