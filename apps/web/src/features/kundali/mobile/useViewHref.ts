import type { MobileViewId } from '@myvedicstar/kundali-model/mobile-tabs';
import { DEFAULT_VIEW, VIEW_PARAM } from '@myvedicstar/kundali-model/views';
import { useLocation } from 'react-router';

/** A link to another Kundali page that keeps the profile and the other choices in the URL. */
export function useViewHref() {
  const location = useLocation();
  return (view: MobileViewId) => {
    const params = new URLSearchParams(location.search);
    // The default view keeps the URL clean rather than encoding the default.
    if (view === DEFAULT_VIEW) params.delete(VIEW_PARAM);
    else params.set(VIEW_PARAM, view);
    const query = params.toString();
    return `${location.pathname}${query ? `?${query}` : ''}`;
  };
}
