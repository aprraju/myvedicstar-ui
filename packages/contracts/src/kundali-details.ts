import { z } from 'zod';

/**
 * Kundali chart-details sections: basic details, Avakhada, planetary friendship, Jaimini karakas and avasthas.
 *
 * Mirrors the Star API (`KundaliDetailsController`, `MyVedicStar.API.Contracts.KundaliDetailsContracts`):
 *   GET /api/v1/kundali/{profileId}/sections/basic-details
 *   GET /api/v1/kundali/{profileId}/sections/avakhada
 *   GET /api/v1/kundali/{profileId}/sections/friendship
 *   GET /api/v1/kundali/{profileId}/sections/karakas?scheme=bphs-7|bphs-8
 *   GET /api/v1/kundali/{profileId}/sections/avasthas
 *
 * Rules every schema here keeps: a value the server could not produce is `null` AND named in `unsupported` with a
 * reason, so an absent cell is never read as an empty answer. Vocabularies (tithi names, yoni, roles...) arrive as
 * strings, because the rule set is versioned server data (`rulesVersion`); the UI labels known values and shows
 * unknown ones verbatim rather than failing the whole section.
 */

const unsupportedSchema = z.object({ path: z.string().min(1), reason: z.string().min(1) });
export type KundaliDetailsUnsupported = z.infer<typeof unsupportedSchema>;

const isoInstant = z.string().min(1);

// ---- Basic details -----------------------------------------------------------------------------------------------

export const kundaliBirthDataSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().nullable(),
  birthTimeMode: z.string().min(1),
  civilWeekday: z.string().min(1),
  place: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezoneId: z.string().min(1),
  utc: isoInstant.nullable(),
  zoneOffsetMinutes: z.number().int().nullable(),
  localMeanTimeCorrectionMinutes: z.number().nullable(),
  localMeanTime: z.string().nullable(),
});

export const kundaliBirthPanchangSchema = z.object({
  tithiNumber: z.number().int().min(1).max(30),
  tithi: z.string().min(1),
  paksha: z.enum(['Shukla', 'Krishna']),
  tithiElapsed: z.number().min(0).max(1),
  yogaNumber: z.number().int().min(1).max(27),
  yoga: z.string().min(1),
  karanaNumber: z.number().int().min(1).max(60),
  karana: z.string().min(1),
  vara: z.string().nullable(),
  sunrise: isoInstant.nullable(),
  sunset: isoInstant.nullable(),
  dayDurationMinutes: z.number().positive().nullable(),
  ishtkaalGhati: z.number().int().min(0).max(60).nullable(),
  ishtkaalPala: z.number().int().min(0).max(59).nullable(),
  sunriseConvention: z.string().min(1),
});

export const kundaliAstronomicalDataSchema = z.object({
  ayanamsa: z.string().min(1),
  ayanamsaDegrees: z.number(),
  julianDayUt: z.number(),
  trueObliquityDegrees: z.number(),
  localSiderealTimeDegrees: z.number().min(0).max(360),
});

export const kundaliBasicDetailsSchema = z
  .object({
    rulesVersion: z.string().min(1),
    birth: kundaliBirthDataSchema,
    panchang: kundaliBirthPanchangSchema.nullable(),
    astronomy: kundaliAstronomicalDataSchema.nullable(),
    unsupported: z.array(unsupportedSchema),
  })
  .refine((value) => value.panchang !== null || value.unsupported.some((u) => u.path === 'Panchang'), {
    message: 'a withheld Panchang must be named in unsupported',
  });
export type KundaliBasicDetails = z.infer<typeof kundaliBasicDetailsSchema>;
export type KundaliBirthPanchang = z.infer<typeof kundaliBirthPanchangSchema>;

// ---- Avakhada ----------------------------------------------------------------------------------------------------

/**
 * A classified Avakhada value and the convention it was read by (a code such as `moon-house-from-lagna`), because the
 * printed tables for Paya, Yunja, the name syllable, favourable points and Ghatak differ between almanacs: the
 * convention says which table answered. Sources per convention are in the Star repo's docs/kundali/avakhada-tables.md.
 */
export const kundaliAvakhadaClassSchema = z.object({
  value: z.string().min(1),
  convention: z.string().min(1),
});
export type KundaliAvakhadaClass = z.infer<typeof kundaliAvakhadaClassSchema>;

/** The name syllable (Namakshar) of the Moon's nakshatra pada, transliterated and in Devanagari. */
export const kundaliNamaksharSchema = z.object({
  syllable: z.string().min(1),
  devanagari: z.string().min(1),
  convention: z.string().min(1),
});
export type KundaliNamakshar = z.infer<typeof kundaliNamaksharSchema>;

/** Favourable points read from one planet (`lord`, e.g. the Moon-sign lord): weekday, number, colour, gem, direction
 * and deity of that planet. */
export const kundaliFavourablePointsSchema = z.object({
  lord: z.string().min(1),
  weekday: z.string().min(1),
  number: z.number().int().min(1).max(9),
  colour: z.string().min(1),
  gem: z.string().min(1),
  direction: z.string().min(1),
  deity: z.string().min(1),
  convention: z.string().min(1),
});
export type KundaliFavourablePoints = z.infer<typeof kundaliFavourablePointsSchema>;

/** The Ghatak (Ghata) chakra row for the Moon sign: the month, tithis, weekday, nakshatra, yoga, karana, prahara and
 * signs held malefic for the native. `tithis` are the tithi numbers of `tithiGroup` within a paksha (1-15). */
