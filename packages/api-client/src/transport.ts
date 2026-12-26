import type { ZodType } from 'zod';

import { isStarRoute } from './endpoints';
import { ApiError, errorFromResponse } from './errors';

export const CORRELATION_ID_HEADER = 'X-Correlation-ID';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type QueryValue = string | number | boolean | null | undefined;

/** Non-sensitive facts about a completed request, for telemetry. Never includes URLs, query strings or headers. */
export interface RequestMetrics {
  operation: string;
  method: HttpMethod;
  status: number | undefined;
  durationMs: number;
  correlationId: string;
  outcome: 'success' | 'error';
  errorKind?: ApiError['kind'];
}

export interface HttpTransportOptions {
  /** Backend origin (and optional base path) from runtime configuration, e.g. `https://api.example.com`. */
  baseUrl: string;
  timeoutMs?: number;
  /** Returns a bearer token for authenticated requests, or null. Called per request; never cached here. */
  getAccessToken?: () => Promise<string | null>;
  /** Called once per request with non-sensitive metrics. */
  onRequestComplete?: (metrics: RequestMetrics) => void;
  /** Called when the backend rejects the caller's credentials (401). */
  onUnauthorized?: () => void;
  /**
   * Mobile development calls Kestrel directly: send Star routes from a local Day base (port 5275) to Star (5289).
   * The web app uses its dev proxy instead, so it leaves this off.
   */
  splitLocalDevHosts?: boolean;
  fetchImpl?: typeof fetch;
  createCorrelationId?: () => string;
  now?: () => number;
}

export interface RequestOptions<T> {
  /** Stable operation name for telemetry, e.g. `panchang.today`. */
  operation: string;
  method?: HttpMethod;
  /** Path relative to `baseUrl`; placeholders must already be expanded and encoded (see `expandEndpoint`). */
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  schema: ZodType<T>;
  signal?: AbortSignal | undefined;
  timeoutMs?: number;
  /** Set to false for a read that must not be sent twice, e.g. because it pays for a language model. */
  resend?: boolean;
  /** `optional` attaches a token when one is available; `required` fails fast without one. */
  auth?: 'none' | 'optional' | 'required';
}

export interface HttpTransport {
  request<T>(options: RequestOptions<T>): Promise<T>;
  /**
   * A binary download: same authentication, correlation, timeout and error mapping as `request`, but the body is
   * returned as a Blob instead of parsed JSON. Optional so test doubles that only speak JSON still type-check.
   */
  download?(options: Omit<RequestOptions<unknown>, 'schema' | 'body'> & { accept: string }): Promise<Blob>;
}

const DEFAULT_TIMEOUT_MS = 15_000;
/** A read without an answer after this long is probably stuck on a lost connection. */
const RESEND_AFTER_MS = 4_000;

