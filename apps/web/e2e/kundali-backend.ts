import type { Page } from '@playwright/test';

import { ashtakavargaWithPrastara } from '../src/features/kundali/ashtakavarga/fixtures';
import { balaWithBreakdown } from '../src/features/kundali/bala/fixtures';
import { capabilitiesFixture } from '../src/features/kundali/capabilities/fixtures';
import {
  avakhada,
  avasthas,
  basicDetails,
  friendship,
  karakas,
} from '../src/features/kundali/details/fixtures';
import { planetsWithDrishti } from '../src/features/kundali/planets/fixtures';
import { transitsComplete } from '../src/features/kundali/transits/fixtures';
import { vargasComputed } from '../src/features/kundali/vargas/fixtures';
import { varshaphalComputed } from '../src/features/kundali/varshaphal/fixtures';
import { yogasWithTransit } from '../src/features/kundali/yogas/fixtures';

/** The Kundali backend as synthetic fixtures, served by route interception; no real person's chart. */

export const PROFILE = {
  id: '6f1e2a4c-8b7d-4f3e-9a21-5c0d8e7b4a13',
  name: 'Asha Test',
  relationship: 'Self',
  customRelationship: null,
  revision: 0,
};
const PROFILE_DETAIL = {
  ...PROFILE,
  birthDate: '1990-04-12',
  birthTimeKnown: true,
  birthTime: '06:45:00',
  birthTimeFrom: null,
  birthTimeTo: null,
  birthPlace: 'Hyderabad, India',
  latitude: 17.385,
  longitude: 78.4867,
  timezoneId: 'Asia/Kolkata',
  gender: 'Male',
  occupation: null,
};

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
];

/** A crowded synthetic chart: four grahas in one house, so a house's details are as long as they get. */
const placementsBySign: Record<string, string[]> = {
  Virgo: ['Sun', 'Mercury', 'Venus', 'Rahu'],
  Pisces: ['Ketu', 'Saturn'],
  Taurus: ['Moon'],
  Leo: ['Mars', 'Jupiter'],
};
const signChart = (ascendantSign: string, names: Record<string, string[]> = placementsBySign) => ({
  houses: SIGNS.map((sign) => ({
    sign,
    placements: (names[sign] ?? []).map((planet, index) => ({ planet, sign, degree: 3.25 + index * 5.5 })),
  })),
  ascendantSign,
});
const chart = (divisional: string, ascendantSign: string) => ({
  divisional,
  method: divisional,
  precision: { status: 'computed' },
  ...signChart(ascendantSign),
});

const bhavas = {
  availability: 'computed',
  houseSystem: 'equal-from-lagna',
  rulesVersion: 'bhava-chalit-equal-lagna-1',
  bhavas: Array.from({ length: 12 }, (_, index) => {
    const start = (150 + index * 30 - 15 + 360) % 360;
    const mid = (150 + index * 30) % 360;
    const end = (165 + index * 30) % 360;
    return {
      number: index + 1,
      startLongitude: start,
      startSign: SIGNS[Math.floor(start / 30)],
      midLongitude: mid,
      midSign: SIGNS[Math.floor(mid / 30)],
      endLongitude: end,
      endSign: SIGNS[Math.floor(end / 30)],
      planets: index === 0 ? ['Sun', 'Mercury', 'Venus', 'Rahu'] : index === 6 ? ['Ketu', 'Saturn'] : [],
    };
  }),
};

