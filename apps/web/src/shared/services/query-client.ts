import { type CacheReporter, type CacheSettings, createCachingClient } from '@myvedicstar/query-cache';
import { onlineManager, type QueryClient } from '@tanstack/react-query';

/**
 * Server-state cache. Retries use the api-client's single policy (transient failures of reads only);
 * mutations are never retried automatically. Panchang data is keyed by date, location, tradition and language,
 * so cached data is never shown for a different context.
 */
export function createQueryClient(settings?: CacheSettings, report?: CacheReporter): QueryClient {
  // The manager assumes a connection until an event says otherwise, and would miss the first one to come back.
  onlineManager.setOnline(navigator.onLine);
  return createCachingClient(settings, report);
}
