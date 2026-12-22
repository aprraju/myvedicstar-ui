import { z } from 'zod';

/**
 * KUN-15 Ashtakoota comparison contract.
 *
 * Mirrors the merged API shape exactly (`GET /api/v1/kundali/comparisons/{profileA}/{profileB}`, api#55 / #208). The
 * important property is that a category is EITHER scored OR indeterminate: `score` is nullable and `reason` is present
 * exactly when it is null. A shape with only a number could not tell "evaluated, scored 0" from "never evaluated", and
 * a consumer printing 0 where nothing was computed states a false negative - so the schema refuses both-at-once and
 * neither, rather than trusting the server to be well behaved.
 *
 * There is no verdict field, deliberately: the owner left the minimum acceptable-match threshold open, so the response
 * reports points out of a maximum and a certainty, never "good match".
 */

/** The eight kootas, in classical order. Their maxima sum to 36. */
export const ashtakootaCategorySchema = z
  .object({
    /** Koota code, e.g. `Varna`. Used as a React key and as the catalog lookup. */
    code: z.string().min(1),
    name: z.string().min(1),
    /** Points this koota can award. Present even when indeterminate, so the UI shows a known denominator. */
    maximum: z.number().int().nonnegative(),
    /** Awarded points, or null when indeterminate. Half points exist (the Vashya grading table awards 1/2). */
    score: z.number().nonnegative().multipleOf(0.5).nullable(),
    /** Machine-readable reason, present exactly when `score` is null. */
    reason: z.string().min(1).nullable(),
    /** `A` or `B` when one side made the category indeterminate. */
    side: z.enum(['A', 'B']).nullable(),
    /** Short explanation of the score, or of why it is absent. */
    note: z.string(),
  })
  .superRefine((value, ctx) => {
    const hasScore = value.score !== null;
    const hasReason = value.reason !== null;
    if (hasScore && hasReason) {
      ctx.addIssue({ code: 'custom', message: 'a scored category must not carry a reason' });
    }
    if (!hasScore && !hasReason) {
      ctx.addIssue({ code: 'custom', message: 'an indeterminate category must carry a reason' });
    }
    if (value.score !== null && value.score > value.maximum) {
      ctx.addIssue({ code: 'custom', message: 'a score cannot exceed the category maximum' });
    }
  });
export type AshtakootaCategory = z.infer<typeof ashtakootaCategorySchema>;

/** One side: identity and the revision its Moon was read at. No birth data, no coordinates, no name. */
export const kundaliComparisonSideSchema = z.object({
  profileId: z.string().uuid(),
  revision: z.number().int().nonnegative(),
});
export type KundaliComparisonSide = z.infer<typeof kundaliComparisonSideSchema>;

/** Manglik reported per side, never as a combined verdict. */
export const kundaliManglikComparisonSchema = z.object({
  statusA: z.string().min(1),
  statusB: z.string().min(1),
  note: z.string(),
});
export type KundaliManglikComparison = z.infer<typeof kundaliManglikComparisonSchema>;

/** Certainty of the whole comparison: `complete` only when every category scored. */
export const comparisonCertaintyValues = ['complete', 'partial'] as const;
export const comparisonCertaintySchema = z.enum(comparisonCertaintyValues);
export type ComparisonCertainty = z.infer<typeof comparisonCertaintySchema>;

/**
 * Who is the bride and who the groom. Varna and Vashya are directional in guna milan, so they are scored only when the
 * request names the bride; without roles both are indeterminate with the reason `RolesNotGiven`. Profile order never
 * decides direction.
 */
export const kundaliComparisonRolesSchema = z
  .object({ bride: z.string().uuid(), groom: z.string().uuid() })
  .refine((roles) => roles.bride !== roles.groom, { message: 'bride and groom must be different profiles' });
export type KundaliComparisonRoles = z.infer<typeof kundaliComparisonRolesSchema>;

export const kundaliAshtakootaComparisonSchema = z.object({
  /** Order-independent identity: both ids sorted ordinally and joined. A-to-B and B-to-A are one comparison. */
  pairKey: z.string().min(1),
  profileA: kundaliComparisonSideSchema,
  profileB: kundaliComparisonSideSchema,
  categories: z.array(ashtakootaCategorySchema),
  /** Points earned across scored categories; may be a half point. */
  total: z.number().nonnegative().multipleOf(0.5),
  /** Points available across the scored categories only; 0 when nothing scored. */
  scoredMaximum: z.number().int().nonnegative(),
  /** Points available overall. 36 for Ashtakoota. */
  maximum: z.number().int().positive(),
  certainty: comparisonCertaintySchema,
  manglik: kundaliManglikComparisonSchema,
  rulesVersion: z.string().min(1),
  /** The roles the directional kootas were scored with; null when the request named none. Optional until every API
   * build sends it. */
  roles: kundaliComparisonRolesSchema.nullable().optional(),
});
export type KundaliAshtakootaComparison = z.infer<typeof kundaliAshtakootaComparisonSchema>;

/** A category the API scored, narrowed so a renderer cannot print an absent score as a number. */
export type ScoredCategory = AshtakootaCategory & { score: number; reason: null };

/**
 * Whether a category may be displayed as a number.
 *
 * Expressed once here, as a predicate, rather than as a nullable check repeated at each call site - the same rule the
 * remedies and ashtakavarga sections use. A renderer that forgot the null check fails the type, not the user.
 */
export function isScoredCategory(category: AshtakootaCategory): category is ScoredCategory {
  return category.score !== null;
}
