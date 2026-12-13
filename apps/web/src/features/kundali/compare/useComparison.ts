import { isApiError, queryKeys } from '@myvedicstar/api-client';
import { kundaliCapabilitiesSchema } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { useServices } from '../../../shared/services/ServicesContext';
import { fromComparisonPayload, type ComparisonView } from './comparisonAdapter';

/**
 * KUN-15: reads the Ashtakoota comparison for two owned profiles.
 *
 * The capability boundary is consulted before the comparison, not assumed: the issue requires this surface to consume
 * KUN-20's published boundary rather than hardcode support. Today the boundary carries no comparison field, so the
 * honest reading is "not published" - and the comparison then renders through the adapter's `contract-not-available`
 * arm instead of requesting a feature the boundary does not claim. When the API publishes an ashtakoota entry, the
 * gate opens without a UI change; the field name is asserted in one place, and a missing one is a stated gap, not a
 * silent guess.
 *
 * Ownership: a profile the caller does not own is a 404 from the API, deliberately identical to a missing one.
 * `kind: 'not-found'` is that single case, and it never says which side was foreign - see `ownershipMessage`.
 *
 * No caching beyond react-query's request lifetime: the response is a computed report (the KUN-17 rule forbids
 * client-side report persistence), so `staleTime` is 0 and nothing is written to storage.
 */

export type ComparisonStatus =
  'loading' | 'ready' | 'indeterminate' | 'not-found' | 'error' | 'not-supported';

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

  const boundary = kundaliCapabilitiesSchema.safeParse(capabilities.data);
  const publishesComparison =
    boundary.success && (boundary.data as { ashtakootaComparison?: unknown }).ashtakootaComparison != null;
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

/**
 * The ownership message for a 404.
 *
 * One sentence for both sides on purpose: the API answers 404 for a foreign profile exactly as for a missing one, so
 * the UI must not name which id was refused - doing so would re-open the enumeration oracle the API closed.
 */
export const OWNERSHIP_NOT_FOUND_KEY = 'kundali.compare.notFound' as const;
