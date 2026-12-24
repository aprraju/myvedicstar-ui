import type { KundaliViewId } from '@myvedicstar/kundali-model/views';
import { createContext } from 'react';

import type { IconName } from '../../../shared/components/Icon';

/**
 * Card colours for the Kundali, in the Panchang page's approach: each kind of card has its own accent and icon in its header,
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

/** The icon in the header of each kind of card. */
export const CARD_ICON: Record<CardTone, IconName> = {
  keyFacts: 'star',
  charts: 'chartGrid',
  houses: 'home',
  details: 'calendar',
  avakhada: 'star',
  favourable: 'check',
  ghatak: 'alert',
  planets: 'sun',
  friendship: 'rings',
  avasthas: 'moon',
  dasha: 'clock',
  strength: 'bars',
  ashtakavarga: 'grid',
  transits: 'globe',
  varshaphal: 'calendar',
  kp: 'compass',
  jaimini: 'sparkle',
  yogas: 'lamp',
  remedies: 'flower',
  readings: 'book',
  reports: 'document',
};

/** The kind of the card being rendered, set by CardTone and read by its header. */
export const CardToneContext = createContext<CardTone | null>(null);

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
