import { z } from 'zod';

import { assessmentAvailabilitySchema, assessmentReasonSchema } from './kundali-yogas';

/**
 * KP (Krishnamurti Paddhati) contracts.
 *
 *   `GET /api/v1/kundali/{profileId}/sections/kp` → the natal KP chart
 *   `GET /api/v1/kundali/kp/ruling-planets?latitude&longitude&tz[&at]` → ruling planets for a moment and place
 *
 * Conventions are stated by the server and shown verbatim: Krishnamurti ayanamsa, Placidus cusps, the engine's node
 * convention. Planet and lord ids are lower case. A computed chart carries all nine planets and all twelve cusps; an
 * unsupported one carries only the conventions and a reason, never empty tables.
 */

export const kpPlanetValues = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
] as const;
export const kpPlanetSchema = z.enum(kpPlanetValues);
export type KpPlanet = z.infer<typeof kpPlanetSchema>;

/** A planet or a cusp with its KP lords. `longitude` is sidereal (KP ayanamsa), 0..360. */
export const kpPointSchema = z.object({
  planet: kpPlanetSchema.optional(),
  longitude: z.number().min(0).lt(360),
  sign: z.string().min(1),
  nakshatra: z.string().min(1),
  pada: z.number().int().min(1).max(4),
  retrograde: z.boolean().optional(),
  /** The cusp number, or the Placidus bhava a planet occupies. */
  house: z.number().int().min(1).max(12).optional(),
  signLord: kpPlanetSchema,
  starLord: kpPlanetSchema,
  subLord: kpPlanetSchema,
  subSubLord: kpPlanetSchema,
});
export type KpPoint = z.infer<typeof kpPointSchema>;

/** Four levels, strongest first: planets in the occupants' star, occupants, planets in the owner's star, owner. */
export const kpHouseSignificatorsSchema = z.object({
  house: z.number().int().min(1).max(12),
  levels: z.array(z.array(kpPlanetSchema)).length(4),
});
export type KpHouseSignificators = z.infer<typeof kpHouseSignificatorsSchema>;

/** Four levels of houses: star lord's bhava, own bhava, houses the star lord owns, houses owned. */
export const kpPlanetSignificatorsSchema = z.object({
  planet: kpPlanetSchema,
  starLord: kpPlanetSchema,
  levels: z.array(z.array(z.number().int().min(1).max(12))).length(4),
});
export type KpPlanetSignificators = z.infer<typeof kpPlanetSignificatorsSchema>;

export const kundaliKpSchema = z
  .object({
    availability: assessmentAvailabilitySchema,
    reason: assessmentReasonSchema.optional(),
    ayanamsa: z.string().min(1),
    ayanamsaDegrees: z.number().optional(),
    houseSystem: z.string().min(1),
    nodeConvention: z.string().min(1),
    planets: z.array(kpPointSchema).optional(),
    cusps: z.array(kpPointSchema).optional(),
    houseSignificators: z.array(kpHouseSignificatorsSchema).optional(),
    planetSignificators: z.array(kpPlanetSignificatorsSchema).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.availability !== 'computed') {
      if (!value.reason)
        ctx.addIssue({ code: 'custom', message: 'an unavailable KP section requires a reason' });
      return;
    }
    if (value.reason !== undefined) {
      ctx.addIssue({ code: 'custom', message: 'a computed KP section must not carry a reason' });
    }
    if (value.cusps?.length !== 12) {
      ctx.addIssue({ code: 'custom', message: 'a computed KP section has exactly twelve cusps' });
    }
    if (value.planets?.length !== kpPlanetValues.length || value.planets.some((p) => !p.planet || !p.house)) {
      ctx.addIssue({ code: 'custom', message: 'a computed KP section places all nine planets in a house' });
    }
    if (
      value.houseSignificators?.length !== 12 ||
      value.planetSignificators?.length !== kpPlanetValues.length
    ) {
      ctx.addIssue({ code: 'custom', message: 'a computed KP section carries every significator row' });
    }
    if (value.ayanamsaDegrees === undefined) {
      ctx.addIssue({ code: 'custom', message: 'a computed KP section states its ayanamsa value' });
    }
  });
export type KundaliKp = z.infer<typeof kundaliKpSchema>;

/** Ruling planets at a moment and place. The ascendant part is absent (and named in `unsupported`) where the server
 * does not publish an ascendant for that latitude; the day lord where the Sun does not rise. */
export const kundaliKpRulingPlanetsSchema = z.object({
  at: z.string().min(1),
  timezoneId: z.string().min(1),
  ascendant: kpPointSchema.optional(),
  moon: kpPointSchema,
  dayLord: kpPlanetSchema.optional(),
  /** Once each, in order: ascendant sign/star/sub lords, Moon sign/star/sub lords, day lord. */
  rulingPlanets: z.array(kpPlanetSchema).min(1),
  unsupported: z.array(z.object({ path: z.string().min(1), reason: z.string().min(1) })),
});
export type KundaliKpRulingPlanets = z.infer<typeof kundaliKpRulingPlanetsSchema>;
