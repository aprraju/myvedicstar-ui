import { describe, expect, it } from 'vitest';

import { kundaliAshtakavargaSchema, kundaliYogasSchema } from './index';

/**
 * Contract guards for KUN-10 and KUN-11.
 *
 * These tests exist because the UI's honesty depends on the schema refusing shapes it cannot render truthfully: a
 * transit finding without a date, an "indeterminate" verdict with no unknown condition, a bindu table that does not
 * reconcile. Each rejection here is a class of lie the interface cannot tell.
 */

const natalAssessment = {
  key: 'gaja-kesari:natal',
  family: 'gaja-kesari' as const,
  code: 'gaja-kesari',
  name: 'Gaja Kesari Yoga',
  scope: 'natal' as const,
  status: 'satisfied' as const,
  conditions: [{ code: 'c1', text: 'Jupiter in a kendra from the Moon', truth: 'true' as const }],
  supporting: [{ code: 's1', text: 'Jupiter in the 4th from the Moon' }],
  opposing: [],
  exceptions: [],
  cancellations: [],
  ruleSetVersion: 'yoga-2026.1',
};

const yogas = {
  availability: 'computed' as const,
  assessments: [natalAssessment],
  families: [{ family: 'gaja-kesari' as const, available: true, ruleSetVersion: 'yoga-2026.1' }],
  ruleSetVersions: ['yoga-2026.1'],
};

describe('KUN-10 yogas contract', () => {
  it('accepts a computed section', () => {
    expect(kundaliYogasSchema.safeParse(yogas).success).toBe(true);
  });

  it('accepts an unsupported section with a reason and no assessments', () => {
    const result = kundaliYogasSchema.safeParse({
      availability: 'unsupported',
      reason: 'rule-not-implemented',
      assessments: [],
      families: [{ family: 'raja', available: false, reason: 'rule-not-implemented' }],
      ruleSetVersions: [],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unsupported section without a reason', () => {
    const result = kundaliYogasSchema.safeParse({
      availability: 'unsupported',
      assessments: [],
      families: [],
      ruleSetVersions: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a computed section that also carries an unavailability reason', () => {
    const result = kundaliYogasSchema.safeParse({ ...yogas, reason: 'engine-unavailable' });
    expect(result.success).toBe(false);
  });

  it('rejects a transit finding with no reference instant', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, scope: 'transit', referenceInstant: undefined }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a natal finding that carries a reference instant', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, referenceInstant: '2026-11-18T00:00:00Z' }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an indeterminate verdict with no unknown condition', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, status: 'indeterminate' }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a definite verdict that lists an unknown condition', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, conditions: [{ code: 'c1', text: 'x', truth: 'unknown' }] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects duplicate assessment keys', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [natalAssessment, natalAssessment],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an unavailable family with no reason', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      families: [{ family: 'raja', available: false }],
    });
    expect(result.success).toBe(false);
  });
});

const bhinna = [
  { planet: 'sun' as const, bindus: [1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4], total: 46 },
  { planet: 'moon' as const, bindus: [2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5], total: 50 },
];

const ashtakavarga = {
  availability: 'computed' as const,
  rulesVersion: 'ashtakavarga-2026.1',
  bhinna,
  sarva: [3, 5, 7, 9, 11, 13, 15, 9, 3, 5, 7, 9],
  totals: { perPlanet: { sun: 46, moon: 50 }, grandTotal: 96 },
  legend: { version: 'ashtakavarga-2026.1', name: 'Sarvashtakavarga' },
};

