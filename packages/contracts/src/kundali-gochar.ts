import { z } from 'zod';

/**
 * Gochar (transits of the nine grahas) read against the natal chart.
 *
 * `GET /api/v1/kundali/{profileId}/sections/gochar?at=` (server now when `at` is omitted; the instant used is echoed).
 * Values unknown for a chart are omitted, never null or zero, and `unsupported` names why: houses from the Lagna are
 * absent when the natal ascendant is withheld, and bindus when the natal Ashtakavarga cannot be built.
 */
export const kundaliGocharGrahaSchema = z.object({
  graha: z.string().min(1),
  sign: z.string().min(1),
  /** Sidereal longitude, 0-360. */
  longitude: z.number().min(0).lt(360),
  nakshatra: z.string().min(1),
  pada: z.number().int().min(1).max(4),
  isRetrograde: z.boolean(),
  /** Whole-sign house counted from the natal Lagna. */
  houseFromLagna: z.number().int().min(1).max(12).optional(),
  /** Whole-sign house counted from the natal Moon (the classical gochar frame). */
  houseFromMoon: z.number().int().min(1).max(12),
  /** Natal Sarvashtakavarga bindus of the transited sign. */
  savBindus: z.number().int().min(0).max(56).optional(),
  /** The graha's own natal Bhinnashtakavarga bindus in that sign; absent for Rahu and Ketu. */
  bavBindus: z.number().int().min(0).max(8).optional(),
});
export type KundaliGocharGraha = z.infer<typeof kundaliGocharGrahaSchema>;

export const kundaliTaraBalaSchema = z.object({
  janmaNakshatra: z.string().min(1),
  transitNakshatra: z.string().min(1),
  /** 1-9: Janma ... Parama Mitra. */
  position: z.number().int().min(1).max(9),
  name: z.string().min(1),
  quality: z.enum(['favourable', 'mixed', 'unfavourable']),
});
export type KundaliTaraBala = z.infer<typeof kundaliTaraBalaSchema>;

export const kundaliChandraBalaSchema = z.object({
  houseFromMoon: z.number().int().min(1).max(12),
  favourable: z.boolean(),
});
export type KundaliChandraBala = z.infer<typeof kundaliChandraBalaSchema>;

export const kundaliGocharSchema = z.object({
  at: z.string().datetime({ offset: true }),
  displayTimezone: z.string().min(1),
  rulesVersion: z.string(),
  natalLagnaSign: z.string().min(1).optional(),
  natalMoonSign: z.string().min(1).optional(),
  grahas: z.array(kundaliGocharGrahaSchema),
  tara: kundaliTaraBalaSchema.optional(),
  chandraBala: kundaliChandraBalaSchema.optional(),
  unsupported: z.array(z.object({ path: z.string().min(1), reason: z.string().min(1) })),
});
export type KundaliGochar = z.infer<typeof kundaliGocharSchema>;
