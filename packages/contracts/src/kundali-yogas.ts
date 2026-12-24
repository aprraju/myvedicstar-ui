import { z } from 'zod';

/**
 * KUN-10 yoga and dosha assessment contract.
 *
 * Binding shape from the architect (2026-11-17):
 *   `GET /api/v1/kundali/{profileId}/sections/yogas` →
 *   [{ code, name, scope, status, conditions[{text, truth}], supporting[], opposing[], exceptions[],
 *      cancellations[], ruleSetVersion }]
 *
 * Load-bearing rules:
 *  - `status` is a three-way answer, not a boolean. `not-satisfied` (the engine looked and it does not hold) and
 *    `indeterminate` (the engine could not decide, usually because the birth time is unknown) are different facts and
 *    the UI must never flatten them into "no".
 *  - `scope` separates natal findings from transit findings. A transit finding carries the instant it was referenced
 *    at and is never presented as permanent.
 *  - Names and rule text come from the engine's versioned rule catalogue and are displayed as rule vocabulary, not
 *    generated UI copy. Every list is keyed by stable codes so wording changes never require regeneration.
 *  - The section-level availability discriminators are shared with the other assessment sections
 *    (`kundali-assessment.ts`) so the page shell, reason codes and tests are identical across sections.
 */

/**
 * Whether an assessment section could be produced at all.
 *
 * `computed` means the engine produced the section. `unsupported` is a first-class state: the section is absent because
 * the engine cannot evaluate it, and `reason` says why. The renderer is given this union instead of an empty list, so
 * "nothing to show" can never look like "nothing found".
 */
export const assessmentAvailabilityValues = [
  'computed',
  'unsupported',
  'stale',
  'not-found',
  'error',
] as const;
export const assessmentAvailabilitySchema = z.enum(assessmentAvailabilityValues);
export type AssessmentAvailability = z.infer<typeof assessmentAvailabilitySchema>;

/**
 * Why a section or a single assessment is unavailable. Localizable codes, never prose.
 *
 * `engine-unavailable` and `rule-not-implemented` are separate on purpose: the first is the calculation service not
 * answering, the second is the engine deliberately not supporting this rule family yet. Only the second is expected
 * to change as the engine grows, so the user-facing wording differs.
 */
export const assessmentReasonValues = [
  'engine-unavailable',
  'rule-not-implemented',
  'rule-set-version-missing',
  'postponed',
  'not-in-scope',
  'storage-disabled',
  'birth-time-unknown',
  'birth-time-approximate',
  'birth-data-incomplete',
  'chart-style-unsupported',
  'transit-data-unavailable',
  'reference-date-invalid',
  'unvalidated-reference',
  'reconciliation-failed',
  'unknown',
] as const;
export const assessmentReasonSchema = z.enum(assessmentReasonValues);
export type AssessmentReason = z.infer<typeof assessmentReasonSchema>;

/** `natal` findings describe the birth chart; `transit` findings describe a moving sky at a reference instant. */
export const assessmentScopeValues = ['natal', 'transit'] as const;
export const assessmentScopeSchema = z.enum(assessmentScopeValues);
export type AssessmentScope = z.infer<typeof assessmentScopeSchema>;

/** Three-way verdict. `indeterminate` is not a soft `not-satisfied`. */
export const assessmentStatusValues = ['satisfied', 'not-satisfied', 'indeterminate'] as const;
export const assessmentStatusSchema = z.enum(assessmentStatusValues);
export type AssessmentStatus = z.infer<typeof assessmentStatusSchema>;

/** Outcome of one tested condition. `unknown` means the placement the condition needs is itself indeterminate. */
export const conditionTruthValues = ['true', 'false', 'unknown'] as const;
export const conditionTruthSchema = z.enum(conditionTruthValues);
export type ConditionTruth = z.infer<typeof conditionTruthSchema>;

/**
 * Families the owner named in KUN-10. `family` is the stable identifier; `name` is rule-set text.
 */
export const yogaFamilyCodes = [
  'raja',
  'dhana',
  'gaja-kesari',
  'panch-mahapurusha',
  'manglik',
  'kaal-sarp',
  'pitra',
  /**
   * Arishta Yoga (affliction). Added for api#325: `kemadruma` is an arishta, not a Raja Yoga, and the old enum
   * forced it under `raja` merely because no better member existed (owner decision, api#310).
   */
  'arishta',
  /**
   * Graha Samyoga (planetary conjunction). Added for api#325: `budha-aditya` belongs here, again not under `raja`.
   */
  'graha-samyoga',
] as const;
export const yogaFamilyCodeSchema = z.enum(yogaFamilyCodes);
export type YogaFamilyCode = z.infer<typeof yogaFamilyCodeSchema>;

