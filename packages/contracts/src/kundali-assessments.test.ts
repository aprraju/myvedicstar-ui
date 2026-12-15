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

  it('accepts unvalidated-reference as a section reason (ui#179, api#311)', () => {
    // The API's KundaliUnsupportedReasons.UnvalidatedReference has no other honest home: the ascendant a chart needs
    // is unvalidated, which is NOT the same fact as a missing or inexact birth time. Without this value api#311 had
    // to collapse it into `unknown`, losing the only thing the reader needed to know.
    const result = kundaliYogasSchema.safeParse({
      availability: 'unsupported',
      reason: 'unvalidated-reference',
      assessments: [],
      families: [],
      ruleSetVersions: [],
    });
    expect(result.success).toBe(true);
  });

  it('accepts the corrected api#325 families: arishta and graha-samyoga', () => {
    // kemadruma and budha-aditya used to be forced under raja because the enum had no better member. With the
    // corrected families in the enum a payload naming them parses instead of being rejected and blanking the section.
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [
        {
          ...natalAssessment,
          key: 'kemadruma:natal',
          family: 'arishta',
          code: 'kemadruma',
          name: 'Kemadruma',
        },
        {
          ...natalAssessment,
          key: 'budha-aditya:natal',
          family: 'graha-samyoga',
          code: 'budha-aditya',
          name: 'Budha-Aditya',
        },
      ],
      families: [
        { family: 'arishta', available: true, ruleSetVersion: 'yoga-2026.1' },
        { family: 'graha-samyoga', available: true, ruleSetVersion: 'yoga-2026.1' },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('accepts a yoga carrying more than one family (api#325 families[])', () => {
    // The owner asked for multiple family associations where the references justify it. families is additive: the
    // single family is kept so a cached payload still parses, and families is the full set.
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, family: 'arishta', families: ['arishta', 'raja'] }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a families[] that omits the assessment own family', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, family: 'arishta', families: ['raja'] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a families[] that repeats a family', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, family: 'arishta', families: ['arishta', 'arishta'] }],
    });
    expect(result.success).toBe(false);
  });

  it('still accepts a cached assessment that has only the old single family', () => {
    const result = kundaliYogasSchema.safeParse({
      ...yogas,
      assessments: [{ ...natalAssessment, family: 'raja' }],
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

  it('accepts unvalidated-reference as an ashtakavarga reason (ui#179)', () => {
    expect(
      kundaliAshtakavargaSchema.safeParse({ availability: 'unsupported', reason: 'unvalidated-reference' })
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
 * Every other test in this file parses a hand-written fixture, so a fixture and a schema could drift away from what
 * the API actually serialises and stay green. That is exactly what happened in production: the API emitted
 * `{ rulesVersion, evaluated, notEvaluated, unsupported }` for yogas and `{ rulesVersion, bhinna: {...}, ... }` for
 * ashtakavarga while the schemas require `{ availability, assessments, families, ruleSetVersions }` and
 * `{ availability, bhinna: [...] }`. Every response failed safeParse.
 *
 * api#309 corrected the API to emit the schemas' shape, so these payloads now mirror the REAL serialisation from
 * `MyVedicStar.Kundali.Api/Contracts/KundaliContracts.cs` (`KundaliYogasResponse`, `KundaliAshtakavargaResponse`) and
 * the schema must ACCEPT them. Each section also carries a deliberately wrong payload the schema must REJECT, so the
 * guard can still detect a rename: a future API change breaks a test here rather than the page in production.
 *
 * Two serialisation details are load-bearing and easy to get wrong:
 *  - `reason` is OMITTED when null (`JsonIgnoreCondition.WhenWritingNull`), never `reason: null`. The schema's optional
 *    enum rejects an explicit null, so a computed section serialises with no `reason` key at all.
 *  - a computed section sends `availability: "computed"`. `From` in `KundaliContracts.cs` hardcodes that literal, so
 *    the API cannot emit any other member of `assessmentAvailabilityValues` (`unsupported`, `stale`, `not-found`,
 *    `error`) today. Those values are valid to the schema but unreachable from this API, so there is deliberately NO
 *    fixture here claiming the API produces one.
 */
describe('myvedicstar#308 — API serialisation vs schema (drift guard)', () => {
  /**
   * The yoga payload as `KundaliYogasResponse` serialises it after api#309: Evaluated+NotEvaluated are merged into one
   * `assessments` list, families carry per-family availability, and a computed section omits `reason` entirely.
   */
  const apiYogasResponse = {
    availability: 'computed',
    assessments: [
      {
        key: 'gaja-kesari:natal',
        family: 'gaja-kesari',
        code: 'gaja-kesari',
        name: 'Gaja Kesari Yoga',
        scope: 'natal',
        status: 'satisfied',
        conditions: [{ code: 'c-jupiter-kendra', text: 'Jupiter in a kendra from the Moon', truth: 'true' }],
        supporting: [{ code: 'Jupiter in the 4th from the Moon', text: 'Jupiter in the 4th from the Moon' }],
        opposing: [],
        exceptions: [],
        cancellations: [],
        ruleSetVersion: 'yoga-2026.1',
      },
    ],
    families: [
      { family: 'gaja-kesari', available: true, ruleSetVersion: 'yoga-2026.1' },
      { family: 'raja', available: false, reason: 'rule-not-implemented' },
    ],
    ruleSetVersions: ['yoga-2026.1'],
  };

  it('accepts the yogas payload the API actually serialises (api#309 shape)', () => {
    const result = kundaliYogasSchema.safeParse(apiYogasResponse);
    expect(result.success).toBe(true);
  });

  it('rejects a yogas payload whose field names drifted, so a rename breaks CI rather than production', () => {
    // The pre-api#309 naming: plural `evaluated` instead of merged `assessments`, and no `availability`. This is the
    // exact regression that shipped to production, kept as the negative half of the pair.
    const drifted = {
      rulesVersion: 'yoga-2026.1',
      evaluated: apiYogasResponse.assessments,
      notEvaluated: [],
      unsupported: [],
    };
    expect(kundaliYogasSchema.safeParse(drifted).success).toBe(false);
  });

  it('rejects a computed yogas section that carries a reason, as the API omits it when null', () => {
    expect(kundaliYogasSchema.safeParse({ ...apiYogasResponse, reason: null }).success).toBe(false);
    expect(kundaliYogasSchema.safeParse({ ...apiYogasResponse, reason: 'engine-unavailable' }).success).toBe(
      false,
    );
  });

  /**
   * The ashtakavarga payload as `KundaliAshtakavargaResponse` serialises it after api#309: `bhinna` is an array of
   * `{ planet, bindus, total }` rows, `totals` carries per-planet and a grand total that reconciles with `sarva`.
   */
  const apiAshtakavargaResponse = {
    availability: 'computed',
    rulesVersion: 'ashtakavarga-2026.1',
    bhinna: [
      { planet: 'sun', bindus: [1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4], total: 46 },
      { planet: 'moon', bindus: [2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5], total: 50 },
    ],
    sarva: [3, 5, 7, 9, 11, 13, 15, 9, 3, 5, 7, 9],
    totals: { perPlanet: { sun: 46, moon: 50 }, grandTotal: 96 },
    legend: { version: 'ashtakavarga-2026.1', name: 'Sarvashtakavarga' },
  };

  it('accepts the ashtakavarga payload the API actually serialises (api#309 shape)', () => {
    const result = kundaliAshtakavargaSchema.safeParse(apiAshtakavargaResponse);
    expect(result.success).toBe(true);
  });

  it('rejects an ashtakavarga payload with a renamed field, so a rename breaks CI rather than production', () => {
    // `bhinna` as a dictionary was the pre-api#309 serialisation; the schema requires the array of rows.
    const drifted = {
      availability: 'computed',
      rulesVersion: 'ashtakavarga-2026.1',
      bhinna: {
        sun: [1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4],
        moon: [2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5],
      },
      sarva: [3, 5, 7, 9, 11, 13, 15, 9, 3, 5, 7, 9],
      totals: { perPlanet: { sun: 46, moon: 50 }, grandTotal: 96 },
    };
    expect(kundaliAshtakavargaSchema.safeParse(drifted).success).toBe(false);
  });
});
