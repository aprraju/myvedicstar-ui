import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KundaliCapabilities } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface CapabilitiesState {
  status: 'loading' | 'ready' | 'error';
  capabilities: KundaliCapabilities | null;
  errorKind: string | null;
  reload: () => void;
}

/**
 * Reads the published capability boundary.
 *
 * Deliberately takes no profile id and no user: the boundary is account-independent, so it must not be coupled to
 * profile loading and must not gate first paint. It is fetched once per session — the answer changes only when the
 * engine version changes, which is a deploy, not a user action.
 *
 * A failure here is not fatal: the panel renders an explained unavailable state and every other section keeps working.
 * Nothing falls back to an assumed capability list, because an assumption is exactly what this feature exists to remove.
 */
export function useCapabilities(): CapabilitiesState {
  const { api, config } = useServices();
  const auth = useAuth();

  const query = useQuery({
    queryKey: queryKeys.kundali.capabilities(),
    queryFn: ({ signal }) => api.kundali.capabilities({ signal }),
    // ui#163: gate on auth readiness, not only on config. The endpoint is `[Authorize(ApiScope)]`, so firing it while
    // the session is still being restored produces an `authentication` failure that is NOT a real auth problem — it is
    // the request going out before there is a token to send. That failure was indistinguishable from an expired token
    // (transport turns "no token" into `kind: 'authentication'` without an HTTP call), which is why the copy fix alone
    // could not be honest about the cause. Waiting for the session means an `authentication` kind now means a token
    // existed and was rejected, so "signed out / token expired" is an accurate claim rather than a guess.
    enabled: config !== undefined && !auth.loading && auth.isAuthenticated,
    // Reference data tied to an engine version: deployment-scoped by construction, not clock-scoped.
    staleTime: Number.POSITIVE_INFINITY,
  });

  const reload = () => void query.refetch();

  if (query.isPending) return { status: 'loading', capabilities: null, errorKind: null, reload };
  if (hasBlockingError(query)) {
    return {
      status: 'error',
      capabilities: null,
      errorKind: isApiError(query.error) ? query.error.kind : 'unknown',
      reload,
    };
  }
  return { status: 'ready', capabilities: query.data ?? null, errorKind: null, reload };
}