export function createHttpTransport(options: HttpTransportOptions): HttpTransport {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const createCorrelationId = options.createCorrelationId ?? defaultCorrelationId;
  const now = options.now ?? (() => Date.now());

  /**
   * Sends the request once more when no answer has started after a while, and takes the first good answer. The first
   * request keeps running, so an API that is only slow is not made slower, and a refusal of the second one (it counts
   * towards the request limit too) does not take the first one's place.
   */
  function fetchWithResend(url: string, init: RequestInit & { signal: AbortSignal }): Promise<Response> {
    return new Promise((resolve, reject) => {
      const attempts: AbortController[] = [];
      let running = 0;
      let done = false;
      let refusal: { response: Response; attempt: AbortController } | undefined;
      const finish = (settle: () => void, winner?: AbortController) => {
        // The request that lost ends with an error when it is cancelled here; the winner must not notice.
        if (done) return;
        done = true;
        clearTimeout(timer);
        attempts.filter((attempt) => attempt !== winner).forEach((attempt) => attempt.abort());
        settle();
      };
      const start = (cache: RequestCache) => {
        const attempt = new AbortController();
        attempts.push(attempt);
        running++;
        fetchImpl(url, { ...init, cache, signal: attempt.signal }).then(
          (response) => {
            running--;
            if (response.ok || running === 0 || attempt === attempts[0])
              finish(() => resolve(response), attempt);
            else refusal = { response, attempt };
          },
          (error: unknown) => {
            if (--running > 0) return;
            if (refusal && !init.signal.aborted) {
              const { response, attempt: refused } = refusal;
              finish(() => resolve(response), refused);
            } else {
              finish(() => reject(error as Error));
            }
          },
        );
      };
      // Without the browser's cache: Chrome would hold this one back for 20 seconds, as it does with every request
      // for an address that another request is stuck on. The first one uses it, because turning it off also makes the
      // browser ask for permission (CORS preflight) every time.
      const timer = setTimeout(() => start('no-store'), RESEND_AFTER_MS);
      start('default');
      // Stays after the answer has started, so that cancelling also stops the reading of its body.
      init.signal.addEventListener('abort', () => attempts.forEach((attempt) => attempt.abort()), {
        once: true,
      });
    });
  }

  async function request<T>(req: RequestOptions<T>): Promise<T> {
    return send(req, async (response, status, responseCorrelationId) => {
      let payload: unknown;
      try {
        // No content (204, or e.g. 202 Accepted with an empty body) → undefined; otherwise JSON.
        const text = response.status === 204 ? '' : await response.text();
        payload = text.trim() ? (JSON.parse(text) as unknown) : undefined;
      } catch (cause) {
        throw new ApiError({ kind: 'unknown', status, correlationId: responseCorrelationId, cause });
      }

      const parsed = req.schema.safeParse(payload);
      if (!parsed.success) {
        // The backend returned something the UI cannot safely display (contract drift). Do not render it.
        throw new ApiError({
          kind: 'unknown',
          status,
          correlationId: responseCorrelationId,
          cause: parsed.error,
        });
      }
      return parsed.data;
    });
  }

  async function download(
    req: Omit<RequestOptions<unknown>, 'schema' | 'body'> & { accept: string },
  ): Promise<Blob> {
    return send(
      { ...req, schema: undefined as never },
      async (response, status, responseCorrelationId) => {
        try {
          return await response.blob();
        } catch (cause) {
          throw new ApiError({ kind: 'unknown', status, correlationId: responseCorrelationId, cause });
        }
      },
      req.accept,
    );
  }

  async function send<T>(
    req: RequestOptions<unknown>,
    read: (response: Response, status: number, correlationId: string) => Promise<T>,
    accept = 'application/json',
  ): Promise<T> {
    const method = req.method ?? 'GET';
    const correlationId = createCorrelationId();
    const started = now();
    let status: number | undefined;

    const complete = (outcome: RequestMetrics['outcome'], error?: ApiError) =>
      options.onRequestComplete?.({
        operation: req.operation,
        method,
        status,
        durationMs: now() - started,
        correlationId: error?.correlationId ?? correlationId,
        outcome,
        ...(error ? { errorKind: error.kind } : {}),
      });

    const headers: Record<string, string> = {
      Accept: accept,
      [CORRELATION_ID_HEADER]: correlationId,
    };
    if (req.body !== undefined) headers['Content-Type'] = 'application/json';

    const auth = req.auth ?? 'required';
    if (auth !== 'none') {
      const token = (await options.getAccessToken?.()) ?? null;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      } else if (auth === 'required') {
        const error = new ApiError({ kind: 'authentication', correlationId });
        complete('error', error);
        throw error;
      }
    }

    // The caller may have cancelled while the token was being fetched (or renewed); don't start the request then.
    if (req.signal?.aborted) {
      const error = new ApiError({ kind: 'cancelled', correlationId });
      complete('error', error);
      throw error;
    }

    const { signal, cleanup, didTimeout } = linkSignals(
      req.signal,
      req.timeoutMs ?? options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );

    try {
      let response: Response;
      try {
        const localDay =
          options.splitLocalDevHosts === true &&
          /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):5275\/api\/v1$/.test(baseUrl);
        const origin = localDay && isStarRoute(req.path) ? baseUrl.replace(':5275/', ':5289/') : baseUrl;
        // A read with its own time limit is expected to be slow.
        const mayResend = method === 'GET' && req.resend !== false && req.timeoutMs === undefined;
        const send = mayResend ? fetchWithResend : fetchImpl;
        response = await send(buildUrl(origin, req.path, req.query), {
          method,
          headers,
          ...(req.body === undefined ? {} : { body: JSON.stringify(req.body) }),
          signal,
          credentials: 'omit',
          // A request that is not sent again must not wait behind a stuck one (see `fetchWithResend`).
          cache: 'no-store',
          redirect: 'error',
        });
      } catch (cause) {
        throw new ApiError({
          kind: didTimeout() ? 'timeout' : req.signal?.aborted ? 'cancelled' : 'network',
          correlationId,
          cause,
        });
      }

      status = response.status;
      const responseCorrelationId = response.headers.get(CORRELATION_ID_HEADER) ?? correlationId;

      if (!response.ok) {
        const error = await errorFromResponse(response, responseCorrelationId);
        if (error.kind === 'authentication') options.onUnauthorized?.();
        throw error;
      }

      const result = await read(response, status, responseCorrelationId);
      complete('success');
      return result;
    } catch (error) {
      const apiError =
        error instanceof ApiError
          ? error
          : new ApiError({ kind: 'unknown', status, correlationId, cause: error });
      complete('error', apiError);
      throw apiError;
    } finally {
      cleanup();
    }
  }

  return { request, download };
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') search.append(key, String(value));
  }
  const qs = search.toString();
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}${qs ? `?${qs}` : ''}`;
}

/** Combines a caller's AbortSignal with a timeout, without relying on `AbortSignal.any` (not on every runtime). */
function linkSignals(external: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort(external?.reason);
  if (external?.aborted) controller.abort(external.reason);
  else external?.addEventListener('abort', onAbort, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

/** A log-safe identifier matching the backend's `^[A-Za-z0-9._-]{1,64}$`. Not a security token. */
function defaultCorrelationId(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID().replace(/-/g, '');
  let id = '';
  for (let i = 0; i < 32; i++) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}
