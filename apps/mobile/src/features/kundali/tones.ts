import type { IconName } from '../../shared/components';
import type { Theme } from '../../shared/theme';

/** Card accents, as on the web Kundali pages. Colour only decorates: every card has an icon and a title. */
export type Tone =
  | 'keyFacts'
  | 'charts'
  | 'houses'
  | 'details'
  | 'avakhada'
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

type Accent = 'saffron' | 'teal' | 'blue' | 'green' | 'orange' | 'gold' | 'purple' | 'pink';

const TONES: Record<Tone, { accent: Accent; icon: IconName }> = {
  keyFacts: { accent: 'saffron', icon: 'sparkles-outline' },
  charts: { accent: 'teal', icon: 'grid-outline' },
  houses: { accent: 'orange', icon: 'home-outline' },
  details: { accent: 'blue', icon: 'person-outline' },
  avakhada: { accent: 'pink', icon: 'flower-outline' },
  planets: { accent: 'gold', icon: 'planet-outline' },
  friendship: { accent: 'green', icon: 'people-outline' },
  avasthas: { accent: 'orange', icon: 'body-outline' },
  dasha: { accent: 'purple', icon: 'hourglass-outline' },
  strength: { accent: 'green', icon: 'barbell-outline' },
  ashtakavarga: { accent: 'orange', icon: 'apps-outline' },
  transits: { accent: 'blue', icon: 'swap-horizontal-outline' },
  varshaphal: { accent: 'gold', icon: 'calendar-outline' },
  kp: { accent: 'saffron', icon: 'compass-outline' },
  jaimini: { accent: 'purple', icon: 'ribbon-outline' },
  yogas: { accent: 'pink', icon: 'star-outline' },
  remedies: { accent: 'green', icon: 'leaf-outline' },
  readings: { accent: 'green', icon: 'book-outline' },
  reports: { accent: 'saffron', icon: 'document-text-outline' },
};

export function toneStyle(theme: Theme, tone: Tone): { color: string; band: string; icon: IconName } {
  const { accent, icon } = TONES[tone];
  const color = {
    saffron: theme.colors.primary,
    teal: theme.colors.secondary,
    blue: theme.colors.info,
    green: theme.colors.favorable,
    orange: theme.colors.warning,
    gold: theme.dark ? '#E2C15A' : '#8A6A00',
    purple: theme.dark ? '#ACA2F2' : '#5A4BC4',
    pink: theme.dark ? '#F29AB6' : '#C42A59',
  }[accent];
  // 0x1F ≈ 12% of the accent over the card surface.
  return { color, band: `${color}1F`, icon };
}
