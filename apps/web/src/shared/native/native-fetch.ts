import type { HttpOptions, HttpResponse } from '@capacitor/core';

type NativeRequest = (options: HttpOptions) => Promise<HttpResponse>;

/** Longer than any request timeout the app configures: the caller's AbortSignal decides, this only stops leaks. */
const NATIVE_TIMEOUT_MS = 130_000;
/** Responses that must not carry a body; `new Response` rejects one. */
const NO_BODY = new Set([204, 205, 304]);

/**
 * `fetch` for the app. The page's origin is the app itself, not www.myvedicstar.com, so requests to other hosts go
 * through the phone's own HTTP stack: the API needs no extra CORS origin, and Entra accepts the token request of a
 * mobile client, which it refuses from a web origin. The app's packaged files keep using the web view's fetch.
 *
 * Like the browser's: rejects with a TypeError when there is no connection and with an AbortError when cancelled.
 */
export function createNativeFetch(webFetch: typeof fetch, request: NativeRequest): typeof fetch {
  return async (input, init) => {
    if (input instanceof Request || !isExternal(input)) return webFetch(input, init);

    const signal = init?.signal;
    signal?.throwIfAborted();
    const headers = Object.fromEntries(new Headers(init?.headers));
    const { body } = init ?? {};
    if (body instanceof URLSearchParams) headers['content-type'] ??= 'application/x-www-form-urlencoded';

    const native = request({
      url: String(input),
      method: init?.method ?? 'GET',
      headers,
      ...(body === undefined || body === null ? {} : { data: String(body) }),
      // Binary downloads (report PDFs) cross the bridge as base64.
      responseType: headers.accept === 'application/pdf' ? 'blob' : 'text',
      disableRedirects: init?.redirect === 'error',
      connectTimeout: NATIVE_TIMEOUT_MS,
      readTimeout: NATIVE_TIMEOUT_MS,
    }).catch((cause: unknown) => {
      throw new TypeError('Network request failed', { cause });
    });
    const result = await (signal ? Promise.race([native, aborted(signal)]) : native);

    if (init?.redirect === 'error' && result.status >= 300 && result.status < 400 && result.status !== 304) {
      throw new TypeError('Unexpected redirect');
    }
    return toResponse(result, headers.accept);
  };
}

function isExternal(input: string | URL): boolean {
  const url = new URL(input, window.location.href);
  return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== window.location.origin;
}

function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
  });
}

function toResponse({ status, headers, data }: HttpResponse, accept: string | undefined): Response {
  const safeHeaders = new Headers();
  for (const [name, value] of Object.entries(headers)) {
    try {
      safeHeaders.set(name, value);
    } catch {
      // Android lists the status line among the headers, without a name.
    }
  }
  return new Response(
    NO_BODY.has(status) ? null : toBody(data, status < 400 && accept === 'application/pdf'),
    {
      status,
      headers: safeHeaders,
    },
  );
}

/** The bridge has already parsed JSON bodies; everything else arrives as text, or as base64 when asked for binary. */
function toBody(data: unknown, binary: boolean): BodyInit | null {
  if (data === undefined || data === null) return null;
  if (typeof data !== 'string') return JSON.stringify(data);
  if (!binary) return data;
  return Uint8Array.from(atob(data.replace(/\s/g, '')), (char) => char.charCodeAt(0));
}
