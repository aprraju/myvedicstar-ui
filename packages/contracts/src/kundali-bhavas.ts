import { z } from 'zod';

import { assessmentAvailabilitySchema, assessmentReasonSchema } from './kundali-yogas';

/**
 * Bhava (Chalit) contract.
 *
 * `GET /api/v1/kundali/{profileId}/sections/bhavas` →
 *   { availability, reason?, houseSystem, rulesVersion?, bhavas?[12], aspects? }
 *
 * Load-bearing rules:
 *  - The house frame is named by the server (`houseSystem`), never assumed by the client. Today it is
 *    `equal-from-lagna`: the Lagna degree is the 1st bhava madhya, each bhava spans 30 degrees and its start (sandhi)
 *    lies 15 degrees before its madhya - the same frame Bhava Bala uses.
 *  - Longitudes are sidereal degrees in [0, 360). Signs are the sign names the charts contract uses.
 *  - `planets` lists the grahas whose longitude lies in [start, end) of that bhava: this is the Chalit placement, which
 *    can differ from the sign (Rasi) placement near a sandhi.
 *  - Aspects on bhava madhya are degree-based drishti values (virupas, 0..60) of the seven classical grahas. Rahu and
 *    Ketu have no drishti rule in the cited rule set, so they are listed in `unsupported` rather than given a zero.
 *  - Aspect validation is SCOPED. The bhavas are the section; the aspect table is a part of it. A bad aspect row (the
 *    production 69.23-virupa Saturn row, api drishti-bphs-26-sphuta-1) used to fail the whole section and blank the
 *    Chalit table. Now each row is still validated strictly against `bhavaAspectRowSchema`; a row that fails is left
 *    out and its graha named in `rejected`, and an aspects block whose envelope fails is replaced by
 *    `aspectsRejected: true`. Nothing is clamped or repaired. The server's conformance test holds it to the strict
 *    `bhavaAspectsSchema`, so the server cannot rely on this leniency.
 */

export const bhavaHouseSystemValues = ['equal-from-lagna'] as const;
export const bhavaHouseSystemSchema = z.enum(bhavaHouseSystemValues);
export type BhavaHouseSystem = z.infer<typeof bhavaHouseSystemSchema>;

const longitude = z.number().min(0).lt(360);

export const bhavaRowSchema = z.object({
  number: z.number().int().min(1).max(12),
  startLongitude: longitude,
  startSign: z.string().min(1),
  midLongitude: longitude,
  midSign: z.string().min(1),
  endLongitude: longitude,
  endSign: z.string().min(1),
  /** Grahas in this bhava by longitude (Chalit placement). */
  planets: z.array(z.string().min(1)),
});
export type BhavaRow = z.infer<typeof bhavaRowSchema>;

export const bhavaAspectNatureValues = ['benefic', 'malefic'] as const;

export const bhavaAspectRowSchema = z.object({
  planet: z.string().min(1),
  /** The graha's nature in this chart, as the rule set decides it (the Moon by paksha, Mercury by association). */
  nature: z.enum(bhavaAspectNatureValues),
  /** Drishti in virupas on bhava madhya 1..12, index 0 = the 1st bhava. */
  virupas: z.array(z.number().min(0).max(60)).length(12),
});
export type BhavaAspectRow = z.infer<typeof bhavaAspectRowSchema>;

export const bhavaAspectsSchema = z.object({
  rulesVersion: z.string().min(1),
  rows: z.array(bhavaAspectRowSchema),
  /** Grahas the rule set gives no drishti value for, or that the engine withheld, each with its reason. */
  unsupported: z.array(z.object({ planet: z.string().min(1), reason: assessmentReasonSchema })),
});

/** The parsed aspect block: valid rows only, and the grahas whose rows failed validation. */
export type BhavaAspects = z.infer<typeof bhavaAspectsSchema> & {
  /** Grahas whose aspect row failed validation and is not shown. */
  rejected: string[];
};

const bhavaAspectsEnvelopeSchema = bhavaAspectsSchema.extend({ rows: z.array(z.unknown()) });

/** Validates the aspect block row by row; see the scoping note above. */
function scopeAspects(raw: unknown): { aspects?: BhavaAspects; aspectsRejected?: true } {
  if (raw === undefined) return {};
  const envelope = bhavaAspectsEnvelopeSchema.safeParse(raw);
  if (!envelope.success) return { aspectsRejected: true };
  const rows: BhavaAspectRow[] = [];
  const rejected: string[] = [];
  for (const candidate of envelope.data.rows) {
    const row = bhavaAspectRowSchema.safeParse(candidate);
    if (row.success) {
      rows.push(row.data);
    } else {
      const planet = (candidate as { planet?: unknown } | null)?.planet;
      rejected.push(typeof planet === 'string' && planet.length > 0 ? planet : '?');
    }
  }
  return { aspects: { ...envelope.data, rows, rejected } };
}

export const kundaliBhavasSchema = z
  .object({
    availability: assessmentAvailabilitySchema,
    reason: assessmentReasonSchema.optional(),
    houseSystem: bhavaHouseSystemSchema,
    rulesVersion: z.string().min(1).optional(),
    bhavas: z.array(bhavaRowSchema).length(12).optional(),
    /** Validated by `scopeAspects` after the section itself, so a bad row cannot fail the bhavas. */
    aspects: z.unknown().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.availability !== 'computed') {
      if (!value.reason) {
        ctx.addIssue({ code: 'custom', message: 'a bhava section that is not computed requires a reason' });
      }
      return;
    }
    if (value.reason !== undefined) {
      ctx.addIssue({ code: 'custom', message: 'a computed section must not carry an unavailability reason' });
    }
    if (!value.bhavas || !value.rulesVersion) {
      ctx.addIssue({
        code: 'custom',
        message: 'a computed bhava section needs rulesVersion and twelve bhavas',
      });
      return;
    }
    value.bhavas.forEach((bhava, index) => {
      if (bhava.number !== index + 1) {
        ctx.addIssue({
          code: 'custom',
          message: `bhava at position ${index + 1} is numbered ${bhava.number}`,
        });
      }
    });
    const placed = value.bhavas.flatMap((bhava) => bhava.planets);
    if (new Set(placed).size !== placed.length) {
      ctx.addIssue({ code: 'custom', message: 'a graha is placed in more than one bhava' });
    }
  })
  .transform(({ aspects, ...section }) => ({ ...section, ...scopeAspects(aspects) }));
export type KundaliBhavas = z.output<typeof kundaliBhavasSchema>;