export const assessmentConditionSchema = z.object({
  /** Stable condition identifier within its rule set, so the UI can key and test it. */
  code: z.string().min(1),
  /** Rule-set wording for the condition, e.g. "Jupiter in a kendra from the Moon". */
  text: z.string().min(1),
  truth: conditionTruthSchema,
});
export type AssessmentCondition = z.infer<typeof assessmentConditionSchema>;

/**
 * A placement or factor that argued for or against the assessment. `code` is the stable identifier; `text` is the
 * rule-set rendering of it (e.g. "Saturn in the 7th house").
 */
export const assessmentFactorSchema = z.object({
  code: z.string().min(1),
  text: z.string().min(1),
});
export type AssessmentFactor = z.infer<typeof assessmentFactorSchema>;

/**
 * One text a rule is taken from: the book's title and, when the knowledge release records it, the chapter, verse and
 * page (for example "chapter 13, verse 5-6, page 140").
 */
export const yogaCitationSchema = z.object({
  title: z.string().min(1),
  locator: z.string().min(1).optional(),
});
export type YogaCitation = z.infer<typeof yogaCitationSchema>;

/**
 * Known `source.basis` values: `classical` (taken from a cited classical text), `modern` (a modern definition adopted
 * by MyVedicStar, not from the classical texts, e.g. Kaal Sarp) and `calculation` (Star's own built-in rules). `kind`
 * and `basis` are open strings on the wire so a new value can never blank the section; the UI words only these.
 */
export const yogaSourceBasisValues = ['classical', 'modern', 'calculation'] as const;
export type YogaSourceBasis = (typeof yogaSourceBasisValues)[number];

/**
 * Where an assessment's verdict came from (api: MyVedicStar Rule Engine integration). Optional and additive: an older
 * payload has no `source`, and the row renders exactly as before.
 *
 *  - `kind: 'rule-engine'` (or `'star'` for Star's own rules) — decided by the Rule Engine from a reviewed knowledge release (`release`, `ruleId`). Where
 *    the engine and Star's own rules both decide a yoga, the engine's verdict is the one sent.
 *  - `interpretation` — the plain-language text rendered from the release's approved template (present rules only).
 *  - `reason` — why an `indeterminate` rule could not be decided, in plain words.
 *  - `citations` — the texts the rule is taken from; empty for Star's own rules.
 */
export const yogaSourceSchema = z.object({
  kind: z.string().min(1),
  basis: z.string().min(1),
  release: z.string().min(1).optional(),
  ruleId: z.string().min(1).optional(),
  interpretation: z.string().min(1).optional(),
  reason: z.string().min(1).optional(),
  citations: z.array(yogaCitationSchema),
});
export type YogaSource = z.infer<typeof yogaSourceSchema>;

/**
 * One assessment. `key` is unique inside the response so an expandable row can be identified and a test can name it.
 *
 * `ruleSetVersion` is part of the assessment, not of the page, so a mixed payload (two rule families at different
 * versions) is representable and is rendered per row rather than pretending one version covers everything.
 */
export const yogaAssessmentSchema = z.object({
  key: z.string().min(1),
  /**
   * The single family this assessment was originally filed under. Kept, and still required, because cached responses
   * on the wire carry `raja` for yogas whose correct family is now known — a stale cache must still parse rather than
   * blank the section (api#325 backward-compatibility requirement).
   */
  family: yogaFamilyCodeSchema,
  /**
   * Every family the assessment legitimately belongs to (api#325, owner decision: support multiple family
   * associations where the classical references justify it). Optional and additive: an older payload has only
   * `family`, and `family` remains the one it was filed under. When present it must not be truncated to one value, and
   * it must include `family` — a payload that contradicts itself is rejected below.
   */
  families: z.array(yogaFamilyCodeSchema).min(1).optional(),
  code: z.string().min(1),
  name: z.string().min(1),
  scope: assessmentScopeSchema,
  status: assessmentStatusSchema,
  conditions: z.array(assessmentConditionSchema),
  supporting: z.array(assessmentFactorSchema),
  opposing: z.array(assessmentFactorSchema),
  exceptions: z.array(assessmentFactorSchema),
  cancellations: z.array(assessmentFactorSchema),
  ruleSetVersion: z.string().min(1),
  /**
   * Present only for `scope: 'transit'`. The reference instant the moving sky was sampled at, rendered in the
   * profile's zone. A natal assessment must not carry one, and a transit assessment must not omit one.
   */
  referenceInstant: z.string().datetime({ offset: true }).optional(),
  /** Where the verdict came from, with its interpretation and citations. See {@link yogaSourceSchema}. */
  source: yogaSourceSchema.optional(),
});
export type YogaAssessment = z.infer<typeof yogaAssessmentSchema>;

