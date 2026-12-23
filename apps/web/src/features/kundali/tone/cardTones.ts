import type { IconName } from '../../../shared/components/Icon';
import type { KundaliViewId } from '../navigation/kundaliViews';

/**
 * Card colours for the Kundali, in the Panchang page's approach: each kind of card has its own light tint and accent,
 * so neighbouring cards are easy to tell apart. The accents are the Panchang page's own (its card tints and the icon
 * chips of its Panchang rows): saffron and teal (the primary and secondary colours), blue, green, gold, orange, red,
 * purple and pink.
 *
 * A kind of card keeps its colour on every page and on phones and wide screens alike; the menus show each page's icon
 * in the colour of its cards.
 */
export type CardAccent =
  'saffron' | 'teal' | 'blue' | 'green' | 'gold' | 'orange' | 'red' | 'purple' | 'pink';

export type CardTone =
  | 'keyFacts'
  | 'charts'
  | 'houses'
  | 'details'
  | 'avakhada'
  | 'favourable'
  | 'ghatak'
  | 'planets'
  | 'friendship'
  | 'avasthas'
  | 'dasha'
  | 'strength'
  | 'ashtakavarga'
  | 'transits'
  | 'varshaphal'
  | 'kp'
  | 'jaimini'
  | 'yogas'
  | 'remedies'
  | 'readings'
  | 'reports';

export const CARD_ACCENT: Record<CardTone, CardAccent> = {
  keyFacts: 'saffron',
  charts: 'teal',
  houses: 'orange',
  details: 'blue',
  avakhada: 'pink',
  favourable: 'green',
  ghatak: 'red',
  planets: 'gold',
  friendship: 'green',
  avasthas: 'orange',
  dasha: 'purple',
  strength: 'green',
  ashtakavarga: 'orange',
  transits: 'blue',
  varshaphal: 'gold',
  kp: 'saffron',
  jaimini: 'purple',
  yogas: 'pink',
  remedies: 'green',
  readings: 'green',
  reports: 'saffron',
};

/** Each Kundali page's menu icon, and the card kind whose colour it takes. */
export const VIEW_ICON: Record<KundaliViewId, { icon: IconName; tone: CardTone }> = {
  overview: { icon: 'chartGrid', tone: 'charts' },
  basic: { icon: 'calendar', tone: 'details' },
  dashas: { icon: 'clock', tone: 'dasha' },
  divisional: { icon: 'layers', tone: 'charts' },
  charts: { icon: 'chartGrid', tone: 'charts' },
  planets: { icon: 'sun', tone: 'planets' },
  strength: { icon: 'bars', tone: 'strength' },
  ashtakavarga: { icon: 'grid', tone: 'ashtakavarga' },
  transits: { icon: 'globe', tone: 'transits' },
  kp: { icon: 'compass', tone: 'kp' },
  jaimini: { icon: 'sparkle', tone: 'jaimini' },
  yogas: { icon: 'lamp', tone: 'yogas' },
  readings: { icon: 'book', tone: 'readings' },
  reports: { icon: 'document', tone: 'reports' },
};
