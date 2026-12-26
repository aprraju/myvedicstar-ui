/**
 * Per-page search metadata for the public content pages.
 *
 * This is the single source every consumer derives from, so a page can never describe itself one way in the browser and
 * another way to a crawler:
 * - the SPA writes `<title>`, `<meta name="description">` and the Open Graph tags from it,
 * - the deployment gate (`infrastructure/web/static-web-apps`) can render the same values alongside the page content
 *   once the render strategy for SEO-3A is decided.
 *
 * Only the public pages appear here. Gated routes carry none: they are not part of the public GEO surface.
 * Copy is English-only, matching the current UI default; translations belong in the localization catalog.
 */

import { CITY_IDS, CITY_NAMES, cityPath } from '../routing/served-routes';

export interface PageMetadata {
  /** Site path, exactly as registered in the router. */
  readonly path: string;
  /** Document title, without the site name suffix. Max 60 characters. */
  readonly title: string;
  /** Meta description and `og:description`. 110–160 characters. */
  readonly description: string;
  /** The day the page's text last changed, for the sitemap. Omitted for the home page, which changes every day. */
  readonly updated?: string;
}

/** The public content pages, in navigation order. */
export const publicPageMetadata: readonly PageMetadata[] = [
  {
    path: '/',
    title: 'Hindu Panchang Today — Tithi, Rahu Kalam',
    description:
      'Today’s Hindu Panchang for your city: Tithi, Nakshatra, Yoga, Karana, sunrise, Rahu Kalam and good times. Free for the USA, India and worldwide.',
  },
  {
    path: '/about',
    title: 'About Us — Free Hindu Panchang and Kundali',
    description:
      'My Vedic Star makes the Hindu Panchang easy to understand: simple daily guidance for beginners, every detail available for experienced users.',
    updated: '2026-12-25',
  },
  {
    path: '/how-it-works',
    title: 'How the Panchang Is Calculated (Lahiri)',
    description:
      'How the daily Panchang is computed: the five Panchanga limbs, sunrise and sunset, Rahu Kalam, Yamagandam, Gulika, Varjyam and Durmuhurtam explained.',
    updated: '2026-12-25',
  },
  {
    path: '/privacy',
    title: 'Privacy Policy — How We Handle Your Data',
    description:
      'What My Vedic Star collects, how your saved locations and account settings are used, and the choices you have over your data.',
    updated: '2026-10-08',
  },
  {
    path: '/terms',
    title: 'Terms of Use',
    description:
      'The terms that apply when you use My Vedic Star, including acceptable use, accounts, the nature of Panchang guidance, and limitations of liability.',
    updated: '2026-10-08',
  },
  {
    path: '/disclaimer',
    title: 'Disclaimer — What the Panchang Can Tell You',
    description:
      'Panchang timings are astronomical calculations, not personal astrological advice. What My Vedic Star can and cannot tell you about a day.',
    updated: '2026-10-08',
  },
  {
    path: '/cookies',
    title: 'Cookie Policy',
    description:
      'Which cookies and local storage My Vedic Star uses for sign-in, saved locations and settings, and how to control them in your browser.',
    updated: '2026-10-08',
  },
  {
    path: '/accessibility',
    title: 'Accessibility',
    description:
      'How My Vedic Star is built to be keyboard accessible, screen-reader friendly and readable on phones, tablets and desktop, and how to report a barrier.',
    updated: '2026-10-08',
  },
  {
    path: '/contact',
    title: 'Contact Us — Feedback and Support',
    description:
      'Send feedback, report a problem with a Panchang calculation, or ask a question about your account — we read every message.',
    updated: '2026-11-15',
  },
  {
    path: '/help',
    title: 'Panchang FAQ — Rahu Kalam, Tithi, Time Zones',
    description:
      'Plain answers: Rahu Kalam in your city, India time or local time, why festival dates differ in the USA, Tithi and date, and your birth Nakshatra.',
    updated: '2026-12-26',
  },
  {
    path: '/learn',
    title: 'Learn About the Panchang',
    description:
      'Plain explanations of the Hindu Panchang: Tithi, Nakshatra, Ekadashi, Rahu Kalam, Varjyam, Abhijit Muhurat, Choghadiya and dates in the USA.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/tithi',
    title: 'What Is a Tithi? Meaning and How It Works',
    description:
      'A Tithi is a lunar day of about 19 to 26 hours. How it differs from a calendar date, why sunrise decides it, and what Shukla and Krishna Paksha mean.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/nakshatra',
    title: 'What Is a Nakshatra? The 27 Birth Stars',
    description:
      'A Nakshatra is one of 27 equal parts of the sky that the Moon crosses in about a day. All 27 names, how it is calculated and what a birth star is.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/ekadashi',
    title: 'What Is Ekadashi? Fasting Day and Dates',
    description:
      'Ekadashi is the eleventh lunar day, when many Hindus fast for Lord Vishnu. How the date is chosen, how people fast and why it differs in the USA.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/panchang-dates-usa-india',
    title: 'Why Hindu Festival Dates Differ in USA and India',
    description:
      'Why Ekadashi and other Hindu dates can fall a day earlier in the USA than in India, with a real example, and whether to follow local or India time.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/rahu-kalam',
    title: 'What Is Rahu Kalam? Meaning and Times',
    description:
      'Rahu Kalam is about an hour and a half each day that is avoided for new beginnings. How it is calculated, its time on each weekday and what to do.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/yamagandam',
    title: 'What Is Yamagandam? Meaning and Times',
    description:
      'Yamagandam is about an hour and a half each day that is avoided for new beginnings and journeys. How it is calculated and its time on each weekday.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/gulika-kalam',
    title: 'What Is Gulika Kalam? Meaning and Times',
    description:
      'Gulika Kalam (Kuligai) is about an hour and a half each day that is treated with caution. How it is calculated and its time on each weekday.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/varjyam',
    title: 'What Is Varjyam? Meaning and Calculation',
    description:
      'Varjyam is a time to avoid that follows the Moon’s Nakshatra. Why it can come at any hour, how it is calculated and why calendars differ.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/abhijit-muhurat',
    title: 'What Is Abhijit Muhurat? Meaning and Time',
    description:
      'Abhijit Muhurat is a good time of about 48 minutes around local midday. How it is calculated, why Wednesday has none and what an overlap means.',
    updated: '2026-12-26',
  },
  {
    path: '/learn/choghadiya',
    title: 'What Is Choghadiya? Good and Bad Times',
    description:
      'Choghadiya divides day and night into eight parts each: Amrit, Shubh, Labh, Chal, Udveg, Kaal and Rog. What each means and how it is calculated.',
    updated: '2026-12-26',
  },
  {
    path: '/muhurat',
    title: 'Find a Good Time — Muhurat for Your City',
    description:
      'Find a good time (Muhurat) in your own city for business, travel, property, a vehicle, puja and more, with the times to avoid left out. Free account.',
    updated: '2026-12-26',
  },
  {
    path: '/free-kundali',
    title: 'Free Kundali by Date of Birth',
    description:
      'Create a free Kundali (Vedic birth chart) from date, time and place of birth: charts, Nakshatra, Rashi, dashas, yogas, doshas and a PDF report.',
    updated: '2026-12-26',
  },
  ...CITY_IDS.map((id) => ({
    path: cityPath(id),
    title: `Panchang Today in ${CITY_NAMES[id]} — Rahu Kalam, Tithi`,
    // No `updated`: the values change every day, as on the home page.
    description: `Today’s Panchang in ${CITY_NAMES[id]}: Tithi, Nakshatra, sunrise and sunset, Rahu Kalam, Yamagandam and good times, in local time. Free, no account needed.`,
  })),
] as const;

/** Metadata for one path, or `undefined` when the path is not a public content page. */
export function pageMetadataFor(pathname: string): PageMetadata | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return publicPageMetadata.find((page) => page.path === path);
}
