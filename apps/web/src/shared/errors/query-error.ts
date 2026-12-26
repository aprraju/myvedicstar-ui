import { toUserFacingError } from './error-message';

/**
 * Whether a query's failure replaces what is on screen. A refresh that failed because of the connection or the service
 * keeps the result already loaded; a definite answer (no access, not found, changed elsewhere) does not.
 */
export function hasBlockingError(query: { isError: boolean; error: unknown; data: unknown }): boolean {
  return query.isError && (query.data === undefined || !toUserFacingError(query.error, true).retryable);
}
