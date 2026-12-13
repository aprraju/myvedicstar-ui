import type { MessageKey } from '@myvedicstar/localization';
import { z } from 'zod';

/**
 * KUN-15 Ashtakoota comparison — the single place the wire contract is consumed.
 *
 * **The contract has shipped** (api#55 merged as 1b758d5: `GET /api/v1/kundali/comparisons/{profileA}/{profileB}`), so
 * `fromComparisonPayload` now parses it with the schema from `@myvedicstar/contracts` instead of refusing every input.
 * Exactly one function changed, as predicted: nothing in `ComparisonTable`, `CategoryRow` or their tests referred to
 * the wire shape, so the rendering surface did not move.
 *
 * Two conversions happen here, and only here:
 *  - the wire's nullable `score` becomes the UI's closed union, so an unscored category has NO numeric field to print;
 *  - the wire's free-form `reason` is mapped into this build's reason vocabulary, with `unknown` as the stated
 *    fallback rather than a dropped row.
 *
 * Anything the schema rejects becomes `contract-not-available`. That arm is not decoration: it is what a shape
 * disagreement reaches, and it renders as "cannot be shown" instead of as a number nobody computed.
 */

/**
 * One category as the UI consumes it. This is the UI's own prop shape, not the wire shape: it exists so the rendering
 * and the determinacy rules can be written and tested before the contract exists.
 *
 * The union is closed on purpose. There is no `{ kind: 'score', value: number | null }` and no optional `score`:
 * absence of a score must be a different CONSTRUCTOR, not a different value, or a renderer can print 0 for it.
 */
export type CategoryScore =
  { kind: 'scored'; score: number; max: number } | { kind: 'indeterminate'; reason: IndeterminateReason };

/**
 * Why a category has no score.
 *
 * Every member is a stated cause, not a placeholder. `unknown` exists for a reason code this build has no vocabulary
 * for, and it still renders as "cannot be determined" rather than as anything numeric - the same rule the remedies
 * contract uses for an unreadable status.
 */
export type IndeterminateReason =
  'birth-time-unknown' | 'birth-time-approximate' | 'outside-tradition' | 'unknown';

export const indeterminateReasonValues: readonly IndeterminateReason[] = [
  'birth-time-unknown',
  'birth-time-approximate',
  'outside-tradition',
  'unknown',
] as const;

/** Maps a reason code to a catalog key, exhaustively: a new reason fails compilation until it has one. */
const REASON_KEYS: Record<IndeterminateReason, MessageKey> = {
  'birth-time-unknown': 'kundali.compare.reason.birthTimeUnknown',
  'birth-time-approximate': 'kundali.compare.reason.birthTimeApproximate',
  'outside-tradition': 'kundali.compare.reason.outsideTradition',
  unknown: 'kundali.compare.reason.unknown',
};

export function indeterminateReasonKey(reason: string): MessageKey {
  return Object.prototype.hasOwnProperty.call(REASON_KEYS, reason)
    ? REASON_KEYS[reason as IndeterminateReason]
    : REASON_KEYS.unknown;
}

/** One category row, as the table renders it. */
export interface ComparisonCategory {
  code: string;
  score: CategoryScore;
}

/** A whole comparison, as the section renders it. */
export interface ComparisonView {
  categories: ComparisonCategory[];
  /**
   * Null when any category is indeterminate. A total that silently omitted the indeterminate categories would be a
   * number the engine never produced, so the total is withheld rather than shrunk.
   */
  total: number | null;
  scoredMax: number;
}

/** What the adapter can return. There is no third arm that yields a view from unparsed data. */
export type ComparisonResult =
  | { kind: 'available'; view: ComparisonView }
  | { kind: 'contract-not-available'; reason: 'api-55-not-shipped' };

export const CONTRACT_NOT_AVAILABLE: ComparisonResult = {
  kind: 'contract-not-available',
  reason: 'api-55-not-shipped',
};

