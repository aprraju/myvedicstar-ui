import { useWindowClass } from '../../../shared/hooks/useWindowClass';

/** Whether the Kundali uses its phone layout: the compact window class (< 600px), the site's phone breakpoint. */
export const usePhoneLayout = (): boolean => useWindowClass() === 'compact';
