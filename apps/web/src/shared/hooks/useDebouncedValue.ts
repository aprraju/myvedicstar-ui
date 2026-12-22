import { useEffect, useState } from 'react';

/**
 * `value`, updated only after it has stopped changing for `delayMs`. Used so rapid repeated selections (tapping
 * through activity cards) send one request for the final choice instead of one per tap.
 *
 * Values are compared by content (JSON), not identity: callers pass object literals built on every render, and an
 * identity comparison restarted the timer on each unrelated re-render, so a page busy loading other data could hold
 * its own request back until everything else had finished.
 *
 * The first real value (after `null` / `undefined`, e.g. once the location is known) is not a "rapid change" and is
 * returned immediately; only a change from one real value to another waits.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const key = JSON.stringify(value) ?? 'undefined';
  const [settled, setSettled] = useState({ key, value });
  const [pending, setPending] = useState({ key, value });

  // Derived state, updated during render (React's documented pattern): the latest distinct value, so the timer below
  // depends on content changes only.
  if (pending.key !== key) setPending({ key, value });
  if (settled.key !== key && settled.value == null) setSettled({ key, value });

  useEffect(() => {
    if (pending.key === settled.key) return;
    const timer = setTimeout(() => setSettled(pending), delayMs);
    return () => clearTimeout(timer);
  }, [pending, settled.key, delayMs]);

  return settled.key === key ? value : settled.value;
}
