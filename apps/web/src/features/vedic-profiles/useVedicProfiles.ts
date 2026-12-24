import {
  useVedicProfiles as useSharedVedicProfiles,
  type VedicProfilesState,
} from '@myvedicstar/query-cache';

import { useAuth } from '../../shared/auth/useAuth';
import { useServices } from '../../shared/services/ServicesContext';

export type { VedicProfilesState } from '@myvedicstar/query-cache';

/** The signed-in account's Astro Profiles (see the shared hook for its rules). */
export function useVedicProfiles(): VedicProfilesState {
  const { api } = useServices();
  const { user } = useAuth();
  return useSharedVedicProfiles(api, user?.id ?? null);
}