describe('KUN-11 ashtakavarga contract', () => {
  it('accepts a reconciled computed section', () => {
    expect(kundaliAshtakavargaSchema.safeParse(ashtakavarga).success).toBe(true);
  });

  it('accepts an unsupported section with a reason', () => {
    expect(
      kundaliAshtakavargaSchema.safeParse({ availability: 'unsupported', reason: 'rule-not-implemented' })
        .success,
    ).toBe(true);
  });

  it('rejects a sign array that is not twelve values long', () => {
    const result = kundaliAshtakavargaSchema.safeParse({
      ...ashtakavarga,
      bhinna: [{ ...bhinna[0], bindus: [1, 2, 3] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a payload whose sarva does not equal the per-sign sum of bhinna', () => {
    const result = kundaliAshtakavargaSchema.safeParse({
      ...ashtakavarga,
      sarva: [3, 5, 7, 9, 11, 13, 15, 9, 3, 5, 7, 99],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a row whose total disagrees with its own twelve values', () => {
    const result = kundaliAshtakavargaSchema.safeParse({
      ...ashtakavarga,
      bhinna: [{ ...bhinna[0], total: 47 }, bhinna[1]],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a computed section that is missing its legend', () => {
    const { legend: _omitted, ...withoutLegend } = ashtakavarga;
    expect(kundaliAshtakavargaSchema.safeParse(withoutLegend).success).toBe(false);
  });

  it('rejects a grand total that does not match the sarva row', () => {
    const result = kundaliAshtakavargaSchema.safeParse({
      ...ashtakavarga,
      totals: { perPlanet: { sun: 46, moon: 50 }, grandTotal: 100 },
    });
    expect(result.success).toBe(false);
  });

  it('rejects a negative bindu count', () => {
    const result = kundaliAshtakavargaSchema.safeParse({
      ...ashtakavarga,
      bhinna: [{ ...bhinna[0], bindus: [-1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4], total: 44 }, bhinna[1]],
    });
    expect(result.success).toBe(false);
  });
});

/**
 * myvedicstar#308 — the drift guard.
 *
 * Every existing test above parses a hand-written fixture, so the fixture and the schema could drift from what the
 * API actually serialises and stay green. That is exactly what happened in production: the API emitted
 * `{ rulesVersion, evaluated, notEvaluated, unsupported }` for yogas and `{ rulesVersion, bhinna: {...}, sarva,
 * totals, unsupported }` for ashtakavarga, while these schemas require `{ availability, assessments, families,
 * ruleSetVersions }` and `{ availability, bhinna: [...], ... }`. Every response failed safeParse.
 *
 * These tests pin the DISAGREEMENT so it is visible in CI. They assert `success === false` against a payload that
 * mirrors the real API serialisation (PascalCase-derived camelCase, from
 * `MyVedicStar.Kundali.Api/Contracts/KundaliContracts.cs` — `KundaliYogasResponse` and
 * `KundaliAshtakavargaResponse`). They are NOT an endorsement of the API shape: the schema is the authority and is
 * deliberately unchanged. When the API is corrected to emit the schema's shape, flip these to `success === true` so a
 * future rename breaks the UI test rather than production.
 */
describe('myvedicstar#308 — API serialisation vs schema (drift guard)', () => {
  /**
   * The yoga payload as the API serialises it today. Note what is missing relative to the schema: no `availability`
   * discriminator, `evaluated`/`notEvaluated` instead of `assessments`, no `families`, no `ruleSetVersions`.
   */
  const apiYogasResponse = {
    rulesVersion: 'yoga-2026.1',
    evaluated: [
      {
        code: 'gaja-kesari',
        name: 'Gaja Kesari Yoga',
        scope: 'natal',
        status: 'satisfied',
        conditions: [{ text: 'Jupiter in a kendra from the Moon', truth: true }],
        supporting: ['Jupiter in the 4th from the Moon'],
        opposing: [],
        exceptions: [],
        cancellations: [],
        complete: true,
        reason: null,
        untestedComponents: [],
      },
    ],
    notEvaluated: [],
    unsupported: [],
  };

  it('rejects the yogas payload the API actually serialises (this is the drift being guarded)', () => {
    // The rejection IS the finding. If this ever passes, either the API was fixed (flip it, see file header) or the
    // schema was loosened without anyone saying so — both need a human, so neither may happen silently.
    expect(kundaliYogasSchema.safeParse(apiYogasResponse).success).toBe(false);
  });

  it('rejects it for the structural reason, not an incidental one', () => {
    const result = kundaliYogasSchema.safeParse(apiYogasResponse);
    expect(result.success).toBe(false);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
    // `availability` is the first field required and the only one the API never sends; its absence is the mismatch.
    expect(paths).toContain('availability');
  });

  /**
   * The ashtakavarga payload as the API serialises it today: `bhinna` is a dictionary keyed by planet rather than the
   * array of `{ planet, bindus, total }` the schema expects, and there is no `availability` discriminator.
   */
  const apiAshtakavargaResponse = {
    rulesVersion: 'ashtakavarga-2026.1',
    bhinna: {
      sun: [1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4],
      moon: [2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5],
    },
    sarva: [3, 5, 7, 9, 11, 13, 15, 9, 3, 5, 7, 9],
    totals: { perPlanet: { sun: 46, moon: 50 }, grandTotal: 96 },
    unsupported: [],
  };

  it('rejects the ashtakavarga payload the API actually serialises (this is the drift being guarded)', () => {
    expect(kundaliAshtakavargaSchema.safeParse(apiAshtakavargaResponse).success).toBe(false);
  });

  it('rejects it for the structural reason, not an incidental one', () => {
    const result = kundaliAshtakavargaSchema.safeParse(apiAshtakavargaResponse);
    expect(result.success).toBe(false);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
    expect(paths).toContain('availability');
  });
});
