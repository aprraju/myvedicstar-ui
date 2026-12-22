import { queryKeys } from '@myvedicstar/api-client';
import { interpretationDomainValues } from '@myvedicstar/contracts';
import { useQueries } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { useServices } from '../../../shared/services/ServicesContext';
import type { DomainRequest } from './sections';

/**
 * Reads KUN-14 interpretations for one owned Astro Profile: one request per domain, issued together.
 *
 * Each domain renders as soon as its own answer arrives (progressive), and each refetch is per domain, so retrying a
 * failed domain does not re-ask for the ones already shown. The cache key includes the user, as every Kundali key does.
 */
export function useInterpretations(profileId: string | null): {
  requests: DomainRequest[];
  reload: () => void;
} {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const enabled = profileId !== null && userId !== null && config !== undefined;

  const queries = useQueries({
    queries: interpretationDomainValues.map((domain) => ({
      queryKey: queryKeys.kundali.interpretations(userId ?? 'anonymous', profileId ?? 'none', domain),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.kundali.interpretations(profileId as string, domain, { signal }),
      enabled,
    })),
  });

  const requests = interpretationDomainValues.map<DomainRequest>((domain, index) => {
    const query = queries[index];
    if (!enabled || query === undefined || query.isPending) return { domain, state: 'loading' };
    if (query.isError) return { domain, state: 'error' };
    return {
      domain,
      state: 'answered',
      entry: query.data.sections.find((entry) => entry.domain === domain) ?? null,
    };
  });

  return {
    requests,
    reload: () => {
      for (const query of queries) if (query.isError) void query.refetch();
    },
  };
}
