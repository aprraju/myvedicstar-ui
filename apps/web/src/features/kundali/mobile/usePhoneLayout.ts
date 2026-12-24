import { useSyncExternalStore } from 'react';

import { useWindowClass } from '../../../shared/hooks/useWindowClass';

/** Whether the Kundali uses its phone layout: the compact window class (< 600px), the site's phone breakpoint. */
export const usePhoneLayout = (): boolean => useWindowClass() === 'compact';

/** From this width the site has its wide header and the Kundali its side menu (SiteHeader, Kundali.module.css). */
const WIDE_MIN_WIDTH = 1024;

function subscribe(listener: () => void) {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
}

/** Whether the Kundali uses its tablet layout: wider than a phone, but still under the site's fixed mobile header. */
export function useTabletLayout(): boolean {
  const narrow = useSyncExternalStore(
    subscribe,
    () => window.innerWidth < WIDE_MIN_WIDTH,
    () => false,
  );
  return !usePhoneLayout() && narrow;
}
