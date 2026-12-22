export const RUNTIME_CONFIG_PATH = '/config.json';

const RUNTIME_CONFIG_INIT: RequestInit = {
  cache: 'no-store',
  credentials: 'same-origin',
  headers: { Accept: 'application/json' },
};

/** Same-origin static file, not a backend API call, so the api-client is not involved. */
export function requestRuntimeConfig(
  // eslint-disable-next-line no-restricted-syntax
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<Response> {
  return fetchImpl(RUNTIME_CONFIG_PATH, RUNTIME_CONFIG_INIT);
}

let early: Promise<Response> | undefined;

/**
 * Starts the `/config.json` request before the rest of the app's modules are evaluated (see `early-config-request.ts`),
 * so it overlaps that start-up work instead of following it. Everything else at start-up — the identity client, the
 * API client and therefore every request — waits for this file.
 */
export function startRuntimeConfigRequest(): void {
  early ??= requestRuntimeConfig();
  // Observed later by loadRuntimeConfig; never an unhandled rejection in between.
  early.catch(() => undefined);
}

/** The request started early, once; later calls (e.g. a retry) make a fresh request. */
export function takeRuntimeConfigRequest(): Promise<Response> | undefined {
  const request = early;
  early = undefined;
  return request;
}
