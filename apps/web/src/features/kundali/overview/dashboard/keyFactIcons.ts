import type { IconName } from '../../../../shared/components/Icon';

/** The icon beside each key fact (Lagna, Rashi, Nakshatra, Dasha, and the birth data), on the phone key facts and the overview's glance. */
export const KEY_FACT_ICON = {
  lagna: 'sun',
  rashi: 'moon',
  nakshatra: 'star',
  dasha: 'clock',
  date: 'calendar',
  time: 'clock',
  weekday: 'sun',
  place: 'pin',
} as const satisfies Record<string, IconName>;
