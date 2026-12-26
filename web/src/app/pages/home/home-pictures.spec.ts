import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HomePictures } from './home-pictures';

/** Images made by the gate, and their pending decode(). */
let images: FakeImage[] = [];
class FakeImage {
  src = '';
  fetchPriority = 'auto';
  arrive!: () => void;
  fail!: () => void;
  private readonly decoded = new Promise<void>((ok, no) => {
    this.arrive = ok;
    this.fail = () => no(new Error('broken'));
  });
  constructor() {
    images.push(this);
  }
  decode(): Promise<void> {
    return this.decoded;
  }
}

let observers: FakeObserver[] = [];
class FakeObserver {
  readonly watched = new Set<Element>();
  constructor(
    private readonly cb: (e: { isIntersecting: boolean; target: Element }[]) => void,
    readonly options?: IntersectionObserverInit,
  ) {
    observers.push(this);
  }
  observe(el: Element): void {
    this.watched.add(el);
  }
  unobserve(el: Element): void {
    this.watched.delete(el);
  }
  disconnect(): void {
    this.watched.clear();
  }
  report(target: Element, isIntersecting: boolean): void {
    this.cb([{ target, isIntersecting }]);
  }
}

const HERO = ['ray', 'star', 'watcher'];
const LEGENDS = ['riven', 'kennen', 'kaisa'];

@Component({
  selector: 'app-gate-host',
  providers: [HomePictures],
  template: `<figure #friends></figure><figure #topEight></figure><p>{{ pictures.url('ray') ?? 'named placeholder' }}</p>`,
})
class Host {
  readonly pictures = inject(HomePictures);
  readonly friends = viewChild.required<ElementRef<Element>>('friends');
  readonly topEight = viewChild.required<ElementRef<Element>>('topEight');
  /** How many pictures were asked for before the first render. */
  readonly early: number;
  constructor() {
    this.pictures.loadFirst(HERO);
    this.early = images.length;
  }
}

async function render() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const friends = host.friends().nativeElement;
  const topEight = host.topEight().nativeElement;
  host.pictures.loadNear(friends, LEGENDS);
  host.pictures.loadNear(topEight, LEGENDS);
  return { fixture, host, friends, topEight, text: () => fixture.nativeElement.querySelector('p').textContent };
}
/** Lets a settled decode() reach the gate. */
const tick = () => new Promise((r) => setTimeout(r));
const asked = () => images.map((i) => i.src);
const saveData = (on: boolean) => Object.defineProperty(navigator, 'connection', { value: { saveData: on }, configurable: true });

describe('SPEC-017 HOME-080, HOME-081: when Home asks for its card pictures (H-2000)', () => {
  beforeEach(() => {
    images = [];
    observers = [];
    vi.stubGlobal('Image', FakeImage);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'connection');
  });

  it('HOME-080 (a): asks for the three hero pictures after the first render, the first with priority, and nothing else', async () => {
    const { host } = await render();
    expect(host.early).toBe(0);
    expect(asked()).toEqual(HERO);
    expect(images.map((i) => i.fetchPriority)).toEqual(['high', 'auto', 'auto']);
  });

  it('HOME-080 (c): hands an address out only once the whole picture is there', async () => {
    const { fixture, host, text } = await render();
    expect(text()).toBe('named placeholder');
    images[0].arrive();
    await tick();
    await fixture.whenStable();
    expect(text()).toBe('ray');
    expect(host.pictures.url('star')).toBeNull();
  });

  it('HOME-080 (b), (d): a figure within 200 px of the screen starts all its pictures, each address once', async () => {
    const { friends, topEight } = await render();
    expect(observers).toHaveLength(1);
    expect(observers[0].options?.rootMargin).toBe('200px 0px');
    observers[0].report(friends, false);
    expect(asked()).toEqual(HERO);
    observers[0].report(friends, true);
    expect(asked()).toEqual([...HERO, ...LEGENDS]);
    expect([...observers[0].watched]).toEqual([topEight]);
    observers[0].report(topEight, true);
    expect(asked()).toEqual([...HERO, ...LEGENDS]);
    expect(observers[0].watched.size).toBe(0);
  });

  it('HOME-081 (a), AC 19: keeps the placeholder for a picture that failed, and does not try again', async () => {
    const { fixture, host, friends, text } = await render();
    images[0].fail();
    await tick();
    await fixture.whenStable();
    expect(text()).toBe('named placeholder');
    host.pictures.loadNear(friends, ['ray']);
    observers[0].report(friends, true);
    expect(asked()).toEqual(HERO);
  });

  it('HOME-081 (b), AC 18: asks for nothing with data saver on', async () => {
    saveData(true);
    await render();
    expect(images).toEqual([]);
    expect(observers).toEqual([]);
  });

  it('HOME-081 (b), AC 18: asks for nothing when the browser prefers reduced data', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-data: reduce)' }));
    await render();
    expect(images).toEqual([]);
    expect(observers).toEqual([]);
  });

  it('data saver off is as no data saver', async () => {
    saveData(false);
    await render();
    expect(asked()).toEqual(HERO);
  });

  it('HOME-081 (c), AC 19: loads the hero only where there is no IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { host } = await render();
    expect(asked()).toEqual(HERO);
    expect(LEGENDS.map((a) => host.pictures.url(a))).toEqual([null, null, null]);
  });

  it('stops with the page: no figure watched, pictures on their way dropped, finished ones left', async () => {
    const { fixture } = await render();
    images[0].arrive();
    await tick();
    await fixture.whenStable();
    fixture.destroy();
    expect(observers[0].watched.size).toBe(0);
    expect(asked()).toEqual(['ray', '', '']);
  });
});
