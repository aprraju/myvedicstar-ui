import { lazy, Suspense, useEffect, useState } from 'react';

import { useLocationState } from './LocationStateProvider';

const LocationDialog = lazy(() =>
  import('./LocationDialog').then(({ LocationDialog }) => ({ default: LocationDialog })),
);

const PREFETCH_DELAY_MS = 3000;

/**
 * The location dialog (search, forms: react-hook-form) is not needed to draw a page, so it is kept out of the start-up
 * bundle: its chunk is fetched a few seconds after start-up, when the browser is idle, and the dialog mounts the first time it opens, then stays
 * mounted so closing and reopening behave as before.
 */
export function DeferredLocationDialog() {
  const { dialogOpen } = useLocationState();
  const [opened, setOpened] = useState(dialogOpen);
  if (dialogOpen && !opened) setOpened(true);
  useEffect(() => {
    // Well after start-up, so it never competes with the page's own chunks and data.
    const prefetch = () => void import('./LocationDialog').catch(() => undefined);
    let idle: number | undefined;
    const timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(prefetch);
      else prefetch();
    }, PREFETCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, []);
  return opened ? (
    <Suspense fallback={null}>
      <LocationDialog />
    </Suspense>
  ) : null;
}
