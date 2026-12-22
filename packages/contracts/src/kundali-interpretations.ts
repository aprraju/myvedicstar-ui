import { z } from 'zod';

/**
 * KUN-14 interpretations (api#54), bound to `KundaliInterpretationsResponse` in the Star API
 * (`GET /kundali/{profileId}/sections/interpretations?domain=`).
 *
 * The section always enumerates every domain. The REQUESTED domain gets a narration attempt; every other domain comes
 * back `not-evaluated` with `not-requested`. A domain is therefore read with one request per domain.
 *
 * Statuses are closed (`KundaliInterpretationStatuses`): `ready` carries text and factors; `withheld` means the product
 * declined (guardrail, generation failure); `not-evaluated` means no attempt was made (AI disabled, inputs missing, not
 * requested). Reasons are an open wire string rendered through a catalogue with an explicit unrecognised case, the same
 * ruling the report failures follow.
 */
export const interpretationDomainValues = [
  'career',
  'marriage',
  'wellbeing',
  'finance',
  'education',
] as const;
export const interpretationDomainSchema = z.enum(interpretationDomainValues);
export type InterpretationDomain = z.infer<typeof interpretationDomainSchema>;

export const interpretationStatusValues = ['ready', 'withheld', 'not-evaluated'] as const;
export const interpretationStatusSchema = z.enum(interpretationStatusValues);
export type InterpretationStatus = z.infer<typeof interpretationStatusSchema>;

/** `KundaliInterpretationReasons` as the server publishes it. */
export const interpretationReasonValues = [
  'generation-failed',
  'ai-disabled',
  'content-rejected',
  'no-attributable-factors',
  'input-missing',
  'capability-gap',
  'not-requested',
] as const;
export type InterpretationReason = (typeof interpretationReasonValues)[number];

export function isRecognisedInterpretationReason(reason: string): reason is InterpretationReason {
  return (interpretationReasonValues as readonly string[]).includes(reason);
}

export const interpretationFactorSchema = z
  .object({
    id: z.string().min(1),
    description: z.string(),
  })
  .strict();

export const interpretationEntrySchema = z
  .object({
    domain: z.string().min(1),
    status: interpretationStatusSchema,
    text: z.string().nullable(),
    factors: z.array(interpretationFactorSchema),
    reason: z.string().nullable(),
    unknownFactorReferences: z.array(z.string()),
  })
  .strict();
export type InterpretationEntry = z.infer<typeof interpretationEntrySchema>;

export const kundaliInterpretationsSchema = z
  .object({
    sourceRevision: z.number().int().nonnegative(),
    promptVersion: z.string(),
    modelProvenance: z.string(),
    locale: z.string(),
    interpretationLabel: z.string(),
    sections: z.array(interpretationEntrySchema),
    unsupported: z.array(z.object({ path: z.string(), reason: z.string() }).strict()),
  })
  .strict();
export type KundaliInterpretations = z.infer<typeof kundaliInterpretationsSchema>;
