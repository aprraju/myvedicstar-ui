import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { CapabilitiesHost } from './CapabilitiesHost';
import { capabilityFailureGuidance } from './capabilityFailureGuidance';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

/**
 * ui#163: the capability boundary reported every cause with one sentence and one retry button.
 *
 * These tests are per-cause on purpose. A test that only asserts "an error is shown" passes against the defect, so
 * each one asserts the rendered TEXT and the presence or absence of a control. The retry's absence is the assertion
 * that matters: an auth failure offered "Try again" is the bug.
 */
const retryButton = () => screen.queryByRole('button', { name: /try again/i });
const signInButton = () => screen.queryByRole('button', { name: /sign in again/i });

async function renderFailure(status: number) {
  server.use(http.get(api('/kundali/capabilities'), () => HttpResponse.json({ title: 'x' }, { status })));
  renderWithProviders(<CapabilitiesHost />, { auth: signedIn() });
  await waitFor(() => expect(screen.getByTestId('capabilities-failure')).toBeInTheDocument());
  return screen.getByTestId('capabilities-failure');
}

describe('CapabilitiesHost — each cause is named, and only a fixable one offers a retry', () => {
  it('401 authentication: says the session is not active and offers sign-in, NOT retry (through the real client pipeline)', async () => {
    const panel = await renderFailure(401);

    expect(panel).toHaveAttribute('data-kind', 'authentication');
    expect(panel).toHaveTextContent(/needs you to be signed in/i);
    expect(signInButton()).toBeInTheDocument();
    // The defect: a retry against a 401 re-runs the same request for the same answer, forever.
    expect(retryButton()).not.toBeInTheDocument();
  });

  it('403 authorization: names the permission problem and offers sign-in, NOT retry', async () => {
    const panel = await renderFailure(403);

    expect(panel).toHaveAttribute('data-kind', 'authorization');
    expect(panel).toHaveTextContent(/not permitted to load this/i);
    expect(signInButton()).toBeInTheDocument();
    expect(retryButton()).not.toBeInTheDocument();
  });

  it('5xx server: says the service faulted and DOES offer retry', async () => {
    const panel = await renderFailure(503);

    expect(panel).toHaveAttribute('data-kind', 'server');
    expect(panel).toHaveTextContent(/fault of its own/i);
    expect(retryButton()).toBeInTheDocument();
    expect(signInButton()).not.toBeInTheDocument();
  });

  it('network: names being offline rather than saying "in a moment", and offers retry', async () => {
    server.use(http.get(api('/kundali/capabilities'), () => HttpResponse.error()));
    renderWithProviders(<CapabilitiesHost />, { auth: signedIn() });

    await waitFor(() => expect(screen.getByTestId('capabilities-failure')).toBeInTheDocument());
    const panel = screen.getByTestId('capabilities-failure');
    expect(panel).toHaveAttribute('data-kind', 'network');
    expect(panel).toHaveTextContent(/offline/i);
    expect(retryButton()).toBeInTheDocument();
  });

  it('404 notFound: says the service does not publish it, and the absence of a retry is the point', async () => {
    const panel = await renderFailure(404);

    expect(panel).toHaveAttribute('data-kind', 'notFound');
    expect(panel).toHaveTextContent(/does not publish this feature/i);
    expect(retryButton()).not.toBeInTheDocument();
  });

  it('429 rateLimit: names the throttling and offers retry', async () => {
    const panel = await renderFailure(429);

    expect(panel).toHaveAttribute('data-kind', 'rateLimit');
    expect(panel).toHaveTextContent(/too many requests/i);
    expect(retryButton()).toBeInTheDocument();
  });
});

describe('capabilityFailureGuidance — closed mapping, and unknown never guesses', () => {
  it('every ApiErrorKind has its own sentence, so no kind falls through to another', () => {
    const kinds = [
      'authentication',
      'authorization',
      'network',
      'timeout',
      'server',
      'rateLimit',
      'notFound',
      'validation',
      'conflict',
      'cancelled',
      'unknown',
    ];
    const messages = kinds.map((kind) => capabilityFailureGuidance(kind).message);
    expect(new Set(messages).size).toBe(kinds.length);
  });

  it('offers retry only where repeating the request could change the answer', () => {
    const retryable = ['network', 'timeout', 'server', 'rateLimit', 'cancelled'];
    const notRetryable = ['authentication', 'authorization', 'notFound', 'validation', 'conflict', 'unknown'];
    for (const kind of retryable) expect(capabilityFailureGuidance(kind).retryable).toBe(true);
    for (const kind of notRetryable) expect(capabilityFailureGuidance(kind).retryable).toBe(false);
  });

  it('an unrecognised kind resolves to unknown guidance, which offers no retry', () => {
    const guidance = capabilityFailureGuidance('a-kind-from-a-future-client');
    expect(guidance.message).toBe('kundali.capabilities.failure.unknown');
    expect(guidance.retryable).toBe(false);
  });
});

describe('useCapabilities — the auth-ordering half (ui#163)', () => {
  /**
   * The copy fix above is only honest if an `authentication` failure really means a token was rejected. Before this
   * gate the request fired while the session was still being restored, so the same `kind` also covered "no token was
   * sent yet" — two different situations the UI could not tell apart. These tests pin the gate so that cannot regress.
   */
  it('does not request capabilities while the session is still loading', async () => {
    const calls: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), () => {
        calls.push('capabilities');
        return HttpResponse.json({ yogas: true, ashtakavarga: true, transits: true, dashas: true });
      }),
    );
    // A client whose session is still being restored: `getState().status === 'loading'`, which is exactly what
    // `useAuth().loading` reads. Stubbing the state (not the user) is what makes this the real gate condition.
    const pendingAuth = {
      ...signedIn(),
      getState: () => ({ status: 'loading' as const, user: null }),
    };
    renderWithProviders(<CapabilitiesHost />, { auth: pendingAuth as never });
    await new Promise((resolve) => setTimeout(resolve, 250));
    // The panel stays in its loading state and, critically, nothing was requested: no half-authenticated call.
    expect(calls).toEqual([]);
    expect(screen.getByTestId('capabilities-loading')).toBeInTheDocument();
  });

  it('requests capabilities once the session is ready', async () => {
    const calls: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), () => {
        calls.push('capabilities');
        return HttpResponse.json({ yogas: true, ashtakavarga: true, transits: true, dashas: true });
      }),
    );
    renderWithProviders(<CapabilitiesHost />, { auth: signedIn() });
    await waitFor(() => expect(calls).toEqual(['capabilities']));
  });
});
