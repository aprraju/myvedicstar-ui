import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('passes the first real value through at once (no wait when the location becomes known)', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: null as { activity: string } | null },
    });
    expect(result.current).toBeNull();
    rerender({ value: { activity: 'general' } });
    expect(result.current).toEqual({ activity: 'general' });
  });

  it('waits for a change from one value to another to settle', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: { activity: 'general' } },
    });
    rerender({ value: { activity: 'travel' } });
    expect(result.current).toEqual({ activity: 'general' });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toEqual({ activity: 'travel' });
  });

  it('is not held back by re-renders that pass an equal object literal', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: { activity: 'general' } },
    });
    rerender({ value: { activity: 'travel' } });
    // Unrelated re-renders (other queries resolving) rebuild the literal every 100 ms; the timer must keep running.
    for (let i = 0; i < 3; i += 1) {
      act(() => vi.advanceTimersByTime(100));
      rerender({ value: { activity: 'travel' } });
    }
    expect(result.current).toEqual({ activity: 'travel' });
  });

  it('sends only the final choice of rapid changes', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: 'a' },
    });
    rerender({ value: 'b' });
    act(() => vi.advanceTimersByTime(100));
    rerender({ value: 'c' });
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe('c');
  });
});