export const kundaliGhatakSchema = z.object({
  month: z.string().min(1),
  tithiGroup: z.string().min(1),
  tithis: z.array(z.number().int().min(1).max(15)).length(3),
  weekday: z.string().min(1),
  nakshatra: z.string().min(1),
  yoga: z.string().min(1),
  karana: z.string().min(1),
  prahar: z.number().int().min(1).max(8),
  moonSignMale: z.string().min(1),
  moonSignFemale: z.string().min(1),
  lagnaSameSex: z.string().min(1),
  lagnaOppositeSex: z.string().min(1),
  convention: z.string().min(1),
});
export type KundaliGhatak = z.infer<typeof kundaliGhatakSchema>;

export const kundaliAvakhadaTableSchema = z.object({
  varna: z.string().min(1),
  vashya: z.string().min(1),
  yoni: z.string().min(1),
  gana: z.string().min(1),
  nadi: z.string().min(1),
  tatva: z.string().min(1),
  moonSign: z.string().min(1),
  moonSignLord: z.string().min(1),
  nakshatra: z.string().min(1),
  nakshatraPada: z.number().int().min(1).max(4),
  nakshatraLord: z.string().min(1),
  lagna: z.string().nullable(),
  lagnaLord: z.string().nullable(),
  sunSignSidereal: z.string().min(1),
  sunSignTropical: z.string().min(1),
  // Optional while the Star API rolls out rule set avakhada-bphs-3; required once it is live everywhere.
  /** Paya by the Moon's house from the Lagna; null (and named `Paya` in unsupported) when the Lagna is withheld. */
  paya: kundaliAvakhadaClassSchema.nullable().optional(),
  /** Paya by the Moon's nakshatra. */
  payaByNakshatra: kundaliAvakhadaClassSchema.optional(),
  yunja: kundaliAvakhadaClassSchema.optional(),
  namakshar: kundaliNamaksharSchema.optional(),
  favourablePoints: kundaliFavourablePointsSchema.optional(),
  ghatak: kundaliGhatakSchema.optional(),
});

export const kundaliAvakhadaSchema = z
  .object({
    rulesVersion: z.string().min(1),
    avakhada: kundaliAvakhadaTableSchema.nullable(),
    unsupported: z.array(unsupportedSchema),
  })
  .refine((value) => value.avakhada !== null || value.unsupported.some((u) => u.path === 'Avakhada'), {
    message: 'a withheld Avakhada table must be named in unsupported',
  })
  .refine((value) => value.avakhada?.paya !== null || value.unsupported.some((u) => u.path === 'Paya'), {
    message: 'a withheld Paya must be named in unsupported',
  });
export type KundaliAvakhada = z.infer<typeof kundaliAvakhadaSchema>;
export type KundaliAvakhadaTable = z.infer<typeof kundaliAvakhadaTableSchema>;

// ---- Friendship --------------------------------------------------------------------------------------------------

export const naturalRelationValues = ['friend', 'neutral', 'enemy'] as const;
export const temporalRelationValues = ['friend', 'enemy'] as const;
export const compoundRelationValues = ['great-friend', 'friend', 'neutral', 'enemy', 'great-enemy'] as const;

export const kundaliGrahaRelationSchema = z
  .object({
    graha: z.string().min(1),
    towards: z.string().min(1),
    natural: z.enum(naturalRelationValues),
    temporal: z.enum(temporalRelationValues).nullable(),
    compound: z.enum(compoundRelationValues).nullable(),
  })
  .refine((value) => (value.temporal === null) === (value.compound === null), {
    message: 'compound exists exactly when temporal does',
  });
export type KundaliGrahaRelation = z.infer<typeof kundaliGrahaRelationSchema>;

export const kundaliFriendshipSchema = z.object({
  rulesVersion: z.string().min(1),
  grahas: z.array(z.string().min(1)).min(1),
  relations: z.array(kundaliGrahaRelationSchema),
  unsupported: z.array(unsupportedSchema),
});
export type KundaliFriendship = z.infer<typeof kundaliFriendshipSchema>;

// ---- Karakas -----------------------------------------------------------------------------------------------------

export const karakaSchemeValues = ['bphs-7', 'bphs-8'] as const;
export type KarakaScheme = (typeof karakaSchemeValues)[number];

export const kundaliKarakasSchema = z
  .object({
    rulesVersion: z.string().min(1),
    scheme: z.string().min(1),
    schemes: z.array(z.string().min(1)).min(1),
    chara: z.array(
      z.object({
        role: z.string().min(1),
        graha: z.string().min(1),
        degreesInSign: z.number().min(0).max(30),
        tiedWithPrevious: z.boolean(),
      }),
    ),
    sthira: z.array(
      z.object({ graha: z.string().min(1), signifies: z.string().min(1), note: z.string().nullable() }),
    ),
    unsupported: z.array(unsupportedSchema),
  })
  .refine((value) => value.chara.length > 0 || value.unsupported.some((u) => u.path === 'Chara'), {
    message: 'withheld chara karakas must be named in unsupported',
  });
export type KundaliKarakas = z.infer<typeof kundaliKarakasSchema>;

// ---- Avasthas ----------------------------------------------------------------------------------------------------

export const kundaliAvasthasSchema = z.object({
  rulesVersion: z.string().min(1),
  grahas: z.array(
    z.object({
      graha: z.string().min(1),
      baladi: z.string().min(1),
      jagradadi: z.string().min(1),
      deeptadi: z.string().min(1),
      deeptadiOverlays: z.array(z.string().min(1)),
    }),
  ),
  unsupported: z.array(unsupportedSchema),
});
export type KundaliAvasthas = z.infer<typeof kundaliAvasthasSchema>;
