// The loading screen: its delay, progress and cancelling.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createOverlayTimer, describeFailure, isLoadingActive, createLoading, withLoading, normalizeFraction } from '../src/ui/loading.js';

describe('createOverlayTimer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows nothing before the delay', () => {
    const show = vi.fn();
    const hide = vi.fn();
    const timer = createOverlayTimer(300, { show, hide });
    vi.advanceTimersByTime(299);
    timer.cancel();
    vi.advanceTimersByTime(1000);
    expect(show).not.toHaveBeenCalled();
    expect(hide).not.toHaveBeenCalled();
  });

  it('shows after the delay and hides on cancel', () => {
    const show = vi.fn();
    const hide = vi.fn();
    const timer = createOverlayTimer(300, { show, hide });
    vi.advanceTimersByTime(300);
    expect(show).toHaveBeenCalledTimes(1);
    expect(hide).not.toHaveBeenCalled();
    timer.cancel();
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('cancel twice is harmless', () => {
    const show = vi.fn();
    const hide = vi.fn();
    const timer = createOverlayTimer(300, { show, hide });
    vi.advanceTimersByTime(300);
    timer.cancel();
    timer.cancel();
    expect(hide).toHaveBeenCalledTimes(1);
  });
});

describe('describeFailure', () => {
  const memory = 'Se ha agotado la memoria. No se ha cambiado nada; usa «Guardar» para conservar tu trabajo.';
  it('maps memory failures and everything else', () => {
    expect(describeFailure(new RangeError('Invalid array length'))).toBe(memory);
    const quota = new Error('x');
    quota.name = 'QuotaExceededError';
    expect(describeFailure(quota)).toBe(memory);
    expect(describeFailure(new Error('Out of memory'))).toBe(memory);
    expect(describeFailure(new Error('boom'))).toBe('No se ha podido completar la operación.');
  });

  it('does not take a programming RangeError for a lack of memory', () => {
    const other = 'No se ha podido completar la operación.';
    expect(describeFailure(new RangeError('Maximum call stack size exceeded'))).toBe(other);
    expect(describeFailure(new RangeError('toFixed() digits argument must be between 0 and 100'))).toBe(other);
    expect(describeFailure(new RangeError('Invalid string length'))).toBe(memory);
    expect(describeFailure(new RangeError('Array buffer allocation failed'))).toBe(memory);
  });
});

describe('isLoadingActive', () => {
  it('reads the body flag', () => {
    expect(isLoadingActive({ dataset: { loading: 'true' } })).toBe(true);
    expect(isLoadingActive({ dataset: {} })).toBe(false);
    expect(isLoadingActive(undefined)).toBe(false);
  });
});

describe('createLoading', () => {
  it('can be created without a DOM and rejects a second active task', () => {
    vi.useFakeTimers();
    const loading = createLoading();
    const task = loading.start({ delay: 10 });
    expect(() => loading.start()).toThrow('Loading already active');
    task.finish();
    expect(() => loading.start().finish()).not.toThrow();
    vi.useRealTimers();
  });
});

describe('normalizeFraction', () => {
  it('keeps fractions in [0, 1] and treats everything else as indeterminate', () => {
    expect(normalizeFraction(0)).toBe(0);
    expect(normalizeFraction(0.5)).toBe(0.5);
    expect(normalizeFraction(1)).toBe(1);
    for (const bad of [NaN, Infinity, -Infinity, -0.1, 1.5, null, undefined]) expect(normalizeFraction(bad)).toBeNull();
  });
});

describe('withLoading', () => {
  it('returns the callback value and finishes the task', async () => {
    const loading = createLoading();
    await expect(withLoading(loading, {}, async () => 42)).resolves.toBe(42);
    expect(() => loading.start().finish()).not.toThrow(); // no task left active
  });

  it('finishes the task and rethrows on failure', async () => {
    const loading = createLoading();
    const boom = new Error('boom');
    await expect(withLoading(loading, {}, async () => { throw boom; })).rejects.toBe(boom);
    expect(() => loading.start().finish()).not.toThrow();
  });
});

describe('withLoading overlay timing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    globalThis.document = { body: { dataset: {}, children: [], append() {} }, activeElement: null, createElement: () => ({ setAttribute() {}, append() {}, addEventListener() {}, remove() {}, removeAttribute() {} }) };
  });
  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.document;
  });

  it('with delay 0 the overlay is present before the callback starts', async () => {
    const loading = createLoading();
    let seen = null;
    const done = withLoading(loading, { delay: 0 }, async () => { seen = isLoadingActive(); });
    await vi.runAllTimersAsync();
    await done;
    expect(seen).toBe(true);
  });

  it('with the default delay the overlay is not shown when the callback starts', async () => {
    const loading = createLoading();
    let seen = null;
    const done = withLoading(loading, {}, async () => { seen = isLoadingActive(); });
    await vi.runAllTimersAsync();
    await done;
    expect(seen).toBe(false);
  });

  it('with delay 0 the callback waits for a painted frame', async () => {
    let frame = null;
    globalThis.requestAnimationFrame = (cb) => { frame = cb; };
    try {
      const loading = createLoading();
      const work = vi.fn(async () => {});
      const done = withLoading(loading, { delay: 0 }, work);
      await vi.runAllTimersAsync();
      expect(work).not.toHaveBeenCalled(); // no frame has been painted yet
      frame();
      await vi.runAllTimersAsync();
      await done;
      expect(work).toHaveBeenCalledTimes(1);
    } finally {
      delete globalThis.requestAnimationFrame;
    }
  });
});