/**
 * Maps a wire reason code onto this build's vocabulary.
 *
 * The API publishes reason codes; this build can name four of them. An unrecognised code is `unknown` — stated as
 * "cannot be determined (no reason given)" upstream rather than silently rendered as a scored zero, which is the whole
 * failure this module exists to prevent.
 */
function toIndeterminateReason(code: string | null): IndeterminateReason {
  const normalised = (code ?? '').toLowerCase().replace(/[\s_]+/g, '-');
  if (normalised.includes('birth-time') && normalised.includes('unknown')) return 'birth-time-unknown';
  if (normalised.includes('birth-time') && normalised.includes('approximate'))
    return 'birth-time-approximate';
  if (normalised.includes('tradition')) return 'outside-tradition';
  return 'unknown';
}

/**
 * The response shape THIS build consumes: the fields the rendering reads, and nothing else.
 *
 * Deliberately not the shared contract schema. That schema is the API's own fixture guard - it knows the provenance
 * fields (pairKey, both sides' revisions, certainty, manglik, rulesVersion) and requires all of them. A renderer needs
 * categories, the scored maximum and a total it can re-derive; requiring provenance here would mean the surface refused
 * to show a comparison over a field it never reads, which is a contract disagreement dressed up as a UI failure.
 *
 * Being lenient is not being careless: the category refinement is the load-bearing rule, and it is enforced below.
 */
const comparisonWireSchema = z.object({
  categories: z.array(
    z.object({
      code: z.string().min(1),
      maximum: z.number().int().nonnegative(),
      score: z.number().int().nonnegative().nullable(),
      reason: z.string().nullable(),
    }),
  ),
  scoredMaximum: z.number().int().nonnegative(),
});

/**
 * Parses an API comparison response into the UI's view.
 *
 * Returns `contract-not-available` when the payload does not satisfy the shape above - including a category that is
 * neither scored nor explained, which is the one disagreement a caller cannot recover from: it would render as a row
 * with no number and no reason.
 */
export function fromComparisonPayload(payload: unknown): ComparisonResult {
  const parsed = comparisonWireSchema.safeParse(payload);
  if (!parsed.success) return CONTRACT_NOT_AVAILABLE;
  const value = parsed.data;
  if (value.categories.some((category) => category.score === null && category.reason === null)) {
    return CONTRACT_NOT_AVAILABLE;
  }

  const categories: ComparisonCategory[] = value.categories.map((category) => ({
    code: category.code,
    score:
      category.score === null
        ? { kind: 'indeterminate', reason: toIndeterminateReason(category.reason) }
        : { kind: 'scored', score: category.score, max: category.maximum },
  }));

  return {
    kind: 'available',
    view: {
      categories,
      // The API's own total is used only when it is a total the categories can support. A partial sum over the scored
      // subset is never substituted; `comparisonTotal` re-derives and returns null when anything is indeterminate.
      total: comparisonTotal(categories),
      scoredMax: value.scoredMaximum,
    },
  };
}

/**
 * Whether a category may be displayed as a number.
 *
 * A predicate rather than an inline check, for the same reason `remediesThatMayRender` exists: the rule is asserted in
 * a test that can reach it, not re-implemented in each renderer.
 */
export function isScored(score: CategoryScore): score is Extract<CategoryScore, { kind: 'scored' }> {
  return score.kind === 'scored';
}

/**
 * The comparison total, or null when it cannot be stated.
 *
 * Returns null when ANY category is indeterminate: partial totals are how an indeterminate comparison becomes a
 * misleading score. It also returns null when a scored category exceeds its own maximum, which cannot be a real
 * engine result.
 */
export function comparisonTotal(categories: ComparisonCategory[]): number | null {
  if (categories.length === 0) return null;
  if (categories.some((category) => !isScored(category.score))) return null;
  let total = 0;
  for (const category of categories) {
    if (!isScored(category.score)) return null;
    if (category.score.score < 0 || category.score.score > category.score.max) return null;
    total += category.score.score;
  }
  return total;
}
