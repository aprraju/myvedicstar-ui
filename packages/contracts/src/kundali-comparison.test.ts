import { describe, expect, it } from 'vitest';

import { kundaliAshtakootaComparisonSchema } from './kundali-comparison';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

const comparison = {
  pairKey: `${A}:${B}`,
  profileA: { profileId: A, revision: 1 },
  profileB: { profileId: B, revision: 1 },
  categories: [
    {
      code: 'Varna',
      name: 'Varna',
      maximum: 1,
      score: 1,
      reason: null,
      side: null,
      note: 'Groom not below bride.',
    },
    {
      code: 'Vashya',
      name: 'Vashya',
      maximum: 2,
      score: 0.5,
      reason: null,
      side: null,
      note: 'Manava with Jalachara.',
    },
  ],
  total: 1.5,
  scoredMaximum: 3,
  maximum: 36,
  certainty: 'partial',
  manglik: { statusA: 'NotManglik', statusB: 'NotManglik', note: '' },
  rulesVersion: 'ashtakoota-parashari-3',
  roles: { bride: B, groom: A },
};

describe('Ashtakoota comparison contract', () => {
  it('accepts half points and explicit roles', () => {
    expect(kundaliAshtakootaComparisonSchema.safeParse(comparison).success).toBe(true);
  });

  it('accepts a response without roles, and one from an API that does not send the field yet', () => {
    expect(kundaliAshtakootaComparisonSchema.safeParse({ ...comparison, roles: null }).success).toBe(true);
    const { roles: _roles, ...older } = comparison;
    expect(kundaliAshtakootaComparisonSchema.safeParse(older).success).toBe(true);
  });

  it('rejects quarter points and a bride who is also the groom', () => {
    const quarter = { ...comparison, total: 1.25 };
    expect(kundaliAshtakootaComparisonSchema.safeParse(quarter).success).toBe(false);
    const same = { ...comparison, roles: { bride: A, groom: A } };
    expect(kundaliAshtakootaComparisonSchema.safeParse(same).success).toBe(false);
  });
});