/**
 * A rule family the engine knows about but did not evaluate. The reason is a code; the UI words it. This is what makes
 * "you own seven families and four have rules so far" visible, instead of silently returning four rows.
 */
export const yogaFamilySupportSchema = z.object({
  family: yogaFamilyCodeSchema,
  available: z.boolean(),
  /** Present only when `available` is false. */
  reason: assessmentReasonSchema.optional(),
  /** Rule-set version that would evaluate this family, when known. */
  ruleSetVersion: z.string().min(1).optional(),
});
export type YogaFamilySupport = z.infer<typeof yogaFamilySupportSchema>;

export const kundaliYogasSchema = z
  .object({
    /** Section-level availability. `unsupported` with a reason is the day-one state, never an empty array alone. */
    availability: assessmentAvailabilitySchema,
    /** Present when `availability` is not 'computed'. */
    reason: assessmentReasonSchema.optional(),
    assessments: z.array(yogaAssessmentSchema),
    /** Coverage per owned family: which of Raja/Dhana/Gaja Kesari/... this payload can speak to. */
    families: z.array(yogaFamilySupportSchema),
    /** Rule-set versions this payload was produced with, for provenance. */
    ruleSetVersions: z.array(z.string().min(1)),
  })
  .superRefine((value, ctx) => {
    // An unavailable section with no explanation, or an available one carrying a reason, is a contract violation: the
    // UI would otherwise have to guess which half of the payload to believe.
    if (value.availability !== 'computed' && !value.reason) {
      ctx.addIssue({
        code: 'custom',
        message: 'an assessment section that is not computed requires a reason',
      });
    }
    if (value.availability === 'computed' && value.reason !== undefined) {
      ctx.addIssue({ code: 'custom', message: 'a computed section must not carry an unavailability reason' });
    }

    // Duplicate keys would collapse rows in the list and hide an assessment from the user.
    const seen = new Set<string>();
    for (const assessment of value.assessments) {
      if (seen.has(assessment.key)) {
        ctx.addIssue({ code: 'custom', message: `duplicate assessment key "${assessment.key}"` });
      }
      seen.add(assessment.key);
    }

    for (const assessment of value.assessments) {
      // `families`, when sent, is the full set for this assessment and must be self-consistent: it has to contain the
      // `family` the row is filed under (otherwise the two disagree and the UI would have to pick which to believe),
      // and it must not repeat a value (a duplicate is a rule error, not two family memberships).
      if (assessment.families !== undefined) {
        if (!assessment.families.includes(assessment.family)) {
          ctx.addIssue({
            code: 'custom',
            message: `assessment "${assessment.key}" lists families without its own family "${assessment.family}"`,
          });
        }
        if (new Set(assessment.families).size !== assessment.families.length) {
          ctx.addIssue({
            code: 'custom',
            message: `assessment "${assessment.key}" repeats a family in families[]`,
          });
        }
      }
      if (assessment.scope === 'transit' && !assessment.referenceInstant) {
        ctx.addIssue({
          code: 'custom',
          message: `transit assessment "${assessment.key}" requires referenceInstant`,
        });
      }
      if (assessment.scope === 'natal' && assessment.referenceInstant !== undefined) {
        ctx.addIssue({
          code: 'custom',
          message: `natal assessment "${assessment.key}" must not carry referenceInstant`,
        });
      }
      // An indeterminate verdict that lists no unknown condition is unexplained: the user would see "cannot decide"
      // with nothing to expand and no way to learn why.
      if (
        assessment.status === 'indeterminate' &&
        !assessment.conditions.some((c) => c.truth === 'unknown')
      ) {
        ctx.addIssue({
          code: 'custom',
          message: `indeterminate assessment "${assessment.key}" requires at least one unknown condition`,
        });
      }
      if (assessment.status !== 'indeterminate' && assessment.conditions.some((c) => c.truth === 'unknown')) {
        ctx.addIssue({
          code: 'custom',
          message: `assessment "${assessment.key}" has unknown conditions but a definite status`,
        });
      }
    }

    for (const family of value.families) {
      if (!family.available && !family.reason) {
        ctx.addIssue({ code: 'custom', message: `unavailable family "${family.family}" requires a reason` });
      }
    }
  });
export type KundaliYogas = z.infer<typeof kundaliYogasSchema>;
