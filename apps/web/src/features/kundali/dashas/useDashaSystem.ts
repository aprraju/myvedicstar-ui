import type { DashaSystem } from '@myvedicstar/contracts';
import { useAccountSettings } from '@myvedicstar/query-cache';

import { useAuth } from '../../../shared/auth/useAuth';
import { useServices } from '../../../shared/services/ServicesContext';

/** Used when the account has not chosen a system, and when the settings cannot be read. */
const DEFAULT_DASHA_SYSTEM: DashaSystem = 'vimshottari';

/**
 * The dasha system the Dasha page shows: the account's "Kundali Settings" choice. `null` while the settings are still
 * loading, so a page never fetches one system's periods and then swaps them for another's.
 */
export function useDashaSystem(): DashaSystem | null {
  const { api } = useServices();
  const { user } = useAuth();
  const { query } = useAccountSettings(api, user?.id);
  if (!user || query.isError) return DEFAULT_DASHA_SYSTEM;
  return query.data?.dashaSystem ?? null;
}
