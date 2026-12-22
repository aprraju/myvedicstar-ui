import type {
  KundaliAvakhada,
  KundaliAvasthas,
  KundaliBasicDetails,
  KundaliFriendship,
  KundaliKarakas,
} from '@myvedicstar/contracts';

/** Synthetic chart (no person's data), shaped like the Star API's serialised responses. */
export const basicDetails: KundaliBasicDetails = {
  rulesVersion: 'basic-details-1',
  birth: {
    date: '2000-03-21',
    time: '10:30:00',
    birthTimeMode: 'Known',
    civilWeekday: 'Tuesday',
    place: 'Synthetic place',
    latitude: 17.385,
    longitude: 78.4867,
    timezoneId: 'Asia/Kolkata',
    utc: '2000-03-21T05:00:00+00:00',
    zoneOffsetMinutes: 330,
    localMeanTimeCorrectionMinutes: -16.0532,
    localMeanTime: '2000-03-21T10:13:56.808',
  },
  panchang: {
    tithiNumber: 16,
    tithi: 'Pratipada',
    paksha: 'Krishna',
    tithiElapsed: 0.42,
    yogaNumber: 12,
    yoga: 'Dhruva',
    karanaNumber: 31,
    karana: 'Balava',
    vara: 'Mangalavara',
    sunrise: '2000-03-21T00:50:00+00:00',
    sunset: '2000-03-21T13:00:00+00:00',
    dayDurationMinutes: 730,
    ishtkaalGhati: 10,
    ishtkaalPala: 25,
    sunriseConvention: 'upper-limb-with-refraction',
  },
  astronomy: {
    ayanamsa: 'Lahiri',
    ayanamsaDegrees: 23.8536,
    julianDayUt: 2451624.708333,
    trueObliquityDegrees: 23.4393,
    localSiderealTimeDegrees: 341.5,
  },
  unsupported: [],
};

export const basicDetailsWithoutTime: KundaliBasicDetails = {
  ...basicDetails,
  birth: {
    ...basicDetails.birth,
    time: null,
    birthTimeMode: 'Unknown',
    utc: null,
    zoneOffsetMinutes: null,
    localMeanTimeCorrectionMinutes: null,
    localMeanTime: null,
  },
  panchang: null,
  astronomy: null,
  unsupported: [
    { path: 'Panchang', reason: 'birth-time-unknown' },
    { path: 'Astronomy', reason: 'birth-time-unknown' },
  ],
};

export const avakhada: KundaliAvakhada = {
  rulesVersion: 'avakhada-bphs-3',
  avakhada: {
    varna: 'Brahmin',
    vashya: 'Keeta',
    yoni: 'Cat',
    gana: 'Deva',
    nadi: 'Adi',
    tatva: 'Water',
    moonSign: 'Cancer',
    moonSignLord: 'Moon',
    nakshatra: 'Punarvasu',
    nakshatraPada: 4,
    nakshatraLord: 'Jupiter',
    lagna: 'Taurus',
    lagnaLord: 'Venus',
    sunSignSidereal: 'Pisces',
    sunSignTropical: 'Aries',
    paya: { value: 'Copper', convention: 'moon-house-from-lagna' },
    payaByNakshatra: { value: 'Silver', convention: 'nakshatra-3-3-12-9' },
    yunja: { value: 'Madhya', convention: 'nakshatra-6-12-9' },
    namakshar: { syllable: 'Hi', devanagari: 'ही', convention: 'avakahada-syllables' },
    favourablePoints: {
      lord: 'Moon',
      weekday: 'Monday',
      number: 2,
      colour: 'White',
      gem: 'Pearl',
      direction: 'North-west',
      deity: 'Varuna',
      convention: 'moon-sign-lord',
    },
    ghatak: {
      month: 'Pausha',
      tithiGroup: 'Bhadra',
      tithis: [2, 7, 12],
      weekday: 'Wednesday',
      nakshatra: 'Anuradha',
      yoga: 'Vyaghata',
      karana: 'Naga',
      prahar: 1,
      moonSignMale: 'Leo',
      moonSignFemale: 'Pisces',
      lagnaSameSex: 'Libra',
      lagnaOppositeSex: 'Aries',
      convention: 'ghata-chakra',
    },
  },
  unsupported: [],
};

const grahas = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

export const friendship: KundaliFriendship = {
  rulesVersion: 'friendship-bphs-3',
  grahas,
  relations: grahas.flatMap((graha) =>
    grahas
      .filter((towards) => towards !== graha)
      .map((towards) =>
        graha === 'Sun' && towards === 'Saturn'
          ? {
              graha,
              towards,
              natural: 'enemy' as const,
              temporal: 'enemy' as const,
              compound: 'great-enemy' as const,
            }
          : {
              graha,
              towards,
              natural: 'friend' as const,
              temporal: 'friend' as const,
              compound: 'great-friend' as const,
            },
      ),
  ),
  unsupported: [],
};

export const karakas: KundaliKarakas = {
  rulesVersion: 'karakas-bphs-32-1',
  scheme: 'bphs-7',
  schemes: ['bphs-7', 'bphs-8'],
  chara: [
    { role: 'atma', graha: 'Moon', degreesInSign: 27.596111, tiedWithPrevious: false },
    { role: 'amatya', graha: 'Venus', degreesInSign: 27.297222, tiedWithPrevious: false },
  ],
  sthira: [{ graha: 'Sun', signifies: 'father', note: 'BPHS 32.18-21: the stronger of the Sun and Venus.' }],
  unsupported: [],
};

export const avasthas: KundaliAvasthas = {
  rulesVersion: 'avasthas-bphs-45-1',
  grahas: [
    { graha: 'Sun', baladi: 'bala', jagradadi: 'jagrat', deeptadi: 'deepta', deeptadiOverlays: [] },
    {
      graha: 'Saturn',
      baladi: 'yuva',
      jagradadi: 'sushupti',
      deeptadi: 'khala',
      deeptadiOverlays: ['vikala', 'kopa'],
    },
  ],
  unsupported: [{ path: 'Mars', reason: 'unvalidated-reference' }],
};
