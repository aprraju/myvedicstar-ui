import type { KundaliYogas } from '@myvedicstar/contracts';

/** Synthetic payloads in the yogas contract's shape. Values are engine-shaped, not astrological claims. */

/** The engine has no rule set for the section; the reason says exactly that. */
export const yogasRuleNotImplemented: KundaliYogas = {
  availability: 'unsupported',
  reason: 'rule-not-implemented',
  assessments: [],
  ruleSetVersions: [],
};

/** The calculation service did not answer - a different reason and a different message from rule-not-implemented. */
export const yogasEngineUnavailable: KundaliYogas = {
  ...yogasRuleNotImplemented,
  reason: 'engine-unavailable',
};

/** Unknown birth time: the engine can be reached but cannot decide the time-dependent verdicts. */
export const yogasUnknownBirthTime: KundaliYogas = {
  ...yogasRuleNotImplemented,
  reason: 'birth-time-unknown',
};

/** One finding of each kind: explained, undecided with its reason, present without an explanation, and not present. */
export const yogasComputed: KundaliYogas = {
  availability: 'computed',
  assessments: [
    {
      key: 'kemadruma',
      code: 'kemadruma',
      name: 'Kemadruma Yoga',
      scope: 'natal',
      status: 'satisfied',
      interpretation:
        'Kemadruma yoga (Present): neither the second nor the twelfth sign from the Moon holds a planet.',
    },
    {
      key: 'hamsa',
      code: 'hamsa',
      name: 'Hamsa Yoga',
      scope: 'natal',
      status: 'indeterminate',
      reason: 'The birth time is not known exactly, so the houses cannot be fixed.',
    },
    { key: 'manglik', code: 'manglik', name: 'Manglik Dosha', scope: 'natal', status: 'satisfied' },
    {
      key: 'gaja-kesari',
      code: 'gaja-kesari',
      name: 'Gaja Kesari Yoga',
      scope: 'natal',
      status: 'not-satisfied',
    },
  ],
  ruleSetVersions: ['yogas-classical-3'],
};

/** A present transit finding beside the birth-chart ones. */
export const yogasWithTransit: KundaliYogas = {
  ...yogasComputed,
  assessments: [
    ...yogasComputed.assessments,
    {
      key: 'raja:transit',
      code: 'raja-transit',
      name: 'Raja Yoga (transit activation)',
      scope: 'transit',
      status: 'satisfied',
      interpretation: 'Jupiter transits the ninth sign from the Moon.',
      referenceInstant: '2026-11-18T00:00:00Z',
    },
  ],
};
