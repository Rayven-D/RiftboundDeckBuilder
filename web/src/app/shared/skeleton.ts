import type { PendingTasks } from '@angular/core';

/**
 * R-06 (H-788, Brief H-786 §2.3): loading skeletons.
 *
 * Root cause of "no skeleton ever showed" (review run 2026-12-01): each page started a 200 ms `setTimeout` that set a
 * `showSkeleton` signal, and only on the first `load()`. Two things beat it:
 * 1. The stores answer from the browser cache without a real wait, so every `await` in `load()` is a microtask and the
 *    whole load (store reads, the generated test catalog, building the view) runs as one long main-thread block. The
 *    timer, and the change detection plus paint it needs, can only run after that block, when the list is already
 *    there. On a slow phone that block is seconds long, and the page sat blank under its disabled toolbar.
 * 2. A reload that started while the first load ran (a sync write, `CardData.sourceChanged`, another tab) superseded it
 *    with `load(false)`, which had no timer, so the skeleton was never asked for.
 *
 * The fix: a page renders its skeleton whenever its phase is `loading` (any load, any cause), and the CSS class
 * `skeleton-delayed` (styles.scss) keeps it invisible for the first 200 ms with an opacity step that the compositor
 * runs, so it appears on time even while the main thread is busy. Before the heavy work a load awaits `afterPaint()`,
 * so the frame holding the (still invisible) skeleton is on screen first. No minimum display time; no shimmer.
 */
export const SKELETON_DELAY_MS = 200;

/**
 * Resolves after the browser has rendered the next frame (or on the next task where there are no frames). The wait is
 * an Angular pending task, so `whenStable()` (tests, hydration-free start-up checks) waits for the load behind it.
 */
export function afterPaint(tasks: PendingTasks): Promise<void> {
  const done = tasks.add();
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || typeof document === 'undefined' || document.hidden) {
      setTimeout(resolve, 0);
      return;
    }
    requestAnimationFrame(() => setTimeout(resolve, 0));
  }).finally(done);
}

/** `count` placeholder indexes for an `@for` over skeleton blocks. */
export function skeletonSlots(count: number): readonly number[] {
  return Array.from({ length: count }, (_, i) => i);
}