const gochar = {
  at: '2026-12-22T06:00:00+00:00',
  displayTimezone: 'Asia/Kolkata',
  rulesVersion: 'gochar-2',
  natalLagnaSign: 'Virgo',
  natalMoonSign: 'Taurus',
  grahas: [
    ['Sun', 'Sagittarius', 246.5],
    ['Moon', 'Aquarius', 312.2],
    ['Mars', 'Sagittarius', 251.1],
    ['Mercury', 'Sagittarius', 258.9],
    ['Jupiter', 'Gemini', 80.4],
    ['Venus', 'Sagittarius', 262.3],
    ['Saturn', 'Pisces', 335.7],
    ['Rahu', 'Aquarius', 320.25],
    ['Ketu', 'Leo', 140.25],
  ].map(([graha, sign, longitude], index) => ({
    graha,
    sign,
    longitude,
    nakshatra: 'Rohini',
    pada: 2,
    isRetrograde: index > 6,
    houseFromLagna: ((SIGNS.indexOf(sign as string) - 5 + 12) % 12) + 1,
    houseFromMoon: ((SIGNS.indexOf(sign as string) - 1 + 12) % 12) + 1,
    savBindus: 28,
  })),
  tara: {
    janmaNakshatra: 'Swati',
    transitNakshatra: 'Rohini',
    position: 6,
    name: 'Sadhana',
    quality: 'favourable',
  },
  chandraBala: { houseFromMoon: 8, favourable: false },
  unsupported: [],
};

const KARAKAS = ['atmakaraka', 'amatyakaraka', 'bhratrikaraka', 'matrikaraka', 'putrakaraka', 'gnatikaraka'];
const jaimini = {
  availability: 'computed',
  karakaScheme: 'seven-karaka',
  padaRules: 'Pada rules',
  karakas: [...KARAKAS, 'darakaraka'].map((karaka, index) => ({
    karaka,
    planet: ['mars', 'mercury', 'moon', 'sun', 'jupiter', 'saturn', 'venus'][index],
    degreesInSign: 29 - index * 3,
  })),
  karakamsaSign: 'Sagittarius',
  karakamsaChart: signChart('Sagittarius'),
  swamsaChart: signChart('Sagittarius'),
  arudhaPadas: SIGNS.map((sign, index) => ({
    pada: `A${index + 1}`,
    house: index + 1,
    sign,
    lord: 'mars',
    exception: false,
  })),
  arudhaChart: signChart('Virgo', {
    Virgo: ['A1', 'A5', 'A9'],
    Libra: ['A2'],
    Pisces: ['A7', 'A12', 'A3', 'A10'],
  }),
};

const upagrahas = {
  availability: 'computed',
  rules: 'Upagraha rules',
  upagrahas: ['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'].map((name) => ({
    name,
    basis: 'sun',
    longitude: 143.5,
    sign: 'Leo',
    degree: 23.5,
    nakshatra: 'Purva Phalguni',
    pada: 3,
  })),
  timeBasedReason: 'no-sunrise-or-sunset',
  chart: signChart('Virgo', {
    Leo: ['Dhuma', 'Vyatipata'],
    Virgo: ['Parivesha', 'Indrachapa', 'Upaketu', 'Gulika', 'Mandi'],
  }),
};

const planets = {
  ...planetsWithDrishti,
  ascendant: {
    longitude: 162.3,
    sign: 'Virgo',
    degreeInSign: 12.3,
    nakshatra: 'Hasta',
    pada: 1,
    signLord: 'mercury',
    nakshatraLord: 'moon',
  },
};

const period = (lord: string, level: string, startUtc: string, endUtc: string) => ({
  lord,
  level,
  startUtc: `${startUtc}T00:00:00+00:00`,
  endUtc: `${endUtc}T00:00:00+00:00`,
});
const dashas = {
  system: 'vimshottari',
  displayTimezone: 'Asia/Kolkata',
  at: '2026-11-18T04:30:00+00:00',
  mahadashas: [
    period('Ketu', 'mahadasha', '2015-03-01', '2022-03-01'),
    period('Venus', 'mahadasha', '2022-03-01', '2042-03-01'),
    period('Sun', 'mahadasha', '2042-03-01', '2048-03-01'),
  ],
  periodPath: [
    period('Venus', 'mahadasha', '2022-03-01', '2042-03-01'),
    period('Mercury', 'antardasha', '2026-09-01', '2029-07-01'),
  ],
  unsupported: [],
};

