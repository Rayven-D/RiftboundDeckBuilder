import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ListenerState, SERVER_ANSWER_LIMIT_MS } from './listener-state';

describe('ListenerState (SPEC-018 FRND-021 (a) to (e), H-1882)', () => {
  const online = signal(true);
  let state: ListenerState;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    online.set(true);
    state = TestBed.runInInjectionContext(() => new ListenerState(online));
  });
  afterEach(() => void vi.useRealTimers());

  /** Runs the effect that owns the time limit, then lets `ms` pass. */
  const pass = (ms: number) => {
    TestBed.tick();
    vi.advanceTimersByTime(ms);
  };

  it('FRND-021 (a) an empty answer from the cache is ignored; rows from the cache show, but are not the server’s answer', () => {
    state.start();
    expect(state.accept(0, false)).toBe(false);
    expect([state.loaded(), state.answered()]).toEqual([false, false]);
    expect(state.accept(2, false)).toBe(true);
    expect([state.loaded(), state.answered()]).toEqual([true, false]);
  });

  it('FRND-021 (a) an empty answer from the server counts, and so does a later empty one from the cache', () => {
    state.start();
    expect(state.accept(0, true)).toBe(true);
    expect(state.answered()).toBe(true);
    expect(state.accept(0, false)).toBe(true); // e.g. the last friend removed on this device
  });

  it('FRND-021 (c) no answer in 10 s: failed; (d) a later answer takes it away', () => {
    expect(SERVER_ANSWER_LIMIT_MS).toBe(10_000);
    state.start();
    pass(9_999);
    expect(state.failed()).toBe(false);
    pass(1);
    expect(state.failed()).toBe(true);
    state.accept(1, true);
    expect(state.failed()).toBe(false);
  });

  it('FRND-021 (c) an answer in time stops the limit', () => {
    state.start();
    pass(5_000);
    state.accept(0, true);
    pass(60_000);
    expect(state.failed()).toBe(false);
  });

  it('FRND-021 (e) offline there is no limit; back online it starts again, whole', () => {
    state.start();
    pass(9_000);
    online.set(false);
    pass(60_000);
    expect(state.failed()).toBe(false);
    online.set(true);
    pass(9_999);
    expect(state.failed()).toBe(false);
    pass(1);
    expect(state.failed()).toBe(true);
  });

  it('FRND-074 (c) Try again: the failure stays while it runs, and an empty cached answer still doesn’t count', () => {
    state.start();
    state.fail();
    state.restart();
    expect([state.failed(), state.retrying()]).toEqual([true, true]);
    expect(state.accept(0, false)).toBe(false);
    expect(state.failed()).toBe(true);
    pass(10_000);
    expect([state.failed(), state.retrying()]).toEqual([true, false]); // it can be pressed again
    state.restart();
    state.accept(0, true);
    expect([state.failed(), state.retrying(), state.answered()]).toEqual([false, false, true]);
  });

  it('H-1882 stop clears everything and the limit no longer runs', () => {
    state.start();
    pass(1_000);
    state.stop();
    pass(60_000);
    expect([state.loaded(), state.answered(), state.failed(), state.retrying()]).toEqual([false, false, false, false]);
  });
});
