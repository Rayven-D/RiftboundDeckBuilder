import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, Injector, afterNextRender, inject, signal } from '@angular/core';

/** A panel's pictures start this far before it comes on screen (HOME-080 (b)). */
const NEAR = '200px 0px';

/**
 * SPEC-017 HOME-080, HOME-081 (H-2000): the gate for Home's card pictures, also for the Top 8 figure on Tournaments
 * (CAT-080): each picture is asked for once and handed out whole, so a panel shows its named placeholder until then and
 * never a half-drawn card. A failed picture keeps the placeholder: no message, no retry. With data saver on nothing is
 * asked for at all.
 *
 * Not a root service: the page provides it (`providers: [HomePictures]`), and it stops with that page.
 */
@Injectable()
export class HomePictures {
  private readonly injector = inject(Injector);
  private readonly view = inject(DOCUMENT).defaultView;
  /** One `Image` per address, kept so the panels' own <img> reuses the picture. */
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly ready = signal<ReadonlySet<string>>(new Set());
  /** Figures not near the screen yet, and their pictures. */
  private readonly waiting = new Map<Element, readonly string[]>();
  private observer: IntersectionObserver | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      this.waiting.clear();
      // A picture still on its way is not needed any more.
      for (const [url, image] of this.images) if (!this.ready().has(url)) image.src = '';
      this.images.clear();
    });
  }

  /** The address once its picture is there, else null (a panel's `imageUrl`). A signal read. */
  url(address: string): string | null {
    return this.ready().has(address) ? address : null;
  }

  /** The hero: after the first render, in this order, the first one before all else. */
  loadFirst(addresses: readonly string[]): void {
    afterNextRender(() => addresses.forEach((a, i) => this.load(a, i === 0)), { injector: this.injector });
  }

  /** The pictures of `figure`, once it comes near the screen. Without `IntersectionObserver` they stay placeholders. */
  loadNear(figure: Element, addresses: readonly string[]): void {
    if (typeof IntersectionObserver === 'undefined' || this.dataSaver()) return;
    this.observer ??= new IntersectionObserver((entries) => this.near(entries), { rootMargin: NEAR });
    this.waiting.set(figure, addresses);
    this.observer.observe(figure);
  }

  private near(entries: readonly IntersectionObserverEntry[]): void {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      this.observer?.unobserve(target);
      this.waiting.get(target)?.forEach((a) => this.load(a));
      this.waiting.delete(target);
    }
  }

  private load(address: string, first = false): void {
    if (this.images.has(address) || this.dataSaver()) return;
    const image = new Image();
    this.images.set(address, image);
    if (first) image.fetchPriority = 'high';
    image.src = address;
    // `?.`: jsdom has no decode().
    image.decode?.().then(
      () => this.ready.update((r) => new Set(r).add(address)),
      () => undefined,
    );
  }

  private dataSaver(): boolean {
    const connection = (this.view?.navigator as { connection?: { saveData?: boolean } } | undefined)?.connection;
    return connection?.saveData === true || this.view?.matchMedia?.('(prefers-reduced-data: reduce)').matches === true;
  }
}