const KP_PLANETS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
const kpPoint = {
  sign: 'Aries',
  nakshatra: 'Ashwini',
  pada: 1,
  signLord: 'mars',
  starLord: 'ketu',
  subLord: 'venus',
  subSubLord: 'sun',
};
const kp = {
  availability: 'computed',
  ayanamsa: 'Krishnamurti',
  ayanamsaDegrees: 24.137,
  houseSystem: 'Placidus',
  nodeConvention: 'MeanNode',
  planets: KP_PLANETS.map((planet, index) => ({
    ...kpPoint,
    planet,
    longitude: 1.5 + index * 37,
    retrograde: planet === 'rahu',
    house: index + 1,
  })),
  cusps: SIGNS.map((_, index) => ({ ...kpPoint, longitude: index * 30 + 0.75, house: index + 1 })),
  houseSignificators: SIGNS.map((_, index) => ({
    house: index + 1,
    levels: [[], ['sun'], ['moon', 'saturn'], ['mars']],
  })),
  planetSignificators: KP_PLANETS.map((planet) => ({
    planet,
    starLord: 'ketu',
    levels: [[7], [1], [], [5]],
  })),
};
const rulingPlanets = {
  timezoneId: 'Asia/Kolkata',
  at: '2026-12-22T06:00:00+00:00',
  rulingPlanets: ['mars', 'ketu', 'venus'],
  ascendant: { ...kpPoint, longitude: 12.5 },
  moon: { ...kpPoint, longitude: 48.5 },
  dayLord: 'mercury',
  unsupported: [],
};

export async function withKundaliBackend(page: Page) {
  await page.route('**/api/v1/vedic-profiles**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/\/vedic-profiles\/[0-9a-f-]+$/.test(path)) return route.fulfill({ json: PROFILE_DETAIL });
    return route.fulfill({ json: [PROFILE] });
  });
  await page.route('**/api/v1/kundali/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const json = (body: unknown) => route.fulfill({ json: body });
    if (path.endsWith('/capabilities')) return json(capabilitiesFixture);
    if (path.endsWith('/sections/charts')) {
      const divisions = Number(url.searchParams.get('divisional') ?? 1);
      return json(chart(`D${divisions}`, divisions === 9 ? 'Cancer' : 'Virgo'));
    }
    if (path.endsWith('/sections/planets')) return json(planets);
    if (path.endsWith('/sections/bhavas')) return json(bhavas);
    if (path.endsWith('/sections/gochar')) return json(gochar);
    if (path.endsWith('/sections/transits')) return json(transitsComplete);
    if (path.endsWith('/sections/jaimini')) return json(jaimini);
    if (path.endsWith('/sections/upagrahas')) return json(upagrahas);
    if (path.endsWith('/sections/vargas')) return json(vargasComputed);
    if (path.endsWith('/sections/karakas')) return json(karakas);
    if (path.endsWith('/sections/basic-details')) return json(basicDetails);
    if (path.endsWith('/sections/avakhada')) return json(avakhada);
    if (path.endsWith('/sections/friendship')) return json(friendship);
    if (path.endsWith('/sections/avasthas')) return json(avasthas);
    if (path.endsWith('/sections/ashtakavarga')) return json(ashtakavargaWithPrastara);
    if (path.endsWith('/sections/bala')) return json(balaWithBreakdown);
    if (path.endsWith('/sections/varshaphal')) return json(varshaphalComputed);
    if (path.endsWith('/sections/dashas')) return json(dashas);
    if (path.endsWith('/sections/yogas')) return json(yogasWithTransit);
    if (path.endsWith('/sections/kp')) return json(kp);
    if (path.endsWith('/kp/ruling-planets')) return json(rulingPlanets);
    return json({ sections: {}, reason: 'birth-time-unknown' });
  });
}
