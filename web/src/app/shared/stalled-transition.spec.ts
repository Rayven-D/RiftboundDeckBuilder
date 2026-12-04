import { STALLED_AFTER_MS, skipIfStalled } from './stalled-transition';

function transition() {
  let updated!: () => void;
  let updateFailed!: (e: unknown) => void;
  let ready!: () => void;
  const value = {
    updateCallbackDone: new Promise<undefined>((res, rej) => {
      updated = () => res(undefined);
      updateFailed = rej;
    }),
    ready: new Promise<undefined>((res) => (ready = () => res(undefined))),
    skipTransition: vi.fn(),
  };
  return { value, updated, updateFailed, ready };
}

describe('skipIfStalled (H-799)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('skips a transition that is not ready STALLED_AFTER_MS after its DOM update', async () => {
    const t = transition();
    skipIfStalled(t.value);
    t.updated();
    await vi.advanceTimersByTimeAsync(STALLED_AFTER_MS - 1);
    expect(t.value.skipTransition).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(t.value.skipTransition).toHaveBeenCalledTimes(1);
  });

  it('leaves a transition that got ready, one whose update still runs and one whose update failed alone', async () => {
    const ok = transition();
    const running = transition();
    const failed = transition();
    for (const t of [ok, running, failed]) skipIfStalled(t.value);
    ok.updated();
    failed.value.updateCallbackDone.catch(() => undefined);
    failed.updateFailed(new Error('update'));
    await vi.advanceTimersByTimeAsync(STALLED_AFTER_MS - 1);
    ok.ready();
    await vi.advanceTimersByTimeAsync(10 * STALLED_AFTER_MS);
    for (const t of [ok, running, failed]) expect(t.value.skipTransition).not.toHaveBeenCalled();
  });
});
