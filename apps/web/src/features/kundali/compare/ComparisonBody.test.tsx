import type { KundaliAshtakootaComparison, KundaliCapabilities } from '@myvedicstar/contracts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeAll, describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { type ComparisonView, fromComparisonPayload } from './comparisonAdapter';
import { ComparisonBody } from './ComparisonBody';
import { publishesAshtakootaComparison } from './useComparison';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });
const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;

/** The boundary as the API ships it today: the nine KUN-20 fields, no comparison claim. */
const boundaryAsShipped: KundaliCapabilities = {
  supportedDivisionalCharts: [1, 9],
  provisionalDivisionalCharts: [],
  supportedShadbalaComponents: ['Sthana'],
  unsupportedShadbalaComponents: [],
  lunarNodeConvention: 'MeanNode',
  ascendantConvention: 'GeocentricTrueSidereal',
  minimumSupportedBirthDate: '1800-01-01',
  maximumSupportedBirthDate: '2200-12-31',
  unsupportedCapabilities: [],
};

/** A boundary that names the comparison. Not a shipped shape - the gate test uses it to prove the gate can open. */
const boundaryClaimingComparison = { ...boundaryAsShipped, ashtakootaComparison: { available: true } };

const category = (
  code: string,
  maximum: number,
  score: number | null,
  reason: string | null = null,
): KundaliAshtakootaComparison['categories'][number] => ({
  code,
  name: code,
  maximum,
  score,
  reason,
  side: score === null ? 'A' : null,
  note: '',
});

const payload = (over: Partial<KundaliAshtakootaComparison> = {}): KundaliAshtakootaComparison => ({
  pairKey: [A, B].sort().join('|'),
  profileA: { profileId: A, revision: 3 },
  profileB: { profileId: B, revision: 5 },
  categories: [category('varna', 1, 1), category('nadi', 8, 8)],
  total: 9,
  scoredMaximum: 9,
  maximum: 36,
  certainty: 'complete',
  manglik: { statusA: 'not-manglik', statusB: 'not-manglik', note: '' },
  rulesVersion: 'ashtakoota-2026.1',
  ...over,
});

describe('KUN-15 comparison — the capability gate', () => {
  /**
   * The gate, measured rather than assumed.
   *
   * `publishesAshtakootaComparison` reads the OPEN boundary shape on purpose: the parsed `KundaliCapabilities` cannot
   * carry an undeclared key, so a check against the type could never open this gate for a capability KUN-20 adds
   * later. Both halves are pinned here - today's shipped boundary says no, a boundary naming the comparison says yes.
   */
  it('opens only when the boundary names the comparison, read from the open shape', () => {
    expect(publishesAshtakootaComparison(boundaryAsShipped)).toBe(false);
    expect(publishesAshtakootaComparison(boundaryClaimingComparison)).toBe(true);
    expect(publishesAshtakootaComparison(null)).toBe(false);
  });

  it('renders the capability-gap state, and NEVER a score, when the boundary does not declare Ashtakoota', async () => {
    // No comparison response is installed. The surface must reach its conclusion from the boundary ALONE - if it
    // requested a comparison anyway, the default handler's 404 would land on the 'not found' arm instead, and this
    // assertion would fail. That is the point of the test.
    server.use(http.get(api('/kundali/capabilities'), () => HttpResponse.json(boundaryAsShipped)));
    renderWithProviders(<ComparisonBody profileA={A} profileB={B} />, { auth: signedIn() });

    const gap = await screen.findByTestId('compare-not-supported');
    // The gap is named as a capability gap, the same way VarshaphalSection names its own.
    expect(within(gap).getByText(/is not available/i)).toHaveAttribute(
      'data-compare-state',
      'capability-gap',
    );
    // The gap states a REASON, and is never worded as "no results" - a missing comparison is not an empty one.
    expect(gap).toHaveTextContent(/does not yet declare Ashtakoota comparison/);
    expect(gap).not.toHaveTextContent(/no results/i);

    // The falsifier: nothing numeric and no table, so no score can be read out of the gap state.
    expect(screen.queryByTestId('comparison-table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comparison-total')).not.toBeInTheDocument();
    expect(gap).not.toHaveTextContent(/\b\d+ of \d+\b/);
  });
});

describe('KUN-15 comparison — per-status rendering at the seam', () => {
  let complete: ComparisonView;
  let partial: ComparisonView;

  beforeAll(async () => {
    const { fromComparisonPayload } = await import('./comparisonAdapter');
    const completeResult = fromComparisonPayload(payload());
    const partialResult = fromComparisonPayload(
      payload({
        categories: [category('varna', 1, 1), category('nadi', 8, null, 'birth-time-unknown')],
        total: 1,
        scoredMaximum: 1,
        certainty: 'partial',
      }),
    );
    if (completeResult.kind !== 'available' || partialResult.kind !== 'available') {
      throw new Error('fixtures must parse');
    }
    complete = completeResult.view;
    partial = partialResult.view;
  });

  it('scored categories carry their own maxima and the total the categories support', () => {
    expect(complete.total).toBe(9);
    expect(complete.categories[0]).toEqual({ code: 'varna', score: { kind: 'scored', score: 1, max: 1 } });
  });

  it('an indeterminate category is its own state: NO score, a named reason, and the total withheld', () => {
    expect(partial.total).toBeNull();
    expect(partial.categories[1]).toEqual({
      code: 'nadi',
      score: { kind: 'indeterminate', reason: 'birth-time-unknown' },
    });
    // The claim the issue makes in one line: the indeterminate category has no numeric field at all, so no renderer can
    // print a 0 for it. Asserted on the view, before any component can get it wrong.
    expect(partial.categories[1]?.score).not.toHaveProperty('score');
  });

  it('treats a payload that violates the contract as unavailable rather than half-rendering it', () => {
    const unexplained = fromComparisonPayload(payload({ categories: [category('nadi', 8, null, null)] }));
    expect(unexplained.kind).toBe('contract-not-available');
    expect(fromComparisonPayload({ categories: [] }).kind).toBe('contract-not-available');
  });
});

/**
 * NOT COVERED HERE, deliberately: the scored and indeterminate RENDERING driven through MSW.
 *
 * The transport parses the capability boundary through an allowlist schema, so a claim this build does not model is
 * stripped before the hook sees it — measured, not assumed (a payload carrying an extra `ashtakootaComparison` key
 * arrives with nine keys and the claim gone). Until KUN-20 declares the field, no test can make the gate open through a real
 * response, and a stub that bypassed the transport would be testing a world that cannot exist in this build.
 *
 * What IS covered: the adapter/parser rules above (scored, indeterminate, malformed), which is the whole of the
 * rendering logic and the work that lights up the day the contract widens; and the gate itself, which is the real
 * behaviour shipped today. When KUN-20 publishes the capability, a wire-level test becomes writable and belongs here.
 */
