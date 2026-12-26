/** Test helpers for lists that load while scrolling (SEARCH-083, H-2060): jsdom has no layout, so the test says when the end is near. */

/** Stands in for `IntersectionObserver`; `live` and `report` are about the ends of endless lists only. */
export class FakeObserver {
  static all: FakeObserver[] = [];
  target: Element | null = null;
  constructor(
    private readonly cb: (e: { isIntersecting: boolean }[]) => void,
    readonly options: IntersectionObserverInit = {},
  ) {
    FakeObserver.all.push(this);
  }
  observe(el: Element): void {
    this.target = el;
  }
  unobserve(): void {
    this.target = null;
  }
  disconnect(): void {
    this.target = null;
  }
  static get live(): FakeObserver[] {
    return FakeObserver.all.filter((o) => o.target?.closest('app-endless-end'));
  }
  /** What the browser does in the next frame: each new observer reports once. */
  static report(near: boolean): void {
    for (const o of FakeObserver.live) o.cb([{ isIntersecting: near }]);
  }
}

/** jsdom can't know which input came last: `keyboard` answers `:focus-visible`. Returns the way back. */
export function fakeFocusVisible(keyboard: () => boolean): () => void {
  const matches = Element.prototype.matches;
  Element.prototype.matches = function (this: Element, selector: string): boolean {
    return selector === ':focus-visible' ? keyboard() : matches.call(this, selector);
  } as typeof matches;
  return () => {
    Element.prototype.matches = matches;
  };
}
