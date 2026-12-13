import { isApiError, queryKeys } from '@myvedicstar/api-client';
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
 * **The capability boundary cannot vouch for Ashtakoota in this build, and this hook does not pretend otherwise.** The
 * transport parses every response through `kundaliCapabilitiesSchema`, which is an allowlist over the fields KUN-20
 * enumerates. Measured, not assumed: a boundary payload carrying an extra `ashtakootaComparison` arrives at the caller
 * with the nine known keys and the extra one gone, so no UI code can ever observe a claim the type does not declare.
 * A gate written against the parsed boundary is therefore closed for every capability the API adds after this build -
 * which is why this surface renders 'not supported' rather than requesting a comparison the boundary does not publish.
 *
 * When KUN-20 grows the field, `publishesAshtakootaComparison` starts returning true with no further change: it reads
 * the open shape a widened contract or an unparsed boundary would supply, so the wiring is already in place.
 *
 * Ownership: a profile the caller does not own is a 404 from the API, deliberately identical to a missing one.
 * `kind: 'not-found'` is that single case, and it never says which side was foreign - see `ownershipMessage`.
 *
 * No caching beyond react-query's request lifetime: the response is a computed report (the KUN-17 rule forbids
 * client-side report persistence), so `staleTime` is 0 and nothing is written to storage.
 */

/**
 * Whether a published capability boundary claims Ashtakoota comparison.
 *
 * Reads an open shape rather than `KundaliCapabilities`. That type is inferred from an allowlist schema over the fields
 * KUN-20 enumerates, so a boundary that has been through the transport cannot carry an undeclared key at all - the type
 * is right, and a check against it can never open for a capability the type does not name. Keeping the check on the open
 * shape means the day KUN-20 declares the field (or a boundary arrives unparsed), this gate starts working without an
 * edit here, and until then it answers the honest "no".
 *
 * So the question this asks is narrow and honest: does the boundary, as published, mention the comparison at all? A
 * non-null value opens the gate and the adapter then decides whether the shape is usable; null or absent means the
 * API does not claim the feature and the surface says so instead of requesting it.
 */
export function publishesAshtakootaComparison(boundary: unknown): boolean {
  if (typeof boundary !== 'object' || boundary === null) return false;
  return (boundary as Record<string, unknown>).ashtakootaComparison != null;
}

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

  // The PARSED boundary. It cannot carry a key this build's schema does not declare, so a comparison claim added to
  // KUN-20 after this build would be dropped before it reached here — the gate would stay shut even once the API ships
  // the feature. That is a measured property of the transport (it parses every response through the contract schema), and
  // it is why the gate is written on the open-shape helper: the day the contract type widens, this opens with no edit.
  // Until then the honest answer is "not published", and the surface says exactly that instead of requesting a feature
  // the boundary does not claim.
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

/**
 * The ownership message for a 404.
 *
 * One sentence for both sides on purpose: the API answers 404 for a foreign profile exactly as for a missing one, so
 * the UI must not name which id was refused - doing so would re-open the enumeration oracle the API closed.
 */
export const OWNERSHIP_NOT_FOUND_KEY = 'kundali.compare.notFound' as const;
