import {
  type InterpretationDomain,
  type InterpretationEntry,
  type InterpretationReason,
  isRecognisedInterpretationReason,
} from '@myvedicstar/contracts';

/**
 * One domain's request, as the page holds it: still loading, failed to load, or answered by the server.
 *
 * The API narrates ONLY the requested domain (the others come back `not-requested`), so each domain is its own request
 * and its own state. One slow or failed domain never holds back the others.
 */
export type DomainRequest =
  | { domain: InterpretationDomain; state: 'loading' }
  | { domain: InterpretationDomain; state: 'error' }
  | { domain: InterpretationDomain; state: 'answered'; entry: InterpretationEntry | null };

/**
 * What one domain renders. A discriminated union, so a `ready` view cannot exist without text and a refusal cannot
 * carry any.
 *
 * - `pending`     the request is in flight - not yet answered, never "failed";
 * - `ready`       the server returned text and the factors it rests on;
 * - `not-enabled` the narrator is switched off on this service (`ai-disabled`): an honest "not available yet";
 * - `withheld`    the product declined to publish a reading (guardrail, generation failure), with its reason;
 * - `unavailable` no attempt could be made (inputs missing, capability gap), with its reason;
 * - `failed`      the request itself failed (network, server) - retryable, and said neutrally;
 * - `absent`      the response did not speak to this domain at all.
 */
export type DomainView =
  | {
      domain: InterpretationDomain;
      status: 'ready';
      text: string;
      factors: readonly { id: string; description: string }[];
    }
  | { domain: InterpretationDomain; status: 'pending' | 'not-enabled' | 'failed' | 'absent' }
  | {
      domain: InterpretationDomain;
      status: 'withheld' | 'unavailable';
      reason: InterpretationReason | 'unrecognised';
    };

function reasonOf(reason: string | null): InterpretationReason | 'unrecognised' {
  return reason !== null && isRecognisedInterpretationReason(reason) ? reason : 'unrecognised';
}

/** Reduces one domain's request into what it renders. Pure, so every branch is testable without rendering. */
export function toDomainView(request: DomainRequest): DomainView {
  const { domain } = request;
  if (request.state === 'loading') return { domain, status: 'pending' };
  if (request.state === 'error') return { domain, status: 'failed' };

  const entry = request.entry;
  if (entry === null) return { domain, status: 'absent' };
  if (entry.status === 'ready') {
    // "Ready" with nothing to show is a contradiction; the honest reading is that no interpretation arrived.
    if (entry.text === null || entry.text.trim() === '') return { domain, status: 'failed' };
    return { domain, status: 'ready', text: entry.text, factors: entry.factors };
  }
  if (entry.reason === 'ai-disabled') return { domain, status: 'not-enabled' };
  return {
    domain,
    status: entry.status === 'withheld' ? 'withheld' : 'unavailable',
    reason: reasonOf(entry.reason),
  };
}

/** True when every domain was answered as switched off - the section then says so once, above the domains. */
export function narratorIsOff(views: readonly DomainView[]): boolean {
  return views.length > 0 && views.every((view) => view.status === 'not-enabled');
}
