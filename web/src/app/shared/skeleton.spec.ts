import { ApplicationRef, PendingTasks } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SKELETON_DELAY_MS, afterPaint, skeletonSlots } from './skeleton';

describe('skeleton helpers (R-06, H-788)', () => {
  it('R-06: the skeleton delay is 200 ms (OWN-119 (a)) and skeletonSlots(n) gives n indexes', () => {
    expect(SKELETON_DELAY_MS).toBe(200);
    expect(skeletonSlots(3)).toEqual([0, 1, 2]);
    expect(skeletonSlots(0)).toEqual([]);
  });

  it('R-06 root cause fix: afterPaint yields a real task (not a microtask, so a paint can happen first) and holds an Angular pending task until then', async () => {
    const appRef = TestBed.inject(ApplicationRef);
    let resolved = false;
    let stable = false;
    const wait = afterPaint(TestBed.inject(PendingTasks)).then(() => (resolved = true));
    void appRef.whenStable().then(() => (stable = true));
    // The whole microtask queue runs first: the load behind it has not started yet, and the app is not stable.
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(resolved).toBe(false);
    expect(stable).toBe(false);
    await wait;
    await appRef.whenStable();
    expect(resolved).toBe(true);
    expect(stable).toBe(true);
  });
});
