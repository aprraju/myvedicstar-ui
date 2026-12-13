import type { ApiErrorKind } from '@myvedicstar/api-client';
import type { MessageKey } from '@myvedicstar/localization';

/**
 * KUN capability boundary failures, per cause.
 *
 * The hook already computes `errorKind` and the host used to discard it, rendering one sentence and one retry button for
 * every cause. The defect that produced was not cosmetic: the failure set includes causes no retry can fix — most
 * realistically an authentication failure, which is why the endpoint is `[Authorize(ApiScope)]` — so "Try again in a
 * moment" was a promise the UI could not keep, and clicking it re-ran the same request forever.
 *
 * This module is the mapping from a cause to (a) a sentence that names it and (b) whether a retry can plausibly help.
 * It is data rather than a branch inside the component so every kind is enumerable in one place and a new kind is a
 * compile error rather than a silent fall-through to the generic message.
 *
 * The split is deliberate and conservative:
 *
 *  - **Retry offered** only where the same request could succeed on the next attempt with no user action:
 *    `network`, `timeout`, `server`, `rateLimit`.
 *  - **No retry** where the cause is a fact about the caller rather than the moment: `authentication`,
 *    `authorization`, `notFound`, `validation`, `conflict`, `cancelled`, and `unknown` — we do not know the cause,
 *    so we must not promise that repeating the request changes anything.
 *
 * `unknown` sitting with the no-retry group is the same rule this codebase applies elsewhere: absence of proof is
 * treated as no validity. A retry that cannot be justified is a control that looks like an action and is a coin flip.
 */

/** What a given cause allows the UI to offer. */
export interface CapabilityFailureGuidance {
  /** The sentence naming this cause. */
  message: MessageKey;
  /** Whether repeating the same request could plausibly succeed with no user action. */
  retryable: boolean;
  /**
   * The action the UI should offer instead of a retry, when there is a useful one.
   *
   * `'signIn'` is the only member: an authentication or authorization failure is fixable by the user, just not by
   * repeating the same request, so the honest control is "sign in again" rather than nothing at all.
   */
  action?: 'signIn';
}

const GUIDANCE: Record<ApiErrorKind, CapabilityFailureGuidance> = {
  authentication: {
    message: 'kundali.capabilities.failure.authentication',
    retryable: false,
    action: 'signIn',
  },
  authorization: {
    message: 'kundali.capabilities.failure.authorization',
    retryable: false,
    action: 'signIn',
  },
  network: { message: 'kundali.capabilities.failure.network', retryable: true },
  timeout: { message: 'kundali.capabilities.failure.timeout', retryable: true },
  server: { message: 'kundali.capabilities.failure.server', retryable: true },
  rateLimit: { message: 'kundali.capabilities.failure.rateLimit', retryable: true },
  notFound: { message: 'kundali.capabilities.failure.notFound', retryable: false },
  validation: { message: 'kundali.capabilities.failure.validation', retryable: false },
  conflict: { message: 'kundali.capabilities.failure.conflict', retryable: false },
  cancelled: { message: 'kundali.capabilities.failure.cancelled', retryable: true },
  unknown: { message: 'kundali.capabilities.failure.unknown', retryable: false },
};

/**
 * Guidance for a wire error kind.
 *
 * Takes `string` because the kind arrives from an untyped error object: `useCapabilities` produces the literal
 * `'unknown'` when the thrown value is not an `ApiError`, and a future client could produce a kind this build does not
 * know. An unrecognised kind resolves to the `unknown` guidance — which does NOT offer a retry — rather than being
 * coerced into a retryable one. The exhaustive `Record` above is what guarantees every known kind has its own sentence.
 */
export function capabilityFailureGuidance(errorKind: string): CapabilityFailureGuidance {
  return Object.prototype.hasOwnProperty.call(GUIDANCE, errorKind)
    ? GUIDANCE[errorKind as ApiErrorKind]
    : GUIDANCE.unknown;
}
