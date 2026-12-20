import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createOverlayTimer, describeFailure, isLoadingActive, createLoading } from '../src/ui/loading.js';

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
