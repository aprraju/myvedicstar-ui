import { isApiError, queryKeys } from '@myvedicstar/api-client';
import { publishesAshtakootaComparison } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { useServices } from '../../../shared/services/ServicesContext';
import { type ComparisonView, fromComparisonPayload } from './comparisonAdapter';

/**
 * KUN-15: reads the Ashtakoota comparison for two owned profiles.
 *
 * The capability boundary is consulted before the comparison, not assumed: the issue requires this surface to consume
 * KUN-20's published boundary rather than hardcode support. The comparison is requested only when the boundary claims
 * it; when it does not, the surface says so instead of asking for a feature nothing advertised.
 *
 * `supportsAshtakootaComparison` is now declared by both the API (api#275) and `kundaliCapabilitiesSchema`, so the
 * claim survives the parse. The gate is the contract's `publishesAshtakootaComparison` over the parsed boundary — the
 * API's own word, never a proxy for it. Before the widening the allowlist stripped an undeclared claim and the surface
 * rendered its gap state; that behaviour is retained for any API that stops declaring the flag.
 *
 * Ownership: a profile the caller does not own is a 404 from the API, deliberately identical to a missing one.
 * `kind: 'not-found'` is that single case, and it never says which side was foreign - see `ownershipMessage`.
 *
 * No caching beyond react-query's request lifetime: the response is a computed report (the KUN-17 rule forbids
 * client-side report persistence), so `staleTime` is 0 and nothing is written to storage.
 */

type ComparisonStatus = 'loading' | 'ready' | 'indeterminate' | 'not-found' | 'error' | 'not-supported';

export interface ComparisonState {
  status: ComparisonStatus;
  /** Present only when `status` is 'ready' or 'indeterminate'. */
  view: ComparisonView | null;
  /** Machine-readable error kind for 'error', so the surface can name the cause. */
  errorKind: string | null;
  reload: () => void;
}

export function useComparison(profileA: string, profileB: string): ComparisonState {
  const { api } = useServices();
  const userId = useAuth().user?.id ?? 'anonymous';

  const capabilities = useQuery({
    queryKey: queryKeys.kundali.capabilities(),
    queryFn: ({ signal }) => api.kundali.capabilities({ signal }),
  });

  const comparison = useQuery({
    queryKey: queryKeys.kundali.comparison(userId, profileA, profileB),
    queryFn: ({ signal }) => api.kundali.comparison(profileA, profileB, { signal }),
    // A comparison is a computed report: never served from a cached copy across mounts (KUN-17).
    staleTime: 0,
    gcTime: 0,
    enabled: capabilities.isSuccess,
  });

  const reload = () => {
    void capabilities.refetch();
    void comparison.refetch();
  };

  if (capabilities.isPending) return { status: 'loading', view: null, errorKind: null, reload };
  if (capabilities.isError) {
    // The boundary could not be read. Treat as an error rather than assuming support: an unreadable boundary cannot
    // vouch for the feature, and guessing it does is the failure mode the issue names.
    return { status: 'error', view: null, errorKind: 'capabilities', reload };
  }

  // The parsed boundary, read through the contract's gate. A boundary that does not declare the flag — an older API,
  // or one that stops publishing it — reads as "not published" here and the surface says so rather than requesting a
  // feature nothing advertised.
  const publishesComparison = publishesAshtakootaComparison(capabilities.data);
  if (!publishesComparison) return { status: 'not-supported', view: null, errorKind: null, reload };

  if (comparison.isPending) return { status: 'loading', view: null, errorKind: null, reload };
  if (comparison.isError) {
    const kind = errorKindOf(comparison.error);
    return { status: kind === 'not-found' ? 'not-found' : 'error', view: null, errorKind: kind, reload };
  }

  const result = fromComparisonPayload(comparison.data);
  if (result.kind === 'contract-not-available') {
    return { status: 'error', view: null, errorKind: 'contract', reload };
  }

  // Certainty comes from the payload, not from re-deriving a per-category rule here: the server knows which categories
  // it could score. What this surface adds is that the total is withheld, never shortened.
  const indeterminate = result.view.total === null;
  return { status: indeterminate ? 'indeterminate' : 'ready', view: result.view, errorKind: null, reload };
}

function errorKindOf(error: unknown): string {
  return isApiError(error) ? error.kind : 'unknown';
}
