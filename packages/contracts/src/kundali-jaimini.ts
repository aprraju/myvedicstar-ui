import { z } from 'zod';

import { chartHouseSchema } from './kundali-charts';
import { kpPlanetSchema } from './kundali-kp';
import { assessmentAvailabilitySchema, assessmentReasonSchema } from './kundali-yogas';

/**
 * Jaimini and upagraha contracts.
 *
 *   `GET /api/v1/kundali/{profileId}/sections/jaimini`
 *   `GET /api/v1/kundali/{profileId}/sections/upagrahas`
 *
 * Charts use the charts section's house shape (twelve signs from Aries with their placements), so they are drawn by
 * the same renderer; `ascendantSign` names the sign treated as the first house (the Karakamsa for the Karakamsa and
 * Swamsa charts, the natal Lagna for the Arudha and upagraha charts).
 */

export const signChartSchema = z.object({
  houses: z.array(chartHouseSchema).length(12),
  ascendantSign: z.string().min(1).optional(),
});
export type SignChart = z.infer<typeof signChartSchema>;

export const charaKarakaValues = [
  'atmakaraka',
  'amatyakaraka',
  'bhratrikaraka',
  'matrikaraka',
  'putrakaraka',
  'gnatikaraka',
  'darakaraka',
] as const;
export type CharaKarakaName = (typeof charaKarakaValues)[number];

export const arudhaPadaSchema = z.object({
  /** `A1`..`A12`; A12 is the Upapada (UL). */
  pada: z.string().regex(/^A([1-9]|1[0-2])$/),
  house: z.number().int().min(1).max(12),
  sign: z.string().min(1),
  /** The lord counted to (for Scorpio and Aquarius, the stronger co-lord). */
  lord: kpPlanetSchema,
  /** True when the pada fell in the house itself or the 7th from it and was moved (BPHS 29). */
  exception: z.boolean(),
});
export type ArudhaPada = z.infer<typeof arudhaPadaSchema>;

export const kundaliJaiminiSchema = z
  .object({
    availability: assessmentAvailabilitySchema,
    reason: assessmentReasonSchema.optional(),
    /** The Chara karaka scheme the Atmakaraka was taken from: `bphs-7` or `bphs-8`, the same codes as the Karakas
     * section, so the two always agree. (Older payloads sent `seven-karaka`.) */
    karakaScheme: z.string().min(1),
    padaRules: z.string().min(1),
    karakas: z
      .array(
        z.object({
          karaka: z.enum(charaKarakaValues),
          planet: kpPlanetSchema,
          degreesInSign: z.number().min(0).lt(30),
        }),
      )
      .optional(),
    /** The Atmakaraka the Karakamsa is taken from. `degreesInSign` is the ranking degree (for Rahu in the eight-karaka
     * scheme, 30 minus his degrees). */
    atmakaraka: z.object({ planet: kpPlanetSchema, degreesInSign: z.number().min(0).max(30) }).optional(),
    karakamsaSign: z.string().min(1).optional(),
    karakamsaChart: signChartSchema.optional(),
    swamsaChart: signChartSchema.optional(),
    arudhaPadas: z.array(arudhaPadaSchema).optional(),
    arudhaChart: signChartSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.availability !== 'computed') {
      if (!value.reason)
        ctx.addIssue({ code: 'custom', message: 'an unavailable Jaimini section needs a reason' });
      return;
    }
    if (!value.atmakaraka && value.karakas?.length !== charaKarakaValues.length) {
      ctx.addIssue({ code: 'custom', message: 'a computed Jaimini section names its Atmakaraka' });
    }
    if (value.arudhaPadas?.length !== 12) {
      ctx.addIssue({ code: 'custom', message: 'a computed Jaimini section has twelve padas' });
    }
    if (!value.karakamsaSign || !value.karakamsaChart || !value.swamsaChart || !value.arudhaChart) {
      ctx.addIssue({
        code: 'custom',
        message: 'a computed Jaimini section carries the Karakamsa and every chart',
      });
    }
  });
export type KundaliJaimini = z.infer<typeof kundaliJaiminiSchema>;

export const upagrahaValues = [
  'dhuma',
  'vyatipata',
  'parivesha',
  'indrachapa',
  'upaketu',
  'gulika',
  'mandi',
] as const;
export type UpagrahaName = (typeof upagrahaValues)[number];

export const upagrahaSchema = z.object({
  name: z.enum(upagrahaValues),
  /** `sun`: derived from the Sun (BPHS 3.61-65); `time`: from the birth day's frame (Gulika, Mandi). */
  basis: z.enum(['sun', 'time']),
  longitude: z.number().min(0).lt(360),
  sign: z.string().min(1),
  degree: z.number().min(0).lt(30),
  nakshatra: z.string().min(1),
  pada: z.number().int().min(1).max(4),
});
export type Upagraha = z.infer<typeof upagrahaSchema>;

export const kundaliUpagrahasSchema = z
  .object({
    availability: assessmentAvailabilitySchema,
    reason: assessmentReasonSchema.optional(),
    rules: z.string().min(1),
    upagrahas: z.array(upagrahaSchema).optional(),
    /** Why Gulika and Mandi are absent, when they are (e.g. `unvalidated-reference`, `no-sunrise-or-sunset`). */
    timeBasedReason: z.string().min(1).optional(),
    chart: signChartSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.availability !== 'computed') {
      if (!value.reason)
        ctx.addIssue({ code: 'custom', message: 'an unavailable upagraha section needs a reason' });
      return;
    }
    const count = value.upagrahas?.length ?? 0;
    if (count !== 7 && !(count === 5 && value.timeBasedReason)) {
      ctx.addIssue({
        code: 'custom',
        message:
          'all seven upagrahas, or the five Sun-based ones with the reason Gulika and Mandi are absent',
      });
    }
    if (!value.chart)
      ctx.addIssue({ code: 'custom', message: 'a computed upagraha section carries its chart' });
  });
export type KundaliUpagrahas = z.infer<typeof kundaliUpagrahasSchema>;
